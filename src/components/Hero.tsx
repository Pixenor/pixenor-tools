import { Search } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useHero, type Effect } from "../lib/hero";
import { HeaderLink } from "../lib/route";
import "./hero.css";

/** What a reader sees as one letter, so that scripts such as Bangla are not cut in the middle of one. */
const letters = (s: string) => (typeof Intl.Segmenter === "function" ? Array.from(new Intl.Segmenter().segment(s), (x) => x.segment) : Array.from(s));

/** Each effect shows on the word what its tool does. The looks and the motion are in hero.css. */
const SHOW: Record<Effect, (text: string) => ReactNode> = {
  crop: (text) => <>{text}<i className="hero-crop-frame" /></>,
  blur: (text) => <>{text}<i className="hero-lens" /></>,
  cut: (text) => <><i className="hero-backdrop checkerboard" /><span className="relative">{text}</span></>,
  trim: (text) => <><i className="hero-clip" /><span className="relative">{text}</span><i className="hero-playhead" /></>,
  merge: (text) => {
    const all = letters(text);
    const half = Math.ceil(all.length / 2);
    return <><span className="hero-page hero-page-left">{all.slice(0, half).join("")}</span><span className="hero-page hero-page-right">{all.slice(half).join("")}</span></>;
  },
  shrink: (text) =>
    letters(text).map((c, i, all) => (
      <span key={i} className="hero-letter" style={{ "--size": 1 - (0.575 * i) / Math.max(1, all.length - 1), "--letter": i } as CSSProperties}>{c}</span>
    )),
  none: (text) => text,
};

export default function Hero({ count, query, onQuery }: { count: number; query: string; onQuery: (q: string) => void }) {
  const { words, title, text, placeholder } = useHero();
  const longest = Math.max(1, ...words.map((w) => letters(w.text).length));
  return (
    <section className="container-x pt-10 md:pt-16">
      {words.length > 0 && (
        <nav aria-label="Popular tools" className="hero-words heading" style={{ "--longest": longest } as CSSProperties}>
          {words.map((w, i) => {
            const turn = words.slice(0, i).filter((x) => x.animate).length;
            const props = {
              className: `hero-word hero-effect-${w.effect} ${w.animate ? "" : "hero-still"}`,
              style: { "--turn": turn } as CSSProperties,
              children: <><span className="sr-only">{w.text}</span><span aria-hidden className="contents">{SHOW[w.effect](w.text)}</span></>,
            };
            return w.href ? <HeaderLink key={i} href={w.href} {...props} /> : <span key={i} {...props} />;
          })}
        </nav>
      )}
      <div className="mt-12 grid items-end gap-8 md:mt-16 md:grid-cols-2 md:gap-14">
        <div>
          <h1 className="text-[28px] leading-tight md:text-[34px]">{title}</h1>
          <p className="mt-3 text-lg leading-relaxed font-light text-slate-600">{text.replaceAll("{count}", String(count))}</p>
        </div>
        <label className="flex items-center gap-4 border-b-2 border-slate-900 pb-3 transition-colors focus-within:border-accent">
          <Search className="h-6 w-6 shrink-0 text-accent" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            aria-label="Search tools"
            placeholder={placeholder}
            className="w-full min-w-0 bg-transparent text-xl outline-none placeholder:text-slate-500 md:text-2xl"
          />
        </label>
      </div>
    </section>
  );
}
