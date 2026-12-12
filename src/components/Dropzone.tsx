import { useRef, useState } from "react";

const ACCEPT = ["image/png", "image/jpeg", "image/webp"];
const MAX_MB = 15;

export default function Dropzone({ onFile }: { onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");

  const handle = (file?: File) => {
    if (!file) return;
    if (!ACCEPT.includes(file.type)) return setError("Please upload a PNG, JPG or WEBP image.");
    if (file.size > MAX_MB * 1024 * 1024) return setError(`Image must be under ${MAX_MB} MB.`);
    setError("");
    onFile(file);
  };

  return (
    <div
      onClick={() => input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files[0]); }}
      onPaste={(e) => handle(e.clipboardData.files[0])}
      tabIndex={0}
      className={`cursor-pointer rounded-3xl border-2 border-dashed p-12 text-center transition ${
        over ? "border-indigo-500 bg-indigo-50" : "border-slate-300 bg-white hover:border-indigo-400"
      }`}
    >
      <input ref={input} type="file" accept={ACCEPT.join(",")} hidden onChange={(e) => handle(e.target.files?.[0])} />
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-pink-500 text-2xl text-white">⬆</div>
      <p className="text-lg font-semibold">Upload an image</p>
      <p className="mt-1 text-sm text-slate-500">Drag & drop, click, or paste · PNG, JPG, WEBP up to {MAX_MB} MB</p>
      {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
    </div>
  );
}
