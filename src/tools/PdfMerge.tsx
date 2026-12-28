import { useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import Dropzone from "../components/Dropzone";
import FileList from "../components/FileList";
import { Card, ErrorText } from "../components/ui";
import { downloadBlob, formatBytes } from "../lib/image";
import { loadPdf, pdfBlob } from "../lib/pdf";
import { shrinkPdfImages } from "../lib/pdfShrink";

type Item = { file: File; pages: number };

const QUALITIES = [
  { id: "high", label: "High resolution", hint: "Original quality, best for printing" },
  { id: "medium", label: "Medium", hint: "Good for email and sharing", shrink: { maxSide: 1800, quality: 0.72 } },
  { id: "low", label: "Low", hint: "Smallest file, fine on a phone", shrink: { maxSide: 1100, quality: 0.5 } },
];

type Results = Record<string, Blob | "failed">;

export default function PdfMerge() {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<Results | null>(null);
  const run = useRef(0);

  // A merged file no longer matches once the list changes, so its downloads go away.
  const changeItems = (next: Item[] | ((s: Item[]) => Item[])) => {
    run.current++;
    setResults(null);
    setItems(next);
  };

  const add = async (files: File[]) => {
    setError("");
    const next: Item[] = [];
    const failed: string[] = [];
    for (const file of files) {
      try {
        const pdf = await loadPdf(file);
        if (pdf.isEncrypted) throw new Error("Protected"); // its pages would come out blank
        next.push({ file, pages: pdf.getPageCount() });
      } catch {
        failed.push(file.name);
      }
    }
    if (failed.length) setError(`Could not open ${failed.join(", ")} (damaged or password protected).`);
    if (next.length) changeItems((s) => [...s, ...next]);
  };

  const merge = async () => {
    const id = ++run.current;
    setBusy(true);
    setError("");
    setResults(null);
    try {
      const out = await PDFDocument.create();
      for (const it of items) {
        const src = await loadPdf(it.file);
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach((p) => out.addPage(p));
      }
      const bytes = await out.save();
      if (id !== run.current) return;
      const high = pdfBlob(bytes);
      setResults({ high });
      for (const q of QUALITIES) {
        if (!q.shrink) continue;
        let blob: Blob | "failed";
        try {
          const small = pdfBlob(await shrinkPdfImages(bytes, q.shrink));
          blob = small.size < high.size ? small : high;
        } catch (e) {
          console.error(e);
          blob = "failed";
        }
        if (id !== run.current) return;
        setResults((s) => ({ ...s, [q.id]: blob }));
      }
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
        onChange={changeItems}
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
        <button onClick={merge} disabled={busy || items.length < 2} className="btn-primary ml-auto">{busy && !results ? "Merging…" : "Merge PDFs"}</button>
      </div>
      {results && <Downloads results={results} />}
    </Card>
  );
}

function Downloads({ results }: { results: Results }) {
  const { high, low } = results;
  const sameSize = high instanceof Blob && low instanceof Blob && low.size > high.size * 0.95;
  return (
    <div className="space-y-3 border-t border-slate-200 pt-4">
      <p className="font-semibold">Your PDF is merged. Choose a quality to download:</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {QUALITIES.map((q) => {
          const file = results[q.id];
          const ready = file instanceof Blob;
          return (
            <button
              key={q.id}
              type="button"
              disabled={!ready}
              onClick={() => ready && downloadBlob(file, `pixenor-merged-${q.id}.pdf`)}
              className="rounded-2xl p-4 text-left ring-1 ring-slate-200 hover:bg-slate-50 hover:ring-indigo-500 disabled:opacity-60"
            >
              <span className="block font-semibold">⬇ {q.label}</span>
              <span className="block text-sm font-medium text-indigo-600 dark:text-indigo-400">
                {ready ? formatBytes(file.size) : file === "failed" ? "Not available" : "Preparing…"}
              </span>
              <span className="mt-1 block text-xs text-slate-500">{q.hint}</span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-slate-500">
        {sameSize
          ? "These PDFs have few pictures that can be made smaller, so the sizes are about the same."
          : "Medium and Low make pictures and scanned pages smaller. Typed text stays sharp and selectable."}
      </p>
    </div>
  );
}
