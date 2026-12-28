import { Search } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { ToolLink } from "../lib/route";
import "./hero.css";

/** Each word shows what its tool does, one after the other, and opens it. The motion is in hero.css. */
const WORDS: { tool: string; label: string; show: ReactNode }[] = [
  { tool: "crop", label: "Crop", show: <>Crop<i className="hero-crop-frame" /></> },
  { tool: "pdf-merge", label: "Merge", show: <><span className="hero-page hero-page-left">Mer</span><span className="hero-page hero-page-right">ge</span></> },
  { tool: "face-blur", label: "Blur", show: <>Blur<i className="hero-lens" /></> },
  { tool: "remove-bg", label: "Cut out", show: <><i className="hero-backdrop checkerboard" /><span className="relative">Cut out</span></> },
  { tool: "video-trim", label: "Trim", show: <><i className="hero-clip" /><span className="relative">Trim</span><i className="hero-playhead" /></> },
  { tool: "compress", label: "Shrink", show: [..."Shrink"].map((c, i) => <span key={i} className="hero-letter" style={{ "--size": 1 - i * 0.115, "--letter": i } as CSSProperties}>{c}</span>) },
];

export default function Hero({ count, query, onQuery }: { count: number; query: string; onQuery: (q: string) => void }) {
  return (
    <section className="container-x pt-10 md:pt-16">
      <nav aria-label="Popular tools" className="hero-words heading">
        {WORDS.map((w, i) => (
          <ToolLink key={w.tool} to={w.tool} aria-label={w.label} className={`hero-word hero-word-${w.tool}`} style={{ "--turn": i } as CSSProperties}>
            <span aria-hidden className="contents">{w.show}</span>
          </ToolLink>
        ))}
      </nav>
      <div className="mt-12 grid items-end gap-8 md:mt-16 md:grid-cols-2 md:gap-14">
        <div>
          <h1 className="text-[28px] leading-tight md:text-[34px]">Every image, video and PDF tool in one place</h1>
          <p className="mt-3 text-lg leading-relaxed font-light text-slate-600">
            {count} free tools with no sign-up. Everything runs in your browser, so your files never leave your device.
          </p>
        </div>
        <label className="flex items-center gap-4 border-b-2 border-slate-900 pb-3 transition-colors focus-within:border-accent">
          <Search className="h-6 w-6 shrink-0 text-accent" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            aria-label="Search tools"
            placeholder="What do you need to do?"
            className="w-full min-w-0 bg-transparent text-xl outline-none placeholder:text-slate-500 md:text-2xl"
          />
        </label>
      </div>
    </section>
  );
}
