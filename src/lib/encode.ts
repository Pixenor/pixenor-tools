export type OutFormat = "png" | "jpeg" | "webp" | "avif";

export const EXT: Record<OutFormat, string> = { png: "png", jpeg: "jpg", webp: "webp", avif: "avif" };

/** Encode a canvas in any format; AVIF uses a WASM encoder because most browsers can't encode it natively. */
export async function encodeCanvas(canvas: HTMLCanvasElement, format: OutFormat, quality = 0.85): Promise<Blob> {
  if (format === "avif") {
    const { default: encode } = await import("@jsquash/avif/encode.js");
    const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
    const buf = await encode(data, { quality: Math.round(quality * 100) });
    return new Blob([buf], { type: "image/avif" });
  }
  if (format === "jpeg") {
    // JPEG has no transparency: flatten onto white
    const c = document.createElement("canvas");
    c.width = canvas.width;
    c.height = canvas.height;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(canvas, 0, 0);
    canvas = c;
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), `image/${format}`, format === "png" ? undefined : quality)
  );
}
