import { useState } from "react";
import { removeBackground } from "../lib/removeBg";

export default function BgRemoveTool({ src, onDone }: { src: string; onDone: (b: Blob) => void }) {
  const [status, setStatus] = useState<{ label: string; pct: number } | null>(null);
  const [error, setError] = useState("");

  const run = async () => {
    setError("");
    setStatus({ label: "Starting", pct: 0 });
    try {
      const blob = await removeBackground(src, (label, pct) => setStatus({ label, pct }));
      onDone(blob);
    } catch (e) {
      console.error(e);
      setError("Background removal failed. Check your connection and try again.");
    } finally {
      setStatus(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="checkerboard flex h-[420px] items-center justify-center overflow-hidden rounded-2xl ring-1 ring-slate-200">
        <img src={src} alt="Current" className="max-h-full max-w-full object-contain" />
      </div>
      <p className="text-sm text-slate-600">
        AI removes the background right in your browser. Your photo never leaves your device.
      </p>
      {status && (
        <div>
          <div className="mb-1 flex justify-between text-sm text-slate-600">
            <span>{status.label}…</span>
            <span>{status.pct}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full bg-gradient-to-r from-indigo-600 to-pink-500 transition-all" style={{ width: `${status.pct}%` }} />
          </div>
        </div>
      )}
      {error && <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
      <button onClick={run} disabled={!!status} className="btn-primary">
        {status ? "Working…" : "✨ Remove background"}
      </button>
    </div>
  );
}
