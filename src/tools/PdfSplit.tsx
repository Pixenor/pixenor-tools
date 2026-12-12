import { useEffect, useState } from "react";
import { PDFDocument } from "pdf-lib";
import Dropzone from "../components/Dropzone";
import { Card, ErrorText, Field, Segmented, inputCls } from "../components/ui";
import { baseName, downloadBlob, formatBytes, zipAndDownload } from "../lib/image";
import { loadPdf, parseRanges, pdfBlob, pdfThumb } from "../lib/pdf";

type Mode = "all" | "ranges" | "extract";

export default function PdfSplit() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState(0);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>("all");
  const [ranges, setRanges] = useState("1-2, 3-");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) return;
    let alive = true;
    (async () => {
      try {
        const n = (await loadPdf(file)).getPageCount();
        if (!alive) return;
        setPages(n);
        setRanges(n > 2 ? `1-${Math.ceil(n / 2)}, ${Math.ceil(n / 2) + 1}-${n}` : "1");
        const t: string[] = [];
        for (let i = 1; i <= Math.min(n, 24) && alive; i++) {
          t.push(await pdfThumb(file, i, 120));
          setThumbs([...t]);
        }
      } catch {
        setError("This PDF could not be opened.");
      }
    })();
    return () => { alive = false; };
  }, [file]);

  const split = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const src = await loadPdf(file);
      const groups = mode === "all" ? Array.from({ length: pages }, (_, i) => [i]) : parseRanges(ranges, pages);
      const make = async (idx: number[]) => {
        const out = await PDFDocument.create();
        (await out.copyPages(src, idx)).forEach((p) => out.addPage(p));
        return pdfBlob(await out.save());
      };
      const name = baseName(file.name);
      if (mode === "extract") {
        downloadBlob(await make(groups.flat()), `${name}-extracted.pdf`);
      } else {
        const files = [];
        for (const gp of groups) {
          const label = gp.length === 1 ? `${gp[0] + 1}` : `${gp[0] + 1}-${gp[gp.length - 1] + 1}`;
          files.push({ name: `${name}-p${label}.pdf`, blob: await make(gp) });
        }
        if (files.length === 1) downloadBlob(files[0].blob, files[0].name);
        else await zipAndDownload(files, `${name}-split.zip`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Split failed");
    } finally {
      setBusy(false);
    }
  };

  if (!file) return <Dropzone accept="pdf" onFiles={(f) => setFile(f[0])} maxMB={200} title="Upload a PDF to split" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <p className="mb-3 text-sm text-slate-600">📄 <b>{file.name}</b> · {pages} pages · {formatBytes(file.size)}</p>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {thumbs.map((t, i) => (
            <figure key={i} className="text-center text-xs text-slate-500">
              <img src={t} alt={`Page ${i + 1}`} className="w-full rounded-md shadow ring-1 ring-slate-200" />
              <figcaption className="mt-1">{i + 1}</figcaption>
            </figure>
          ))}
        </div>
        {pages > 24 && <p className="mt-3 text-xs text-slate-500">Showing the first 24 pages.</p>}
      </Card>
      <Card className="h-fit space-y-5">
        <Field label="How to split">
          <Segmented value={mode} onChange={setMode} options={[{ label: "Every page", value: "all" }, { label: "By ranges", value: "ranges" }, { label: "Extract pages", value: "extract" }]} />
        </Field>
        {mode !== "all" && (
          <Field label={mode === "ranges" ? "Ranges (one file each)" : "Pages to keep (one file)"}>
            <input value={ranges} onChange={(e) => setRanges(e.target.value)} className={inputCls} placeholder="1-3, 5, 8-" />
            <span className="mt-1 block text-xs font-normal text-slate-500">Example: 1-3, 5, 8- (8- means 8 to the end)</span>
          </Field>
        )}
        <ErrorText>{error}</ErrorText>
        <button onClick={split} disabled={busy || !pages} className="btn-primary w-full">{busy ? "Splitting…" : "Split & download"}</button>
        <button onClick={() => { setFile(null); setThumbs([]); setPages(0); }} className="w-full text-sm text-slate-500 hover:text-slate-800">Choose another PDF</button>
      </Card>
    </div>
  );
}
