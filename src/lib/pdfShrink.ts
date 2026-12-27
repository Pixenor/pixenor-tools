import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFObject, PDFRawStream, PDFRef } from "pdf-lib";

/** maxSide caps the longer side of every picture in pixels. On a full A4 page 1800 px is about 150 dpi, 1100 px about 95 dpi. */
export type ShrinkLevel = { maxSide: number; quality: number };

const name = (s: string) => PDFName.of(s);
const PLAIN_FILTERS = ["FlateDecode", "LZWDecode", "ASCII85Decode", "ASCIIHexDecode", "RunLengthDecode"].map(name);

/**
 * Lower the resolution of the pictures inside a PDF. Text and drawings are left alone, so they stay sharp and selectable.
 * Pictures in formats the browser can't safely re-save (CMYK, JPEG 2000, fax scans, masks) are kept as they are.
 */
export async function shrinkPdfImages(bytes: Uint8Array, level: ShrinkLevel): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const objects = doc.context.enumerateIndirectObjects();

  // Transparency masks must stay greyscale, and the JPEGs made here are colour.
  const masks = new Set<PDFRef>();
  for (const [, obj] of objects) {
    if (!(obj instanceof PDFRawStream)) continue;
    for (const key of ["SMask", "Mask"]) {
      const m = obj.dict.get(name(key));
      if (m instanceof PDFRef) masks.add(m);
    }
  }

  for (const [ref, obj] of objects) {
    if (!(obj instanceof PDFRawStream) || masks.has(ref) || obj.dict.lookup(name("Subtype")) !== name("Image")) continue;
    try {
      const smaller = await shrinkImage(obj, level);
      if (smaller) doc.context.assign(ref, smaller);
    } catch (e) {
      console.warn("Kept a picture as it was", e);
    }
  }
  return doc.save();
}

