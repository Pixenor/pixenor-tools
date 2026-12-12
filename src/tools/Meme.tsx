import { useMemo, useState } from "react";
import Dropzone from "../components/Dropzone";
import AnnotateStage from "../components/AnnotateStage";
import AnnotateToolbar from "../components/AnnotateToolbar";
import { Card, Field, Segmented, inputCls } from "../components/ui";
import { downloadBlob, fileToImage } from "../lib/image";
import { encodeCanvas } from "../lib/encode";
import { flatten, unitFor, type AnnoTool, type Shape } from "../lib/annotate";

const FONT = "Impact, 'Anton', 'Arial Black', 'Helvetica Neue', sans-serif";
const CAPTION_FONT = "Inter, 'Segoe UI', Arial, sans-serif";
type Style = "classic" | "caption";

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
  const [style, setStyle] = useState<Style>("classic");
  const [top, setTop] = useState("When the background");
  const [bottom, setBottom] = useState("removes itself");
  const [size, setSize] = useState(10);
  const [color, setColor] = useState("#ffffff");
  const [stroke, setStroke] = useState("#000000");
  const [caps, setCaps] = useState(true);
  const [bg, setBg] = useState("#ffffff");
  const [pad, setPad] = useState(0);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [tool, setTool] = useState<AnnoTool>("arrow");
  const [penColor, setPenColor] = useState("#ef4444");
  const [penSize, setPenSize] = useState(4);

  const base = useMemo(() => {
    if (!img) return null;
    const maxSide = 1600;
    const s = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const iw = Math.round(img.naturalWidth * s);
    const ih = Math.round(img.naturalHeight * s);
    const fs = (Math.min(iw, ih) * size) / 100;
    const p = Math.round((Math.min(iw, ih) * pad) / 100);
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d")!;
    const tidy = (t: string) => (caps ? t.toUpperCase() : t);

    if (style === "caption") {
      // Modern meme: text in coloured bars above and below the picture
      const cfs = fs * 0.8;
      ctx.font = `bold ${cfs}px ${CAPTION_FONT}`;
      const W = iw + p * 2;
      const tl = top.trim() ? wrap(ctx, tidy(top), W - cfs * 1.5) : [];
      const bl = bottom.trim() ? wrap(ctx, tidy(bottom), W - cfs * 1.5) : [];
      const lh = cfs * 1.25;
      const th = tl.length ? tl.length * lh + cfs : 0;
      const bh = bl.length ? bl.length * lh + cfs : 0;
      c.width = W;
      c.height = Math.round(th + bh + ih + p * 2);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, p, th + p, iw, ih);
      ctx.font = `bold ${cfs}px ${CAPTION_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = color === "#ffffff" && bg === "#ffffff" ? "#111827" : color;
      tl.forEach((ln, i) => ctx.fillText(ln, W / 2, cfs / 2 + lh * (i + 0.5)));
      bl.forEach((ln, i) => ctx.fillText(ln, W / 2, th + ih + p * 2 + cfs / 2 + lh * (i + 0.5)));
      return c;
    }

    c.width = iw + p * 2;
    c.height = ih + p * 2;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, p, p, iw, ih);
    ctx.font = `bold ${fs}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.strokeStyle = stroke;
    ctx.lineJoin = "round";
    ctx.lineWidth = fs / 7;
    const gap = fs * 0.35;
    const draw = (text: string, atTop: boolean) => {
      if (!text.trim()) return;
      const lines = wrap(ctx, tidy(text), c.width * 0.92);
      const lh = fs * 1.08;
      lines.forEach((ln, i) => {
        const y = atTop ? gap + lh * (i + 1) - fs * 0.15 : c.height - gap - lh * (lines.length - 1 - i) - fs * 0.12;
        ctx.strokeText(ln, c.width / 2, y);
        ctx.fillText(ln, c.width / 2, y);
      });
    };
    draw(top, true);
    draw(bottom, false);
    return c;
  }, [img, style, top, bottom, size, color, stroke, caps, bg, pad]);

  if (!img || !base) return <Dropzone onFiles={async (f) => { setImg(await fileToImage(f[0])); setShapes([]); }} title="Upload a meme image" />;
  const unit = unitFor(base.width, base.height);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card className="space-y-3 bg-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setDrawing((d) => !d)} className={drawing ? "btn-primary" : "btn-secondary"}>✏️ {drawing ? "Drawing on" : "Draw, arrows & text"}</button>
          {drawing && <AnnotateToolbar tool={tool} setTool={setTool} color={penColor} setColor={setPenColor} size={penSize} setSize={setPenSize} onUndo={() => setShapes((s) => s.slice(0, -1))} canUndo={shapes.length > 0} />}
        </div>
        <div className="flex justify-center">
          <AnnotateStage base={base} shapes={shapes} onShapes={setShapes} tool={drawing ? tool : "none"} color={penColor} size={penSize} unit={unit} canvasClass="max-h-[70vh] max-w-full rounded-lg shadow" />
        </div>
      </Card>
      <Card className="h-fit space-y-5">
        <Field label="Style">
          <Segmented value={style} onChange={setStyle} options={[{ label: "Classic (on image)", value: "classic" }, { label: "Caption bars", value: "caption" }]} />
        </Field>
        <Field label="Top text">
          <textarea rows={2} value={top} onChange={(e) => setTop(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Bottom text">
          <textarea rows={2} value={bottom} onChange={(e) => setBottom(e.target.value)} className={inputCls} />
        </Field>
        <Field label={`Text size: ${size}`}>
          <input type="range" min={4} max={20} value={size} onChange={(e) => setSize(+e.target.value)} className="w-full accent-indigo-600" />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Text"><input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-full cursor-pointer rounded-xl" /></Field>
          <Field label="Outline"><input type="color" value={stroke} onChange={(e) => setStroke(e.target.value)} disabled={style === "caption"} className="h-10 w-full cursor-pointer rounded-xl disabled:opacity-30" /></Field>
          <Field label="Background"><input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-10 w-full cursor-pointer rounded-xl" /></Field>
        </div>
        <Field label={`Extra space around image: ${pad}%`}>
          <input type="range" min={0} max={30} value={pad} onChange={(e) => setPad(+e.target.value)} className="w-full accent-indigo-600" />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={caps} onChange={(e) => setCaps(e.target.checked)} className="accent-indigo-600" /> ALL CAPS
        </label>
        <div className="flex gap-2">
          <button onClick={() => { setImg(null); setShapes([]); }} className="btn-secondary flex-1">New image</button>
          <button onClick={async () => downloadBlob(await encodeCanvas(flatten(base, shapes, unit), "jpeg", 0.92), "pixenor-meme.jpg")} className="btn-primary flex-1">⬇ Download</button>
        </div>
      </Card>
    </div>
  );
}
