import { useState } from "react";
import Dropzone from "../components/Dropzone";
import Progress from "../components/Progress";
import BeforeAfter from "../components/BeforeAfter";
import { Card, ErrorText, Field, Segmented } from "../components/ui";
import { baseName, canvasBlob, downloadBlob, fileToImage, imageToCanvas } from "../lib/image";

// Swin2SR (Apache-2.0) via Transformers.js (Apache-2.0). Models download from Hugging Face once, then stay cached.
const MODELS = {
  photo: { id: "Xenova/swin2SR-realworld-sr-x4-64-bsrgan-psnr", scale: 4, label: "Photo (4×)" },
  sharp: { id: "Xenova/swin2SR-classical-sr-x2-64", scale: 2, label: "Sharp (2×)" },
} as const;
type ModelKey = keyof typeof MODELS;
const MAX_INPUT = 512; // keeps memory and time reasonable in a browser tab

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cache = new Map<string, Promise<any>>();

export default function Upscale() {
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState("");
  const [model, setModel] = useState<ModelKey>("sharp");
  const [status, setStatus] = useState<{ label: string; pct?: number } | null>(null);
  const [out, setOut] = useState<{ blob: Blob; url: string; w: number; h: number } | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const pick = (f: File[]) => {
    setFile(f[0]);
    setSrc(URL.createObjectURL(f[0]));
    setOut(null);
  };

  const run = async () => {
    if (!file) return;
    setError("");
    setOut(null);
    setStatus({ label: "Loading AI engine" });
    try {
      const { pipeline, RawImage } = await import("@huggingface/transformers");
      const m = MODELS[model];
      if (!cache.has(m.id)) {
        const files: Record<string, number> = {};
        const opts = {
          dtype: "fp32" as const,
          progress_callback: (p: { status: string; file?: string; progress?: number }) => {
            if (p.status === "progress" && p.file) {
              files[p.file] = p.progress ?? 0;
              const v = Object.values(files);
              setStatus({ label: "Downloading AI model (first time only)", pct: Math.round(v.reduce((a, b) => a + b, 0) / v.length) });
            }
          },
        };
        const hasGpu = "gpu" in navigator && (await (navigator as unknown as { gpu: { requestAdapter(): Promise<unknown> } }).gpu.requestAdapter().catch(() => null));
        cache.set(m.id, pipeline("image-to-image", m.id, { ...opts, device: hasGpu ? "webgpu" : "wasm" }).catch((e) => { cache.delete(m.id); throw e; }));
      }
      const up = await cache.get(m.id);
      const img = await fileToImage(file);
      const c = imageToCanvas(img, MAX_INPUT);
      setNote(Math.max(img.naturalWidth, img.naturalHeight) > MAX_INPUT ? `Large image: the AI works on a ${c.width}×${c.height} copy to keep your browser responsive.` : "");
      setStatus({ label: "Upscaling (can take up to a minute)" });
      const raw = await RawImage.fromCanvas(c);
      const res = await up(raw);
      const result = Array.isArray(res) ? res[0] : res;
      const outCanvas = result.toCanvas() as HTMLCanvasElement | OffscreenCanvas;
      let blob: Blob;
      if (outCanvas instanceof HTMLCanvasElement) blob = await canvasBlob(outCanvas);
      else blob = await outCanvas.convertToBlob({ type: "image/png" });
      setOut({ blob, url: URL.createObjectURL(blob), w: result.width, h: result.height });
    } catch (e) {
      console.error(e);
      setError("Upscaling failed. Your device may be low on memory: try a smaller image or the 2× model.");
    } finally {
      setStatus(null);
    }
  };

  if (!file) return <Dropzone onFiles={pick} title="Upload an image to upscale" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        {out ? <BeforeAfter before={src} after={out.url} /> : (
          <div className="checkerboard flex h-[420px] items-center justify-center overflow-hidden rounded-2xl ring-1 ring-slate-200">
            <img src={src} alt="" className="max-h-full max-w-full object-contain" />
          </div>
        )}
      </Card>
      <Card className="h-fit space-y-5">
        <Field label="AI model">
          <Segmented value={model} onChange={(v) => { setModel(v); setOut(null); }} options={(Object.keys(MODELS) as ModelKey[]).map((k) => ({ label: MODELS[k].label, value: k }))} />
        </Field>
        <p className="text-xs text-slate-500">Runs on your device with a free open-source model (Swin2SR). First use downloads the model.</p>
        {note && <p className="text-xs text-amber-700">{note}</p>}
        {status && <Progress label={status.label} pct={status.pct} />}
        <ErrorText>{error}</ErrorText>
        {out && <p className="text-sm text-emerald-700">Done: {out.w}×{out.h}px</p>}
        <button onClick={run} disabled={!!status} className="btn-primary w-full">{status ? "Working…" : "✨ Upscale"}</button>
        {out && <button onClick={() => downloadBlob(out.blob, `${baseName(file.name)}-upscaled.png`)} className="btn-secondary w-full">⬇ Download PNG</button>}
        <button onClick={() => { setFile(null); setOut(null); }} className="w-full text-sm text-slate-500 hover:text-slate-800">Choose another image</button>
      </Card>
    </div>
  );
}
