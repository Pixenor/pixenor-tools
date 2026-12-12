import { useEffect, useState } from "react";
import AnnotateStage from "./AnnotateStage";
import AnnotateToolbar from "./AnnotateToolbar";
import { canvasBlob, imageToCanvas, loadImage } from "../lib/image";
import { flatten, unitFor, type AnnoTool, type Shape } from "../lib/annotate";

/** Draw arrows, boxes, text and marker on an image, then apply. */
export default function DrawTool({ src, onDone }: { src: string; onDone: (b: Blob) => void }) {
  const [base, setBase] = useState<HTMLCanvasElement | null>(null);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [tool, setTool] = useState<AnnoTool>("arrow");
  const [color, setColor] = useState("#ef4444");
  const [size, setSize] = useState(4);

  useEffect(() => {
    loadImage(src).then((img) => setBase(imageToCanvas(img)));
  }, [src]);

  if (!base) return null;
  const unit = unitFor(base.width, base.height);
  return (
    <div className="space-y-4">
      <AnnotateToolbar tool={tool} setTool={setTool} color={color} setColor={setColor} size={size} setSize={setSize} onUndo={() => setShapes((s) => s.slice(0, -1))} canUndo={shapes.length > 0} />
      <div className="checkerboard flex justify-center overflow-hidden rounded-2xl ring-1 ring-slate-200">
        <AnnotateStage base={base} shapes={shapes} onShapes={setShapes} tool={tool} color={color} size={size} unit={unit} canvasClass="max-h-[480px] max-w-full" />
      </div>
      <div className="flex gap-2">
        <button onClick={() => setShapes([])} disabled={!shapes.length} className="btn-secondary">Clear drawing</button>
        <button onClick={async () => { onDone(await canvasBlob(flatten(base, shapes, unit))); setShapes([]); }} disabled={!shapes.length} className="btn-primary ml-auto">Apply drawing</button>
      </div>
    </div>
  );
}
