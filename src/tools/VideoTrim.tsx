import { useCallback, useEffect, useRef, useState } from "react";
import Dropzone from "../components/Dropzone";
import Progress from "../components/Progress";
import { ErrorText } from "../components/ui";
import { baseName, downloadBlob, formatBytes } from "../lib/image";
import { fmtTime, handoff, pickRecorderType } from "../lib/media";

type Seg = { id: number; start: number; end: number };
type Panel = "trim" | "canvas" | "bg" | "speed" | "volume" | null;
type View = { ratio: number; fit: "fit" | "fill"; zoom: number; ox: number; oy: number; bg: string };

const RATIOS = [
  { label: "Original", value: 0, icon: "▭" },
  { label: "9:16", value: 9 / 16, icon: "▯" },
  { label: "1:1", value: 1, icon: "□" },
  { label: "4:5", value: 4 / 5, icon: "▯" },
  { label: "16:9", value: 16 / 9, icon: "▭" },
  { label: "3:4", value: 3 / 4, icon: "▯" },
];
const BG = ["#ffffff", "#000000", "#f1f5f9", "#fde68a", "#fecaca", "#bbf7d0", "#bfdbfe", "#e9d5ff"];
const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 3];
const MIN_SEG = 0.2;
let nextId = 1;

function outSize(vw: number, vh: number, ratio: number) {
  const L = Math.min(1920, Math.max(vw, vh));
  let W: number, H: number;
  if (!ratio) {
    const s = L / Math.max(vw, vh);
    W = vw * s;
    H = vh * s;
  } else if (ratio >= 1) {
    W = L;
    H = L / ratio;
  } else {
    H = L;
    W = L * ratio;
  }
  return { W: Math.round(W / 2) * 2, H: Math.round(H / 2) * 2 };
}

function compose(ctx: CanvasRenderingContext2D, W: number, H: number, v: HTMLVideoElement, o: View) {
  ctx.fillStyle = o.bg;
  ctx.fillRect(0, 0, W, H);
  const vw = v.videoWidth, vh = v.videoHeight;
  if (!vw) return;
  const base = o.fit === "fit" ? Math.min(W / vw, H / vh) : Math.max(W / vw, H / vh);
  const s = base * o.zoom;
  const dw = vw * s, dh = vh * s;
  ctx.drawImage(v, (W - dw) / 2 + o.ox * W, (H - dh) / 2 + o.oy * H, dw, dh);
}

