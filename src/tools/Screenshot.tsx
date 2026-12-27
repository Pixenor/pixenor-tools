import { useCallback, useEffect, useRef, useState } from "react";
import AnnotateStage, { type Region } from "../components/AnnotateStage";
import AnnotateToolbar from "../components/AnnotateToolbar";
import { Card, ErrorText, Field, Segmented } from "../components/ui";
import { canvasBlob, downloadBlob } from "../lib/image";
import { flatten, unitFor, type AnnoTool, type Shape } from "../lib/annotate";
import { canCaptureScreen, stamp } from "../lib/media";

async function copyCanvas(c: HTMLCanvasElement) {
  // Passing a promise keeps Safari happy; Chrome accepts both
  await navigator.clipboard.write([new ClipboardItem({ "image/png": canvasBlob(c) })]);
}

export default function Screenshot() {
  const [full, setFull] = useState<HTMLCanvasElement | null>(null); // whole capture
  const [editing, setEditing] = useState(false);
  const [region, setRegion] = useState<Region | null>(null);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [tool, setTool] = useState<AnnoTool | "select">("select");
  const [color, setColor] = useState("#ef4444");
  const [size, setSize] = useState(4);
  const [result, setResult] = useState<{ canvas: HTMLCanvasElement; url: string } | null>(null);
  const [delay, setDelay] = useState(0);
  const [count, setCount] = useState(0);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const stageBox = useRef<HTMLDivElement>(null);

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(""), 2500);
  };

  const capture = async () => {
    setError("");
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false } as DisplayMediaStreamOptions);
      for (let s = delay; s > 0; s--) {
        setCount(s);
        await new Promise((r) => setTimeout(r, 1000));
      }
      setCount(0);
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((r) => setTimeout(r, 250));
      const c = document.createElement("canvas");
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      c.getContext("2d")!.drawImage(video, 0, 0);
      setFull(c);
      setShapes([]);
      setRegion(null);
      setTool("select");
      setEditing(true);
    } catch (e) {
      if ((e as Error).name !== "NotAllowedError") setError("Could not capture the screen. Try again and pick a screen, window or tab.");
    } finally {
      stream?.getTracks().forEach((t) => t.stop());
      setCount(0);
    }
  };

  const output = useCallback(() => (full ? flatten(full, shapes, unitFor(full.width, full.height), region ?? undefined) : null), [full, shapes, region]);

  const finish = async (c: HTMLCanvasElement) => {
    if (result) URL.revokeObjectURL(result.url);
    setResult({ canvas: c, url: URL.createObjectURL(await canvasBlob(c)) });
    setEditing(false);
  };

  const copy = useCallback(async () => {
    const c = output();
    if (!c) return;
    try {
      await copyCanvas(c);
      flash("Copied! Press Ctrl+V anywhere to paste.");
      await finish(c);
    } catch {
      setError("Your browser blocked copying. Use Save instead.");
    }
  }, [output]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useCallback(async () => {
    const c = output();
    if (!c) return;
    downloadBlob(await canvasBlob(c), `screenshot-${stamp()}.png`);
    await finish(c);
  }, [output]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!editing) return;
    const on = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "c") { e.preventDefault(); copy(); }
      else if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
      else if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); setShapes((s) => s.slice(0, -1)); }
      else if (mod && e.key.toLowerCase() === "a") { e.preventDefault(); full && setRegion({ x: 0, y: 0, w: full.width, h: full.height }); }
      else if (e.key === "Escape") setEditing(false);
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, [editing, copy, save, full]);

  // keep the toolbar next to the selection, like Lightshot
  const [barPos, setBarPos] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    const box = stageBox.current?.querySelector("canvas");
    if (!box || !full || !region) return setBarPos(null);
    const r = box.getBoundingClientRect();
    const k = r.width / full.width;
    const bottom = r.top + (region.y + region.h) * k;
    const top = bottom + 64 > innerHeight ? Math.max(8, r.top + region.y * k - 56) : bottom + 8;
    setBarPos({ left: Math.max(8, Math.min(innerWidth - 640, r.left + region.x * k)), top });
  }, [region, full, editing]);

  if (!canCaptureScreen())
    return <Card className="mx-auto max-w-xl text-center">Screen capture needs a desktop browser like Chrome, Edge or Firefox. Phones don't allow it.</Card>;

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="flex min-h-[420px] items-center justify-center bg-slate-100">
          {count > 0 ? (
            <span className="text-7xl font-extrabold text-indigo-600 dark:text-indigo-400">{count}</span>
          ) : result ? (
            <img src={result.url} alt="Screenshot" className="max-h-[70vh] max-w-full rounded-lg shadow" />
          ) : (
            <div className="max-w-md text-center text-slate-500">
              <div className="text-5xl">📸</div>
              <p className="mt-3">Press <b>Take screenshot</b> and pick a screen, window or tab. Then drag to select the part you want, draw on it, and press <b>Ctrl+C</b> to copy.</p>
            </div>
          )}
        </Card>
        <Card className="h-fit space-y-5">
          <Field label="Delay">
            <Segmented value={delay} onChange={setDelay} options={[{ label: "None", value: 0 }, { label: "3 s", value: 3 }, { label: "5 s", value: 5 }, { label: "10 s", value: 10 }]} />
          </Field>
          <button onClick={capture} disabled={count > 0} className="btn-primary w-full">📸 {result ? "Take another" : "Take screenshot"}</button>
          {result && (
            <>
              <p className="text-sm text-slate-600">{result.canvas.width}×{result.canvas.height}px</p>
              <div className="flex gap-2">
                <button onClick={async () => { await copyCanvas(result.canvas); flash("Copied! Press Ctrl+V anywhere to paste."); }} className="btn-secondary flex-1">📋 Copy</button>
                <button onClick={async () => downloadBlob(await canvasBlob(result.canvas), `screenshot-${stamp()}.png`)} className="btn-primary flex-1">⬇ Save</button>
              </div>
              <button onClick={() => setEditing(true)} className="btn-secondary w-full">✏️ Edit again</button>
            </>
          )}
          <ErrorText>{error}</ErrorText>
          <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
            <b>Shortcuts while editing</b><br />
            Ctrl+C copy · Ctrl+S save · Ctrl+Z undo · Ctrl+A whole screen · Esc close · hold Shift for straight lines
          </div>
        </Card>
      </div>

      {editing && full && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
          <div ref={stageBox}>
            <AnnotateStage
              base={full}
              shapes={shapes}
              onShapes={setShapes}
              tool={region ? tool : "select"}
              color={color}
              size={size}
              unit={unitFor(full.width, full.height)}
              region={region}
              onRegion={(r) => { setRegion(r); if (r && tool === "select") setTool("arrow"); }}
              canvasClass="max-h-[100vh] max-w-[100vw]"
            />
          </div>
          {!region && (
            <div className="pointer-events-none fixed left-1/2 top-6 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-sm font-medium text-white">
              Drag to select an area · Ctrl+A for whole screen · Esc to close
            </div>
          )}
          {region && barPos && (
            <div className="fixed z-10 flex flex-wrap items-center gap-2" style={barPos}>
              <AnnotateToolbar dark tool={tool} setTool={setTool} color={color} setColor={setColor} size={size} setSize={setSize} onUndo={() => setShapes((s) => s.slice(0, -1))} canUndo={shapes.length > 0} />
              <div className="flex gap-1 rounded-xl bg-ink/95 p-1.5 shadow-xl ring-1 ring-white/10">
                <button onClick={() => setTool("select")} title="Select a new area" className={`h-9 rounded-lg px-2.5 text-sm font-semibold ${tool === "select" ? "bg-indigo-600 text-white" : "text-white hover:bg-white/15"}`}>⬚</button>
                <button onClick={copy} title="Copy (Ctrl+C)" className="h-9 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-500">📋 Copy</button>
                <button onClick={save} title="Save (Ctrl+S)" className="h-9 rounded-lg px-3 text-sm font-semibold text-white hover:bg-white/15">⬇ Save</button>
                <button onClick={() => setEditing(false)} title="Close (Esc)" className="h-9 rounded-lg px-2.5 text-sm font-semibold text-white hover:bg-white/15">✕</button>
              </div>
            </div>
          )}
        </div>
      )}
      {toast && <div className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg">{toast}</div>}
    </>
  );
}
