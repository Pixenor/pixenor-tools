export type Pt = { x: number; y: number };
export type AnnoTool = "pen" | "marker" | "line" | "arrow" | "rect" | "ellipse" | "text";
export type Shape =
  | { kind: "pen" | "marker"; pts: Pt[]; color: string; size: number }
  | { kind: "line" | "arrow" | "rect" | "ellipse"; a: Pt; b: Pt; color: string; size: number }
  | { kind: "text"; at: Pt; text: string; color: string; size: number };

export const COLORS = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899", "#111827", "#ffffff"];

function arrowHead(ctx: CanvasRenderingContext2D, a: Pt, b: Pt, size: number) {
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const len = Math.max(12, size * 4.5);
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.lineTo(b.x - len * Math.cos(ang - Math.PI / 7), b.y - len * Math.sin(ang - Math.PI / 7));
  ctx.lineTo(b.x - len * Math.cos(ang + Math.PI / 7), b.y - len * Math.sin(ang + Math.PI / 7));
  ctx.closePath();
  ctx.fill();
}

export function textFont(size: number) {
  return `bold ${Math.max(10, size * 6)}px Inter, "Segoe UI", Arial, sans-serif`;
}

/** Draw annotation shapes; `unit` scales stroke sizes so they look the same at any image resolution. */
export function drawShapes(ctx: CanvasRenderingContext2D, shapes: Shape[], unit = 1) {
  for (const s of shapes) {
    ctx.save();
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const w = s.size * unit;
    ctx.lineWidth = w;
    switch (s.kind) {
      case "pen":
      case "marker": {
        if (s.kind === "marker") {
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = w * 4;
          ctx.lineCap = "square";
        }
        ctx.beginPath();
        s.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        if (s.pts.length === 1) ctx.lineTo(s.pts[0].x + 0.1, s.pts[0].y);
        ctx.stroke();
        break;
      }
      case "line":
      case "arrow": {
        ctx.beginPath();
        ctx.moveTo(s.a.x, s.a.y);
        ctx.lineTo(s.b.x, s.b.y);
        ctx.stroke();
        if (s.kind === "arrow") arrowHead(ctx, s.a, s.b, w);
        break;
      }
      case "rect":
        ctx.strokeRect(Math.min(s.a.x, s.b.x), Math.min(s.a.y, s.b.y), Math.abs(s.b.x - s.a.x), Math.abs(s.b.y - s.a.y));
        break;
      case "ellipse":
        ctx.beginPath();
        ctx.ellipse((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, Math.abs(s.b.x - s.a.x) / 2, Math.abs(s.b.y - s.a.y) / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case "text": {
        ctx.font = textFont(w);
        ctx.textBaseline = "top";
        // outline so text reads on any background
        ctx.lineWidth = Math.max(2, w * 1.2);
        ctx.strokeStyle = s.color === "#ffffff" ? "#111827" : "#ffffff";
        s.text.split("\n").forEach((ln, i) => {
          const y = s.at.y + i * w * 7;
          ctx.strokeText(ln, s.at.x, y);
          ctx.fillText(ln, s.at.x, y);
        });
        break;
      }
    }
    ctx.restore();
  }
}

/** Base canvas + shapes, optionally cut to a region. */
export function flatten(base: HTMLCanvasElement, shapes: Shape[], unit: number, region?: { x: number; y: number; w: number; h: number }) {
  const r = region ?? { x: 0, y: 0, w: base.width, h: base.height };
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(r.w));
  c.height = Math.max(1, Math.round(r.h));
  const ctx = c.getContext("2d")!;
  ctx.translate(-r.x, -r.y);
  ctx.drawImage(base, 0, 0);
  drawShapes(ctx, shapes, unit);
  return c;
}

/** A stroke size unit that looks similar on small and large images. */
export const unitFor = (w: number, h: number) => Math.max(1, Math.max(w, h) / 1000);
