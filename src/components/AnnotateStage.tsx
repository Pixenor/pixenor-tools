import { useEffect, useRef, useState } from "react";
import { drawShapes, textFont, type AnnoTool, type Pt, type Shape } from "../lib/annotate";

export type Region = { x: number; y: number; w: number; h: number };

type Props = {
  base: HTMLCanvasElement;
  shapes: Shape[];
  onShapes: (s: Shape[]) => void;
  tool: AnnoTool | "select" | "none";
  color: string;
  size: number;
  unit: number;
  region?: Region | null; // dims everything outside it
  onRegion?: (r: Region | null) => void;
  className?: string;
  canvasClass?: string;
};

/** Shows an image and lets the user draw on it. Coordinates are stored in image pixels. */
export default function AnnotateStage({ base, shapes, onShapes, tool, color, size, unit, region, onRegion, className = "", canvasClass = "" }: Props) {
  const view = useRef<HTMLCanvasElement>(null);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [sel, setSel] = useState<{ a: Pt; b: Pt } | null>(null);
  const [text, setText] = useState<{ at: Pt; value: string; screen: Pt } | null>(null);

  useEffect(() => {
    const c = view.current;
    if (!c) return;
    c.width = base.width;
    c.height = base.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(base, 0, 0);
    drawShapes(ctx, draft ? [...shapes, draft] : shapes, unit);
    const r = sel ? norm(sel.a, sel.b) : region;
    if (r && (r.w > 0 || sel)) {
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.beginPath();
      ctx.rect(0, 0, c.width, c.height);
      ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fill("evenodd");
      ctx.setLineDash([8 * unit, 6 * unit]);
      ctx.lineWidth = 2 * unit;
      ctx.strokeStyle = "#fff";
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.restore();
    }
  }, [base, shapes, draft, unit, region, sel]);

  const toImg = (e: React.PointerEvent): Pt => {
    const r = view.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * base.width, y: ((e.clientY - r.top) / r.height) * base.height };
  };

  const commitText = () => {
    if (text?.value.trim()) onShapes([...shapes, { kind: "text", at: text.at, text: text.value, color, size }]);
    setText(null);
  };

  const down = (e: React.PointerEvent) => {
    if (tool === "none") return;
    const p = toImg(e);
    if (tool === "text") {
      e.preventDefault(); // stop the click from stealing focus from the text box
      if (text) return commitText();
      const r = view.current!.getBoundingClientRect();
      setText({ at: p, value: "", screen: { x: e.clientX - r.left, y: e.clientY - r.top } });
      return;
    }
    (e.target as Element).setPointerCapture(e.pointerId);
    if (tool === "select") return setSel({ a: p, b: p });
    if (tool === "pen" || tool === "marker") setDraft({ kind: tool, pts: [p], color, size });
    else setDraft({ kind: tool, a: p, b: p, color, size });
  };
  const move = (e: React.PointerEvent) => {
    if (sel) return setSel({ ...sel, b: clampPt(toImg(e), base) });
    if (!draft) return;
    const p = toImg(e);
    if (draft.kind === "pen" || draft.kind === "marker") setDraft({ ...draft, pts: [...draft.pts, p] });
    else if (draft.kind === "line" || draft.kind === "arrow" || draft.kind === "rect" || draft.kind === "ellipse")
      setDraft({ ...draft, b: e.shiftKey ? snap(draft.a, p, draft.kind) : p });
  };
  const up = () => {
    if (sel) {
      const r = norm(sel.a, sel.b);
      onRegion?.(r.w > 4 && r.h > 4 ? r : null);
      setSel(null);
      return;
    }
    if (draft) onShapes([...shapes, draft]);
    setDraft(null);
  };

  const cursor = tool === "text" ? "cursor-text" : tool === "none" ? "" : "cursor-crosshair";
  const scale = view.current ? view.current.getBoundingClientRect().width / base.width : 1;
  return (
    <div className={`relative touch-none select-none ${className}`}>
      <canvas ref={view} className={`block ${cursor} ${canvasClass}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} />
      {text && (
        <textarea
          ref={(el) => { if (el && document.activeElement !== el) setTimeout(() => el.focus(), 0); }}
          value={text.value}
          rows={Math.max(1, text.value.split("\n").length)}
          onChange={(e) => setText({ ...text, value: e.target.value })}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); commitText(); }
            if (e.key === "Escape") setText(null);
          }}
          onBlur={commitText}
          placeholder="Type, Enter to place"
          className="absolute min-w-[8rem] resize-none rounded border border-dashed border-white/80 bg-black/20 p-0 leading-none outline-none"
          style={{ left: text.screen.x, top: text.screen.y, color, font: textFont(size * unit * scale) }}
        />
      )}
    </div>
  );
}

function norm(a: Pt, b: Pt): Region {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
}
function clampPt(p: Pt, c: HTMLCanvasElement): Pt {
  return { x: Math.max(0, Math.min(c.width, p.x)), y: Math.max(0, Math.min(c.height, p.y)) };
}
/** Shift: straight lines at 45° steps, squares and circles. */
function snap(a: Pt, b: Pt, kind: string): Pt {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (kind === "rect" || kind === "ellipse") {
    const d = Math.max(Math.abs(dx), Math.abs(dy));
    return { x: a.x + Math.sign(dx) * d, y: a.y + Math.sign(dy) * d };
  }
  const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  const len = Math.hypot(dx, dy);
  return { x: a.x + Math.cos(ang) * len, y: a.y + Math.sin(ang) * len };
}
