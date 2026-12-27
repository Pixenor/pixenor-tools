import { useEffect, useRef, useState } from "react";
import Dropzone from "../components/Dropzone";
import { Card, Field, Segmented } from "../components/ui";
import { downloadBlob, fileToImage } from "../lib/image";
import { encodeCanvas } from "../lib/encode";

type Rect = [number, number, number, number]; // x, y, w, h as fractions
type Layout = { id: string; n: number; cells: Rect[] };

const g = (cols: number, rows: number): Rect[] =>
  Array.from({ length: cols * rows }, (_, i) => [(i % cols) / cols, Math.floor(i / cols) / rows, 1 / cols, 1 / rows]);

const LAYOUTS: Layout[] = [
  { id: "2h", n: 2, cells: g(2, 1) },
  { id: "2v", n: 2, cells: g(1, 2) },
  { id: "3h", n: 3, cells: g(3, 1) },
  { id: "3a", n: 3, cells: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] },
  { id: "3b", n: 3, cells: [[0, 0, 1, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] },
  { id: "4", n: 4, cells: g(2, 2) },
  { id: "4a", n: 4, cells: [[0, 0, 1, 0.6], [0, 0.6, 1 / 3, 0.4], [1 / 3, 0.6, 1 / 3, 0.4], [2 / 3, 0.6, 1 / 3, 0.4]] },
  { id: "5", n: 5, cells: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 1 / 3, 0.5], [1 / 3, 0.5, 1 / 3, 0.5], [2 / 3, 0.5, 1 / 3, 0.5]] },
  { id: "6", n: 6, cells: g(3, 2) },
  { id: "9", n: 9, cells: g(3, 3) },
];

const SIZES = [
  { label: "1:1", value: "1:1", w: 2000, h: 2000 },
  { label: "4:5", value: "4:5", w: 1600, h: 2000 },
  { label: "9:16", value: "9:16", w: 1125, h: 2000 },
  { label: "16:9", value: "16:9", w: 2000, h: 1125 },
  { label: "3:2", value: "3:2", w: 2000, h: 1333 },
];

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

export default function Collage() {
  const [images, setImages] = useState<HTMLImageElement[]>([]);
  const [layout, setLayout] = useState(LAYOUTS[5]);
  const [size, setSize] = useState("1:1");
  const [gap, setGap] = useState(16);
  const [radius, setRadius] = useState(12);
  const [bg, setBg] = useState("#ffffff");
  const canvas = useRef<HTMLCanvasElement>(null);

  const add = async (files: File[]) => {
    const imgs = await Promise.all(files.map(fileToImage));
    setImages((s) => {
      const all = [...s, ...imgs];
      const fit = LAYOUTS.find((l) => l.n === Math.min(all.length, 9));
      if (fit && s.length === 0) setLayout(fit);
      return all;
    });
  };

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const s = SIZES.find((x) => x.value === size)!;
    c.width = s.w;
    c.height = s.h;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
    const k = c.width / 1000; // scale gap/radius with output size
    const gp = gap * k;
    layout.cells.forEach(([fx, fy, fw, fh], i) => {
      const e = (v: number) => (v < 0.001 || v > 0.999 ? gp : gp / 2);
      const x = fx * c.width + e(fx);
      const y = fy * c.height + e(fy);
      const w = (fx + fw) * c.width - e(fx + fw) - x;
      const h = (fy + fh) * c.height - e(fy + fh) - y;
      ctx.save();
      roundRect(ctx, x, y, w, h, radius * k);
      ctx.clip();
      const img = images[i];
      if (img) {
        const s2 = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const dw = img.naturalWidth * s2;
        const dh = img.naturalHeight * s2;
        ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = "#94a3b8";
        ctx.font = `${40 * k}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("+", x + w / 2, y + h / 2);
      }
      ctx.restore();
    });
  }, [images, layout, size, gap, radius, bg]);

  const download = async () => {
    if (canvas.current) downloadBlob(await encodeCanvas(canvas.current, "jpeg", 0.92), "pixenor-collage.jpg");
  };

  if (!images.length) return <Dropzone multiple onFiles={add} title="Add photos for your collage" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card className="flex items-center justify-center bg-slate-100">
        <canvas ref={canvas} className="max-h-[70vh] max-w-full rounded-lg shadow" />
      </Card>
      <Card className="h-fit space-y-5">
        <Field label={`Layout (${images.length} photo${images.length > 1 ? "s" : ""})`}>
          <div className="grid grid-cols-5 gap-2">
            {LAYOUTS.map((l) => (
              <button key={l.id} onClick={() => setLayout(l)} title={`${l.n} photos`} className={`relative aspect-square rounded-lg bg-surface p-1 ring-2 ${layout.id === l.id ? "ring-indigo-600" : "ring-slate-200"}`}>
                {l.cells.map(([x, y, w, h], i) => (
                  <span key={i} className="absolute rounded-sm bg-slate-300" style={{ left: `calc(${x * 100}% + 3px)`, top: `calc(${y * 100}% + 3px)`, width: `calc(${w * 100}% - 4px)`, height: `calc(${h * 100}% - 4px)` }} />
                ))}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Size">
          <Segmented value={size} onChange={setSize} options={SIZES.map((s) => ({ label: s.label, value: s.value }))} />
        </Field>
        <Field label={`Spacing: ${gap}`}>
          <input type="range" min={0} max={60} value={gap} onChange={(e) => setGap(+e.target.value)} className="w-full accent-indigo-600" />
        </Field>
        <Field label={`Corner radius: ${radius}`}>
          <input type="range" min={0} max={80} value={radius} onChange={(e) => setRadius(+e.target.value)} className="w-full accent-indigo-600" />
        </Field>
        <Field label="Background">
          <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-10 w-full cursor-pointer rounded-xl" />
        </Field>
        <div className="flex gap-2">
          <button onClick={() => setImages((s) => [...s].sort(() => Math.random() - 0.5))} className="btn-secondary flex-1">🔀 Shuffle</button>
          <button onClick={() => setImages([])} className="btn-secondary flex-1">Start over</button>
        </div>
        <Dropzone multiple compact onFiles={add} title="Add more photos" />
        <button onClick={download} className="btn-primary w-full">⬇ Download collage</button>
      </Card>
    </div>
  );
}
