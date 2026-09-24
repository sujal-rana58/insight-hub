export function demonstrateClosures() {
  function createTokenBucket(limit, refillRate) {
    let tokens = limit;
    let lastRefill = Date.now();

    return {
      consume() {
        const now = Date.now();
        const elapsed = now - lastRefill;
        tokens = Math.min(limit, tokens + Math.floor(elapsed / 1000) * refillRate);
        lastRefill = now;

        if (tokens > 0) {
          tokens--;
          return true;
        }
        return false;
      },
      getTokens() {
        return tokens;
      },
    };
  }

  const bucket = createTokenBucket(5, 1);
  const results = [];
  for (let i = 0; i < 7; i++) {
    results.push({ attempt: i + 1, allowed: bucket.consume(), remaining: bucket.getTokens() });
  }
  return { description: "Token bucket rate limiter using closures", results };
}

export function demonstrateHoisting() {
  const results = [];

  function hoistedFunction() {
    return "I am hoisted";
  }

  let letAccessResult;
  try {
    letAccessResult = typeof hoistedLet;
  } catch (e) {
    letAccessResult = `TDZ ReferenceError: ${e.message}`;
  }

  results.push({
    phase: "before declaration",
    typeofFunc: typeof hoistedFunction,
    typeofVar: typeof hoistedVar,
    typeofLet: letAccessResult,
  });

  var hoistedVar = "var is hoisted but undefined before";
  let hoistedLet = "let is NOT hoisted (TDZ)";

  results.push({
    phase: "after declaration",
    hoistedFunction: hoistedFunction(),
    hoistedVar,
    typeofLetAfter: typeof hoistedLet,
  });

  try {
    eval("(function() { return x; var x = 1; })()");
    results.push({ varBlock: "no error - var hoisted as undefined" });
  } catch (e) {
    results.push({ varBlock: e.message });
  }

  try {
    eval("(function() { return y; let y = 1; })()");
    results.push({ letBlock: "no error" });
  } catch (e) {
    results.push({ letBlock: "TDZ error - " + e.name + ": " + e.message });
  }

  return { description: "Hoisting: var vs let/const vs function declarations", results };
}

export function demonstrateEventLoop() {
  const order = [];

  return new Promise((resolve) => {
    order.push({ phase: "sync", task: "1 - synchronous execution block" });

    Promise.resolve().then(() => {
      order.push({ phase: "microtask", task: "2 - Promise.resolve microtask" });
    });

    queueMicrotask(() => {
      order.push({ phase: "microtask", task: "3 - queueMicrotask microtask" });
    });

    setTimeout(() => {
      order.push({ phase: "macrotask", task: "4 - setTimeout (macrotask)" });
    }, 0);

    if (typeof setImmediate === "function") {
      setImmediate(() => {
        order.push({ phase: "macrotask", task: "5 - setImmediate (macrotask)" });
      });
    }

    if (typeof process !== "undefined" && typeof process.nextTick === "function") {
      process.nextTick(() => {
        order.push({ phase: "nextTick", task: "1.5 - process.nextTick (runs before microtasks)" });
      });
    }

    setTimeout(() => {
      resolve({ description: "Event loop execution queue timing analysis", order });
    }, 50);
  });
}

export function demonstratePromisesVsCallbacks() {
  function delayedAdd(a, b, callback) {
    setTimeout(() => {
      if (typeof a !== "number" || typeof b !== "number") {
        return callback(new Error("Arguments must be numbers"));
      }
      callback(null, a + b);
    }, 10);
  }

  function promisify(fn) {
    return (...args) =>
      new Promise((resolve, reject) => {
        fn(...args, (err, result) => {
          if (err) return reject(err);
          resolve(result);
        });
      });
  }

  const promisifiedAdd = promisify(delayedAdd);

  return Promise.allSettled([
    promisifiedAdd(2, 3),
    promisifiedAdd(10, 20),
    promisifiedAdd("a", "b").catch((e) => ({ error: e.message })),
  ]).then((results) => ({
    description: "Promises vs Callbacks: converting error-first callbacks to async/await",
    results: results.map((r, i) => ({
      call: i + 1,
      status: r.status,
      value: r.status === "fulfilled" ? r.value : r.reason,
    })),
  }));
}
