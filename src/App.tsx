import { Moon, Plus, Search, Sun } from "lucide-react";
import { Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { CATEGORIES, TOOLS, type Tool } from "./tools/registry";
import { PAGES, pageTitle } from "./tools/pages";
import { HeaderLink, ROOT, ToolLink, useRoute } from "./lib/route";
import { useHeader } from "./lib/header";
import { countUse, countView } from "./lib/usage";
import { useTheme } from "./lib/theme";

function Label({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-6 flex items-center gap-3 text-[17px] uppercase">
      <span className="h-[7px] w-[7px] bg-accent" aria-hidden />
      {children}
    </h2>
  );
}

/** Cards share their borders, like the services on pixenor.com. */
function ToolGrid({ tools }: { tools: Tool[] }) {
  return (
    <div className="grid pt-px pl-px sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((t) => (
        <ToolLink key={t.id} to={t.id} className="group relative -mt-px -ml-px border border-slate-200 p-6 transition-colors hover:z-10 hover:border-accent md:p-7">
          <div className="flex items-start justify-between">
            <t.icon className="h-8 w-8 text-accent" strokeWidth={1.5} aria-hidden />
            {t.badge && <span className="rounded-full bg-chip px-3 py-1 text-xs">{t.badge}</span>}
          </div>
          <h3 className="mt-6 text-xl transition-colors group-hover:text-indigo-700">{t.name}</h3>
          <p className="mt-2 leading-snug text-slate-600">{t.desc}</p>
        </ToolLink>
      ))}
    </div>
  );
}

const STICKERS = [
  { text: "images", at: "left-[5%] top-[30%] -rotate-9", look: "bg-[#dcf59a] text-[#4d7c0f] border-[#b5d96a]", delay: "0s" },
  { text: "video", at: "right-[4%] top-[46%] -rotate-20", look: "bg-[#bfdcff] text-[#1e63c7] border-[#8fbcf5]", delay: "0.8s" },
  { text: "ai", at: "left-[9%] bottom-[16%] rotate-7", look: "bg-[#c4f2cf] text-[#1f7a3d] border-[#8fd9a3]", delay: "1.6s" },
  { text: "pdf", at: "right-[15%] bottom-[12%] rotate-4", look: "bg-[#ffd98a] text-[#b45309] border-[#f2bb52]", delay: "2.4s" },
];

function Dashboard() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");
  const list = useMemo(
    () => TOOLS.filter((t) => (cat === "All" || t.category === cat) && `${t.name} ${t.desc} ${t.category}`.toLowerCase().includes(q.toLowerCase())),
    [q, cat]
  );
  return (
    <>
      <section className="relative mx-auto max-w-[97%]">
        <div className="hero-frame relative overflow-hidden border border-slate-200 px-5 pt-24 pb-20 text-center md:pt-28 md:pb-28">
          <div aria-hidden className="pointer-events-none absolute inset-0 opacity-15 [perspective:200px] [mask-image:linear-gradient(transparent,black)]">
            <div className="hero-grid absolute inset-0" />
          </div>
          <div aria-hidden className="absolute top-7 left-7 flex gap-2.5">
            {[0, 1, 2].map((i) => <span key={i} className="h-4 w-4 rounded-full border border-slate-400" />)}
          </div>
          <div className="relative">
            <h1 className="heading mx-auto max-w-[820px] text-[34px] sm:text-5xl md:text-6xl">
              Every image, video and PDF tool <span className="heading-mark">in one place</span>
            </h1>
            <p className="mx-auto mt-7 max-w-[600px] leading-relaxed font-light text-slate-600 md:text-xl md:leading-relaxed">
              {TOOLS.length} free tools with no sign-up. Everything runs in your browser, so your files never leave your device.
            </p>
            <label className="mx-auto mt-8 flex h-[54px] w-full max-w-[520px] items-center gap-3 rounded-full border border-accent bg-page p-[4px] focus-within:ring-2 focus-within:ring-accent/40">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white"><Search className="h-5 w-5" aria-hidden /></span>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search tools"
                placeholder="Search tools, e.g. compress, pdf, blur"
                className="w-full min-w-0 bg-transparent pr-5 text-base outline-none placeholder:text-slate-500"
              />
            </label>
          </div>
          {STICKERS.map((s) => <span key={s.text} aria-hidden className={`sticker ${s.at} ${s.look}`} style={{ animationDelay: s.delay }}>{s.text}</span>)}
        </div>
        {/* The line along the cut corner, which clip-path takes away */}
        <svg aria-hidden className="pointer-events-none absolute right-0 bottom-0 h-[min(12vw,150px)] w-[min(12vw,150px)] text-slate-200" viewBox="0 0 100 100" preserveAspectRatio="none">
          <line x1="100" y1="0" x2="0" y2="100" stroke="currentColor" vectorEffect="non-scaling-stroke" />
        </svg>
      </section>

      <section className="container-x pt-16 pb-10">
        <div className="mb-12 flex flex-wrap gap-x-6 gap-y-3 md:gap-x-0">
          {["All", ...CATEGORIES].map((c) => (
            <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} className={`leading-tight transition-colors md:border-l md:border-slate-300 md:px-3 md:first:border-0 md:first:pl-0 hover:text-indigo-700 ${cat === c ? "text-indigo-600" : ""}`}>
              {c}
            </button>
          ))}
        </div>
        {CATEGORIES.filter((c) => list.some((t) => t.category === c)).map((c) => (
          <div key={c} className="mb-16">
            <Label>{c}</Label>
            <ToolGrid tools={list.filter((t) => t.category === c)} />
          </div>
        ))}
        {!list.length && <p className="pb-16 text-slate-500">No tool matches “{q}”.</p>}
      </section>
    </>
  );
}

