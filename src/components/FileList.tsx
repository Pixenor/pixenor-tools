import type { ReactNode } from "react";

export default function FileList<T>({ items, render, onChange }: { items: T[]; render: (t: T, i: number) => ReactNode; onChange: (t: T[]) => void }) {
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
  };
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl p-2 ring-1 ring-slate-100">
          <span className="w-6 text-center text-sm font-semibold text-slate-400">{i + 1}</span>
          <div className="min-w-0 flex-1">{render(it, i)}</div>
          <button onClick={() => move(i, -1)} disabled={i === 0} className="px-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30" title="Move up">▲</button>
          <button onClick={() => move(i, 1)} disabled={i === items.length - 1} className="px-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30" title="Move down">▼</button>
          <button onClick={() => onChange(items.filter((_, k) => k !== i))} className="px-1.5 text-slate-400 hover:text-red-600" title="Remove">✕</button>
        </div>
      ))}
    </div>
  );
}