export default function VideoTrim() {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [dur, setDur] = useState(0);
  const [vsize, setVsize] = useState({ w: 0, h: 0 });
  const [segs, setSegs] = useState<Seg[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [panel, setPanel] = useState<Panel>("trim");
  const [view, setView] = useState<View>({ ratio: 0, fit: "fit", zoom: 1, ox: 0, oy: 0, bg: "#ffffff" });
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(1);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string; ext: string } | null>(null);
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const cancel = useRef(false);
  const segsRef = useRef(segs);
  segsRef.current = segs;
  const viewRef = useRef(view);
  viewRef.current = view;

  const load = (f: File[]) => {
    if (url) URL.revokeObjectURL(url);
    setFile(f[0]);
    setUrl(URL.createObjectURL(f[0]));
    setDur(0);
    setSegs([]);
    setThumbs([]);
    setResult(null);
    setView({ ratio: 0, fit: "fit", zoom: 1, ox: 0, oy: 0, bg: "#ffffff" });
    setSpeed(1);
  };
  useEffect(() => {
    if (handoff.file) {
      load([handoff.file]);
      handoff.file = null;
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { W, H } = outSize(vsize.w || 16, vsize.h || 9, view.ratio);

  const draw = useCallback(() => {
    const v = video.current, c = canvas.current;
    if (!v || !c) return;
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    compose(c.getContext("2d")!, W, H, v, viewRef.current);
  }, [W, H]);
  useEffect(draw, [draw, view]);

  // playback loop: draw frames and skip the parts that were cut out
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const v = video.current!;
      const list = segsRef.current;
      const t = v.currentTime;
      const cur = list.find((s) => t >= s.start - 0.01 && t < s.end);
      if (!cur) {
        const next = list.find((s) => s.start > t);
        if (next) v.currentTime = next.start;
        else {
          v.pause();
          setPlaying(false);
        }
      }
      setTime(v.currentTime);
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, draw]);

  useEffect(() => {
    if (video.current) {
      video.current.playbackRate = speed;
      video.current.volume = volume;
      video.current.muted = volume === 0;
    }
  }, [speed, volume]);

  const onMeta = () => {
    const v = video.current!;
    setVsize({ w: v.videoWidth, h: v.videoHeight });
    const ready = (d: number) => {
      setDur(d);
      const id = nextId++;
      setSegs([{ id, start: 0, end: d }]);
      setSel(id);
      makeThumbs(d);
    };
    if (isFinite(v.duration)) return ready(v.duration);
    // WebM from MediaRecorder reports Infinity until you seek to the end
    v.ontimeupdate = () => {
      if (isFinite(v.duration)) {
        v.ontimeupdate = null;
        ready(v.duration);
        v.currentTime = 0;
      }
    };
    v.currentTime = 1e9;
  };

  const makeThumbs = async (d: number) => {
    const v = document.createElement("video");
    v.src = url || (file ? URL.createObjectURL(file) : "");
    v.muted = true;
    v.preload = "auto";
    await new Promise((r) => (v.onloadeddata = r));
    const n = 12;
    const out: string[] = [];
    const c = document.createElement("canvas");
    c.height = 60;
    c.width = Math.round((60 * v.videoWidth) / v.videoHeight) || 100;
    for (let i = 0; i < n; i++) {
      v.currentTime = Math.min(d - 0.05, (d * (i + 0.5)) / n);
      await new Promise((r) => (v.onseeked = r));
      c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
      out.push(c.toDataURL("image/jpeg", 0.6));
      setThumbs([...out]);
    }
  };

  const seek = (t: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(dur, t));
    setTime(v.currentTime);
    v.onseeked = () => { draw(); v.onseeked = null; };
  };

  const togglePlay = () => {
    const v = video.current!;
    if (playing) {
      v.pause();
      setPlaying(false);
      return;
    }
    const t = v.currentTime;
    const inSeg = segs.find((s) => t >= s.start && t < s.end - 0.05);
    if (!inSeg) v.currentTime = (segs.find((s) => s.start > t) ?? segs[0]).start;
    v.play();
    setPlaying(true);
  };

  const split = () => {
    const t = video.current?.currentTime ?? 0;
    const s = segs.find((x) => t > x.start + MIN_SEG && t < x.end - MIN_SEG);
    if (!s) return setError("Move the playhead inside a clip to split it.");
    setError("");
    const a = { id: nextId++, start: s.start, end: t };
    const b = { id: nextId++, start: t, end: s.end };
    setSegs(segs.flatMap((x) => (x.id === s.id ? [a, b] : [x])));
    setSel(b.id);
  };
  const remove = () => {
    if (sel === null || segs.length < 2) return setError(segs.length < 2 ? "Split the video first, then delete the part you don't want." : "Tap a clip to select it.");
    setError("");
    const rest = segs.filter((s) => s.id !== sel);
    setSegs(rest);
    setSel(rest[0]?.id ?? null);
  };

  // drag trim handles on the timeline
  const dragHandle = (id: number, edge: "start" | "end") => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    setSel(id);
    const rect = strip.current!.getBoundingClientRect();
    const move = (ev: PointerEvent) => {
      const t = Math.max(0, Math.min(dur, ((ev.clientX - rect.left) / rect.width) * dur));
      setSegs((list) => {
        const i = list.findIndex((s) => s.id === id);
        const s = list[i];
        const prevEnd = i > 0 ? list[i - 1].end : 0;
        const nextStart = i < list.length - 1 ? list[i + 1].start : dur;
        const n = edge === "start" ? { ...s, start: Math.max(prevEnd, Math.min(t, s.end - MIN_SEG)) } : { ...s, end: Math.min(nextStart, Math.max(t, s.start + MIN_SEG)) };
        seek(edge === "start" ? n.start : n.end - 0.05);
        return list.map((x) => (x.id === id ? n : x));
      });
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  };

  // drag the preview to reposition the video inside the frame
  const dragPreview = (e: React.PointerEvent) => {
    if (panel !== "canvas") return;
    const r = canvas.current!.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY, o = { ...view };
    const move = (ev: PointerEvent) => setView({ ...o, ox: o.ox + (ev.clientX - sx) / r.width, oy: o.oy + (ev.clientY - sy) / r.height });
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  };

  const exportVideo = async () => {
    if (!file) return;
    video.current?.pause();
    setPlaying(false);
    setError("");
    setResult(null);
    cancel.current = false;
    setProgress(0);
    try {
      const v = document.createElement("video");
      v.src = url;
      v.playsInline = true;
      v.preload = "auto";
      await new Promise((r) => (v.onloadedmetadata = r));
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const ctx = c.getContext("2d")!;
      const stream = c.captureStream(30);
      let actx: AudioContext | null = null;
      if (volume > 0) {
        try {
          actx = new AudioContext();
          const gain = actx.createGain();
          gain.gain.value = volume;
          const dest = actx.createMediaStreamDestination();
          actx.createMediaElementSource(v).connect(gain).connect(dest);
          dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
        } catch {
          /* no audio track */
        }
      } else v.muted = true;
      v.playbackRate = speed;
      // keep pitch natural when sped up or slowed down
      (v as HTMLVideoElement & { preservesPitch?: boolean }).preservesPitch = true;

      const { mime, ext } = pickRecorderType();
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 8_000_000 });
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise<void>((r) => (rec.onstop = () => r()));
      const total = segs.reduce((a, s) => a + s.end - s.start, 0);
      let doneLen = 0;
      const o = view;

      for (const [i, s] of segs.entries()) {
        if (cancel.current) break;
        v.currentTime = s.start;
        await new Promise((r) => (v.onseeked = r));
        compose(ctx, W, H, v, o);
        if (i === 0) rec.start(500);
        else rec.resume();
        await v.play();
        await new Promise<void>((resolve) => {
          const tick = () => {
            compose(ctx, W, H, v, o);
            setProgress(Math.min(100, Math.round(((doneLen + v.currentTime - s.start) / total) * 100)));
            if (v.currentTime >= s.end || v.ended || cancel.current) return resolve();
            if ("requestVideoFrameCallback" in v) v.requestVideoFrameCallback(tick);
            else requestAnimationFrame(tick);
          };
          tick();
        });
        v.pause();
        doneLen += s.end - s.start;
        if (i < segs.length - 1) rec.pause();
      }
      rec.stop();
      await done;
      actx?.close();
      if (cancel.current) return;
      const blob = new Blob(chunks, { type: mime.split(";")[0] || "video/webm" });
      if (!blob.size) throw new Error("empty");
      setResult({ blob, url: URL.createObjectURL(blob), ext });
    } catch (e) {
      console.error(e);
      setError("Export failed in this browser. Try Chrome or Edge.");
    } finally {
      setProgress(null);
    }
  };

  if (!file) return <Dropzone accept="video" maxMB={1000} onFiles={load} title="Upload a video to edit" />;

  const kept = segs.reduce((a, s) => a + s.end - s.start, 0);
  const outLen = kept / speed;
  const selSeg = segs.find((s) => s.id === sel);
  const tools: { id: Exclude<Panel, null>; icon: string; label: string }[] = [
    { id: "trim", icon: "✂️", label: "Trim" },
    { id: "canvas", icon: "⬚", label: "Canvas" },
    { id: "bg", icon: "🎨", label: "Background" },
    { id: "speed", icon: "⏩", label: "Speed" },
    { id: "volume", icon: "🔊", label: "Volume" },
  ];

  return (
    <div className="mx-auto max-w-4xl overflow-hidden rounded-3xl bg-slate-900 text-white shadow-xl">
      {/* top bar */}
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
        <span className="min-w-0 flex-1 truncate text-sm text-white/70">🎬 {file.name}</span>
        {result ? (
          <>
            <button onClick={() => setResult(null)} className="rounded-xl px-3 py-2 text-sm font-semibold hover:bg-white/10">Back to edit</button>
            <button onClick={() => downloadBlob(result.blob, `${baseName(file.name)}-edited.${result.ext}`)} className="btn-primary">⬇ Download</button>
          </>
        ) : (
          <button onClick={exportVideo} disabled={!dur || progress !== null} className="btn-primary">Export</button>
        )}
      </div>

      {/* preview */}
      <div className="flex justify-center bg-black p-3" style={{ minHeight: 280 }}>
        {result ? (
          <video src={result.url} controls autoPlay className="max-h-[55vh] max-w-full" />
        ) : (
          <canvas ref={canvas} onPointerDown={dragPreview} onClick={() => panel !== "canvas" && togglePlay()} className={`max-h-[55vh] max-w-full ${panel === "canvas" ? "cursor-move" : "cursor-pointer"}`} />
        )}
        <video ref={video} src={url} playsInline preload="auto" onLoadedMetadata={onMeta} onLoadedData={draw} onSeeked={draw} className="hidden" />
      </div>

      {result ? (
        <p className="px-4 py-4 text-center text-sm text-emerald-300">Done: {fmtTime(outLen)} · {formatBytes(result.blob.size)} · {result.ext.toUpperCase()} · {W}×{H}</p>
      ) : progress !== null ? (
        <div className="space-y-3 px-4 py-5 [&_*]:text-white">
          <Progress label="Exporting (plays through once)" pct={progress} />
          <button onClick={() => (cancel.current = true)} className="rounded-xl px-3 py-2 text-sm ring-1 ring-white/20">Cancel</button>
        </div>
      ) : (
        <>
          {/* play + time */}
          <div className="flex items-center gap-3 px-4 pt-3">
            <button onClick={togglePlay} className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-lg text-slate-900">{playing ? "⏸" : "▶"}</button>
            <span className="text-sm tabular-nums text-white/80">{fmtTime(time)} / {fmtTime(dur)}</span>
            <span className="ml-auto text-xs text-white/60">Final: <b className="text-white">{fmtTime(outLen)}</b> · {W}×{H}</span>
          </div>

          {/* timeline */}
          <div className="px-4 py-3">
            <div
              ref={strip}
              className="relative h-16 cursor-pointer overflow-hidden rounded-lg bg-slate-800"
              onPointerDown={(e) => {
                const r = strip.current!.getBoundingClientRect();
                const t = ((e.clientX - r.left) / r.width) * dur;
                seek(t);
                const s = segs.find((x) => t >= x.start && t <= x.end);
                if (s) setSel(s.id);
              }}
            >
              <div className="absolute inset-0 flex">
                {thumbs.map((t, i) => <img key={i} src={t} alt="" className="h-full min-w-0 flex-1 object-cover" draggable={false} />)}
              </div>
              {/* dim the parts that were cut out */}
              <div className="absolute inset-0 bg-black/70" />
              {segs.map((s) => (
                <div key={s.id} className={`absolute inset-y-0 ${sel === s.id ? "z-10 ring-[3px] ring-inset ring-amber-400" : "ring-2 ring-inset ring-white/60"}`} style={{ left: `${(s.start / dur) * 100}%`, width: `${((s.end - s.start) / dur) * 100}%` }}>
                  <div className="absolute inset-0 overflow-hidden" style={{ backgroundImage: "none" }}>
                    <div className="absolute inset-y-0 flex" style={{ left: `${(-s.start / (s.end - s.start)) * 100}%`, width: `${(dur / (s.end - s.start)) * 100}%` }}>
                      {thumbs.map((t, i) => <img key={i} src={t} alt="" className="h-full min-w-0 flex-1 object-cover" draggable={false} />)}
                    </div>
                  </div>
                  {sel === s.id && (
                    <>
                      <div onPointerDown={dragHandle(s.id, "start")} className="absolute -left-0 inset-y-0 z-20 flex w-4 cursor-ew-resize items-center justify-center rounded-l bg-amber-400 text-[10px] font-bold text-slate-900">❮</div>
                      <div onPointerDown={dragHandle(s.id, "end")} className="absolute -right-0 inset-y-0 z-20 flex w-4 cursor-ew-resize items-center justify-center rounded-r bg-amber-400 text-[10px] font-bold text-slate-900">❯</div>
                    </>
                  )}
                </div>
              ))}
              <div className="pointer-events-none absolute inset-y-0 z-30 w-0.5 bg-white shadow" style={{ left: `${dur ? (time / dur) * 100 : 0}%` }}>
                <div className="-ml-1.5 h-3 w-3.5 rounded-b bg-white" />
              </div>
            </div>
            <p className="mt-1.5 text-xs text-white/50">Tap the timeline to move. Drag the yellow handles to trim. Dark parts are cut out.</p>
          </div>

          {/* tool panel */}
          <div className="min-h-[92px] border-t border-white/10 px-4 py-3">
            {panel === "trim" && (
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={split} className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/20">✂️ Split at playhead</button>
                <button onClick={remove} className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/20">🗑 Delete clip</button>
                <button onClick={() => { const id = nextId++; setSegs([{ id, start: 0, end: dur }]); setSel(id); }} className="rounded-xl px-4 py-2.5 text-sm text-white/70 hover:bg-white/10">Reset</button>
                {selSeg && <span className="text-xs text-white/60">Selected clip: {fmtTime(selSeg.start)}–{fmtTime(selSeg.end)} ({(selSeg.end - selSeg.start).toFixed(1)} s)</span>}
              </div>
            )}
            {panel === "canvas" && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {RATIOS.map((r) => (
                    <button key={r.label} onClick={() => setView({ ...view, ratio: r.value, ox: 0, oy: 0 })} className={`rounded-xl px-3 py-2 text-sm font-semibold ${view.ratio === r.value ? "bg-indigo-600" : "bg-white/10 hover:bg-white/20"}`}>{r.icon} {r.label}</button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <button onClick={() => setView({ ...view, fit: "fit", zoom: 1, ox: 0, oy: 0 })} className={`rounded-xl px-3 py-1.5 ${view.fit === "fit" ? "bg-indigo-600" : "bg-white/10"}`}>Fit</button>
                  <button onClick={() => setView({ ...view, fit: "fill", zoom: 1, ox: 0, oy: 0 })} className={`rounded-xl px-3 py-1.5 ${view.fit === "fill" ? "bg-indigo-600" : "bg-white/10"}`}>Fill</button>
                  <label className="flex flex-1 items-center gap-2">Zoom
                    <input type="range" min={0.3} max={3} step={0.01} value={view.zoom} onChange={(e) => setView({ ...view, zoom: +e.target.value })} className="flex-1 accent-indigo-500" />
                  </label>
                </div>
                <p className="text-xs text-white/50">Drag the preview to move the video. Zoom below 1 adds space around it, filled with the background colour.</p>
              </div>
            )}
            {panel === "bg" && (
              <div className="flex flex-wrap items-center gap-2">
                {BG.map((c) => <button key={c} onClick={() => setView({ ...view, bg: c })} className={`h-9 w-9 rounded-full ring-2 ${view.bg === c ? "ring-indigo-400 ring-offset-2 ring-offset-slate-900" : "ring-white/20"}`} style={{ background: c }} />)}
                <input type="color" value={view.bg} onChange={(e) => setView({ ...view, bg: e.target.value })} className="h-9 w-9 cursor-pointer rounded-full" title="Custom colour" />
                <span className="text-xs text-white/50">Shows wherever the video doesn't fill the frame.</span>
              </div>
            )}
            {panel === "speed" && (
              <div className="flex flex-wrap gap-2">
                {SPEEDS.map((s) => <button key={s} onClick={() => setSpeed(s)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${speed === s ? "bg-indigo-600" : "bg-white/10 hover:bg-white/20"}`}>{s}×</button>)}
              </div>
            )}
            {panel === "volume" && (
              <div className="flex items-center gap-3 text-sm">
                <button onClick={() => setVolume(volume ? 0 : 1)} className="rounded-xl bg-white/10 px-3 py-2">{volume ? "🔊" : "🔇"}</button>
                <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(+e.target.value)} className="flex-1 accent-indigo-500" />
                <span className="w-12 text-right tabular-nums">{Math.round(volume * 100)}%</span>
              </div>
            )}
            {error && <div className="mt-2 [&_p]:text-red-300"><ErrorText>{error}</ErrorText></div>}
          </div>

          {/* bottom tool bar, InShot style */}
          <div className="grid grid-cols-5 border-t border-white/10">
            {tools.map((t) => (
              <button key={t.id} onClick={() => setPanel(t.id)} className={`flex flex-col items-center gap-1 py-3 text-xs font-medium ${panel === t.id ? "text-indigo-300" : "text-white/70 hover:text-white"}`}>
                <span className="text-xl">{t.icon}</span>
                {t.label}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="border-t border-white/10 px-4 py-2 text-right">
        <button onClick={() => { setFile(null); setResult(null); }} className="text-xs text-white/50 hover:text-white">Open another video</button>
      </div>
    </div>
  );
}
