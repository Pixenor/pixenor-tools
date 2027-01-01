import { useEffect, useState } from "react";

// Pixenor Office (office.pixenor.com) in the tools: open a picture or PDF from a company there, and save a result to it.
// It is the same Pixenor account, whose cookie the browser sends along. Nothing of a file is sent until someone presses Save.

const API = "https://pixenor.com/api/team/";

export type Company = { id: string; name: string; role: "owner" | "admin" | "member"; status: string };
export type Folder = { id: string; name: string };
export type OfficeFile = { id: string; name: string };
type ProductData = { code: string; name: string; pics: string[]; rows?: number[] } & Record<string, unknown>;
export type Product = { id: string; rev: number; data: ProductData };
export type Contents = { folders: Folder[]; files: OfficeFile[]; products: Product[] };

declare global {
  interface Window {
    pixenorAccount?: { ready: Promise<{ uid: string } | null>; signInUrl: () => string };
  }
}

async function ask<T>(query: string, init?: RequestInit): Promise<T> {
  const response = await fetch(API + query, { credentials: "include", ...init }).catch(() => null);
  if (!response) throw new Error("Pixenor Office could not be reached. Check your internet.");
  const answer = await response.json().catch(() => null);
  if (!response.ok) throw new Error(answer?.error ?? (response.status === 401 ? "You are signed out. Sign in again." : "Pixenor Office did not answer. Try again in a moment."));
  return answer;
}

let uid = "";
let asked: Promise<Company[]> | undefined;

/** The account script loads on its own, so it can come later than the tool. */
async function findCompanies(): Promise<Company[]> {
  for (let n = 0; n < 40 && !window.pixenorAccount; n++) await new Promise((r) => setTimeout(r, 250));
  const account = await window.pixenorAccount?.ready;
  if (!account) return [];
  uid = account.uid;
  return (await ask<{ teams: Company[] }>("")).teams.filter((t) => t.status === "active");
}

/** The companies of the signed-in person. Empty for everyone else, and then the tools look as always. */
export function useCompanies(): Company[] {
  const [list, setList] = useState<Company[]>([]);
  useEffect(() => {
    let here = true;
    asked ??= findCompanies();
    asked.then((l) => here && setList(l), () => { asked = undefined; });
    return () => { here = false; };
  }, []);
  return list;
}

/** The company that was used last comes first. */
export function lastCompany(list: Company[]): string {
  try {
    const last = localStorage.getItem("office");
    if (list.some((c) => c.id === last)) return last!;
  } catch {
    // storage blocked
  }
  return list[0]?.id ?? "";
}
export function rememberCompany(id: string) {
  try {
    localStorage.setItem("office", id);
  } catch {
    // storage blocked
  }
}

type Item = { id: string; kind: string; rev: number; data: Record<string, unknown> };
export async function readCompany(team: string): Promise<Contents> {
  const { items } = await ask<{ items: Item[] }>(`?team=${encodeURIComponent(team)}`);
  const of = (kind: string) => items.filter((i) => i.kind === kind && i.data);
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { numeric: true });
  return {
    folders: of("folder").map((i) => ({ id: i.id, name: String(i.data.name) })).sort(byName),
    files: of("file").map((i) => ({ id: String(i.data.file), name: String(i.data.name) })).sort(byName),
    products: of("product").map((i) => ({ id: i.id, rev: i.rev, data: i.data as ProductData })).sort((a, b) => byName({ name: a.data.code }, { name: b.data.code })),
  };
}

export const thumb = (file: string) => `${API}file/?f=${file}&s=1`;

export async function openFile(file: string, name: string): Promise<File> {
  const response = await fetch(`${API}file/?f=${file}`, { credentials: "include" }).catch(() => null);
  if (!response?.ok) throw new Error(`${name} could not be opened. Try again.`);
  const blob = await response.blob();
  // Office keeps every picture as WebP, whatever it was called.
  return new File([blob], blob.type === "image/webp" ? name.replace(/\.\w{3,4}$/, "") + ".webp" : name, { type: blob.type });
}

/** What Office takes. Others, such as videos, are only downloaded. */
export const officeTakes = (name: string) => /\.(png|jpe?g|webp|avif|pdf|txt|zip)$/i.test(name);
export const isPicture = (name: string) => /\.(png|jpe?g|webp|avif)$/i.test(name);
export const MAX_OFFICE = 15 * 1024 * 1024;

const newId = () => `fil-${Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join("")}`;

async function saveItem(team: string, item: { id: string; kind: string; rev: number; data: unknown }) {
  const { done } = await ask<{ done: { error?: string; newer?: unknown }[] }>("", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ uid, team, action: "save", items: [item] }),
  });
  if (done[0]?.error) throw new Error(done[0].error);
  return !done[0]?.newer;
}

/** Saves a result as a file, or as a picture of a product. */
export async function saveToOffice(team: string, blob: Blob, name: string, to: { folder: string } | { product: string }) {
  const { file } = await ask<{ file: string }>(`file/?team=${encodeURIComponent(team)}&name=${encodeURIComponent(name)}`, { method: "POST", body: blob });
  if ("folder" in to) {
    await saveItem(team, { id: newId(), kind: "file", rev: 0, data: { name, file, folder: to.folder } });
    return;
  }
  // The product as it is now, because someone may have changed it while this was open.
  for (let n = 0; n < 3; n++) {
    const product = (await readCompany(team)).products.find((p) => p.id === to.product);
    if (!product) throw new Error("This product is not there any more.");
    const { pics, rows } = product.data;
    if (pics.length >= 60) throw new Error("This product already has 60 pictures.");
    // `rows` says how many pictures each colour has. The new one goes to the last colour that has any.
    const last = rows ? rows.reduce((found, count, i) => (count > 0 ? i : found), 0) : 0;
    const counts = rows && { rows: rows.map((count, i) => count + Number(i === last)) };
    if (await saveItem(team, { id: product.id, kind: "product", rev: product.rev, data: { ...product.data, pics: [...pics, file], ...counts } })) return;
  }
  throw new Error("Someone else is changing this product. Try again in a moment.");
}

/** Tells the page that a result was downloaded, so that it can offer to save it in Office too. */
export const FILE_READY = "pixenor-file";
export type ReadyFile = { blob: Blob; name: string };
