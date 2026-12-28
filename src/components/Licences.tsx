const SOURCE = "https://github.com/Pixenor/pixenor-tools";

const LIBRARIES: [feature: string, library: string, licence: string][] = [
  ["Background removal", "@imgly/background-removal (ISNet)", "AGPL-3.0"],
  ["Image upscaler", "Transformers.js, Swin2SR", "Apache-2.0"],
  ["Image to text", "tesseract.js", "Apache-2.0"],
  ["Face blur", "MediaPipe Tasks Vision, BlazeFace", "Apache-2.0"],
  ["Object eraser", "MI-GAN, onnxruntime-web", "MIT"],
  ["AVIF files", "@jsquash/avif", "Apache-2.0"],
  ["PDF tools", "pdf-lib, pdf.js", "MIT, Apache-2.0"],
  ["Video to audio", "Mediabunny, LAME", "MPL-2.0, LGPL"],
  ["ZIP files", "JSZip", "MIT"],
  ["Icons", "Lucide", "ISC"],
  ["Fonts", "Figtree, Archivo", "OFL-1.1"],
];

/** The background remover is AGPL, so visitors must be offered the source code of the site. Keep this page reachable. */
export default function Licences() {
  return (
    <section className="container-x pt-6 pb-20">
      <h1 className="heading text-[30px] sm:text-[44px]">Licences</h1>
      <p className="mt-6 max-w-[640px] text-lg font-light text-slate-600">
        Pixenor Tools is built with the open source projects below. The{" "}
        <a href={SOURCE} className="text-indigo-700 underline">source code of this site</a> is available under the terms of the AGPL-3.0 parts it uses.
      </p>
      <dl className="mt-10 border-t border-slate-200">
        {LIBRARIES.map(([feature, library, licence]) => (
          <div key={feature} className="grid gap-x-6 border-b border-slate-200 py-4 sm:grid-cols-3">
            <dt>{feature}</dt>
            <dd className="text-slate-600">{library}</dd>
            <dd className="text-slate-600">{licence}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
