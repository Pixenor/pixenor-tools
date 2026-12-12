import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import Dropzone from "../components/Dropzone";
import FileList from "../components/FileList";
import { Card, ErrorText } from "../components/ui";
import { downloadBlob, formatBytes } from "../lib/image";
import { loadPdf, pdfBlob } from "../lib/pdf";

type Item = { file: File; pages: number };

export default function PdfMerge() {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const add = async (files: File[]) => {
    setError("");
    const next: Item[] = [];
    for (const file of files) {
      try {
        next.push({ file, pages: (await loadPdf(file)).getPageCount() });
      } catch {
        setError(`${file.name} could not be opened (damaged or password protected).`);
      }
    }
    setItems((s) => [...s, ...next]);
  };

  const merge = async () => {
    setBusy(true);
    setError("");
    try {
      const out = await PDFDocument.create();
      for (const it of items) {
        const src = await loadPdf(it.file);
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach((p) => out.addPage(p));
      }
      downloadBlob(pdfBlob(await out.save()), "pixenor-merged.pdf");
    } catch (e) {
      console.error(e);
      setError("Merging failed. One of the files may be damaged.");
    } finally {
      setBusy(false);
    }
  };

  if (!items.length) return <Dropzone accept="pdf" multiple onFiles={add} maxMB={200} title="Add PDFs to merge" />;

  return (
    <Card className="mx-auto max-w-3xl space-y-4">
      <FileList
        items={items}
        onChange={setItems}
        render={(it) => (
          <div className="text-sm">
            <p className="truncate font-medium">📄 {it.file.name}</p>
            <p className="text-slate-500">{it.pages} pages · {formatBytes(it.file.size)}</p>
          </div>
        )}
      />
      <Dropzone accept="pdf" multiple compact onFiles={add} maxMB={200} title="Add more PDFs" />
      <ErrorText>{error}</ErrorText>
      <div className="flex items-center gap-3">
        <p className="text-sm text-slate-500">{items.reduce((a, i) => a + i.pages, 0)} pages total. Use ▲▼ to set the order.</p>
        <button onClick={merge} disabled={busy || items.length < 2} className="btn-primary ml-auto">{busy ? "Merging…" : "Merge & download"}</button>
      </div>
    </Card>
  );
}
