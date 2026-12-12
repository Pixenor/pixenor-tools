import { useState } from "react";
import Dropzone from "./components/Dropzone";
import Editor from "./components/Editor";

type Tab = "crop" | "bg";

const FEATURES = [
  { icon: "🪄", title: "AI background remover", text: "Cut out people, products and pets in one click with clean, precise edges." },
  { icon: "✂", title: "Smart crop", text: "Free crop or presets for Instagram, YouTube, stories and passport photos. Rotate, flip, zoom." },
  { icon: "🔒", title: "100% private", text: "Everything runs in your browser. Your images are never uploaded to a server." },
  { icon: "⚡", title: "Fast & free", text: "No sign-up needed. Download as PNG, JPG or WEBP with any background colour." },
];

const PLANS = [
  { name: "Free", price: "$0", items: ["Unlimited crops", "Background removal", "PNG, JPG, WEBP export", "No watermark"], cta: "Start free" },
  { name: "Pro", price: "$5", per: "/mo", items: ["Everything in Free", "Batch processing", "HD & 4K output", "Priority AI model"], cta: "Coming soon", featured: true },
];

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [tab, setTab] = useState<Tab>("bg");

  const pick = (t: Tab) => {
    setTab(t);
    document.getElementById("tool")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-3">
          <a href="#" className="flex items-center gap-2 font-bold">
            <img src="./logo.svg" alt="" className="h-8 w-8" /> Pixenor <span className="text-indigo-600">Tools</span>
          </a>
          <div className="ml-auto hidden gap-6 text-sm font-medium text-slate-600 sm:flex">
            <button onClick={() => pick("crop")} className="hover:text-slate-900">Crop</button>
            <button onClick={() => pick("bg")} className="hover:text-slate-900">Remove BG</button>
            <a href="#pricing" className="hover:text-slate-900">Pricing</a>
          </div>
          <button onClick={() => pick("bg")} className="btn-primary ml-auto sm:ml-0">Try it free</button>
        </nav>
      </header>

      <main>
        {!file && (
          <section className="mx-auto max-w-4xl px-5 pt-16 pb-8 text-center">
            <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">Free · No sign-up · Private</span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-6xl">
              Crop images & remove backgrounds{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-pink-500 bg-clip-text text-transparent">in seconds</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
              Pixenor Tools gives you AI-powered background removal and a pro crop editor, right in your browser.
            </p>
          </section>
        )}

        <section id="tool" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-8">
          {file ? (
            <Editor file={file} initialTab={tab} onClose={() => setFile(null)} />
          ) : (
            <div className="mx-auto max-w-3xl">
              <div className="mb-4 flex justify-center gap-2">
                {(["bg", "crop"] as Tab[]).map((t) => (
                  <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === t ? "bg-slate-900 text-white" : "bg-white ring-1 ring-slate-200"}`}>
                    {t === "bg" ? "🪄 Remove background" : "✂ Crop image"}
                  </button>
                ))}
              </div>
              <Dropzone onFile={setFile} />
            </div>
          )}
        </section>

        {!file && (
          <>
            <section className="mx-auto grid max-w-6xl gap-5 px-5 py-16 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f) => (
                <div key={f.title} className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
                  <div className="text-3xl">{f.icon}</div>
                  <h3 className="mt-3 font-semibold">{f.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{f.text}</p>
                </div>
              ))}
            </section>

            <section id="pricing" className="mx-auto max-w-4xl scroll-mt-20 px-5 py-16">
              <h2 className="text-center text-3xl font-bold">Simple pricing</h2>
              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                {PLANS.map((p) => (
                  <div key={p.name} className={`rounded-3xl p-7 ring-1 ${p.featured ? "bg-slate-900 text-white ring-slate-900" : "bg-white ring-slate-200"}`}>
                    <h3 className="font-semibold">{p.name}</h3>
                    <p className="mt-2 text-4xl font-extrabold">{p.price}<span className="text-base font-medium opacity-60">{p.per}</span></p>
                    <ul className="mt-5 space-y-2 text-sm">
                      {p.items.map((i) => <li key={i}>✓ {i}</li>)}
                    </ul>
                    <button onClick={() => !p.featured && pick("bg")} disabled={p.featured} className={`mt-6 w-full ${p.featured ? "btn-secondary" : "btn-primary"}`}>{p.cta}</button>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} Pixenor Tools. All processing happens on your device.
      </footer>
    </div>
  );
}
