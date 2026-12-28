import { Suspense, useEffect, useMemo, useState } from "react";
import { CATEGORIES, TOOLS, type Tool } from "./tools/registry";
import { PAGES, pageTitle } from "./tools/pages";
import { HeaderLink, ROOT, ToolLink, useRoute } from "./lib/route";
import { useHeader } from "./lib/header";
import { countUse, countView } from "./lib/usage";
import { useTheme } from "./lib/theme";

function ToolCard({ t }: { t: Tool }) {
  return (
    <ToolLink to={t.id} className="group flex gap-4 rounded-3xl bg-surface p-5 shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-indigo-300">
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${t.color} text-2xl shadow-sm`}>{t.icon}</div>
      <div className="min-w-0">
        <h3 className="flex items-center gap-2 font-semibold group-hover:text-indigo-700">
          {t.name}
          {t.badge && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">{t.badge}</span>}
        </h3>
        <p className="mt-0.5 text-sm text-slate-600">{t.desc}</p>
      </div>
    </ToolLink>
  );
}

function Dashboard() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");
  const list = useMemo(
    () => TOOLS.filter((t) => (cat === "All" || t.category === cat) && `${t.name} ${t.desc} ${t.category}`.toLowerCase().includes(q.toLowerCase())),
    [q, cat]
  );
  return (
    <>
      <section className="mx-auto max-w-4xl px-5 pt-14 pb-8 text-center">
        <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">{TOOLS.length} free tools · No sign-up · Private</span>
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-6xl">
          Every image, video & PDF tool{" "}
          <span className="bg-gradient-to-r from-indigo-600 to-pink-500 dark:from-indigo-400 bg-clip-text text-transparent">in one place</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          Remove backgrounds, record your screen, trim videos, save their audio, compress, convert and edit PDFs. Everything runs in your browser, so your files never leave your device.
        </p>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search tools… e.g. compress, pdf, blur"
          className="mx-auto mt-8 block w-full max-w-xl rounded-2xl bg-surface px-5 py-3.5 text-base shadow-sm ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <div className="mb-6 flex flex-wrap justify-center gap-2">
          {["All", ...CATEGORIES].map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`rounded-full px-4 py-2 text-sm font-semibold ${cat === c ? "bg-slate-900 text-surface" : "bg-surface text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"}`}>
              {c}
            </button>
          ))}
        </div>
        {CATEGORIES.filter((c) => list.some((t) => t.category === c)).map((c) => (
          <div key={c} className="mb-10">
            <h2 className="mb-4 text-lg font-bold">{c}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.filter((t) => t.category === c).map((t) => <ToolCard key={t.id} t={t} />)}
            </div>
          </div>
        ))}
        {!list.length && <p className="text-center text-slate-500">No tool matches “{q}”.</p>}
      </section>
    </>
  );
}

function ToolHelp({ tool }: { tool: Tool }) {
  const { steps, faq } = PAGES[tool.id];
  return (
    <div className="mt-14 grid gap-10 border-t border-slate-200 pt-10 md:grid-cols-2">
      <div>
        <h2 className="mb-4 text-lg font-bold">How it works</h2>
        <ol className="list-decimal space-y-2 pl-5 text-slate-600">
          {steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
      </div>
      <div>
        <h2 className="mb-4 text-lg font-bold">Questions</h2>
        <dl className="space-y-4">
          {faq.map(([q, a]) => (
            <div key={q}>
              <dt className="font-semibold">{q}</dt>
              <dd className="mt-1 text-slate-600">{a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function ToolPage({ tool }: { tool: Tool }) {
  const others = TOOLS.filter((t) => t.category === tool.category && t.id !== tool.id);
  const used = () => countUse(tool.id);
  const loading = <p className="py-20 text-center text-slate-500">Loading tool…</p>;
  return (
    <section className="mx-auto max-w-6xl px-5 py-8">
      <ToolLink className="text-sm font-medium text-slate-500 hover:text-slate-900">← All tools</ToolLink>
      <div className="mt-3 mb-6 flex items-center gap-4">
        <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${tool.color} text-2xl`}>{tool.icon}</div>
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{tool.name}</h1>
          <p className="text-slate-600">{tool.desc}</p>
        </div>
      </div>
      {import.meta.env.SSR ? loading : (
        <Suspense fallback={loading}>
          <div onClickCapture={used} onChangeCapture={used} onDropCapture={used} onPasteCapture={used}>
            <tool.Component key={tool.id} />
          </div>
        </Suspense>
      )}
      <ToolHelp tool={tool} />
      {others.length > 0 && (
        <div className="mt-14">
          <h2 className="mb-4 text-lg font-bold">Related tools</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{others.map((t) => <ToolCard key={t.id} t={t} />)}</div>
        </div>
      )}
    </section>
  );
}

/** `page` is the tool to show when pages are written at build time; in the browser the address decides. */
export default function App({ page }: { page?: string }) {
  const id = useRoute(page);
  const { dark, toggle } = useTheme();
  const { logo, logoDark, name, menu } = useHeader();
  // The last word of the name is coloured.
  const [, first, last] = /^(.*?)\s*(\S*)$/.exec(name)!;
  const tool = TOOLS.find((t) => t.id === id);
  useEffect(() => {
    document.title = pageTitle(tool?.id);
    countView(tool?.id);
  }, [tool]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-surface/80 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-3">
          <ToolLink className="flex items-center gap-2 font-bold" aria-label={name || "Pixenor Tools"}>
            {logo ? (
              <>
                <img src={logo} alt="" className={`h-8 w-auto max-w-[180px] object-contain ${logoDark ? "dark:hidden" : ""}`} />
                {logoDark && <img src={logoDark} alt="" className="hidden h-8 w-auto max-w-[180px] object-contain dark:block" />}
              </>
            ) : (
              <img src={`${ROOT}logo.svg`} alt="" className="h-8 w-8" />
            )}
            {name && <span>{first} <span className="text-indigo-600 dark:text-indigo-400">{last}</span></span>}
          </ToolLink>
          <div className="ml-auto hidden flex-wrap gap-x-6 gap-y-1 text-sm font-medium text-slate-600 md:flex">
            {menu.filter((m) => !m.button).map((m, i) => <HeaderLink key={i} href={m.href} className="hover:text-slate-900">{m.label}</HeaderLink>)}
          </div>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <button
              onClick={toggle}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              title={dark ? "Light mode" : "Dark mode"}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-lg ring-1 ring-slate-200 transition hover:bg-slate-100"
            >
              {dark ? "☀️" : "🌙"}
            </button>
            {menu.filter((m) => m.button).map((m, i) => <HeaderLink key={i} href={m.href} className="btn-primary">{m.label}</HeaderLink>)}
          </div>
        </nav>
      </header>
      <main className="flex-1">{tool ? <ToolPage tool={tool} /> : <Dashboard />}</main>
      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} Pixenor Tools · All processing happens on your device ·{" "}
        <a href="https://github.com/Pixenor/pixenor-tools" className="underline hover:text-slate-800">Source code</a>
      </footer>
    </div>
  );
}
