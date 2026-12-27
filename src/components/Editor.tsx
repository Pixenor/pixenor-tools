import { useEffect, useState } from "react";
import CropTool from "./CropTool";
import BgRemoveTool from "./BgRemoveTool";
import DrawTool from "./DrawTool";
import { baseName, downloadBlob, exportWithBackground } from "../lib/image";

type Tab = "crop" | "bg" | "draw";
const SWATCHES = [null, "#ffffff", "#000000", "#f1f5f9", "#fde68a", "#bfdbfe", "#fbcfe8", "#bbf7d0"];

export default function Editor({ file, initialTab, onClose }: { file: File; initialTab: "crop" | "bg"; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [history, setHistory] = useState<string[]>([]);
  const [bg, setBg] = useState<string | null>(null);
  const [format, setFormat] = useState<"png" | "jpeg" | "webp">("png");

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setHistory([url]);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const current = history[history.length - 1];
  if (!current) return null;

  const push = (b: Blob) => setHistory((h) => [...h, URL.createObjectURL(b)]);
  const undo = () => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));

  const download = async () => {
    const blob = await exportWithBackground(current, bg, format);
    downloadBlob(blob, `${baseName(file.name)}-pixenor.${format === "jpeg" ? "jpg" : format}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="rounded-3xl bg-surface p-5 shadow-sm ring-1 ring-slate-200">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(["crop", "bg", "draw"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === t ? "bg-slate-900 text-surface" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {t === "crop" ? "✂ Crop" : t === "bg" ? "🪄 Remove BG" : "✏️ Draw & text"}
            </button>
          ))}
          <button onClick={undo} disabled={history.length < 2} className="btn-secondary ml-auto">↶ Undo</button>
          <button onClick={onClose} className="btn-secondary">New image</button>
        </div>
        {tab === "crop" ? (
          <CropTool key={current} src={current} onDone={push} />
        ) : tab === "bg" ? (
          <BgRemoveTool key={current} src={current} onDone={push} />
        ) : (
          <DrawTool key={current} src={current} onDone={push} />
        )}
      </div>

      <aside className="space-y-5 rounded-3xl bg-surface p-5 shadow-sm ring-1 ring-slate-200">
        <div>
          <h3 className="mb-2 text-sm font-semibold">Preview</h3>
          <div className="checkerboard flex aspect-square items-center justify-center overflow-hidden rounded-xl ring-1 ring-slate-200" style={bg ? { background: bg } : undefined}>
            <img src={current} alt="Result" className="max-h-full max-w-full object-contain" />
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">Background</h3>
          <div className="flex flex-wrap gap-2">
            {SWATCHES.map((c) => (
              <button
                key={c ?? "none"}
                onClick={() => setBg(c)}
                title={c ?? "Transparent"}
                className={`h-8 w-8 rounded-lg ring-2 ${bg === c ? "ring-indigo-600" : "ring-slate-200"} ${c ? "" : "checkerboard"}`}
                style={c ? { background: c } : undefined}
              />
            ))}
            <input type="color" value={bg ?? "#ffffff"} onChange={(e) => setBg(e.target.value)} className="h-8 w-8 cursor-pointer rounded-lg" title="Custom colour" />
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">Format</h3>
          <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className="w-full rounded-xl border-slate-200 bg-slate-50 px-3 py-2 text-sm ring-1 ring-slate-200">
            <option value="png">PNG (keeps transparency)</option>
            <option value="webp">WEBP (small, transparent)</option>
            <option value="jpeg">JPG (white background)</option>
          </select>
        </div>
        <button onClick={download} className="btn-primary w-full">⬇ Download</button>
      </aside>
    </div>
  );
}
