import { ArrowUp } from "lucide-react";
import { useRef, useState } from "react";
import { FromOffice } from "./Office";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "image/bmp"];

type Props = {
  onFiles: (f: File[]) => void;
  multiple?: boolean;
  accept?: "image" | "pdf" | "video";
  maxMB?: number;
  title?: string;
  compact?: boolean;
};

export default function Dropzone({ onFiles, multiple, accept = "image", maxMB = 50, title, compact }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");
  const types = accept === "pdf" ? ["application/pdf"] : accept === "video" ? ["video/mp4", "video/webm", "video/quicktime", "video/x-matroska", "video/ogg"] : IMAGE_TYPES;
  const label = accept === "pdf" ? "PDF" : accept === "video" ? "MP4, WEBM, MOV" : "PNG, JPG, WEBP, AVIF";
  const noun = accept === "pdf" ? "a PDF" : accept === "video" ? "a video" : "an image";

  const handle = (list?: FileList | null) => {
    if (!list?.length) return;
    let files = Array.from(list).filter((f) => types.includes(f.type) || (accept === "pdf" && f.name.toLowerCase().endsWith(".pdf")) || (accept === "video" && f.type.startsWith("video/")));
    if (!files.length) return setError(`Please choose ${noun} file.`);
    const big = files.find((f) => f.size > maxMB * 1024 * 1024);
    if (big) return setError(`${big.name} is over ${maxMB} MB.`);
    if (!multiple) files = files.slice(0, 1);
    setError("");
    onFiles(files);
  };

  return (
    <div
      onClick={() => input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}
      onPaste={(e) => handle(e.clipboardData.files)}
      tabIndex={0}
      className={`cursor-pointer rounded-3xl border border-dashed text-center transition ${compact ? "p-5" : "p-12"} ${
        over ? "border-indigo-500 bg-indigo-50" : "border-slate-300 bg-surface hover:border-indigo-400"
      }`}
    >
      <input
        ref={input}
        type="file"
        multiple={multiple}
        accept={accept === "pdf" ? "application/pdf,.pdf" : accept === "video" ? "video/*" : types.join(",")}
        hidden
        onChange={(e) => { handle(e.target.files); e.target.value = ""; }}
      />
      {!compact && (
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white"><ArrowUp aria-hidden /></div>
      )}
      <p className={`font-semibold ${compact ? "" : "text-xl"}`}>
        {title ?? (multiple ? `Add ${accept === "pdf" ? "PDFs" : "images"}` : `Upload ${noun}`)}
      </p>
      <p className="mt-1 text-sm text-slate-500">Drag & drop, click, or paste · {label} up to {maxMB} MB</p>
      {accept !== "video" && <FromOffice accept={accept} multiple={multiple} onFiles={(files) => { setError(""); onFiles(files); }} />}
      {error && <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