async function shrinkImage(img: PDFRawStream, { maxSide, quality }: ShrinkLevel): Promise<PDFRawStream | null> {
  const { dict } = img;
  const num = (key: string) => {
    const n = dict.lookup(name(key));
    return n instanceof PDFNumber ? n.asNumber() : 0;
  };
  const width = num("Width");
  const height = num("Height");
  const channels = colourChannels(dict);
  if (!width || !height || !channels || num("BitsPerComponent") !== 8 || dict.has(name("Decode"))) return null;
  if (dict.lookup(name("Mask")) instanceof PDFArray) return null; // one colour is transparent, and JPEG would blur it
  const smask = dict.lookup(name("SMask"));
  if (smask instanceof PDFRawStream && smask.dict.has(name("Matte"))) return null; // must keep the mask's exact size

  // Filters are undone in order. A JPEG is often wrapped in one or two plain ones, so take those off first.
  const filters = list(dict.lookup(name("Filter")));
  const parms = list(dict.lookup(name("DecodeParms")));
  const last = parms[filters.length - 1];
  const jpeg = filters.at(-1) === name("DCTDecode");
  const plain = jpeg ? filters.slice(0, -1) : filters;
  if (!plain.every((f) => PLAIN_FILTERS.includes(f as PDFName))) return null;
  if (parms.some((p) => p instanceof PDFDict && (jpeg || p !== last))) return null;

  let data = img.contents;
  if (plain.length) data = decodePDFRawStream(PDFRawStream.of(dict.context.obj({ Filter: plain as PDFName[] }), data)).decode();
  let bitmap: ImageBitmap;
  if (jpeg) {
    bitmap = await createImageBitmap(new Blob([stripJpegMetadata(data)], { type: "image/jpeg" }));
  } else {
    const rgba = rawToRgba(data, width, height, channels, last instanceof PDFDict ? last : null);
    if (!rgba) return null;
    bitmap = await createImageBitmap(new ImageData(rgba, width, height));
  }

  try {
    if (bitmap.width !== width || bitmap.height !== height) return null;
    const scale = Math.min(1, maxSide / Math.max(width, height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(width * scale));
    c.height = Math.max(1, Math.round(height * scale));
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", quality));
    const size = [c.width, c.height];
    c.width = c.height = 0; // frees the memory straight away on iPhone
    if (!blob || blob.size >= img.contents.length) return null;

    const next = dict.clone();
    next.set(name("Width"), PDFNumber.of(size[0]));
    next.set(name("Height"), PDFNumber.of(size[1]));
    next.set(name("Filter"), name("DCTDecode"));
    next.delete(name("DecodeParms"));
    if (channels === 1) next.set(name("ColorSpace"), name("DeviceRGB"));
    return PDFRawStream.of(next, new Uint8Array(await blob.arrayBuffer()));
  } finally {
    bitmap.close();
  }
}

/** Filters and their settings can each be written as one value or as a list. */
function list(v: PDFObject | undefined): (PDFObject | undefined)[] {
  if (v instanceof PDFArray) return Array.from({ length: v.size() }, (_, i) => v.lookup(i));
  return v ? [v] : [];
}

/** 1 for grey, 3 for RGB, 0 for anything else. */
function colourChannels(dict: PDFDict): 0 | 1 | 3 {
  const cs = dict.lookup(name("ColorSpace"));
  if (cs === name("DeviceRGB")) return 3;
  if (cs === name("DeviceGray")) return 1;
  if (!(cs instanceof PDFArray)) return 0;
  const kind = cs.lookup(0);
  if (kind === name("CalRGB")) return 3;
  if (kind === name("CalGray")) return 1;
  const profile = kind === name("ICCBased") ? cs.lookup(1) : null;
  const n = profile instanceof PDFRawStream ? profile.dict.lookup(name("N")) : null;
  const count = n instanceof PDFNumber ? n.asNumber() : 0;
  return count === 1 || count === 3 ? count : 0;
}

/** PDF readers ignore a photo's EXIF rotation and colour profile, but browsers apply them, so drop both (APP1 and APP2). */
function stripJpegMetadata(b: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(b.length);
  out.set(b.subarray(0, 2));
  let from = 2;
  let to = 2;
  while (from + 4 <= b.length && b[from] === 0xff && b[from + 1] !== 0xda) {
    const end = from + 2 + ((b[from + 2] << 8) | b[from + 3]);
    if (b[from + 1] !== 0xe1 && b[from + 1] !== 0xe2) {
      out.set(b.subarray(from, end), to);
      to += end - from;
    }
    from = end;
  }
  out.set(b.subarray(from), to);
  return out.slice(0, to + Math.max(0, b.length - from));
}

/** Turn uncompressed picture data into canvas pixels, undoing the PNG row filters most PDF writers use. */
function rawToRgba(data: Uint8Array, width: number, height: number, channels: 1 | 3, parms: PDFDict | null): Uint8ClampedArray<ArrayBuffer> | null {
  const parm = (key: string, fallback: number) => {
    const n = parms?.lookup(name(key));
    return n instanceof PDFNumber ? n.asNumber() : fallback;
  };
  const predictor = parm("Predictor", 1);
  const png = predictor >= 10;
  if (!png && predictor !== 1) return null;
  if (png && (parm("Columns", 1) !== width || parm("Colors", 1) !== channels || parm("BitsPerComponent", 8) !== 8)) return null;

  const row = width * channels;
  const stride = row + (png ? 1 : 0);
  if (data.length < stride * height) return null;

  const rgba = new Uint8ClampedArray(width * height * 4);
  let prev = new Uint8Array(row);
  let line = new Uint8Array(row);
  for (let y = 0; y < height; y++) {
    const start = y * stride + (png ? 1 : 0);
    const type = png ? data[y * stride] : 0;
    for (let x = 0; x < row; x++) {
      const left = x >= channels ? line[x - channels] : 0;
      const up = prev[x];
      let add = 0;
      if (type === 1) add = left;
      else if (type === 2) add = up;
      else if (type === 3) add = (left + up) >> 1;
      else if (type === 4) {
        const corner = x >= channels ? prev[x - channels] : 0;
        const p = left + up - corner;
        const a = Math.abs(p - left);
        const b = Math.abs(p - up);
        const c = Math.abs(p - corner);
        add = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      line[x] = data[start + x] + add;
    }
    for (let x = 0, o = y * width * 4; x < row; x += channels, o += 4) {
      rgba[o] = line[x];
      rgba[o + 1] = line[x + (channels === 3 ? 1 : 0)];
      rgba[o + 2] = line[x + (channels === 3 ? 2 : 0)];
      rgba[o + 3] = 255;
    }
    [prev, line] = [line, prev];
  }
  return rgba;
}
