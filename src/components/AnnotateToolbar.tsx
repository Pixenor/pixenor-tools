import { COLORS, type AnnoTool } from "../lib/annotate";

const TOOLS: { id: AnnoTool; icon: string; label: string }[] = [
  { id: "pen", icon: "✏️", label: "Pen" },
  { id: "marker", icon: "🖍️", label: "Marker" },
  { id: "arrow", icon: "↗", label: "Arrow" },
  { id: "line", icon: "／", label: "Line" },
  { id: "rect", icon: "▭", label: "Box" },
  { id: "ellipse", icon: "◯", label: "Circle" },
  { id: "text", icon: "T", label: "Text" },
];

type Props = {
  tool: AnnoTool | "none" | "select";
  setTool: (t: AnnoTool) => void;
  color: string;
  setColor: (c: string) => void;
  size: number;
  setSize: (n: number) => void;
  onUndo?: () => void;
  canUndo?: boolean;
  dark?: boolean;
};

export default function AnnotateToolbar({ tool, setTool, color, setColor, size, setSize, onUndo, canUndo, dark }: Props) {
  const btn = (active: boolean) =>
    `flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-semibold transition ${
      active ? "bg-indigo-600 text-white" : dark ? "text-white hover:bg-white/15" : "text-slate-700 hover:bg-slate-100"
    }`;
  return (
    <div className={`flex flex-wrap items-center gap-1 rounded-xl p-1.5 ${dark ? "bg-slate-900/95 shadow-xl ring-1 ring-white/10" : "bg-white ring-1 ring-slate-200"}`}>
      {TOOLS.map((t) => (
        <button key={t.id} type="button" title={t.label} onClick={() => setTool(t.id)} className={btn(tool === t.id)}>{t.icon}</button>
      ))}
      <span className={`mx-1 h-6 w-px ${dark ? "bg-white/20" : "bg-slate-200"}`} />
      {COLORS.map((c) => (
        <button key={c} type="button" title={c} onClick={() => setColor(c)} className={`h-6 w-6 rounded-full ring-2 ${color === c ? "ring-indigo-500 ring-offset-1" : dark ? "ring-white/30" : "ring-slate-200"}`} style={{ background: c }} />
      ))}
      <input type="color" value={color} onChange={(e) => setColor(e.target.value)} title="Custom colour" className="h-7 w-7 cursor-pointer rounded" />
      <span className={`mx-1 h-6 w-px ${dark ? "bg-white/20" : "bg-slate-200"}`} />
      <input type="range" min={1} max={12} value={size} onChange={(e) => setSize(+e.target.value)} title="Size" className="w-20 accent-indigo-500" />
      {onUndo && (
        <button type="button" onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)" className={`${btn(false)} disabled:opacity-30`}>↶</button>
      )}
    </div>
  );
}
