import { useCallback, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { cropImage } from "../lib/image";

const RATIOS: { label: string; value: number | null }[] = [
    { label: "1:1", value: 1 },
  { label: "4:3", value: 4 / 3 },
  { label: "3:4", value: 3 / 4 },
  { label: "16:9", value: 16 / 9 },
  { label: "9:16", value: 9 / 16 },
];

export default function CropTool({ src, onDone }: { src: string; onDone: (b: Blob) => void }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [original, setOriginal] = useState(4 / 3);
  const [aspect, setAspect] = useState<number | null>(null);
  const [flip, setFlip] = useState({ horizontal: false, vertical: false });
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);

  const onComplete = useCallback((_: Area, px: Area) => setArea(px), []);

  const apply = async () => {
    if (!area) return;
    setBusy(true);
    try {
      onDone(await cropImage(src, area, rotation, flip));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative h-[420px] overflow-hidden rounded-2xl bg-slate-900">
        <Cropper
          image={src}
          crop={crop}
          zoom={zoom}
          rotation={rotation}
          aspect={aspect ?? original}
          onMediaLoaded={(m) => setOriginal(m.naturalWidth / m.naturalHeight)}
          objectFit="contain"
          transform={`translate(${crop.x}px, ${crop.y}px) rotate(${rotation}deg) scale(${zoom * (flip.horizontal ? -1 : 1)}, ${zoom * (flip.vertical ? -1 : 1)})`}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onRotationChange={setRotation}
          onCropComplete={onComplete}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {[{ label: "Original", value: null as number | null }, ...RATIOS].map((r) => (
          <button
            key={r.label}
            onClick={() => setAspect(r.value)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              aspect === r.value ? "bg-indigo-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Zoom
          <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="mt-1 w-full accent-indigo-600" />
        </label>
        <label className="text-sm font-medium">
          Rotate ({rotation}°)
          <input type="range" min={-180} max={180} step={1} value={rotation} onChange={(e) => setRotation(+e.target.value)} className="mt-1 w-full accent-indigo-600" />
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setRotation((r) => ((r + 90 + 180) % 360) - 180)} className="btn-secondary">↻ Rotate 90°</button>
        <button onClick={() => setFlip((f) => ({ ...f, horizontal: !f.horizontal }))} className="btn-secondary">⇋ Flip H</button>
        <button onClick={() => setFlip((f) => ({ ...f, vertical: !f.vertical }))} className="btn-secondary">⇵ Flip V</button>
        <button onClick={() => { setZoom(1); setRotation(0); setCrop({ x: 0, y: 0 }); setFlip({ horizontal: false, vertical: false }); }} className="btn-secondary">Reset</button>
        <button onClick={apply} disabled={busy || !area} className="btn-primary ml-auto">{busy ? "Cropping…" : "Apply crop"}</button>
      </div>
    </div>
  );
}