function ToolHelp({ tool }: { tool: Tool }) {
  const { steps, faq } = PAGES[tool.id];
  return (
    <div className="mt-20 bg-slate-50 py-14 dark:bg-surface">
      <div className="container-x grid gap-12 md:grid-cols-2">
        <div>
          <Label>How it works</Label>
          <ol className="space-y-4">
            {steps.map((s, i) => (
              <li key={s} className="flex gap-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-accent text-sm">{i + 1}</span>
                <span className="pt-0.5 text-slate-700">{s}</span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <Label>Common questions</Label>
          {faq.map(([q, a]) => (
            <details key={q} className="group border-b border-slate-300 py-4 first-of-type:pt-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg hover:text-indigo-700 [&::-webkit-details-marker]:hidden">
                {q}
                <Plus className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45" strokeWidth={1.5} aria-hidden />
              </summary>
              <p className="mt-3 text-slate-600">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}

function ToolPage({ tool }: { tool: Tool }) {
  const others = TOOLS.filter((t) => t.category === tool.category && t.id !== tool.id);
  const used = () => countUse(tool.id);
  const loading = <p className="py-20 text-center text-slate-500">Loading tool…</p>;
  return (
    <>
      <section className="container-x pt-6">
        <ToolLink className="text-slate-600 transition-colors hover:text-indigo-700">← All tools</ToolLink>
        <div className="mt-6 mb-9">
          <h1 className="heading text-[30px] sm:text-[44px]">{tool.name}</h1>
          <p className="mt-6 text-lg font-light text-slate-600 md:text-xl">{tool.desc}</p>
        </div>
        {import.meta.env.SSR ? loading : (
          <Suspense fallback={loading}>
            <div onClickCapture={used} onChangeCapture={used} onDropCapture={used} onPasteCapture={used}>
              <tool.Component key={tool.id} />
            </div>
          </Suspense>
        )}
      </section>
      <ToolHelp tool={tool} />
      {others.length > 0 && (
        <section className="container-x py-16">
          <Label>Related tools</Label>
          <ToolGrid tools={others} />
        </section>
      )}
    </>
  );
}

function ThemeSwitch() {
  const { dark, toggle } = useTheme();
  const Icon = dark ? Moon : Sun;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="h-[26px] w-[50px] shrink-0 rounded-full bg-[#e3e8ef] p-[3px] transition-colors dark:bg-[#4b4f58]"
    >
      <span className={`flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition-transform duration-300 dark:translate-x-6 ${dark ? "text-[#1a1a1a]" : "text-amber-500"}`}>
        <Icon className="h-3 w-3" aria-hidden />
      </span>
    </button>
  );
}

function Header({ tool }: { tool?: Tool }) {
  const { logo, logoDark, name, menu } = useHeader();
  const [open, setOpen] = useState(false);
  const here = tool ? `/${PAGES[tool.id].slug}/` : "/";
  const link = (href: string) => ({ href, "aria-current": href === here ? ("page" as const) : undefined, onClick: () => setOpen(false) });
  const linkCls = "transition-colors hover:text-indigo-700 aria-[current=page]:text-indigo-600";
  const buttonCls = "rounded-full border border-accent px-[22px] py-[11px] transition-colors hover:bg-accent hover:text-white";
  return (
    <header className="sticky top-0 z-20 bg-page">
      <nav className="container-x flex min-h-[80px] items-center justify-between gap-4 py-2" aria-label="Main">
        <ToolLink className="flex shrink-0 items-center gap-3 text-[22px] leading-none font-bold" aria-label={name || "Pixenor Tools"} onClick={() => setOpen(false)}>
          {logo ? (
            <>
              <img src={logo} alt="" className={`h-10 w-auto max-w-[200px] object-contain ${logoDark ? "dark:hidden" : ""}`} />
              {logoDark && <img src={logoDark} alt="" className="hidden h-10 w-auto max-w-[200px] object-contain dark:block" />}
            </>
          ) : (
            <img src={`${ROOT}logo.svg`} alt="" className="h-10 w-auto" />
          )}
          {name && <span>{name}</span>}
        </ToolLink>
        <div className="hidden items-center gap-x-5 md:flex lg:gap-x-8">
          {menu.filter((m) => !m.button).map((m, i) => <HeaderLink key={i} {...link(m.href)} className={linkCls}>{m.label}</HeaderLink>)}
          <ThemeSwitch />
          {menu.filter((m) => m.button).map((m, i) => <HeaderLink key={i} {...link(m.href)} className={buttonCls}>{m.label}</HeaderLink>)}
        </div>
        <div className="flex items-center gap-3 md:hidden">
          <ThemeSwitch />
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Toggle menu" className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-full border border-slate-200">
            <span className={`h-0.5 w-5 bg-slate-900 transition-transform ${open ? "translate-y-1 rotate-45" : ""}`} />
            <span className={`h-0.5 w-5 bg-slate-900 transition-transform ${open ? "-translate-y-1 -rotate-45" : ""}`} />
          </button>
        </div>
      </nav>
      {open && (
        <div className="absolute inset-x-0 top-full flex flex-col items-start gap-5 border-y border-slate-200 bg-page px-5 py-6 text-lg md:hidden">
          {menu.map((m, i) => <HeaderLink key={i} {...link(m.href)} className={m.button ? buttonCls : linkCls}>{m.label}</HeaderLink>)}
        </div>
      )}
    </header>
  );
}

/** `page` is the tool to show when pages are written at build time; in the browser the address decides. */
export default function App({ page }: { page?: string }) {
  const id = useRoute(page);
  const tool = TOOLS.find((t) => t.id === id);
  useEffect(() => {
    document.title = pageTitle(tool?.id);
    countView(tool?.id);
  }, [tool]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header tool={tool} />
      <main className="flex-1">{tool ? <ToolPage tool={tool} /> : <Dashboard />}</main>
      <footer className="bg-ink text-white">
        <div className="container-x py-14">
          <p className="max-w-[560px] text-2xl leading-snug md:text-[28px]">Your files stay on your device. Every tool runs in your browser.</p>
          <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-6 text-[15px] sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Pixenor Tools</p>
            <p className="flex gap-6">
              <a href="https://pixenor.com/" className="hover:text-accent">pixenor.com</a>
              <a href="https://github.com/Pixenor/pixenor-tools" className="hover:text-accent">Source code</a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
