import { Building2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { FILE_READY, isPicture, lastCompany, MAX_OFFICE, officeTakes, openFile, readCompany, rememberCompany, saveToOffice, thumb, useCompanies, type Company, type Contents, type ReadyFile } from "../lib/office";
import { ErrorText, Field, inputCls, Segmented } from "./ui";

const OFFICE = "https://office.pixenor.com/";

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => box.current?.showModal(), []);
  return (
    <dialog
      ref={box}
      aria-labelledby={id}
      onClose={onClose}
      // Inside an upload area, a click or drop here must not reach it.
      onClick={(e) => { e.stopPropagation(); if (e.target === box.current) box.current?.close(); }}
      className="m-auto w-[min(560px,calc(100vw-24px))] rounded-3xl bg-surface p-0 text-left text-slate-900 backdrop:bg-black/50"
    >
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id={id} className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label="Close" onClick={() => box.current?.close()} className="grid h-10 w-10 place-items-center rounded-full hover:bg-slate-100"><X size={20} aria-hidden /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Which company, and what is in it */
function useContents(companies: Company[]) {
  const [team, setTeam] = useState(() => lastCompany(companies));
  const [contents, setContents] = useState<Contents | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let here = true;
    setContents(null);
    setError("");
    readCompany(team).then((c) => here && setContents(c), (e: Error) => here && setError(e.message));
    return () => { here = false; };
  }, [team]);
  const choose = (id: string) => { rememberCompany(id); setTeam(id); };
  const picker = companies.length > 1 && (
    <Field label="Company">
      <select value={team} onChange={(e) => choose(e.target.value)} className={inputCls}>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
    </Field>
  );
  return { team, company: companies.find((c) => c.id === team)!, contents, error, picker };
}

/** The button in an upload area that opens pictures or PDFs from Office */
export function FromOffice({ accept, multiple, onFiles }: { accept: "image" | "pdf"; multiple?: boolean; onFiles: (files: File[]) => void }) {
  const companies = useCompanies();
  const [open, setOpen] = useState(false);
  if (!companies.length) return null;
  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(true); }} className="btn-secondary mt-4 inline-flex items-center gap-2"><Building2 size={18} aria-hidden /> Choose from Office</button>
      {open && <Picker companies={companies} accept={accept} multiple={multiple} onFiles={onFiles} onClose={() => setOpen(false)} />}
    </>
  );
}

const SHOWN = 60;
function Picker({ companies, accept, multiple, onFiles, onClose }: { companies: Company[]; accept: "image" | "pdf"; multiple?: boolean; onFiles: (files: File[]) => void; onClose: () => void }) {
  const { contents, error, picker } = useContents(companies);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Map<string, string>>(new Map());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const all = !contents ? [] : accept === "pdf"
    ? contents.files.filter((f) => /\.pdf$/i.test(f.name)).map((f) => ({ ...f, label: f.name, file: f.name }))
    : [
        ...contents.products.flatMap((p) => p.data.pics.map((id, n) => ({ id, label: [p.data.code, p.data.name].filter(Boolean).join(" "), file: `${p.data.code}${p.data.pics.length > 1 ? `-${n + 1}` : ""}.webp` }))),
        ...contents.files.filter((f) => isPicture(f.name)).map((f) => ({ ...f, label: f.name, file: f.name })),
      ];
  const found = all.filter((i) => words.every((w) => i.label.toLowerCase().includes(w)));

  async function take(files: Map<string, string>) {
    setBusy(true);
    setFailed("");
    try {
      onFiles(await Promise.all([...files].map(([id, name]) => openFile(id, name))));
      onClose();
    } catch (e) {
      setFailed((e as Error).message);
      setBusy(false);
    }
  }
  function press(id: string, file: string) {
    if (!multiple) return take(new Map([[id, file]]));
    const next = new Map(chosen);
    if (!next.delete(id)) next.set(id, file);
    setChosen(next);
  }

  return (
    <Dialog title={accept === "pdf" ? "PDFs in Office" : "Pictures in Office"} onClose={onClose}>
      {picker}
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={accept === "pdf" ? "Search by name" : "Search by product code or name"} aria-label="Search" className={inputCls} />
      <ErrorText>{error || failed}</ErrorText>
      {!contents && !error && <p className="text-sm text-slate-500">Loading…</p>}
      {contents && !found.length && <p className="text-sm text-slate-500">{all.length ? "Nothing found." : accept === "pdf" ? "There are no PDFs in this company yet." : "There are no pictures in this company yet."}</p>}
      <div className={`max-h-[50vh] overflow-y-auto p-0.5 ${accept === "pdf" ? "space-y-1.5" : "grid grid-cols-3 gap-2 sm:grid-cols-4"}`}>
        {found.slice(0, SHOWN).map((i) => (
          <button key={i.id} type="button" disabled={busy} aria-pressed={multiple ? chosen.has(i.id) : undefined} onClick={() => press(i.id, i.file)} className={`min-w-0 rounded-xl p-2 text-left text-sm ring-1 disabled:opacity-60 ${accept === "pdf" ? "block w-full" : ""} ${chosen.has(i.id) ? "bg-indigo-50 ring-2 ring-indigo-500" : "ring-slate-200 hover:bg-slate-100"}`}>
            {accept === "image" && <img src={thumb(i.id)} crossOrigin="use-credentials" alt="" loading="lazy" className="mb-1.5 aspect-square w-full rounded-lg bg-slate-100 object-cover" />}
            <span className="block truncate">{i.label}</span>
          </button>
        ))}
      </div>
      {found.length > SHOWN && <p className="text-sm text-slate-500">{SHOWN} of {found.length} are shown. Search to find the others.</p>}
      {multiple && <button type="button" disabled={!chosen.size || busy} onClick={() => take(chosen)} className="btn-primary w-full">{busy ? "Opening…" : chosen.size ? `Open ${chosen.size}` : "Choose one or more"}</button>}
    </Dialog>
  );
}

