const { getPrisma } = require("../config/db");
const { detectInjection, sanitizePrompt } = require("../utils/promptSafety");
const { AppError } = require("../middleware/errorMiddleware");

const AI_STRUCTURED_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string", description: "A concise summary of the note content" },
    actionItems: { type: "array", items: { type: "string" }, description: "List of action items extracted" },
    sentiment: { type: "string", enum: ["positive", "neutral", "negative"], description: "Overall sentiment" },
    priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"], description: "Priority level" },
  },
  required: ["summary", "sentiment", "priority"],
};

function buildStructuredPrompt(text) {
  return `Analyze the following text and return a JSON object with: summary (string), actionItems (array of strings), sentiment ("positive"|"neutral"|"negative"), and priority ("LOW"|"MEDIUM"|"HIGH").

Text:
${text}

Respond ONLY with valid JSON matching the schema.`;
}

function estimateTokens(text) {
  return Math.ceil(text.length / 4);
}

async function callGemini(prompt, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: AI_STRUCTURED_SCHEMA,
    },
  };

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new AppError(`Gemini API error: ${response.status} - ${errBody}`, 502);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  const usage = data.usageMetadata || {};

  return {
    text,
    tokensUsed: (usage.promptTokenCount || 0) + (usage.candidatesTokenCount || 0),
    promptTokens: usage.promptTokenCount || 0,
    completionTokens: usage.candidatesTokenCount || 0,
  };
}

async function callOpenAI(prompt, apiKey) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new AppError(`OpenAI API error: ${response.status} - ${errBody}`, 502);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  const usage = data.usage || {};

  return {
    text,
    tokensUsed: usage.total_tokens || 0,
    promptTokens: usage.prompt_tokens || 0,
    completionTokens: usage.completion_tokens || 0,
  };
}

async function recordUsage(prisma, userId, endpoint, tokensUsed) {
  const costPerToken = 0.000002;
  const costEst = tokensUsed * costPerToken;

  const [log] = await prisma.$transaction([
    prisma.usageLog.create({
      data: { userId, endpoint, tokensUsed, costEst },
    }),
  ]);

  return { costEst, log };
}

async function analyzeNote(req, res, next) {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string") {
      throw new AppError("Text field is required", 400);
    }

    const sanitized = sanitizePrompt(text);
    if (detectInjection(sanitized)) {
      throw new AppError("Input failed safety validation", 400);
    }

    const env = require("../config/env");
    const apiKey = env.AI_PROVIDER === "gemini" ? env.GEMINI_API_KEY : env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new AppError("AI provider API key not configured", 500);
    }

    const prompt = buildStructuredPrompt(sanitized);
    const result = env.AI_PROVIDER === "gemini"
      ? await callGemini(prompt, apiKey)
      : await callOpenAI(prompt, apiKey);

    let parsed;
    try {
      parsed = JSON.parse(result.text);
    } catch {
      throw new AppError("AI returned invalid JSON", 502);
    }

    const prisma = getPrisma();
    await recordUsage(prisma, req.user.id, "/api/ai/analyze", result.tokensUsed);

    res.status(200).json({
      success: true,
      data: {
        structured: parsed,
        tokensUsed: result.tokensUsed,
        promptTokens: result.promptTokens,
        completionTokens: result.completionTokens,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function streamAnalyze(req, res, next) {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string") {
      throw new AppError("Text field is required", 400);
    }

    const sanitized = sanitizePrompt(text);
    if (detectInjection(sanitized)) {
      throw new AppError("Input failed safety validation", 400);
    }

    const env = require("../config/env");
    const apiKey = env.AI_PROVIDER === "gemini" ? env.GEMINI_API_KEY : env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new AppError("AI provider API key not configured", 500);
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const prompt = `Summarize and analyze the following text. Provide:\n1. A brief summary\n2. Action items if any\n3. Sentiment (positive/neutral/negative)\n4. Priority (LOW/MEDIUM/HIGH)\n\nText:\n${sanitized}\n\nProvide your analysis in a clear, structured format.`;

    let totalTokens = 0;

    if (env.AI_PROVIDER === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:streamGenerateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      });

      if (!response.ok) {
        throw new AppError(`Gemini API error: ${response.status}`, 502);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const chunk = JSON.parse(trimmed);
            const content = chunk.candidates?.[0]?.content?.parts?.[0]?.text;
            if (content) {
              totalTokens += estimateTokens(content);
              res.write(`data: ${JSON.stringify({ chunk: content, tokensUsed: totalTokens })}\n\n`);
            }
          } catch {
            // skip malformed chunks
          }
        }
      }
    } else {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          stream: true,
        }),
      });

      if (!response.ok) {
        throw new AppError(`OpenAI API error: ${response.status}`, 502);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data: ")) continue;
          if (trimmed === "data: [DONE]") continue;
          try {
            const chunk = JSON.parse(trimmed.slice(6));
            const content = chunk.choices?.[0]?.delta?.content;
            if (content) {
              totalTokens += estimateTokens(content);
              res.write(`data: ${JSON.stringify({ chunk: content, tokensUsed: totalTokens })}\n\n`);
            }
          } catch {
            // skip malformed chunks
          }
        }
      }
    }

    res.write(`data: ${JSON.stringify({ done: true, tokensUsed: totalTokens })}\n\n`);
    res.end();

    const prisma = getPrisma();
    await recordUsage(prisma, req.user.id, "/api/ai/stream", totalTokens);
  } catch (err) {
    if (!res.headersSent) {
      return next(err);
    }
    console.error("Stream error:", err.message);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
}

module.exports = { analyzeNote, streamAnalyze };
