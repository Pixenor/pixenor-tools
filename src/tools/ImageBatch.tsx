import { useEffect, useState } from "react";
import Dropzone from "../components/Dropzone";
import { Card, Field, Segmented, inputCls } from "../components/ui";
import { baseName, downloadBlob, fileToImage, formatBytes, zipAndDownload } from "../lib/image";
import { encodeCanvas, EXT, type OutFormat } from "../lib/encode";

export type BatchMode = "compress" | "resize" | "convert";

type Item = { file: File; url: string; w: number; h: number; out?: { blob: Blob; url: string; w: number; h: number }; error?: string };

const FORMATS: { label: string; value: OutFormat | "same" }[] = [
  { label: "Same as input", value: "same" },
  { label: "JPG", value: "jpeg" },
  { label: "PNG", value: "png" },
  { label: "WEBP", value: "webp" },
  { label: "AVIF", value: "avif" },
];

function sameFormat(f: File): OutFormat {
  if (f.type === "image/png") return "png";
  if (f.type === "image/webp") return "webp";
  if (f.type === "image/avif") return "avif";
  return "jpeg";
}

export default function ImageBatch({ mode }: { mode: BatchMode }) {
  const [items, setItems] = useState<Item[]>([]);
  const [format, setFormat] = useState<OutFormat | "same">(mode === "convert" ? "webp" : mode === "compress" ? "same" : "same");
  const [quality, setQuality] = useState(mode === "compress" ? 70 : 90);
  const [resizeBy, setResizeBy] = useState<"percent" | "pixels">("percent");
  const [percent, setPercent] = useState(50);
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1080);
  const [keepRatio, setKeepRatio] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => items.forEach((i) => { URL.revokeObjectURL(i.url); if (i.out) URL.revokeObjectURL(i.out.url); }), []); // eslint-disable-line

  const add = async (files: File[]) => {
    const added: Item[] = [];
    for (const file of files) {
      try {
        const img = await fileToImage(file);
        added.push({ file, url: URL.createObjectURL(file), w: img.naturalWidth, h: img.naturalHeight });
      } catch {
        added.push({ file, url: "", w: 0, h: 0, error: "Can't read this image" });
      }
    }
    setItems((s) => [...s, ...added]);
  };

  const targetSize = (w: number, h: number) => {
    if (mode !== "resize") return [w, h];
    if (resizeBy === "percent") return [Math.max(1, Math.round((w * percent) / 100)), Math.max(1, Math.round((h * percent) / 100))];
    if (!keepRatio) return [width, height];
    const s = Math.min(width / w, height / h);
    return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))];
  };

  const run = async () => {
    setBusy(true);
    const next: Item[] = [];
    for (const it of items) {
      if (it.error && !it.w) { next.push(it); continue; }
      try {
        const img = await fileToImage(it.file);
        const [tw, th] = targetSize(it.w, it.h);
        const c = document.createElement("canvas");
        c.width = tw;
        c.height = th;
        const ctx = c.getContext("2d")!;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, tw, th);
        const fmt = format === "same" ? sameFormat(it.file) : format;
        const blob = await encodeCanvas(c, fmt, quality / 100);
        if (it.out) URL.revokeObjectURL(it.out.url);
        next.push({ ...it, error: undefined, out: { blob, url: URL.createObjectURL(blob), w: tw, h: th } });
      } catch (e) {
        console.error(e);
        next.push({ ...it, error: "Failed to process" });
      }
      setItems([...next, ...items.slice(next.length)]);
    }
    setBusy(false);
  };

  const outName = (it: Item) => {
    const fmt = format === "same" ? sameFormat(it.file) : format;
    return `${baseName(it.file.name)}-pixenor.${EXT[fmt]}`;
  };
  const done = items.filter((i) => i.out);
  const totalIn = done.reduce((a, i) => a + i.file.size, 0);
  const totalOut = done.reduce((a, i) => a + (i.out?.blob.size ?? 0), 0);

  if (!items.length) return <Dropzone multiple onFiles={add} title="Add images" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <div className="space-y-3">
          {items.map((it, idx) => (
            <div key={idx} className="flex items-center gap-3 rounded-2xl p-2 ring-1 ring-slate-100">
              <div className="checkerboard h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                {it.url && <img src={it.out?.url ?? it.url} alt="" className="h-full w-full object-contain" />}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-medium">{it.file.name}</p>
                <p className="text-slate-500">
                  {it.w}×{it.h} · {formatBytes(it.file.size)}
                  {it.out && (
                    <>
                      {" → "}
                      <span className="font-semibold text-slate-800">{it.out.w}×{it.out.h} · {formatBytes(it.out.blob.size)}</span>
                      <span className={`ml-2 font-semibold ${it.out.blob.size <= it.file.size ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                        {it.out.blob.size <= it.file.size ? "−" : "+"}
                        {Math.abs(Math.round((1 - it.out.blob.size / it.file.size) * 100))}%
                      </span>
                    </>
                  )}
                </p>
                {it.error && <p className="text-red-600 dark:text-red-400">{it.error}</p>}
              </div>
              {it.out && <button onClick={() => downloadBlob(it.out!.blob, outName(it))} className="btn-secondary">⬇</button>}
              <button onClick={() => setItems((s) => s.filter((_, i) => i !== idx))} className="px-2 text-slate-400 hover:text-red-600" title="Remove">✕</button>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <Dropzone multiple compact onFiles={add} title="Add more images" />
        </div>
      </Card>

      <Card className="h-fit space-y-5">
        {mode === "resize" && (
          <>
            <Field label="Resize by">
              <Segmented value={resizeBy} onChange={setResizeBy} options={[{ label: "Percent", value: "percent" }, { label: "Pixels", value: "pixels" }]} />
            </Field>
            {resizeBy === "percent" ? (
              <Field label={`Scale: ${percent}%`}>
                <input type="range" min={5} max={200} value={percent} onChange={(e) => setPercent(+e.target.value)} className="w-full accent-indigo-600" />
              </Field>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Width (px)"><input type="number" min={1} value={width} onChange={(e) => setWidth(Math.max(1, +e.target.value))} className={inputCls} /></Field>
                  <Field label="Height (px)"><input type="number" min={1} value={height} onChange={(e) => setHeight(Math.max(1, +e.target.value))} className={inputCls} /></Field>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={keepRatio} onChange={(e) => setKeepRatio(e.target.checked)} className="accent-indigo-600" />
                  Keep aspect ratio (fit inside)
                </label>
              </>
            )}
          </>
        )}
        <Field label="Output format">
          <select value={format} onChange={(e) => setFormat(e.target.value as OutFormat | "same")} className={inputCls}>
            {FORMATS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </Field>
        {format !== "png" && (
          <Field label={`Quality: ${quality}%`}>
            <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(+e.target.value)} className="w-full accent-indigo-600" />
            <span className="mt-1 block text-xs font-normal text-slate-500">Lower quality = smaller file. 60–80% looks the same for most photos.</span>
          </Field>
        )}
        <button onClick={run} disabled={busy} className="btn-primary w-full">
          {busy ? "Processing…" : mode === "compress" ? "Compress images" : mode === "resize" ? "Resize images" : "Convert images"}
        </button>
        {done.length > 0 && (
          <>
            <p className="text-center text-sm text-slate-600">
              {formatBytes(totalIn)} → <b>{formatBytes(totalOut)}</b>
            </p>
            <button
              onClick={() => (done.length === 1 ? downloadBlob(done[0].out!.blob, outName(done[0])) : zipAndDownload(done.map((i) => ({ name: outName(i), blob: i.out!.blob })), "pixenor-images.zip"))}
              className="btn-secondary w-full"
            >
              ⬇ Download {done.length > 1 ? `all (${done.length}) as ZIP` : ""}
            </button>
          </>
        )}
        <button onClick={() => setItems([])} className="w-full text-sm text-slate-500 hover:text-slate-800">Clear all</button>
      </Card>
    </div>
  );
}
