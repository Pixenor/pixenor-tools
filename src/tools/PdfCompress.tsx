import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import Dropzone from "../components/Dropzone";
import Progress from "../components/Progress";
import { Card, ErrorText, Field, Segmented } from "../components/ui";
import { baseName, downloadBlob, formatBytes } from "../lib/image";
import { getPdfjs, pdfBlob } from "../lib/pdf";

const LEVELS = [
  { label: "Light", value: "light", dpi: 150, q: 0.8 },
  { label: "Medium", value: "medium", dpi: 110, q: 0.65 },
  { label: "Strong", value: "strong", dpi: 80, q: 0.5 },
];

export default function PdfCompress() {
  const [file, setFile] = useState<File | null>(null);
  const [level, setLevel] = useState("medium");
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<Blob | null>(null);
  const [error, setError] = useState("");

  const run = async () => {
    if (!file) return;
    setError("");
    setResult(null);
    setProgress(0);
    try {
      const { dpi, q } = LEVELS.find((l) => l.value === level)!;
      const pdfjs = await getPdfjs();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const out = await PDFDocument.create();
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: dpi / 72 });
        const c = document.createElement("canvas");
        c.width = Math.ceil(vp.width);
        c.height = Math.ceil(vp.height);
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
        await page.render({ canvas: c, canvasContext: ctx, viewport: vp }).promise;
        const jpg = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", q));
        const img = await out.embedJpg(await jpg.arrayBuffer());
        out.addPage([base.width, base.height]).drawImage(img, { x: 0, y: 0, width: base.width, height: base.height });
        setProgress(Math.round((i / doc.numPages) * 100));
      }
      doc.cleanup();
      setResult(pdfBlob(await out.save()));
    } catch (e) {
      console.error(e);
      setError("Compression failed. The PDF may be damaged or password protected.");
    } finally {
      setProgress(null);
    }
  };

  if (!file) return <Dropzone accept="pdf" onFiles={(f) => setFile(f[0])} maxMB={200} title="Upload a PDF to compress" />;

  const saved = result ? Math.round((1 - result.size / file.size) * 100) : 0;
  return (
    <Card className="mx-auto max-w-xl space-y-5">
      <p className="text-sm text-slate-600">📄 <b>{file.name}</b> · {formatBytes(file.size)}</p>
      <Field label="Compression level">
        <Segmented value={level} onChange={(v) => { setLevel(v); setResult(null); }} options={LEVELS.map((l) => ({ label: l.label, value: l.value }))} />
      </Field>
      <p className="text-xs text-slate-500">
        Pages are re-saved as optimised images. Great for scans and photo-heavy PDFs. Text will no longer be selectable.
      </p>
      {progress !== null && <Progress label="Compressing pages" pct={progress} />}
      <ErrorText>{error}</ErrorText>
      {result && (
        <div className={`rounded-2xl p-4 text-sm ${saved > 0 ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          {formatBytes(file.size)} → <b>{formatBytes(result.size)}</b>{" "}
          {saved > 0 ? `(${saved}% smaller)` : "(not smaller: this PDF is already well optimised, try a stronger level)"}
        </div>
      )}
      <div className="flex gap-2">
        <button onClick={() => { setFile(null); setResult(null); }} className="btn-secondary">Another PDF</button>
        {result ? (
          <button onClick={() => downloadBlob(result, `${baseName(file.name)}-compressed.pdf`)} className="btn-primary ml-auto">⬇ Download</button>
        ) : (
          <button onClick={run} disabled={progress !== null} className="btn-primary ml-auto">Compress PDF</button>
        )}
      </div>
    </Card>
  );
}