/** After a download, offers to keep the same file in Office. Shows nothing to people without a company there. */
export function OfferOffice() {
  const companies = useCompanies();
  const [file, setFile] = useState<ReadyFile | null>(null);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState("");
  const any = companies.length > 0;
  useEffect(() => {
    if (!any) return;
    const ready = (e: Event) => {
      const next = (e as CustomEvent<ReadyFile>).detail;
      if (!officeTakes(next.name)) return;
      setSaved("");
      setFile(next);
    };
    addEventListener(FILE_READY, ready);
    return () => removeEventListener(FILE_READY, ready);
  }, [any]);
  if (!file) return null;
  const big = file.blob.size > MAX_OFFICE;
  return (
    <>
      <div role="status" className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-[520px] items-center gap-3 rounded-2xl bg-surface p-3 pl-4 text-sm shadow-lg ring-1 ring-slate-200">
        <span className="min-w-0 flex-1">{saved ? <>Saved in {saved}. <a href={OFFICE} target="_blank" rel="noopener" className="font-medium text-indigo-600 underline">Open Office</a></> : big ? "Downloaded. Over 15 MB is too large for Office." : <span className="block truncate">Downloaded {file.name}</span>}</span>
        {!saved && !big && <button type="button" onClick={() => setOpen(true)} className="btn-primary inline-flex shrink-0 items-center gap-2"><Building2 size={18} aria-hidden /> Save to Office</button>}
        <button type="button" aria-label="Close" onClick={() => setFile(null)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-slate-100"><X size={18} aria-hidden /></button>
      </div>
      {open && <Save companies={companies} file={file} onClose={() => setOpen(false)} onSaved={(where) => { setSaved(where); setOpen(false); }} />}
    </>
  );
}

function Save({ companies, file, onClose, onSaved }: { companies: Company[]; file: ReadyFile; onClose: () => void; onSaved: (where: string) => void }) {
  const { team, company, contents, error, picker } = useContents(companies);
  const dot = file.name.lastIndexOf(".");
  const ending = file.name.slice(dot);
  const [name, setName] = useState(file.name.slice(0, dot));
  const [to, setTo] = useState<"file" | "product">("file");
  const [folder, setFolder] = useState("");
  const [product, setProduct] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  useEffect(() => { setFolder(""); setProduct(""); setTo("file"); }, [team]);

  // Only the owner and admins change products in Office.
  const canProduct = isPicture(file.name) && company.role !== "member" && Boolean(contents?.products.length);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const products = (contents?.products ?? []).filter((p) => words.every((w) => `${p.data.code} ${p.data.name}`.toLowerCase().includes(w)));

  async function save() {
    setBusy(true);
    setFailed("");
    try {
      await saveToOffice(team, file.blob, (name.trim() || "file") + ending, to === "product" ? { product } : { folder });
      onSaved(to === "product" ? `product ${contents?.products.find((p) => p.id === product)?.data.code}` : company.name);
    } catch (e) {
      setFailed((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Dialog title="Save to Office" onClose={onClose}>
      {picker}
      {canProduct && <Segmented value={to} onChange={setTo} options={[{ label: "As a file", value: "file" }, { label: "Picture of a product", value: "product" }]} />}
      {to === "file" ? (
        <>
          <Field label="Name"><input value={name} maxLength={150} onChange={(e) => setName(e.target.value)} className={inputCls} /></Field>
          {Boolean(contents?.folders.length) && <Field label="Folder"><select value={folder} onChange={(e) => setFolder(e.target.value)} className={inputCls}><option value="">No folder</option>{contents!.folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Field>}
        </>
      ) : (
        <>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by code or name" aria-label="Search products" className={inputCls} />
          <div className="max-h-[36vh] space-y-1.5 overflow-y-auto p-0.5">
            {products.slice(0, SHOWN).map((p) => (
              <button key={p.id} type="button" aria-pressed={product === p.id} onClick={() => setProduct(p.id)} className={`flex w-full items-center gap-3 rounded-xl p-2 text-left text-sm ring-1 ${product === p.id ? "bg-indigo-50 ring-2 ring-indigo-500" : "ring-slate-200 hover:bg-slate-100"}`}>
                {p.data.pics[0] ? <img src={thumb(p.data.pics[0])} crossOrigin="use-credentials" alt="" loading="lazy" className="h-10 w-10 rounded-lg object-cover" /> : <span className="h-10 w-10 rounded-lg bg-slate-100" />}
                <span className="min-w-0 truncate"><b>{p.data.code}</b> {p.data.name}</span>
              </button>
            ))}
            {!products.length && <p className="text-sm text-slate-500">Nothing found.</p>}
          </div>
        </>
      )}
      <ErrorText>{error || failed}</ErrorText>
      <button type="button" onClick={save} disabled={busy || !contents || (to === "product" && !product)} className="btn-primary w-full">{busy ? "Saving…" : "Save"}</button>
      <p className="text-xs text-slate-500">This sends the file to your company in Pixenor Office.{isPicture(file.name) && " Office keeps pictures at up to 1400 pixels. The file you downloaded stays as it is."}</p>
    </Dialog>
  );
}
