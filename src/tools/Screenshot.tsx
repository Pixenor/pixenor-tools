import { useState } from "react";
import { Card, ErrorText, Field, Segmented } from "../components/ui";
import { canvasBlob, downloadBlob } from "../lib/image";
import { encodeCanvas, EXT, type OutFormat } from "../lib/encode";
import { canCaptureScreen, stamp } from "../lib/media";

export default function Screenshot() {
  const [shot, setShot] = useState<{ canvas: HTMLCanvasElement; url: string } | null>(null);
  const [delay, setDelay] = useState(0);
  const [count, setCount] = useState(0);
  const [format, setFormat] = useState<OutFormat>("png");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const capture = async () => {
    setError("");
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false, preferCurrentTab: false } as DisplayMediaStreamOptions);
      for (let s = delay; s > 0; s--) {
        setCount(s);
        await new Promise((r) => setTimeout(r, 1000));
      }
      setCount(0);
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((r) => setTimeout(r, 250)); // let the first real frame arrive
      const c = document.createElement("canvas");
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      c.getContext("2d")!.drawImage(video, 0, 0);
      if (shot) URL.revokeObjectURL(shot.url);
      setShot({ canvas: c, url: URL.createObjectURL(await canvasBlob(c)) });
    } catch (e) {
      if ((e as Error).name !== "NotAllowedError") setError("Could not capture the screen. Try again and pick a screen, window or tab.");
    } finally {
      stream?.getTracks().forEach((t) => t.stop());
      setCount(0);
    }
  };

  const copy = async () => {
    if (!shot) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": await canvasBlob(shot.canvas) })]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Your browser blocked copying images. Use Download instead.");
    }
  };

  if (!canCaptureScreen())
    return <Card className="mx-auto max-w-xl text-center">Screen capture needs a desktop browser like Chrome, Edge or Firefox. Phones don't allow it.</Card>;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card className="flex min-h-[420px] items-center justify-center bg-slate-100">
        {count > 0 ? (
          <span className="text-7xl font-extrabold text-indigo-600">{count}</span>
        ) : shot ? (
          <img src={shot.url} alt="Screenshot" className="max-h-[70vh] max-w-full rounded-lg shadow" />
        ) : (
          <div className="text-center text-slate-500">
            <div className="text-5xl">📸</div>
            <p className="mt-3">Press <b>Take screenshot</b>, then choose a whole screen, a window or a browser tab.</p>
          </div>
        )}
      </Card>
      <Card className="h-fit space-y-5">
        <Field label="Delay">
          <Segmented value={delay} onChange={setDelay} options={[{ label: "None", value: 0 }, { label: "3 s", value: 3 }, { label: "5 s", value: 5 }, { label: "10 s", value: 10 }]} />
        </Field>
        <button onClick={capture} disabled={count > 0} className="btn-primary w-full">📸 {shot ? "Take another" : "Take screenshot"}</button>
        {shot && (
          <>
            <p className="text-sm text-slate-600">{shot.canvas.width}×{shot.canvas.height}px</p>
            <Field label="Format">
              <Segmented value={format} onChange={setFormat} options={[{ label: "PNG", value: "png" }, { label: "JPG", value: "jpeg" }, { label: "WEBP", value: "webp" }]} />
            </Field>
            <div className="flex gap-2">
              <button onClick={copy} className="btn-secondary flex-1">{copied ? "✓ Copied" : "Copy"}</button>
              <button onClick={async () => downloadBlob(await encodeCanvas(shot.canvas, format, 0.92), `screenshot-${stamp()}.${EXT[format]}`)} className="btn-primary flex-1">⬇ Download</button>
            </div>
          </>
        )}
        <ErrorText>{error}</ErrorText>
        <p className="text-xs text-slate-500">Nothing is uploaded. The screenshot stays in your browser.</p>
      </Card>
    </div>
  );
}
