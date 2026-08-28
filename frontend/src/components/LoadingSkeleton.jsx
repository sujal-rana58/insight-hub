export default function LoadingSkeleton({ rows = 3, className = "" }) {
  return (
    <div className={`animate-pulse space-y-4 ${className}`}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="space-y-2">
          <div
            className="h-4 rounded bg-gray-800"
            style={{ width: `${60 + Math.random() * 35}%` }}
          />
          <div className="h-3 rounded bg-gray-800/60" style={{ width: `${40 + Math.random() * 50}%` }} />
          {i === 0 && <div className="h-3 rounded bg-gray-800/40" style={{ width: "90%" }} />}
        </div>
      ))}
    </div>
  );
}
