import { useState, useEffect } from "react";
import {
  runClosureDemo,
  runHoistingDemo,
  runEventLoopDemo,
  runPromiseCallbackDemo,
} from "../utils/coreJsDemo";

export default function JsDemo() {
  const [activeTab, setActiveTab] = useState("closures");
  const [closureResults, setClosureResults] = useState([]);
  const [hoistingResults, setHoistingResults] = useState([]);
  const [eventLoopResults, setEventLoopResults] = useState([]);
  const [promiseResults, setPromiseResults] = useState([]);
  const [running, setRunning] = useState(false);

  const runAllDemos = async () => {
    setRunning(true);
    setClosureResults(runClosureDemo());
    setHoistingResults(runHoistingDemo());
    const el = await runEventLoopDemo();
    setEventLoopResults(el);
    const pr = await runPromiseCallbackDemo();
    setPromiseResults(pr);
    setRunning(false);
  };

  useEffect(() => {
    runAllDemos();
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">JavaScript Internals Visualizer</h1>
          <p className="mt-2 text-gray-400">
            Interactive demonstrations of Closures, Hoisting, Event Loop Queue Timing, and Promises vs Callbacks
          </p>
        </div>
        <button onClick={runAllDemos} disabled={running} className="btn-primary">
          {running ? "Executing..." : "Re-run Execution Trace"}
        </button>
      </div>

      <div className="mb-6 flex border-b border-gray-800">
        {[
          { id: "closures", label: "1. Closures & Scope" },
          { id: "eventloop", label: "2. Event Loop Queue" },
          { id: "hoisting", label: "3. Hoisting & TDZ" },
          { id: "promises", label: "4. Promises vs Callbacks" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "border-brand-500 text-brand-400"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "closures" && (
        <div className="space-y-6">
          <div className="card">
            <h2 className="text-lg font-semibold text-white">Token Bucket Rate Limiter (Encapsulated Closure)</h2>
            <p className="mt-1 text-sm text-gray-400">
              Demonstrates state preservation across function calls without exposing inner variables to global scope.
            </p>
            <div className="mt-4 overflow-hidden rounded-lg border border-gray-800 bg-gray-950 p-4">
              <pre className="font-mono text-xs text-brand-300">
{`function createTokenBucket(limit, refillRate) {
  let tokens = limit; // Encapsulated in lexical scope
  let lastRefill = Date.now();

  return {
    consume() {
      const now = Date.now();
      tokens = Math.min(limit, tokens + Math.floor((now - lastRefill) / 1000) * refillRate);
      lastRefill = now;
      if (tokens > 0) { tokens--; return true; }
      return false;
    }
  };
}`}
              </pre>
            </div>
          </div>

          <div className="card">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-300">Execution Trace</h3>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {closureResults.map((res) => (
                <div
                  key={res.attempt}
                  className={`rounded-lg border p-4 text-center ${
                    res.allowed
                      ? "border-green-500/30 bg-green-500/10 text-green-300"
                      : "border-red-500/30 bg-red-500/10 text-red-300"
                  }`}
                >
                  <p className="text-xs text-gray-400">Attempt #{res.attempt}</p>
                  <p className="mt-2 text-xl font-bold">{res.allowed ? "ALLOWED" : "BLOCKED"}</p>
                  <p className="mt-1 text-xs opacity-75">Tokens left: {res.remaining}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "eventloop" && (
        <div className="space-y-6">
          <div className="card">
            <h2 className="text-lg font-semibold text-white">Event Loop Queue Resolution Order</h2>
            <p className="mt-1 text-sm text-gray-400">
              Synchronous Execution &rarr; Microtask Queue (Promises / queueMicrotask) &rarr; Macrotask Queue (setTimeout / I/O).
            </p>
          </div>

          <div className="card">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-300">Execution Sequence Trace</h3>
            <div className="space-y-3">
              {eventLoopResults.map((step, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between rounded-lg border border-gray-800 bg-gray-950 p-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600/30 text-xs font-bold text-brand-300">
                      {index + 1}
                    </span>
                    <span className="font-mono text-sm text-gray-200">{step}</span>
                  </div>
                  <span
                    className={`badge ${
                      step.includes("sync")
                        ? "bg-purple-500/20 text-purple-300"
                        : step.includes("microtask")
                        ? "bg-blue-500/20 text-blue-300"
                        : "bg-yellow-500/20 text-yellow-300"
                    }`}
                  >
                    {step.includes("sync") ? "Synchronous" : step.includes("microtask") ? "Microtask" : "Macrotask"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "hoisting" && (
        <div className="space-y-6">
          <div className="card">
            <h2 className="text-lg font-semibold text-white">Hoisting & Temporal Dead Zone (TDZ)</h2>
            <p className="mt-1 text-sm text-gray-400">
              Comparing execution behavior of `var` (undefined before declaration) vs `let`/`const` (TDZ ReferenceError).
            </p>
          </div>

          <div className="card">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-300">Variable Hoisting Comparison</h3>
            <div className="space-y-4">
              {hoistingResults.map((res, i) => (
                <div key={i} className="rounded-lg border border-gray-800 bg-gray-950 p-4">
                  <p className="font-medium text-brand-400">{res.description}</p>
                  <pre className="mt-2 font-mono text-xs text-gray-300">
                    {JSON.stringify(res, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "promises" && (
        <div className="space-y-6">
          <div className="card">
            <h2 className="text-lg font-semibold text-white">Promisification: Callbacks vs Promises</h2>
            <p className="mt-1 text-sm text-gray-400">
              Converting error-first callback pattern `(err, result) &rArr; &#123;&#125;` into clean `Promise` resolving async/await.
            </p>
          </div>

          <div className="card">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-300">Promise.allSettled Results</h3>
            <div className="space-y-3">
              {promiseResults.map((res) => (
                <div
                  key={res.call}
                  className="flex items-center justify-between rounded-lg border border-gray-800 bg-gray-950 p-4"
                >
                  <div>
                    <p className="text-xs text-gray-400">Call #{res.call}</p>
                    <p className="font-mono text-sm text-gray-200">
                      Result: {typeof res.value === "object" ? JSON.stringify(res.value) : res.value}
                    </p>
                  </div>
                  <span
                    className={`badge ${
                      res.status === "fulfilled"
                        ? "bg-green-500/20 text-green-300"
                        : "bg-red-500/20 text-red-300"
                    }`}
                  >
                    {res.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
