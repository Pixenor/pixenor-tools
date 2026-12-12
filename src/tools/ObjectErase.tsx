import { useEffect, useRef, useState } from "react";
import Dropzone from "../components/Dropzone";
import Progress from "../components/Progress";
import { Card, ErrorText, Field } from "../components/ui";
import { baseName, canvasBlob, downloadBlob, fetchCached, fileToImage, imageToCanvas } from "../lib/image";

// MI-GAN inpainting model (MIT licence, Picsart AI Research) run with ONNX Runtime Web (MIT).
const MODEL_URL = "https://huggingface.co/andraniksargsyan/migan/resolve/main/migan_pipeline_v2.onnx";
const ORT_VERSION = "1.31.1";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let sessionPromise: Promise<{ ort: any; session: any }> | null = null;
function getSession(onProgress: (p: number) => void) {
  sessionPromise ??= (async () => {
    const ort = await import("onnxruntime-web");
    ort.env.wasm.wasmPaths = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
    const model = await fetchCached(MODEL_URL, onProgress);
    const session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
    return { ort, session };
  })().catch((e) => { sessionPromise = null; throw e; });
  return sessionPromise;
}

async function inpaint(image: HTMLCanvasElement, mask: HTMLCanvasElement, onProgress: (p: number) => void) {
  const { ort, session } = await getSession(onProgress);
  const W = image.width, H = image.height, N = W * H;
  const px = image.getContext("2d")!.getImageData(0, 0, W, H).data;
  const mk = mask.getContext("2d")!.getImageData(0, 0, W, H).data;
  const img = new Uint8Array(3 * N);
  const msk = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    img[i] = px[i * 4];
    img[N + i] = px[i * 4 + 1];
    img[2 * N + i] = px[i * 4 + 2];
    msk[i] = mk[i * 4 + 3] > 0 ? 0 : 255; // 0 = area to erase, 255 = keep
  }
  const feeds = {
    [session.inputNames[0]]: new ort.Tensor("uint8", img, [1, 3, H, W]),
    [session.inputNames[1]]: new ort.Tensor("uint8", msk, [1, 1, H, W]),
  };
  const result = await session.run(feeds);
  const out = result[session.outputNames[0]].data as Uint8Array;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const data = ctx.createImageData(W, H);
  for (let i = 0; i < N; i++) {
    data.data[i * 4] = out[i];
    data.data[i * 4 + 1] = out[N + i];
    data.data[i * 4 + 2] = out[2 * N + i];
    data.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

export default function ObjectErase() {
  const [file, setFile] = useState<File | null>(null);
  const [history, setHistory] = useState<HTMLCanvasElement[]>([]);
  const [brush, setBrush] = useState(40);
  const [status, setStatus] = useState<{ label: string; pct?: number } | null>(null);
  const [error, setError] = useState("");
  const [hasMask, setHasMask] = useState(false);
  const view = useRef<HTMLCanvasElement>(null);
  const mask = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{ x: number; y: number } | null>(null);
  const current = history[history.length - 1];

  const load = async (f: File[]) => {
    setFile(f[0]);
    setHistory([imageToCanvas(await fileToImage(f[0]), 2048)]);
  };

  useEffect(() => {
    if (!current || !view.current || !mask.current) return;
    for (const c of [view.current, mask.current]) {
      c.width = current.width;
      c.height = current.height;
    }
    view.current.getContext("2d")!.drawImage(current, 0, 0);
    setHasMask(false);
  }, [current]);

  const pos = (e: React.PointerEvent) => {
    const r = mask.current!.getBoundingClientRect();
    const k = mask.current!.width / r.width;
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, k };
  };
  const paint = (e: React.PointerEvent) => {
    const p = pos(e);
    const ctx = mask.current!.getContext("2d")!;
    ctx.strokeStyle = "rgba(236,72,153,0.55)";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = brush * p.k;
    ctx.beginPath();
    const from = drawing.current ?? p;
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    drawing.current = p;
    setHasMask(true);
  };

  const erase = async () => {
    if (!current || !mask.current) return;
    setError("");
    setStatus({ label: "Downloading AI model (first time only)", pct: 0 });
    try {
      const out = await inpaint(current, mask.current, (pct) => setStatus({ label: pct < 100 ? "Downloading AI model (first time only)" : "Erasing", pct: pct < 100 ? pct : undefined }));
      setHistory((h) => [...h, out]);
    } catch (e) {
      console.error(e);
      setError("Erase failed. Check your connection, or try a smaller image.");
    } finally {
      setStatus(null);
    }
  };

  if (!current) return <Dropzone onFiles={load} title="Upload a photo to clean up" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <div className="relative mx-auto w-fit touch-none select-none">
          <canvas ref={view} className="block max-h-[70vh] max-w-full rounded-xl" />
          <canvas
            ref={mask}
            className="absolute inset-0 h-full w-full cursor-crosshair rounded-xl"
            onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); drawing.current = null; paint(e); }}
            onPointerMove={(e) => e.buttons === 1 && paint(e)}
            onPointerUp={() => (drawing.current = null)}
          />
        </div>
        <p className="mt-3 text-center text-xs text-slate-500">Paint over the object, person or text you want gone, then press Erase.</p>
      </Card>
      <Card className="h-fit space-y-5">
        <Field label={`Brush size: ${brush}`}>
          <input type="range" min={8} max={120} value={brush} onChange={(e) => setBrush(+e.target.value)} className="w-full accent-indigo-600" />
        </Field>
        <p className="text-xs text-slate-500">Uses the free open-source MI-GAN model (MIT licence) on your device. First use downloads about 28 MB.</p>
        {status && <Progress label={status.label} pct={status.pct} />}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <button onClick={() => { mask.current!.getContext("2d")!.clearRect(0, 0, mask.current!.width, mask.current!.height); setHasMask(false); }} disabled={!hasMask} className="btn-secondary flex-1">Clear brush</button>
          <button onClick={() => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h))} disabled={history.length < 2} className="btn-secondary flex-1">↶ Undo</button>
        </div>
        <button onClick={erase} disabled={!hasMask || !!status} className="btn-primary w-full">{status ? "Working…" : "🧽 Erase"}</button>
        <button onClick={async () => file && downloadBlob(await canvasBlob(current), `${baseName(file.name)}-erased.png`)} className="btn-secondary w-full">⬇ Download PNG</button>
        <button onClick={() => { setHistory([]); setFile(null); }} className="w-full text-sm text-slate-500 hover:text-slate-800">New photo</button>
      </Card>
    </div>
  );
}
