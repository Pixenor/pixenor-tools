import { useState } from "react";
import { PDFDocument } from "pdf-lib";
import Dropzone from "../components/Dropzone";
import FileList from "../components/FileList";
import { Card, Field, Segmented } from "../components/ui";
import { downloadBlob, fileToImage, imageToCanvas } from "../lib/image";
import { pdfBlob } from "../lib/pdf";

type Item = { file: File; url: string };
const SIZES: Record<string, [number, number] | null> = { a4: [595.28, 841.89], letter: [612, 792], fit: null };

export default function ImageToPdf() {
  const [items, setItems] = useState<Item[]>([]);
  const [size, setSize] = useState("a4");
  const [margin, setMargin] = useState(20);
  const [busy, setBusy] = useState(false);

  const add = (files: File[]) => setItems((s) => [...s, ...files.map((file) => ({ file, url: URL.createObjectURL(file) }))]);

  const make = async () => {
    setBusy(true);
    try {
      const out = await PDFDocument.create();
      for (const it of items) {
        const img = await fileToImage(it.file);
        const c = imageToCanvas(img, 3000, "#ffffff");
        const jpg = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.9));
        const emb = await out.embedJpg(await jpg.arrayBuffer());
        const dims = SIZES[size];
        if (!dims) {
          const w = (c.width * 72) / 150;
          const h = (c.height * 72) / 150;
          out.addPage([w + margin * 2, h + margin * 2]).drawImage(emb, { x: margin, y: margin, width: w, height: h });
          continue;
        }
        let [pw, ph] = dims;
        if (c.width > c.height) [pw, ph] = [ph, pw]; // landscape image → landscape page
        const s = Math.min((pw - margin * 2) / c.width, (ph - margin * 2) / c.height);
        const w = c.width * s;
        const h = c.height * s;
        out.addPage([pw, ph]).drawImage(emb, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      }
      downloadBlob(pdfBlob(await out.save()), "pixenor-images.pdf");
    } finally {
      setBusy(false);
    }
  };

  if (!items.length) return <Dropzone multiple onFiles={add} title="Add images to turn into a PDF" />;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card className="space-y-4">
        <FileList
          items={items}
          onChange={setItems}
          render={(it) => (
            <div className="flex items-center gap-3 text-sm">
              <img src={it.url} alt="" className="h-12 w-12 rounded-lg object-cover" />
              <span className="truncate font-medium">{it.file.name}</span>
            </div>
          )}
        />
        <Dropzone multiple compact onFiles={add} title="Add more images" />
      </Card>
      <Card className="h-fit space-y-5">
        <Field label="Page size">
          <Segmented value={size} onChange={setSize} options={[{ label: "A4", value: "a4" }, { label: "Letter", value: "letter" }, { label: "Fit image", value: "fit" }]} />
        </Field>
        <Field label={`Margin: ${margin} pt`}>
          <input type="range" min={0} max={72} value={margin} onChange={(e) => setMargin(+e.target.value)} className="w-full accent-indigo-600" />
        </Field>
        <p className="text-xs text-slate-500">One image per page, in the order shown. Landscape photos get landscape pages.</p>
        <button onClick={make} disabled={busy} className="btn-primary w-full">{busy ? "Creating PDF…" : `Create PDF (${items.length} page${items.length > 1 ? "s" : ""})`}</button>
      </Card>
    </div>
  );
}
