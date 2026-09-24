import { getPrisma } from "../config/db.js";
import env from "../config/env.js";
import { detectInjection, sanitizePrompt } from "../utils/promptSafety.js";
import { AppError } from "../middleware/errorMiddleware.js";
import { GoogleGenAI } from "@google/genai";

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
  return `Analyze the following note content and extract structured data:
1. Summary: Concise 2-3 sentence overview.
2. Action Items: List of tasks or next steps.
3. Sentiment: "positive", "neutral", or "negative".
4. Priority: "LOW", "MEDIUM", or "HIGH".

Text Content:
${text}

Return JSON with keys: summary, actionItems, sentiment, priority.`;
}

function estimateTokens(text) {
  return Math.max(1, Math.ceil((text || "").length / 4));
}

function generateMockStructured(text) {
  const words = text.split(/\s+/).filter(Boolean);
  const isPositive = /good|great|awesome|excel|success|happy|win|achiev/i.test(text);
  const isNegative = /bad|error|fail|issue|problem|bug|urgent|delay/i.test(text);
  const isHigh = /urgent|critical|asap|important|p0|blocker/i.test(text);

  const sentiment = isPositive ? "positive" : isNegative ? "negative" : "neutral";
  const priority = isHigh ? "HIGH" : words.length > 50 ? "MEDIUM" : "LOW";

  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const summary = sentences.length > 0 ? sentences.slice(0, 2).join(". ").trim() + "." : text.slice(0, 100);

  const actionItems = [];
  if (text.toLowerCase().includes("todo") || text.toLowerCase().includes("task")) {
    actionItems.push("Review and complete pending items mentioned in note.");
  }
  actionItems.push("Follow up on key points discussed.");

  return { summary, actionItems, sentiment, priority };
}

async function callGeminiSDK(prompt, apiKey) {
  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: AI_STRUCTURED_SCHEMA,
      },
    });

    const text = response.text || "";
    const usage = response.usageMetadata || {};
    const tokensUsed = (usage.promptTokenCount || 0) + (usage.candidatesTokenCount || 0) || estimateTokens(prompt + text);

    return {
      text,
      tokensUsed,
      promptTokens: usage.promptTokenCount || estimateTokens(prompt),
      completionTokens: usage.candidatesTokenCount || estimateTokens(text),
    };
  } catch (err) {
    // Fallback to fetch API if SDK has endpoint variations
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: AI_STRUCTURED_SCHEMA,
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new AppError(`Gemini API error: ${response.status} - ${errBody}`, 502);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const usage = data.usageMetadata || {};
    const tokens = (usage.promptTokenCount || 0) + (usage.candidatesTokenCount || 0) || estimateTokens(prompt + text);

    return {
      text,
      tokensUsed: tokens,
      promptTokens: usage.promptTokenCount || estimateTokens(prompt),
      completionTokens: usage.candidatesTokenCount || estimateTokens(text),
    };
  }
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
    tokensUsed: usage.total_tokens || estimateTokens(prompt + text),
    promptTokens: usage.prompt_tokens || estimateTokens(prompt),
    completionTokens: usage.completion_tokens || estimateTokens(text),
  };
}

async function recordUsage(prisma, userId, endpoint, tokensUsed) {
  const costPerToken = 0.000002;
  const costEst = Number((tokensUsed * costPerToken).toFixed(6));

  const [log] = await prisma.$transaction([
    prisma.usageLog.create({
      data: { userId, endpoint, tokensUsed, costEst },
    }),
  ]);

  return { costEst, log };
}

export async function analyzeNote(req, res, next) {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string") {
      throw new AppError("Text field is required", 400);
    }

    const sanitized = sanitizePrompt(text);
    if (detectInjection(sanitized)) {
      throw new AppError("Input failed safety validation: Potential prompt injection detected", 400);
    }

    const apiKey = env.AI_PROVIDER === "gemini" ? env.GEMINI_API_KEY : env.OPENAI_API_KEY;

    let result;
    let parsed;

    if (!apiKey) {
      // Demo fallback mode when API Key is not set
      parsed = generateMockStructured(sanitized);
      const estTokens = estimateTokens(sanitized) + 120;
      result = {
        text: JSON.stringify(parsed),
        tokensUsed: estTokens,
        promptTokens: estimateTokens(sanitized),
        completionTokens: 120,
      };
    } else {
      const prompt = buildStructuredPrompt(sanitized);
      result = env.AI_PROVIDER === "gemini"
        ? await callGeminiSDK(prompt, apiKey)
        : await callOpenAI(prompt, apiKey);

      try {
        parsed = JSON.parse(result.text);
      } catch {
        parsed = generateMockStructured(sanitized);
      }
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

export async function streamAnalyze(req, res, next) {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string") {
      throw new AppError("Text field is required", 400);
    }

    const sanitized = sanitizePrompt(text);
    if (detectInjection(sanitized)) {
      throw new AppError("Input failed safety validation: Potential prompt injection detected", 400);
    }

    const apiKey = env.AI_PROVIDER === "gemini" ? env.GEMINI_API_KEY : env.OPENAI_API_KEY;

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const prompt = `Summarize and analyze the following note content:\n${sanitized}`;
    let totalTokens = 0;

    if (!apiKey) {
      // Demo streaming fallback
      const mockResult = generateMockStructured(sanitized);
      const chunks = [
        `### AI Analysis & Summary\n\n`,
        `**Summary:** ${mockResult.summary}\n\n`,
        `**Action Items:**\n`,
        ...mockResult.actionItems.map((item) => `- ${item}\n`),
        `\n**Sentiment:** ${mockResult.sentiment}\n`,
        `**Priority:** ${mockResult.priority}\n`,
      ];

      for (const chunk of chunks) {
        await new Promise((resolve) => setTimeout(resolve, 80));
        totalTokens += estimateTokens(chunk);
        res.write(`data: ${JSON.stringify({ chunk, tokensUsed: totalTokens })}\n\n`);
      }
    } else if (env.AI_PROVIDER === "gemini") {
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
            // skip malformed JSON lines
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
    await recordUsage(prisma, req.user.id, "/api/ai/stream", Math.max(1, totalTokens));
  } catch (err) {
    if (!res.headersSent) {
      return next(err);
    }
    console.error("Stream error:", err.message);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
}
