import { useEffect, useRef, useState } from "react";
import { ToolLink } from "../lib/route";
import { Card, ErrorText, Field, Segmented } from "../components/ui";
import { downloadBlob, formatBytes } from "../lib/image";
import { canCaptureScreen, fmtTime, handoff, pickRecorderType, stamp } from "../lib/media";

type State = "idle" | "countdown" | "recording" | "paused" | "done";

export default function ScreenRecorder() {
  const [state, setState] = useState<State>("idle");
  const [mic, setMic] = useState(true);
  const [sysAudio, setSysAudio] = useState(true);
  const [quality, setQuality] = useState<"720" | "1080">("1080");
  const [countdown, setCountdown] = useState(3);
  const [count, setCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<{ blob: Blob; url: string; ext: string } | null>(null);
  const [error, setError] = useState("");
  const live = useRef<HTMLVideoElement>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const streams = useRef<MediaStream[]>([]);
  const timer = useRef<number>(0);
  const audioCtx = useRef<AudioContext | null>(null);

  const cleanup = () => {
    streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    streams.current = [];
    audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
    clearInterval(timer.current);
  };
  useEffect(() => cleanup, []);

  const start = async () => {
    setError("");
    try {
      const h = quality === "1080" ? 1080 : 720;
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: { height: { ideal: h }, frameRate: { ideal: 30 } },
        audio: sysAudio,
      } as DisplayMediaStreamOptions);
      streams.current.push(display);
      let micStream: MediaStream | null = null;
      if (mic) {
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
          streams.current.push(micStream);
        } catch {
          setError("Microphone was blocked, recording without it.");
        }
      }
      // Mix system sound and mic into one audio track
      const tracks: MediaStreamTrack[] = [...display.getVideoTracks()];
      const audioSources = [display, micStream].filter((s): s is MediaStream => !!s && s.getAudioTracks().length > 0);
      if (audioSources.length === 1) tracks.push(audioSources[0].getAudioTracks()[0]);
      else if (audioSources.length > 1) {
        const ctx = new AudioContext();
        audioCtx.current = ctx;
        const dest = ctx.createMediaStreamDestination();
        audioSources.forEach((s) => ctx.createMediaStreamSource(s).connect(dest));
        tracks.push(dest.stream.getAudioTracks()[0]);
      }
      const stream = new MediaStream(tracks);
      if (live.current) {
        live.current.srcObject = display;
        live.current.play().catch(() => {});
      }
      // Stop when the user clicks the browser's own "Stop sharing" button
      display.getVideoTracks()[0].addEventListener("ended", () => rec.current?.state !== "inactive" && rec.current?.stop());

      for (let s = countdown; s > 0; s--) {
        setState("countdown");
        setCount(s);
        await new Promise((r) => setTimeout(r, 1000));
      }

      const { mime, ext } = pickRecorderType();
      const chunks: Blob[] = [];
      const r = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: quality === "1080" ? 6_000_000 : 3_500_000 });
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        const blob = new Blob(chunks, { type: mime.split(";")[0] || "video/webm" });
        setResult({ blob, url: URL.createObjectURL(blob), ext });
        setState("done");
        cleanup();
        if (live.current) live.current.srcObject = null;
      };
      rec.current = r;
      r.start(1000);
      setElapsed(0);
      setState("recording");
      timer.current = window.setInterval(() => rec.current?.state === "recording" && setElapsed((x) => x + 1), 1000);
    } catch (e) {
      cleanup();
      setState("idle");
      if ((e as Error).name !== "NotAllowedError") setError("Could not start recording. Try again and pick a screen, window or tab.");
    }
  };

  const pause = () => {
    if (rec.current?.state === "recording") { rec.current.pause(); setState("paused"); }
    else if (rec.current?.state === "paused") { rec.current.resume(); setState("recording"); }
  };

  if (!canCaptureScreen() || typeof MediaRecorder === "undefined")
    return <Card className="mx-auto max-w-xl text-center">Screen recording needs a desktop browser like Chrome, Edge or Firefox. Phones don't allow it.</Card>;

  const recording = state === "recording" || state === "paused" || state === "countdown";
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card className="relative flex min-h-[420px] items-center justify-center overflow-hidden !bg-ink">
        {state === "done" && result ? (
          <video src={result.url} controls className="max-h-[70vh] max-w-full rounded-lg" />
        ) : (
          <>
            <video ref={live} muted playsInline className={`max-h-[70vh] max-w-full rounded-lg ${recording ? "" : "hidden"}`} />
            {!recording && (
              <div className="text-center text-white/70">
                <div className="text-5xl">🎥</div>
                <p className="mt-3">Press <b>Start recording</b>, then pick a screen, window or tab.</p>
              </div>
            )}
          </>
        )}
        {state === "countdown" && <span className="absolute text-8xl font-extrabold text-white drop-shadow-lg">{count}</span>}
        {(state === "recording" || state === "paused") && (
          <span className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/70 px-3 py-1 text-sm font-semibold text-white">
            <span className={`h-2.5 w-2.5 rounded-full ${state === "recording" ? "animate-pulse bg-red-500" : "bg-amber-400"}`} />
            {state === "paused" ? "Paused" : "REC"} {fmtTime(elapsed)}
          </span>
        )}
      </Card>

      <Card className="h-fit space-y-5">
        {!recording && state !== "done" && (
          <>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mic} onChange={(e) => setMic(e.target.checked)} className="accent-indigo-600" /> 🎙️ Record microphone</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sysAudio} onChange={(e) => setSysAudio(e.target.checked)} className="accent-indigo-600" /> 🔊 Record system / tab sound</label>
            <Field label="Quality"><Segmented value={quality} onChange={setQuality} options={[{ label: "720p", value: "720" }, { label: "1080p", value: "1080" }]} /></Field>
            <Field label="Countdown"><Segmented value={countdown} onChange={setCountdown} options={[{ label: "None", value: 0 }, { label: "3 s", value: 3 }, { label: "5 s", value: 5 }]} /></Field>
            <button onClick={start} className="btn-primary w-full">⏺ Start recording</button>
            <p className="text-xs text-slate-500">Tip: in Chrome, tick "Share tab audio" or "Share system audio" in the picker to include sound.</p>
          </>
        )}
        {(state === "recording" || state === "paused") && (
          <div className="flex gap-2">
            <button onClick={pause} className="btn-secondary flex-1">{state === "paused" ? "▶ Resume" : "⏸ Pause"}</button>
            <button onClick={() => rec.current?.stop()} className="btn-primary flex-1">⏹ Stop</button>
          </div>
        )}
        {state === "done" && result && (
          <>
            <p className="text-sm text-slate-600">{fmtTime(elapsed)} · {formatBytes(result.blob.size)} · {result.ext.toUpperCase()}</p>
            <button onClick={() => downloadBlob(result.blob, `screen-recording-${stamp()}.${result.ext}`)} className="btn-primary w-full">⬇ Download video</button>
            <ToolLink to="video-trim" onClick={() => (handoff.file = new File([result.blob], `screen-recording-${stamp()}.${result.ext}`, { type: result.blob.type }))} className="btn-secondary block w-full text-center">✂️ Edit this video</ToolLink>
            <button onClick={() => { URL.revokeObjectURL(result.url); setResult(null); setState("idle"); }} className="w-full text-sm text-slate-500 hover:text-slate-800">New recording</button>
          </>
        )}
        <ErrorText>{error}</ErrorText>
        <p className="text-xs text-slate-500">Recorded in your browser. Nothing is uploaded.</p>
      </Card>
    </div>
  );
}
