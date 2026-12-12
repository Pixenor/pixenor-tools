import { useEffect, useRef, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import Dropzone from "../components/Dropzone";
import Progress from "../components/Progress";
import { Card, ErrorText, Field, Segmented } from "../components/ui";
import { baseName, downloadBlob, formatBytes } from "../lib/image";
import { fmtTime, handoff, pickRecorderType } from "../lib/media";

const RATIOS = [
  { label: "Original", value: 0 },
  { label: "1:1", value: 1 },
  { label: "9:16", value: 9 / 16 },
  { label: "16:9", value: 16 / 9 },
  { label: "4:5", value: 4 / 5 },
];

export default function VideoTrim() {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [dur, setDur] = useState(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [ratio, setRatio] = useState(0);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [mute, setMute] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string; ext: string } | null>(null);
  const [error, setError] = useState("");
  const preview = useRef<HTMLVideoElement>(null);
  const cancel = useRef(false);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => {
    if (handoff.file) {
      load([handoff.file]);
      handoff.file = null;
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const load = (f: File[]) => {
    setFile(f[0]);
    setUrl(URL.createObjectURL(f[0]));
    setResult(null);
    setRatio(0);
  };

  // keep the preview looping inside the trimmed range
  useEffect(() => {
    const v = preview.current;
    if (!v) return;
    const on = () => { if (v.currentTime >= end || v.currentTime < start - 0.05) v.currentTime = start; };
    v.addEventListener("timeupdate", on);
    return () => v.removeEventListener("timeupdate", on);
  }, [start, end, ratio]);

  const exportVideo = async () => {
    if (!file) return;
    setError("");
    setResult(null);
    cancel.current = false;
    setProgress(0);
    const v = document.createElement("video");
    v.src = url;
    v.playsInline = true;
    v.preload = "auto";
    await new Promise((r) => (v.onloadedmetadata = r));
    const src = ratio && area ? area : { x: 0, y: 0, width: v.videoWidth, height: v.videoHeight };
    const scale = Math.min(1, 1920 / Math.max(src.width, src.height));
    const c = document.createElement("canvas");
    c.width = Math.round((src.width * scale) / 2) * 2;
    c.height = Math.round((src.height * scale) / 2) * 2;
    const ctx = c.getContext("2d")!;
    const stream = c.captureStream(30);
    let actx: AudioContext | null = null;
    if (!mute) {
      try {
        actx = new AudioContext();
        const dest = actx.createMediaStreamDestination();
        actx.createMediaElementSource(v).connect(dest); // not connected to speakers, so export is silent for the user
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      } catch {
        /* video without audio */
      }
    } else v.muted = true;

    const { mime, ext } = pickRecorderType();
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 8_000_000 });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<void>((r) => (rec.onstop = () => r()));

    v.currentTime = start;
    await new Promise((r) => (v.onseeked = r));
    const draw = () => ctx.drawImage(v, src.x, src.y, src.width, src.height, 0, 0, c.width, c.height);
    draw();
    rec.start(500);
    await v.play();
    await new Promise<void>((resolve) => {
      const tick = () => {
        draw();
        setProgress(Math.min(100, Math.round(((v.currentTime - start) / (end - start)) * 100)));
        if (v.currentTime >= end || v.ended || cancel.current) return resolve();
        if ("requestVideoFrameCallback" in v) v.requestVideoFrameCallback(tick);
        else requestAnimationFrame(tick);
      };
      tick();
    });
    v.pause();
    rec.stop();
    await done;
    actx?.close();
    setProgress(null);
    if (cancel.current) return;
    const blob = new Blob(chunks, { type: mime.split(";")[0] || "video/webm" });
    if (!blob.size) return setError("Export failed in this browser. Try Chrome or Edge.");
    setResult({ blob, url: URL.createObjectURL(blob), ext });
  };

  if (!file) return <Dropzone accept="video" maxMB={1000} onFiles={load} title="Upload a video" />;

  const len = Math.max(0, end - start);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card className="space-y-4">
        {result ? (
          <video src={result.url} controls className="max-h-[60vh] w-full rounded-xl bg-black" />
        ) : ratio ? (
          <div className="relative h-[420px] overflow-hidden rounded-2xl bg-slate-900">
            <Cropper video={url} crop={crop} zoom={zoom} aspect={ratio} onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(_, px) => setArea(px)} />
          </div>
        ) : (
          <video
            ref={preview}
            src={url}
            controls
            muted={mute}
            className="max-h-[60vh] w-full rounded-xl bg-black"
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (dur) return;
              setSize({ w: v.videoWidth, h: v.videoHeight });
              const set = (d: number) => { setDur(d); setEnd(d); };
              if (isFinite(v.duration)) return set(v.duration);
              // WebM files from MediaRecorder report Infinity until you seek to the end
              v.ontimeupdate = () => {
                if (isFinite(v.duration)) { v.ontimeupdate = null; set(v.duration); v.currentTime = 0; }
              };
              v.currentTime = 1e9;
            }}
          />
        )}
        {!result && dur > 0 && (
          <div className="space-y-2">
            <div className="relative h-2 rounded-full bg-slate-200">
              <div className="absolute h-2 rounded-full bg-gradient-to-r from-indigo-600 to-pink-500" style={{ left: `${(start / dur) * 100}%`, width: `${(len / dur) * 100}%` }} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`Start: ${fmtTime(start)}`}>
                <input type="range" min={0} max={dur} step={0.1} value={start} onChange={(e) => { const s = Math.min(+e.target.value, end - 0.5); setStart(s); if (preview.current) preview.current.currentTime = s; }} className="w-full accent-indigo-600" />
              </Field>
              <Field label={`End: ${fmtTime(end)}`}>
                <input type="range" min={0} max={dur} step={0.1} value={end} onChange={(e) => { const s = Math.max(+e.target.value, start + 0.5); setEnd(s); if (preview.current) preview.current.currentTime = Math.max(start, s - 1); }} className="w-full accent-indigo-600" />
              </Field>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <button onClick={() => preview.current && setStart(Math.min(preview.current.currentTime, end - 0.5))} disabled={!!ratio} className="btn-secondary">⇤ Start at current frame</button>
              <button onClick={() => preview.current && setEnd(Math.max(preview.current.currentTime, start + 0.5))} disabled={!!ratio} className="btn-secondary">End at current frame ⇥</button>
            </div>
          </div>
        )}
      </Card>

      <Card className="h-fit space-y-5">
        <p className="text-sm text-slate-600">🎬 <b className="break-all">{file.name}</b><br />{size.w}×{size.h} · {fmtTime(dur)} · {formatBytes(file.size)}</p>
        {!result && (
          <>
            <Field label="Crop">
              <Segmented value={ratio} onChange={(r) => { setRatio(r); setZoom(1); setCrop({ x: 0, y: 0 }); }} options={RATIOS} />
            </Field>
            {ratio > 0 && (
              <Field label="Zoom">
                <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="w-full accent-indigo-600" />
                <span className="mt-1 block text-xs font-normal text-slate-500">Drag the video to position the crop. Choose Original to set trim points.</span>
              </Field>
            )}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mute} onChange={(e) => setMute(e.target.checked)} className="accent-indigo-600" /> Remove audio</label>
            <p className="rounded-xl bg-slate-50 p-3 text-sm">New length: <b>{fmtTime(len)}</b> {dur > 0 && len < dur && <span className="text-emerald-700">(−{fmtTime(dur - len)})</span>}</p>
            {progress !== null ? (
              <>
                <Progress label="Exporting (plays through once, in real time)" pct={progress} />
                <button onClick={() => (cancel.current = true)} className="btn-secondary w-full">Cancel</button>
              </>
            ) : (
              <button onClick={exportVideo} disabled={!dur} className="btn-primary w-full">✂️ Export video</button>
            )}
          </>
        )}
        {result && (
          <>
            <p className="text-sm text-emerald-700">Done: {formatBytes(result.blob.size)} · {result.ext.toUpperCase()}</p>
            <button onClick={() => downloadBlob(result.blob, `${baseName(file.name)}-trimmed.${result.ext}`)} className="btn-primary w-full">⬇ Download video</button>
            <button onClick={() => setResult(null)} className="btn-secondary w-full">Edit again</button>
          </>
        )}
        <ErrorText>{error}</ErrorText>
        <button onClick={() => { setFile(null); setDur(0); setResult(null); }} className="w-full text-sm text-slate-500 hover:text-slate-800">Choose another video</button>
      </Card>
    </div>
  );
}
