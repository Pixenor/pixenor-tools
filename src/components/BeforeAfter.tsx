import { useState } from "react";

export default function BeforeAfter({ before, after }: { before: string; after: string }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="checkerboard relative overflow-hidden rounded-2xl ring-1 ring-slate-200 select-none">
      <img src={after} alt="After" className="block max-h-[65vh] w-full object-contain" />
      <img src={before} alt="Before" className="absolute inset-0 h-full w-full object-contain" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)`, imageRendering: "pixelated" }} />
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${pos}%` }} />
      <span className="absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">Before</span>
      <span className="absolute right-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">After</span>
      <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(+e.target.value)} aria-label="Compare" className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
    </div>
  );
}
