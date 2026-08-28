export function runClosureDemo() {
  function createTokenBucket(limit, refillRate) {
    let tokens = limit;
    let lastRefill = Date.now();

    return {
      consume() {
        const now = Date.now();
        tokens = Math.min(limit, tokens + Math.floor((now - lastRefill) / 1000) * refillRate);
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

  const bucket = createTokenBucket(3, 1);
  return Array.from({ length: 6 }, (_, i) => ({
    attempt: i + 1,
    allowed: bucket.consume(),
    remaining: bucket.getTokens(),
  }));
}

export function runHoistingDemo() {
  const results = [];

  function hoistedFunction() {
    return "function declarations are fully hoisted";
  }

  results.push({
    description: "var is hoisted (undefined) but let/const are not (TDZ)",
    varBeforeInit: typeof hoistedVar,
    functionBeforeInit: typeof hoistedFunction,
  });

  var hoistedVar = "initialized";
  let hoistedLet = "not hoisted";

  results.push({
    description: `var typeof before value: ${typeof hoistedVar}, let: ${typeof hoistedLet}`,
    value: hoistedVar,
  });

  return results;
}

export function runEventLoopDemo() {
  const order = [];

  return new Promise((resolve) => {
    order.push("sync-code");
    Promise.resolve().then(() => order.push("promise-microtask"));
    queueMicrotask(() => order.push("queue-microtask"));
    setTimeout(() => order.push("setTimeout-macrotask"), 0);

    setTimeout(() => resolve(order), 30);
  });
}

export function runPromiseCallbackDemo() {
  function delayedDouble(n, callback) {
    setTimeout(() => {
      if (typeof n !== "number") {
        return callback(new Error("Not a number"));
      }
      callback(null, n * 2);
    }, 5);
  }

  function promisify(fn) {
    return (...args) =>
      new Promise((resolve, reject) => {
        fn(...args, (err, val) => (err ? reject(err) : resolve(val)));
      });
  }

  const doubleAsync = promisify(delayedDouble);

  return Promise.allSettled([doubleAsync(4), doubleAsync("x").catch((e) => e.message)]).then(
    (results) =>
      results.map((r, i) => ({
        call: i + 1,
        status: r.status,
        value: r.status === "fulfilled" ? r.value : r.reason,
      }))
  );
}