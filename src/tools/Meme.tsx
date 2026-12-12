import { useEffect, useRef, useState } from "react";
import Dropzone from "../components/Dropzone";
import { Card, Field, inputCls } from "../components/ui";
import { downloadBlob, fileToImage } from "../lib/image";
import { encodeCanvas } from "../lib/encode";

const FONT = "Impact, 'Anton', 'Arial Black', 'Helvetica Neue', sans-serif";

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const t = line ? `${line} ${word}` : word;
      if (ctx.measureText(t).width > maxW && line) {
        lines.push(line);
        line = word;
      } else line = t;
    }
    lines.push(line);
  }
  return lines;
}

export default function Meme() {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [top, setTop] = useState("When the background");
  const [bottom, setBottom] = useState("removes itself");
  const [size, setSize] = useState(10);
  const [color, setColor] = useState("#ffffff");
  const [stroke, setStroke] = useState("#000000");
  const [caps, setCaps] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !img) return;
    const maxSide = 1600;
    const s = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const fs = (Math.min(c.width, c.height) * size) / 100;
    ctx.font = `bold ${fs}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = "round";
    ctx.lineWidth = fs / 7;
    const pad = fs * 0.35;
    const draw = (text: string, atTop: boolean) => {
      if (!text.trim()) return;
      const lines = wrap(ctx, caps ? text.toUpperCase() : text, c.width * 0.92);
      const lh = fs * 1.08;
      lines.forEach((ln, i) => {
        const y = atTop ? pad + lh * (i + 1) - fs * 0.15 : c.height - pad - lh * (lines.length - 1 - i) - fs * 0.12;
        ctx.textBaseline = "alphabetic";
        ctx.strokeText(ln, c.width / 2, y);
        ctx.fillText(ln, c.width / 2, y);
      });
    };
    draw(top, true);
    draw(bottom, false);
  }, [img, top, bottom, size, color, stroke, caps]);

  if (!img) return <Dropzone onFiles={async (f) => setImg(await fileToImage(f[0]))} title="Upload a meme image" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card className="flex items-center justify-center bg-slate-100">
        <canvas ref={canvas} className="max-h-[70vh] max-w-full rounded-lg shadow" />
      </Card>
      <Card className="h-fit space-y-5">
        <Field label="Top text">
          <textarea rows={2} value={top} onChange={(e) => setTop(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Bottom text">
          <textarea rows={2} value={bottom} onChange={(e) => setBottom(e.target.value)} className={inputCls} />
        </Field>
        <Field label={`Text size: ${size}`}>
          <input type="range" min={4} max={20} value={size} onChange={(e) => setSize(+e.target.value)} className="w-full accent-indigo-600" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Text colour"><input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-full cursor-pointer rounded-xl" /></Field>
          <Field label="Outline"><input type="color" value={stroke} onChange={(e) => setStroke(e.target.value)} className="h-10 w-full cursor-pointer rounded-xl" /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={caps} onChange={(e) => setCaps(e.target.checked)} className="accent-indigo-600" /> ALL CAPS
        </label>
        <div className="flex gap-2">
          <button onClick={() => setImg(null)} className="btn-secondary flex-1">New image</button>
          <button onClick={async () => canvas.current && downloadBlob(await encodeCanvas(canvas.current, "jpeg", 0.92), "pixenor-meme.jpg")} className="btn-primary flex-1">⬇ Download</button>
        </div>
      </Card>
    </div>
  );
}
