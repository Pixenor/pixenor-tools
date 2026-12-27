import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from "react";
import Dropzone from "../components/Dropzone";
import Progress from "../components/Progress";
import { Card, ErrorText, Field, inputCls, Segmented } from "../components/ui";
import { extractAudio, linkName, parseVideoLink, UserError, type AudioFormat } from "../lib/audio";
import { baseName, downloadBlob, formatBytes } from "../lib/image";

type Result = { blob: Blob; url: string; name: string };

export default function VideoToAudio() {
  const [link, setLink] = useState("");
  const [source, setSource] = useState<File | URL | null>(null);
  const [format, setFormat] = useState<AudioFormat>("mp3");
  const [kbps, setKbps] = useState(192);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const job = useRef<AbortController | null>(null);

  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  const name = source instanceof URL ? linkName(source) : source?.name ?? "";
  const busy = progress !== null;

  const pick = (s: File | URL | null) => {
    setSource(s);
    setResult(null);
    setError("");
  };

  /** Opens a link and starts on it straight away with the chosen format. */
  const openLink = (text: string) => {
    try {
      const url = parseVideoLink(text);
      pick(url);
      void run(url);
    } catch (err) {
      setError(err instanceof UserError ? err.message : "That link can't be used.");
    }
  };

  const submitLink = (e: FormEvent) => {
    e.preventDefault();
    openLink(link);
  };

  const pasteLink = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text").trim();
    if (!/^https?:\/\/\S+$/i.test(text)) return;
    e.preventDefault();
    setLink(text);
    openLink(text);
  };

  const run = async (source: File | URL) => {
    const ctl = (job.current = new AbortController());
    setError("");
    setResult(null);
    setProgress(0);
    try {
      const { blob, ext } = await extractAudio(source, { format, kbps }, (p) => !ctl.signal.aborted && setProgress(p), ctl.signal);
      if (!ctl.signal.aborted) setResult({ blob, url: URL.createObjectURL(blob), name: `${baseName(source instanceof URL ? linkName(source) : source.name)}.${ext}` });
    } catch (e) {
      if (!ctl.signal.aborted) setError((e as Error).message);
    } finally {
      if (job.current === ctl) setProgress(null);
    }
  };

  if (!source)
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <Card>
          <form onSubmit={submitLink} className="space-y-3">
            <Field label="Video link">
              <input value={link} onChange={(e) => { setLink(e.target.value); setError(""); }} onPaste={pasteLink} inputMode="url" placeholder="Paste a video link" className={inputCls} />
            </Field>
            <ErrorText>{error}</ErrorText>
            <div className="flex items-center gap-4">
              <p className="text-xs text-slate-500">Paste a link to a public Facebook video, or straight to a video file (MP4, WEBM, MOV), and it starts by itself. YouTube and TikTok links don't work.</p>
              <button disabled={!link.trim()} className="btn-primary ml-auto shrink-0">Use link</button>
            </div>
          </form>
        </Card>
        <Dropzone accept="video" onFiles={(f) => pick(f[0])} maxMB={2000} title="Or upload a video" />
        <p className="text-center text-xs text-slate-500">Only use videos that are yours or that you have permission to use.</p>
      </div>
    );

  return (
    <Card className="mx-auto max-w-xl space-y-5">
      <p className="text-sm break-all text-slate-600">
        {source instanceof URL ? "🔗" : "🎬"} <b>{name}</b> · {source instanceof URL ? source.hostname : formatBytes(source.size)}
      </p>
      <fieldset disabled={busy} className="space-y-5 disabled:opacity-60">
        <Field label="Save as">
          <Segmented
            value={format}
            onChange={(v) => { setFormat(v); setResult(null); }}
            options={[{ label: "MP3", value: "mp3" }, { label: "WAV", value: "wav" }, { label: "Original", value: "original" }]}
          />
        </Field>
        {format === "mp3" && (
          <Field label="Quality">
            <Segmented
              value={kbps}
              onChange={(v) => { setKbps(v); setResult(null); }}
              options={[{ label: "Small (128 kbps)", value: 128 }, { label: "Good (192 kbps)", value: 192 }, { label: "Best (320 kbps)", value: 320 }]}
            />
          </Field>
        )}
      </fieldset>
      {format === "original" && <p className="text-xs text-slate-500">Copies the sound exactly as it is in the video, with no quality loss. Fastest option.</p>}
      {busy && <Progress label="Taking out the sound" pct={progress} />}
      <ErrorText>{error}</ErrorText>
      {result && (
        <div className="space-y-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800">
          <p className="break-all">Done: <b>{result.name}</b> · {formatBytes(result.blob.size)}</p>
          <audio src={result.url} controls className="w-full" />
        </div>
      )}
      <div className="flex gap-2">
        {busy ? (
          <button onClick={() => { job.current?.abort(); setProgress(null); }} className="btn-secondary">Cancel</button>
        ) : (
          <button onClick={() => pick(null)} className="btn-secondary">Another video</button>
        )}
        {result ? (
          <button onClick={() => downloadBlob(result.blob, result.name)} className="btn-primary ml-auto">⬇ Download audio</button>
        ) : (
          <button onClick={() => run(source)} disabled={busy} className="btn-primary ml-auto">Get audio</button>
        )}
      </div>
    </Card>
  );
}
