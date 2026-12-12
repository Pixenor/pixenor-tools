import { useState } from "react";
import Dropzone from "../components/Dropzone";
import Editor from "../components/Editor";

export default function CropBg({ tab }: { tab: "crop" | "bg" }) {
  const [file, setFile] = useState<File | null>(null);
  if (!file) return <Dropzone onFiles={(f) => setFile(f[0])} maxMB={25} />;
  return <Editor file={file} initialTab={tab} onClose={() => setFile(null)} />;
}
