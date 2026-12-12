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
  flip = { horizontal: false, vertical: false }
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
  out.getContext("2d")!.drawImage(
    rotated,
    crop.x, crop.y, crop.width, crop.height,
    0, 0, crop.width, crop.height
  );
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
}

export function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "") || "image";
}
