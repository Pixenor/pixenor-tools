import { useState } from "react";
import Dropzone from "../components/Dropzone";
import Progress from "../components/Progress";
import { Card, ErrorText, Field, inputCls } from "../components/ui";
import { baseName, downloadBlob } from "../lib/image";

const LANGS = [
  { code: "eng", label: "English" },
  { code: "ben", label: "বাংলা (Bengali)" },
  { code: "eng+ben", label: "English + বাংলা" },
  { code: "hin", label: "हिन्दी (Hindi)" },
  { code: "ara", label: "العربية (Arabic)" },
  { code: "urd", label: "اردو (Urdu)" },
  { code: "spa", label: "Español" },
  { code: "fra", label: "Français" },
  { code: "deu", label: "Deutsch" },
  { code: "chi_sim", label: "中文 (Simplified)" },
  { code: "jpn", label: "日本語" },
];

export default function Ocr() {
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState("");
  const [lang, setLang] = useState("eng");
  const [status, setStatus] = useState<{ label: string; pct?: number } | null>(null);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    if (!file) return;
    setError("");
    setStatus({ label: "Loading OCR engine" });
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker(lang.split("+"), 1, {
        logger: (m: { status: string; progress: number }) =>
          setStatus({ label: m.status.replace(/^\w/, (c) => c.toUpperCase()), pct: Math.round(m.progress * 100) }),
      });
      const { data } = await worker.recognize(file);
      await worker.terminate();
      setText(data.text.trim() || "(No text found)");
    } catch (e) {
      console.error(e);
      setError("Text recognition failed. Check your connection and try again.");
    } finally {
      setStatus(null);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (!file) return <Dropzone onFiles={(f) => { setFile(f[0]); setSrc(URL.createObjectURL(f[0])); setText(""); }} title="Upload an image with text" />;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="space-y-4">
        <div className="flex h-[360px] items-center justify-center overflow-hidden rounded-2xl bg-slate-100">
          <img src={src} alt="" className="max-h-full max-w-full object-contain" />
        </div>
        <Field label="Language in the image">
          <select value={lang} onChange={(e) => setLang(e.target.value)} className={inputCls}>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </Field>
        {status && <Progress label={status.label} pct={status.pct} />}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <button onClick={() => { setFile(null); setText(""); }} className="btn-secondary">Another image</button>
          <button onClick={run} disabled={!!status} className="btn-primary ml-auto">{status ? "Reading…" : "🔍 Extract text"}</button>
        </div>
      </Card>
      <Card className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">Extracted text</h3>
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Text will appear here. You can edit it before copying." className={`${inputCls} min-h-[360px] flex-1 font-mono`} />
        <div className="flex gap-2">
          <button onClick={copy} disabled={!text} className="btn-secondary">{copied ? "✓ Copied" : "Copy"}</button>
          <button onClick={() => downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), `${baseName(file.name)}.txt`)} disabled={!text} className="btn-secondary">⬇ .txt</button>
        </div>
      </Card>
    </div>
  );
}
