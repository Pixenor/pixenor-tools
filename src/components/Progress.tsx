export default function Progress({ label, pct }: { label: string; pct?: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm text-slate-600">
        <span>{label}…</span>
        {pct !== undefined && <span>{pct}%</span>}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full bg-gradient-to-r from-indigo-600 to-pink-500 transition-all ${pct === undefined ? "w-1/3 animate-pulse" : ""}`}
          style={pct !== undefined ? { width: `${pct}%` } : undefined}
        />
      </div>
    </div>
  );
}
