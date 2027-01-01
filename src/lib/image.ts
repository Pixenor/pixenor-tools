import { FILE_READY, type ReadyFile } from "./office";
export type PixelCrop = { x: number; y: number; width: number; height: number };

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type = "image/png", quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), type, quality)
  );
}

/** Crop (with rotation and flip) an image and return a PNG blob. */
export async function cropImage(
  src: string,
  crop: PixelCrop,
  rotation = 0,
  flip = { horizontal: false, vertical: false },
  bg: string | null = null
): Promise<Blob> {
  const image = await loadImage(src);
  const rad = (rotation * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  const bW = image.width * cos + image.height * sin;
  const bH = image.width * sin + image.height * cos;

  const rotated = document.createElement("canvas");
  rotated.width = bW;
  rotated.height = bH;
  const rctx = rotated.getContext("2d")!;
  rctx.translate(bW / 2, bH / 2);
  rctx.rotate(rad);
  rctx.scale(flip.horizontal ? -1 : 1, flip.vertical ? -1 : 1);
  rctx.drawImage(image, -image.width / 2, -image.height / 2);

  const out = document.createElement("canvas");
  out.width = Math.round(crop.width);
  out.height = Math.round(crop.height);
  const octx = out.getContext("2d")!;
  // The crop box may extend past the image: fill that space with the background colour
  if (bg) {
    octx.fillStyle = bg;
    octx.fillRect(0, 0, out.width, out.height);
  }
  octx.drawImage(rotated, -Math.round(crop.x), -Math.round(crop.y));
  return canvasToBlob(out);
}

/** Put a transparent PNG on a solid colour (or keep transparent when color is null). */
export async function exportWithBackground(
  src: string,
  color: string | null,
  format: "png" | "jpeg" | "webp"
): Promise<Blob> {
  const image = await loadImage(src);
  const c = document.createElement("canvas");
  c.width = image.width;
  c.height = image.height;
  const ctx = c.getContext("2d")!;
  const fill = color ?? (format === "jpeg" ? "#ffffff" : null);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.drawImage(image, 0, 0);
  return canvasToBlob(c, `image/${format}`, 0.92);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  dispatchEvent(new CustomEvent<ReadyFile>(FILE_READY, { detail: { blob, name: filename } }));
}

export function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "") || "image";
}

export function canvasBlob(canvas: HTMLCanvasElement, type = "image/png", quality?: number): Promise<Blob> {
  return canvasToBlob(canvas, type, quality);
}

/** Decode any browser-readable image file into an HTMLImageElement. */
export async function fileToImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    await img.decode().catch(() => {});
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

/** Draw an image into a new canvas, optionally scaled so the longest side is <= maxSide. */
export function imageToCanvas(img: HTMLImageElement | HTMLCanvasElement, maxSide = Infinity, bg?: string) {
  const w0 = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  const h0 = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const s = Math.min(1, maxSide / Math.max(w0, h0));
  const c = document.createElement("canvas");
  c.width = Math.round(w0 * s);
  c.height = Math.round(h0 * s);
  const ctx = c.getContext("2d")!;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export async function zipAndDownload(files: { name: string; blob: Blob }[], zipName: string) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const used = new Set<string>();
  for (const f of files) {
    let name = f.name;
    for (let i = 2; used.has(name); i++) name = f.name.replace(/(\.[^.]+)?$/, `-${i}$1`);
    used.add(name);
    zip.file(name, f.blob);
  }
  downloadBlob(await zip.generateAsync({ type: "blob" }), zipName);
}

/** fetch() a large model file once and keep it in the browser cache for next time. */
export async function fetchCached(url: string, onProgress?: (pct: number) => void): Promise<ArrayBuffer> {
  const cacheName = "pixenor-models";
  let cache: Cache | null = null;
  try {
    cache = await caches.open(cacheName);
    const hit = await cache.match(url);
    if (hit) {
      onProgress?.(100);
      return hit.arrayBuffer();
    }
  } catch {
    cache = null;
  }
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status})`);
  const total = Number(res.headers.get("content-length")) || 0;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    if (total) onProgress?.(Math.round((got / total) * 100));
  }
  const buf = new Uint8Array(got);
  let o = 0;
  for (const c of chunks) {
    buf.set(c, o);
    o += c.length;
  }
  try {
    await cache?.put(url, new Response(buf.slice().buffer));
  } catch {
    /* storage full or unavailable: fine */
  }
  return buf.buffer;
}
