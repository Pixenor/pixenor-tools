// Counts how many people use the tools, for the admin panel at admin.pixenor.com. Sends the tool's id and, for the first
// page, the site the visitor came from. No cookies are set, and nothing about the visitor's files is sent.

const COUNTER = "https://pixenor.com/api/visit/";
const HOSTS = ["tools.pixenor.com", "pixenor.github.io"];

const sent = new Set<string>();
let first = true;

function send(path: string, kind: "view" | "use", source: string | null) {
  const key = kind + path;
  if (sent.has(key) || !HOSTS.includes(location.hostname)) return;
  sent.add(key);
  try {
    // Plain text, so the browser needs no permission from the other site first (CORS).
    navigator.sendBeacon(COUNTER, JSON.stringify({ path, kind, source }));
  } catch {
    // Counting must never get in the way of a tool.
  }
}

/** Where this visit came from, like "google.com". Null when the visitor was already here. */
function visitSource(): string | null {
  const tagged = new URLSearchParams(location.search).get("utm_source");
  if (tagged) return tagged.toLowerCase();
  if (!document.referrer) return "direct";
  const host = new URL(document.referrer).hostname;
  return host === location.hostname ? null : host.replace(/^(www|m|l|lm|mobile)\./, "");
}

/** Someone opened a tool, or the list of all tools when there is no id. Call it from an effect. */
export function countView(toolId?: string) {
  const source = first ? visitSource() : null;
  first = false;
  send(`/${toolId ?? ""}`, "view", source);
}

/** Someone did something in a tool: picked or dropped a file, pasted, or pressed a button. */
export const countUse = (toolId: string) => send(`/${toolId}`, "use", null);
