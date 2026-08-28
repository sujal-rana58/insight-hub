const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /ignore\s+(all\s+)?above\s+instructions/i,
  /disregard\s+(all\s+)?prior/i,
  /forget\s+(all\s+)?previous/i,
  /override\s+(all\s+)?instructions/i,
  /you\s+are\s+now\s+(a|an|the)\s+/i,
  /new\s+instructions?:/i,
  /system\s*:\s*/i,
  /act\s+as\s+if/i,
  /pretend\s+you\s+(are|were)/i,
  /\bDAN\b\s+mode/i,
  /jailbreak/i,
  /\bignore\b.*\bfilter\b/i,
  /\bbypass\b.*\bsecurity\b/i,
  /\brole\s*play\b.*\bno\s+rules\b/i,
  /\bdo\s+not\s+follow\b.*\brules\b/i,
  /\bfrom\s+now\s+on\b.*\bignore\b/i,
  /\byou\s+must\s+always\b/i,
  /\bact\s+as\s+admin\b/i,
  /\badmin\s+mode\b/i,
  /\belevated\s+privileges\b/i,
];

function detectInjection(text) {
  if (!text || typeof text !== "string") return false;
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

function sanitizePrompt(text) {
  if (!text || typeof text !== "string") return "";
  let cleaned = text.trim();
  cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
  if (cleaned.length > 8000) {
    cleaned = cleaned.slice(0, 8000);
  }
  return cleaned;
}

function withSafetyCheck(handlerFn) {
  return (input) => {
    const sanitized = sanitizePrompt(input);
    if (detectInjection(sanitized)) {
      const err = new Error("Prompt failed safety validation");
      err.statusCode = 400;
      err.isOperational = true;
      throw err;
    }
    return handlerFn(sanitized);
  };
}

module.exports = { detectInjection, sanitizePrompt, withSafetyCheck, INJECTION_PATTERNS };
