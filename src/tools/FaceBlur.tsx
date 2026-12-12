import { useEffect, useRef, useState } from "react";
import Dropzone from "../components/Dropzone";
import Progress from "../components/Progress";
import { Card, ErrorText, Field, Segmented } from "../components/ui";
import { baseName, downloadBlob, fileToImage, imageToCanvas } from "../lib/image";
import { encodeCanvas } from "../lib/encode";

// MediaPipe Face Detector (Apache-2.0), BlazeFace short-range model.
const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

type Box = { x: number; y: number; w: number; h: number; on: boolean };
type Style = "blur" | "pixelate" | "solid";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let detectorPromise: Promise<any> | null = null;
async function getDetector() {
  detectorPromise ??= (async () => {
    const { FilesetResolver, FaceDetector } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM);
    return FaceDetector.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL },
      runningMode: "IMAGE",
      minDetectionConfidence: 0.45,
    });
  })().catch((e) => { detectorPromise = null; throw e; });
  return detectorPromise;
}

const iou = (a: Box, b: Box) => {
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  return inter / Math.min(a.w * a.h, b.w * b.h);
};

/** Detect on the whole image plus overlapping tiles so small faces in group photos are found too. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function detectAll(det: any, src: HTMLCanvasElement): Box[] {
  const found: (Box & { score: number })[] = [];
  const run = (sx: number, sy: number, sw: number, sh: number) => {
    const t = document.createElement("canvas");
    t.width = sw;
    t.height = sh;
    t.getContext("2d")!.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
    for (const d of det.detect(t).detections) {
      const b = d.boundingBox;
      if (b) found.push({ x: sx + b.originX, y: sy + b.originY, w: b.width, h: b.height, on: true, score: d.categories?.[0]?.score ?? 0.5 });
    }
  };
  run(0, 0, src.width, src.height);
  const n = Math.max(src.width, src.height) > 900 ? 3 : 2;
  const tw = Math.ceil((src.width / n) * 1.4), th = Math.ceil((src.height / n) * 1.4);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const sx = Math.min(src.width - tw, Math.max(0, Math.round((src.width / n) * i - tw * 0.15)));
      const sy = Math.min(src.height - th, Math.max(0, Math.round((src.height / n) * j - th * 0.15)));
      run(Math.max(0, sx), Math.max(0, sy), Math.min(tw, src.width), Math.min(th, src.height));
    }
  found.sort((a, b) => b.score - a.score);
  const keep: Box[] = [];
  for (const f of found) if (!keep.some((k) => iou(k, f) > 0.4)) keep.push({ x: f.x, y: f.y, w: f.w, h: f.h, on: true });
  return keep;
}

function applyRegions(src: HTMLCanvasElement, boxes: Box[], style: Style, strength: number) {
  const out = document.createElement("canvas");
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(src, 0, 0);
  for (const b of boxes.filter((b) => b.on)) {
    // pad the box a little so hair and chin are covered
    const px = b.w * 0.15, py = b.h * 0.2;
    const x = Math.max(0, b.x - px), y = Math.max(0, b.y - py);
    const w = Math.min(src.width - x, b.w + px * 2), h = Math.min(src.height - y, b.h + py * 2);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.clip();
    if (style === "solid") {
      ctx.fillStyle = "#111";
      ctx.fillRect(x, y, w, h);
    } else if (style === "pixelate") {
      const cells = Math.max(3, Math.round(16 - strength / 8));
      const t = document.createElement("canvas");
      t.width = cells;
      t.height = Math.max(3, Math.round((cells * h) / w));
      t.getContext("2d")!.drawImage(src, x, y, w, h, 0, 0, t.width, t.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(t, 0, 0, t.width, t.height, x, y, w, h);
    } else {
      const r = Math.max(4, (Math.max(w, h) * strength) / 400);
      ctx.filter = `blur(${r}px)`;
      // draw a larger area so the blur edges aren't transparent
      ctx.drawImage(src, x - r * 2, y - r * 2, w + r * 4, h + r * 4, x - r * 2, y - r * 2, w + r * 4, h + r * 4);
      ctx.filter = "none";
    }
    ctx.restore();
  }
  return out;
}

export default function FaceBlur() {
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState<HTMLCanvasElement | null>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [style, setStyle] = useState<Style>("blur");
  const [strength, setStrength] = useState(60);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState<{ x0: number; y0: number; x: number; y: number } | null>(null);
  const view = useRef<HTMLCanvasElement>(null);

  const load = async (f: File[]) => {
    setFile(f[0]);
    setError("");
    const c = imageToCanvas(await fileToImage(f[0]), 2400);
    setSrc(c);
    setBoxes([]);
    setStatus("Finding faces");
    try {
      const det = await getDetector();
      const found = detectAll(det, c);
      setBoxes(found);
      if (!found.length) setError("No faces found automatically. Drag on the image to blur areas by hand.");
    } catch (e) {
      console.error(e);
      setError("Face detection could not load. You can still drag on the image to blur areas by hand.");
    } finally {
      setStatus(null);
    }
  };

  useEffect(() => {
    const v = view.current;
    if (!v || !src) return;
    const out = applyRegions(src, boxes, style, strength);
    v.width = out.width;
    v.height = out.height;
    v.getContext("2d")!.drawImage(out, 0, 0);
  }, [src, boxes, style, strength]);

  const toImg = (e: React.PointerEvent) => {
    const r = view.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * src!.width, y: ((e.clientY - r.top) / r.height) * src!.height };
  };

  const download = async () => {
    if (!src || !file) return;
    const out = applyRegions(src, boxes, style, strength);
    downloadBlob(await encodeCanvas(out, "jpeg", 0.92), `${baseName(file.name)}-blurred.jpg`);
  };

  if (!src) return <Dropzone onFiles={load} title="Upload a photo with faces" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <div className="relative mx-auto w-fit touch-none select-none">
          <canvas
            ref={view}
            className="block max-h-[70vh] max-w-full cursor-crosshair rounded-xl"
            onPointerDown={(e) => { const p = toImg(e); setDrag({ x0: p.x, y0: p.y, ...p }); (e.target as Element).setPointerCapture(e.pointerId); }}
            onPointerMove={(e) => drag && setDrag({ ...drag, ...toImg(e) })}
            onPointerUp={() => {
              if (drag) {
                const b = { x: Math.min(drag.x0, drag.x), y: Math.min(drag.y0, drag.y), w: Math.abs(drag.x - drag.x0), h: Math.abs(drag.y - drag.y0), on: true };
                if (b.w > 8 && b.h > 8) setBoxes((s) => [...s, b]);
              }
              setDrag(null);
            }}
          />
          <svg viewBox={`0 0 ${src.width} ${src.height}`} className="pointer-events-none absolute inset-0 h-full w-full">
            {boxes.map((b, i) => (
              <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={8} fill="transparent" stroke={b.on ? "#6366f1" : "#f43f5e"} strokeDasharray={b.on ? "" : "8 6"} strokeWidth={Math.max(2, src.width / 400)}
                className="pointer-events-auto cursor-pointer" onClick={() => setBoxes((s) => s.map((x, k) => (k === i ? { ...x, on: !x.on } : x)))} />
            ))}
            {drag && <rect x={Math.min(drag.x0, drag.x)} y={Math.min(drag.y0, drag.y)} width={Math.abs(drag.x - drag.x0)} height={Math.abs(drag.y - drag.y0)} fill="rgba(99,102,241,.2)" stroke="#6366f1" strokeWidth={2} />}
          </svg>
        </div>
        <p className="mt-3 text-center text-xs text-slate-500">Click a box to turn blur off/on. Drag on the image to add your own area.</p>
      </Card>
      <Card className="h-fit space-y-5">
        {status && <Progress label={status} />}
        <p className="text-sm">{boxes.length} area{boxes.length === 1 ? "" : "s"} · {boxes.filter((b) => b.on).length} blurred</p>
        <Field label="Style">
          <Segmented value={style} onChange={setStyle} options={[{ label: "Blur", value: "blur" }, { label: "Pixelate", value: "pixelate" }, { label: "Solid", value: "solid" }]} />
        </Field>
        {style !== "solid" && (
          <Field label={`Strength: ${strength}`}>
            <input type="range" min={10} max={100} value={strength} onChange={(e) => setStrength(+e.target.value)} className="w-full accent-indigo-600" />
          </Field>
        )}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <button onClick={() => setBoxes([])} className="btn-secondary flex-1">Clear areas</button>
          <button onClick={() => { setSrc(null); setFile(null); }} className="btn-secondary flex-1">New photo</button>
        </div>
        <button onClick={download} className="btn-primary w-full">⬇ Download</button>
      </Card>
    </div>
  );
}
