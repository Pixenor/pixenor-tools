import { Moon, Plus, Sun } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Hero from "./components/Hero";
import Licences from "./components/Licences";
import Notice from "./components/Notice";
import RunTool from "./components/RunTool";
import { CATEGORIES, TOOLS, type Tool } from "./tools/registry";
import { PAGES, pageTitle } from "./tools/pages";
import { HeaderLink, ROOT, ToolLink, useRoute } from "./lib/route";
import { useHeader } from "./lib/header";
import { countView } from "./lib/usage";
import { useLook, useOptions } from "./lib/look";
import { useTheme } from "./lib/theme";
import Classic from "./looks/Classic";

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

function Dashboard() {
  const options = useOptions();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("All");
  const list = useMemo(
    () => TOOLS.filter((t) => options.listed(t) && (cat === "All" || t.category === cat) && `${t.name} ${t.desc} ${t.category}`.toLowerCase().includes(q.toLowerCase())),
    [q, cat, options]
  );
  return (
    <>
      <Hero count={TOOLS.filter(options.listed).length} query={q} onQuery={setQ} />

      <section className="container-x pt-16 pb-10">
        {options.on("show.categories") && (
          <div className="mb-12 flex flex-wrap gap-x-6 gap-y-3 md:gap-x-0">
            {["All", ...CATEGORIES].map((c) => (
              <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} className={`leading-tight transition-colors md:border-l md:border-slate-300 md:px-3 md:first:border-0 md:first:pl-0 hover:text-indigo-700 ${cat === c ? "text-indigo-600" : ""}`}>
                {c}
              </button>
            ))}
          </div>
        )}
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
  const options = useOptions();
  const others = options.on("show.related") ? TOOLS.filter((t) => t.category === tool.category && t.id !== tool.id && options.listed(t)) : [];
  return (
    <>
      <section className="container-x pt-6">
        <ToolLink className="text-slate-600 transition-colors hover:text-indigo-700">← All tools</ToolLink>
        <div className="mt-6 mb-9">
          <h1 className="heading text-[30px] sm:text-[44px]">{tool.name}</h1>
          <p className="mt-6 text-lg font-light text-slate-600 md:text-xl">{tool.desc}</p>
        </div>
        <RunTool tool={tool} />
      </section>
      {options.on("show.help") && <ToolHelp tool={tool} />}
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
      <nav className="container-x flex min-h-[80px] items-center justify-between gap-3 py-2 lg:gap-4" aria-label="Main">
        <ToolLink className="flex min-w-0 items-center gap-2 text-lg sm:gap-3 sm:text-[22px] leading-none font-bold" aria-label={name || "Pixenor Tools"} onClick={() => setOpen(false)}>
          {logo ? (
            <>
              <img src={logo} alt="" className={`h-10 w-auto max-w-[200px] shrink-0 object-contain ${logoDark ? "dark:hidden" : ""}`} />
              {logoDark && <img src={logoDark} alt="" className="hidden h-10 w-auto max-w-[200px] shrink-0 object-contain dark:block" />}
            </>
          ) : (
            <img src={`${ROOT}icon.svg`} alt="" className="h-10 w-auto shrink-0" />
          )}
          {name && <span>{name}</span>}
        </ToolLink>
        <div className="hidden items-center gap-x-8 lg:flex">
          {menu.filter((m) => !m.button).map((m, i) => <HeaderLink key={i} {...link(m.href)} className={linkCls}>{m.label}</HeaderLink>)}
          <ThemeSwitch />
          {menu.filter((m) => m.button).map((m, i) => <HeaderLink key={i} {...link(m.href)} className={buttonCls}>{m.label}</HeaderLink>)}
          <pixenor-account />
        </div>
        <div className="flex shrink-0 items-center gap-3 lg:hidden">
          <ThemeSwitch />
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Toggle menu" className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-full border border-slate-200">
            <span className={`h-0.5 w-5 bg-slate-900 transition-transform ${open ? "translate-y-1 rotate-45" : ""}`} />
            <span className={`h-0.5 w-5 bg-slate-900 transition-transform ${open ? "-translate-y-1 -rotate-45" : ""}`} />
          </button>
          <pixenor-account />
        </div>
      </nav>
      {open && (
        <div className="absolute inset-x-0 top-full flex flex-col items-start gap-5 border-y border-slate-200 bg-page px-5 py-6 text-lg md:px-[50px] lg:hidden">
          {menu.map((m, i) => <HeaderLink key={i} {...link(m.href)} className={m.button ? `${buttonCls} text-base` : linkCls}>{m.label}</HeaderLink>)}
        </div>
      )}
    </header>
  );
}

/** `page` is the page to show when pages are written at build time; in the browser the address decides. */
export default function App({ page }: { page?: string }) {
  const id = useRoute(page);
  const look = useLook();
  const options = useOptions();
  const tool = TOOLS.find((t) => t.id === id);
  useEffect(() => {
    document.title = pageTitle(id);
    if (id !== "licences") countView(tool?.id);
  }, [id, tool]);

  if (look === "classic") return <Classic id={id} tool={tool} />;
  return (
    <div className="flex min-h-screen flex-col">
      <Notice />
      <Header tool={tool} />
      <main className="flex-1">{tool ? <ToolPage tool={tool} /> : id === "licences" ? <Licences /> : <Dashboard />}</main>
      <footer className="bg-ink text-white">
        <div className="container-x py-14">
          <p className="max-w-[560px] text-2xl leading-snug md:text-[28px]">{options.text("footer.text")}</p>
          <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-6 text-[15px] sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} {options.text("footer.name")}</p>
            <p className="flex flex-wrap gap-x-6 gap-y-2">
              <a href="https://office.pixenor.com/" className="hover:text-accent">Office</a>
              <a href="https://autokeys.pixenor.com/" className="hover:text-accent">AutoKeys</a>
              <a href="https://pixenor.com/" className="hover:text-accent">pixenor.com</a>
              <ToolLink to="licences" className="hover:text-accent">Licences</ToolLink>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
