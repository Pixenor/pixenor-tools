import { PDFDocument } from "pdf-lib";

export async function loadPdf(file: Blob) {
  return PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
}

export function pdfBlob(bytes: Uint8Array) {
  return new Blob([bytes.slice().buffer], { type: "application/pdf" });
}

/** Parse "1-3, 5, 8-" into groups of 0-based page indexes. */
export function parseRanges(input: string, pageCount: number): number[][] {
  const groups: number[][] = [];
  for (const part of input.split(",").map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d*)\s*-\s*(\d*)$/);
    let a: number, b: number;
    if (m) {
      a = m[1] ? +m[1] : 1;
      b = m[2] ? +m[2] : pageCount;
    } else if (/^\d+$/.test(part)) {
      a = b = +part;
    } else throw new Error(`"${part}" is not a valid page range`);
    if (a < 1 || b > pageCount || a > b) throw new Error(`"${part}" is outside 1–${pageCount}`);
    groups.push(Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i));
  }
  if (!groups.length) throw new Error("Enter at least one page range");
  return groups;
}

let pdfjsReady: Promise<typeof import("pdfjs-dist")> | null = null;
export function getPdfjs() {
  pdfjsReady ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    return m;
  });
  return pdfjsReady;
}

/** Render the first page of a PDF to a small data URL thumbnail. */
export async function pdfThumb(file: Blob, page = 1, width = 160): Promise<string> {
  const pdfjs = await getPdfjs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const p = await doc.getPage(page);
  const vp0 = p.getViewport({ scale: 1 });
  const vp = p.getViewport({ scale: width / vp0.width });
  const c = document.createElement("canvas");
  c.width = vp.width;
  c.height = vp.height;
  await p.render({ canvas: c, canvasContext: c.getContext("2d")!, viewport: vp }).promise;
  const url = c.toDataURL("image/jpeg", 0.7);
  doc.cleanup();
  return url;
}
