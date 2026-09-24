export function createRateLimiter({ windowMs = 60000, max = 30 } = {}) {
  const clients = new Map();

  function getClient(ip) {
    const now = Date.now();
    if (!clients.has(ip)) {
      clients.set(ip, { count: 0, resetTime: now + windowMs });
    }
    const client = clients.get(ip);
    if (now > client.resetTime) {
      client.count = 0;
      client.resetTime = now + windowMs;
    }
    return client;
  }

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [ip, data] of clients.entries()) {
      if (now > data.resetTime) {
        clients.delete(ip);
      }
    }
  }, windowMs);

  if (cleanupTimer.unref) {
    cleanupTimer.unref();
  }

  return function rateLimiter(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || req.connection?.remoteAddress || "127.0.0.1";
    const client = getClient(ip);
    client.count++;

    const remaining = Math.max(0, max - client.count);
    const resetSeconds = Math.ceil((client.resetTime - Date.now()) / 1000);

    res.set("X-RateLimit-Limit", String(max));
    res.set("X-RateLimit-Remaining", String(remaining));
    res.set("X-RateLimit-Reset", String(resetSeconds));

    if (client.count > max) {
      return res.status(429).json({
        success: false,
        message: `Too many requests. Try again in ${resetSeconds}s.`,
      });
    }
    next();
  };
}

export const globalLimiter = createRateLimiter({ windowMs: 60000, max: 60 });
export const strictLimiter = createRateLimiter({ windowMs: 60000, max: 10 });
