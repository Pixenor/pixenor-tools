// AutoKeys Remote: the phone app for Pixenor AutoKeys.
// The PC (AutoKeys > Settings > Phone app) runs a small web server behind a Cloudflare tunnel.
// Its address changes now and then, so we look it up in the AutoKeys address book by the PC's
// id. Every request to the PC carries its secret key; both come from the QR link or a code.
'use strict';

const SERVER = 'https://pixenor-automate-ai.thepixenor.workers.dev';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Text with its web addresses as links, such as a catalogue from Pixenor Office. */
const linked = (text) => esc(text).replace(/https:\/\/(?:(?!&(?:quot|#39|lt|gt);)\S)+/g, (all) => {
  const u = all.replace(/[.,;:!?)।]+$/, '');
  return `<a href="${u}" target="_blank" rel="noopener">${u.startsWith('https://office.pixenor.com/') ? 'Open in Pixenor Office' : u}</a>${all.slice(u.length)}`;
});

// ---------- app version and updates ----------
// Bump APP_VERSION and version.json together. The app checks version.json and offers "Update".
const APP_VERSION = '2027.01.01';
// What's new: shown once after the app updates to this version.
const CHANGES = {
  '2027.01.01': [
    'Ask for the catalogue of a product, and its link opens and downloads it. This needs AutoKeys 4.4 and a team connected with Pixenor Office',
  ],
  '2026.12.31c': [
    'Live PC: tap Live and talk. The PC does each thing while you watch its screen',
    'Assistant: one voice button instead of two. What you say is done now, or scheduled if you name a time',
  ],
  '2026.12.31b': [
    'Locked PC: see the Windows lock screen in Live PC and type your password to unlock it (needs version 4.1 on the PC, and turning it on there once)',
    'Sleeping PC: wake it from here, when another of your PCs is on in the same network',
  ],
  '2026.12.31': [
    'Tell the Assistant any job for your PC, now or for later. It looks at the PC\'s screen and clicks and types by itself (needs AutoKeys 3.4 on the PC)',
    'It asks “Are you sure?” before it sends a message in your name',
    'See what it is doing, and stop it, on the Assistant tab',
    'Live mode: tap Live and keep talking. The PC does each thing as you say it',
    'Microphone: speak Bangla or English and it becomes text',
  ],
  '2026.12.28g': ['White icons in the blue bar at the bottom, and no more orange line around the keys'],
  '2026.12.28e': ['The app and the PC software are now called Pixenor AutoKeys'],
  '2026.12.28c': ['The app is now always in its light colours'],
  '2026.12.28': [
    'New Keyboard design, with your shortcuts as keys',
  ],
  '2026.12.21d': [
    'Using this app on a computer? Your mouse and keyboard now work on the live screen: point, click, drag, scroll, and click the screen then type (needs AutoKeys 3.0.1 on the PC)',
  ],
  '2026.12.21c': ['Live PC: the live screen now fills the full width, left to right'],
  '2026.12.21b': [
    'Typing on Live PC keeps the live screen in view above the keyboard',
    'New folder and Delete say clearly when AutoKeys on the PC needs an update',
  ],
  '2026.12.21': [
    'Tap the PC name at the top to switch PCs',
    'Files: make a new folder, delete files and folders (⋯ next to a folder; needs AutoKeys 2.29 on the PC)',
    'Live PC: Type & media keys open in the touchpad\'s place, so the live screen stays. Tap Touchpad to go back',
  ],
  '2026.12.20': [
    'Hear the PC: tap 🔇 in the corner of the live screen to turn the PC sound on or off (needs AutoKeys 2.28 on the PC)',
  ],
  '2026.12.19c': [
    'Pages scroll again, tabs stay at the bottom',
    'Live PC fits the screen: live view, keys and a bigger touchpad, no scrolling',
    'Double tap the live screen for a full, sideways view',
    'In full view the screen is a touchpad: tap = left click, double tap = right click, two-finger tap = double click',
    'Zoom, screenshot and full view moved into Type & media keys',
    'Right click fixed, and the touchpad follows your finger faster',
    'Drag ☰ to reorder your Home shortcuts',
    'No more empty space under the tabs in the Home Screen app',
  ],
};
function whatsNew() {
  const k = 'akSeenVer'; const seen = localStorage.getItem(k);
  localStorage.setItem(k, APP_VERSION);
  if (!seen || seen === APP_VERSION || !CHANGES[APP_VERSION] || !pc()) return;
  sheet(`<h3>✨ What's new</h3><ul class="news">${CHANGES[APP_VERSION].map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <div class="acts"><button class="btn primary" data-act="closeSheet">OK</button></div>`);
}
let newVersion = '';
async function checkAppUpdate(manual) {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const j = await r.json();
    newVersion = j.version && j.version !== APP_VERSION ? j.version : '';
  } catch { if (manual) toast('Could not check for updates. Check the internet.', true); return; }
  if (manual && !newVersion) toast('You have the latest version');
  const bar = document.getElementById('updBar');
  if (bar) bar.classList.toggle('hidden', !newVersion);
  if (manual && newVersion) updateApp();
}
async function updateApp() {
  toast('Updating…');
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) await reg.update().catch(() => {});
    if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
  } catch { /* reload anyway */ }
  location.reload();
}

// ---------- design ----------
// Picked in admin.pixenor.com for everyone. Keyboard (keys.css) is the first one until another is picked.
const LOOKS = ['keys', 'classic'];
const lookOf = (v) => (LOOKS.includes(v) ? v : LOOKS[0]);
let look = lookOf(localStorage.getItem('akLook'));
// Whether Keyboard follows the phone into dark mode is picked there too. Without it, it is always light.
let dark = localStorage.getItem('akDark') === '1';
function setLook(v, d) {
  look = v;
  dark = d;
  document.documentElement.toggleAttribute('data-dark', d);
  localStorage.setItem('akDark', d ? '1' : '');
  document.documentElement.dataset.look = v;
  localStorage.setItem('akLook', v);
  // The phone's own bar at the top gets the colour of the page.
  const bar = () => { $('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); };
  if (document.readyState === 'complete') bar(); else window.addEventListener('load', bar);
}
setLook(look, dark);
// The name of the app and of the PC software, picked there too. "AutoKeys" elsewhere means the shortcuts that people make.
// The icon on the home screen has its own short name, because phones cut longer ones (manifest.webmanifest, index.html).
let appName;
function setAppName(n) {
  appName = n || 'Pixenor AutoKeys';
  localStorage.setItem('akName', appName);
  document.title = appName;
}
setAppName(localStorage.getItem('akName'));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setLook(look, dark));
async function loadLook() {
  try {
    const r = await fetch('https://pixenor.com/api/apps/', { cache: 'no-store', signal: timeout(8000) });
    if (!r.ok) return;
    const j = await r.json();
    const v = lookOf(j.phone);
    const d = !!(j.dark && j.dark.phone);
    const redraw = v !== look || (j.name && j.name !== appName);
    setAppName(j.name || appName);
    setLook(v, d);
    if (!redraw) return;
    if (S.tab === 'home' || !pc()) render(); // the other pages get the icons the next time they are drawn
  } catch { /* keeps the last one */ }
}
// Line icons for the Keyboard design. Classic shows the emoji.
const ICONS = {
  '⚡': '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  '📁': '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  '📂': '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  '🖥️': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  '💻': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  '✨': '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  '⟳': '<path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.5M20 4v4.5h-4.5"/>',
  '🔄': '<path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.5M20 4v4.5h-4.5"/>',
  '⚙️': '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  '📸': '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>',
  '🎥': '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3"/>',
  '🎬': '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3"/>',
  '🧩': '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><path d="M6 8v8M11 6h9M11 12h6M11 18h9"/>',
  '🔒': '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  '😴': '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  '⏻': '<path d="M12 3v9M6.3 6.5a8 8 0 1 0 11.4 0"/>',
  '🔉': '<path d="M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6"/>',
  '🔊': '<path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  '🔇': '<path d="M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4"/>',
  '⏯': '<path d="M4 5v14l9-7zM16 5v14M20 5v14"/>',
  '⛶': '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  '🗔': '<rect x="3" y="7" width="13" height="12" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-3"/>',
  '⬆️': '<path d="M12 20V4M5 11l7-7 7 7"/>',
  '⬇️': '<path d="M12 4v16M5 13l7 7 7-7"/>',
  '＋': '<path d="M12 5v14M5 12h14"/>',
  '➕': '<path d="M12 5v14M5 12h14"/>',
  '−': '<path d="M5 12h14"/>',
  '✕': '<path d="M6 6l12 12M18 6L6 18"/>',
  '⌫': '<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/>',
  '🗑️': '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  '💽': '<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M5 13l2-8h10l2 8M17 16.5h.01"/>',
  '🖼️': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 16l5-5 5 5 3-3 5 5"/><circle cx="16" cy="9" r="1.5"/>',
  '📄': '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6"/>',
  '📕': '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6"/>',
  '📊': '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M10 10v10"/>',
  '🎵': '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  '🗜️': '<path d="M4 8h16v12H4zM3 4h18v4H3zM10 12h4"/>',
  '🔌': '<path d="M8 3v5M16 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>',
  '🖱️': '<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v3"/>',
  '⌨️': '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>',
};
const ic = (e) => (look === 'keys' && ICONS[e] ? `<svg class="li" viewBox="0 0 24 24" aria-hidden="true">${ICONS[e]}</svg>` : e);

// ---------- saved PCs ----------
const LS = 'akRemote';
function loadStore() { try { return JSON.parse(localStorage.getItem(LS)) || { pcs: [], cur: 0 }; } catch { return { pcs: [], cur: 0 }; } }
let store = loadStore();
function saveStore() { localStorage.setItem(LS, JSON.stringify(store)); }
const pc = () => store.pcs[store.cur] || null;

function addPair(pair) {
  const m = String(pair || '').match(/^([A-Za-z0-9_-]{16,64})\.([A-Za-z0-9_-]{20,100})$/);
  if (!m) return false;
  const old = store.pcs.findIndex((p) => p.id === m[1]);
  const entry = { ...(old >= 0 ? store.pcs[old] : { name: 'My PC' }), id: m[1], key: m[2], url: '' };
  if (old >= 0) store.pcs[old] = entry; else store.pcs.push(entry);
  store.cur = old >= 0 ? old : store.pcs.length - 1;
  saveStore();
  return true;
}

// ---------- state ----------
const S = {
  tab: 'home', conn: 'connecting', error: '', info: null,
  path: '', parent: '', items: [], search: '', loading: false,
  keys: null, tasks: [], when: 'in', mins: 5, at: '',
  liveOn: false, zoom: 1, steps: [], later: false, apps: null, chat: [], chatBusy: false, picker: null,
};

// ---------- talking to the PC ----------
async function where(p) {
  const r = await fetch(SERVER + '/remote/where?id=' + encodeURIComponent(p.id), { cache: 'no-store', signal: timeout(10000) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 404) throw Object.assign(new Error(`This PC is not connected. Turn on Settings > Phone app in ${appName}.`), { off: true });
  if (!j.ok) throw new Error(j.error || `Could not reach the ${appName} server`);
  if (j.name) p.name = j.name;
  if (j.off || !j.url) throw Object.assign(new Error('The phone app is turned off on this PC.'), { off: true });
  return j;
}
const base = () => pc().url + '/r/' + pc().key + '/';
function timeout(ms) { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }

async function tryInfo(url) {
  const r = await fetch(url + '/r/' + pc().key + '/info', { cache: 'no-store', signal: timeout(9000) });
  // A readable answer can only come from the PC (other servers send no CORS header), so 404 here
  // really means the key was changed (Unlink all phones).
  if (r.status === 404) throw Object.assign(new Error('This phone is no longer linked to the PC. Scan the new QR code.'), { unlinked: true });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'PC error');
  return j;
}

// Finds the PC: the last known address first, then the address book (a new address can take
// up to a minute to show there, so it tries a few times).
// Every step has a time limit, and a new try replaces one that got stuck (a phone can freeze a
// request when the app goes to the background), so it never stays on "Connecting" for good.
let connecting = null;
let connectRun = 0;
let connectStarted = 0;
function connect(force) {
  if (connecting && !force && Date.now() - connectStarted < 90000) return connecting;
  const run = ++connectRun;
  connectStarted = Date.now();
  const mine = (async () => {
    const p = pc();
    const stale = () => run !== connectRun;
    S.conn = 'connecting'; S.error = ''; render();
    if (p.url) { try { const info = await tryInfo(p.url); if (stale()) return; S.info = info; return online(); } catch (e) { if (stale()) return; if (e.unlinked) return fail(e); } }
    for (let i = 0; i < 6; i++) {
      try {
        const w = await where(p);
        if (stale()) return;
        try { const info = await tryInfo(w.url); if (stale()) return; S.info = info; p.url = w.url; saveStore(); return online(); } catch (e) { if (stale()) return; if (e.unlinked) return fail(e); }
      } catch (e) { if (stale()) return; if (e.off || i === 5) return fail(e); }
      await new Promise((r) => setTimeout(r, 6000));
      if (stale()) return;
    }
    return fail(new Error('Could not reach your PC. It may be asleep or off. Trying again by itself…'));
  })().finally(() => { if (connecting === mine) connecting = null; });
  connecting = mine;
  return mine;
}
function online() {
  S.conn = 'online';
  S.waking = ''; S.wakeNote = '';
  if (S.info && S.info.name) pc().name = S.info.name;
  if (S.info && S.info.wake && S.info.wake.macs.length) pc().wake = { macs: S.info.wake.macs, nets: S.info.wake.nets };
  saveStore();
  render();
  onTab();
}
function fail(e) { S.conn = 'offline'; S.error = e.message; S.liveOn = false; render(); }

async function api(path, opts = {}, retry = true) {
  let r;
  try {
    r = await fetch(base() + path, { cache: 'no-store', ...opts });
  } catch (e) {
    if (!retry || opts.signal) throw e;
    await connect(true);
    if (S.conn !== 'online') throw new Error(S.error || 'Not connected');
    return api(path, opts, false);
  }
  const ct = r.headers.get('content-type') || '';
  if (!ct.includes('json')) {
    // A dead tunnel answers with a Cloudflare error page.
    if (r.status >= 500 && retry) { await connect(); return api(path, opts, false); }
    if (!r.ok) throw new Error('PC error ' + r.status);
    return r;
  }
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'Error ' + r.status);
  return j;
}
const url = (path, q) => base() + path + (q ? '?' + new URLSearchParams(q) : '');

// ---------- helpers ----------
function toast(text, bad) {
  const t = $('#toast');
  t.textContent = text;
  t.className = 'toast' + (bad ? ' bad' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.add('hidden'), bad ? 5000 : 2600);
}
function size(n) {
  if (!n && n !== 0) return '';
  if (n < 1024) return n + ' B';
  if (n < 1048576) return Math.round(n / 1024) + ' KB';
  if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
  return (n / 1073741824).toFixed(2) + ' GB';
}
function when(ms) {
  const d = new Date(ms);
  const today = new Date().toDateString() === d.toDateString();
  return (today ? '' : d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ', ') + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
function fromNow(ms) {
  const s = Math.round((ms - Date.now()) / 1000);
  if (s <= 0) return 'now';
  if (s < 60) return 'in ' + s + ' s';
  if (s < 3600) return 'in ' + Math.round(s / 60) + ' min';
  return 'in ' + (s / 3600).toFixed(1) + ' h';
}
const EXT = {
  img: /\.(jpe?g|png|gif|webp|bmp|heic)$/i, vid: /\.(mp4|webm|mov|mkv|avi)$/i, aud: /\.(mp3|m4a|wav|ogg|flac)$/i,
  pdf: /\.pdf$/i, doc: /\.(docx?|txt|rtf|odt|md)$/i, xls: /\.(xlsx?|csv|ods)$/i, zip: /\.(zip|rar|7z|tar|gz)$/i, exe: /\.(exe|msi|lnk|bat|cmd)$/i,
};
function fileIcon(it) {
  if (it.dir) return /^[A-Z]:\\$/.test(it.path) ? '💽' : '📁';
  for (const [k, re] of Object.entries(EXT)) if (re.test(it.name)) return { img: '🖼️', vid: '🎬', aud: '🎵', pdf: '📕', doc: '📄', xls: '📊', zip: '🗜️', exe: '⚙️' }[k];
  return '📄';
}
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (!pc() || S.tab === 'more') render(); });

// ---------- rendering ----------
function render() {
  document.body.classList.remove('noscroll'); // full view ends when the screen is drawn again
  const app = $('#app');
  if (!pc()) { app.innerHTML = pairView(); return; }
  const dot = S.conn === 'online' ? 'on' : S.conn === 'offline' ? 'off' : '';
  const label = S.conn === 'online' ? 'Connected' : S.conn === 'offline' ? 'Not connected' : 'Connecting…';
  app.innerHTML = `<div class="shell">
    <div class="top">
      <button class="pc" data-act="pcSheet"><img src="icon-192.png" alt="" /><div style="min-width:0"><b>${esc(pc().name)}</b><span><i class="dot ${dot}"></i>${label}${store.pcs.length > 1 ? ' · <u>switch</u>' : ''}</span></div><i class="pc-caret">⌄</i></button>
      <button class="icon-btn" data-act="refresh" aria-label="Refresh">${ic('⟳')}</button>
      <button class="icon-btn" data-act="tab" data-v="more" aria-label="PC settings">${ic('⚙️')}</button>
    </div>
    <button id="updBar" class="upd-bar${newVersion ? '' : ' hidden'}" data-act="appUpdate">✨ A new version of the app is ready · <b>Update</b></button>
    <div class="main${S.tab === 'live' && S.conn === 'online' ? ' live-main' : ''}" id="main">${S.conn === 'online' || S.tab === 'more' ? tabView() : stateView()}</div>
    <nav class="nav">
      ${[['home', '⚡', 'Home'], ['files', '📁', 'Files'], ['live', '🖥️', 'Live PC'], ['ai', '✨', 'Assistant']].map(([k, i, t]) =>
        `<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-v="${k}"><i>${ic(i)}</i>${t}</button>`).join('')}
    </nav>
  </div>`;
  if (S.tab === 'live' && S.conn === 'online') { startLive(); bindPad(); applyZoom(); if (snd.on) soundLoop(); drawTalk(); }
}
// ---------- waking a sleeping PC ----------
// A sleeping PC can't hear the phone. Another of your PCs that is on, in the same network, can send
// it the wake signal. The phone remembers each PC's network card while that PC is connected.
async function callPc(p, path, opts = {}) {
  const once = async () => {
    const r = await fetch(p.url + '/r/' + p.key + '/' + path, { cache: 'no-store', signal: timeout(9000), ...opts });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'PC error');
    return j;
  };
  if (p.url) { try { return await once(); } catch { /* it may have a new address */ } }
  p.url = (await where(p)).url;
  return once();
}
async function wakePc() {
  const p = pc();
  const others = store.pcs.filter((x) => x !== p);
  S.waking = 'Looking for another PC that is on…'; render();
  const all = await Promise.all(others.map(async (o) => {
    try { return { o, info: await callPc(o, 'info') }; } catch { return null; }
  }));
  const on = all.filter((x) => x && atLeast(x.info.version, WAKE_VER));
  saveStore();
  const stop = (text) => { S.waking = ''; S.wakeNote = text; if (pc() === p && S.conn !== 'online') render(); };
  if (!on.length) return stop(all.some(Boolean) ? `Update ${appName} on your other PC first.` : 'None of your other PCs is on now, so nothing can send the wake signal.');
  // A PC in the same network first; if none says so, all of them try.
  const near = on.filter((x) => (x.info.wake ? x.info.wake.nets : []).some((n) => (p.wake.nets || []).includes(n)));
  if (!near.length) return stop(`${on.map((x) => x.o.name).join(', ')} is on, but not in the same network as ${p.name}, so it can not wake it.`);
  let sent = '';
  for (const x of near) {
    try { await callPc(x.o, 'wol', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ macs: p.wake.macs }) }); sent = x.o.name; } catch { /* next one */ }
  }
  if (!sent) return stop('The wake signal could not be sent. Try again.');
  if (pc() !== p) return stop('');
  S.waking = `${sent} sent the wake signal. Waiting for ${p.name}… (up to 2 minutes)`; render();
  const until = Date.now() + 120000;
  while (Date.now() < until && pc() === p && S.conn !== 'online') {
    await new Promise((z) => setTimeout(z, 6000));
    if (pc() === p && S.conn !== 'online') await connect();
  }
  return stop(S.conn === 'online' ? '' : `${p.name} did not wake up. Check its network cable, "Let the phone wake this PC" in ${appName} Settings > Phone, and Wake on LAN in its BIOS.`);
}
function wakeBox() {
  const p = pc();
  if (S.waking) return `<p class="muted"><span class="spin"></span></p><p class="muted">${esc(S.waking)}</p>`;
  if (!p.wake || !(p.wake.macs || []).length) return '';
  const note = S.wakeNote ? `<p class="muted small">${esc(S.wakeNote)}</p>` : '';
  if (store.pcs.length < 2) return `<p class="muted small">If it is asleep, the phone can wake it only through another PC that is on in the same network. Connect that PC to this app too.</p>`;
  return `<button class="btn" data-act="wake">${ic('⏻')} Wake up ${esc(p.name)}</button>${note}`;
}
function stateView() {
  if (S.waking) return `<div class="state">${wakeBox()}</div>`;
  if (S.conn === 'offline') {
    return `<div class="state"><i>${ic('🔌')}</i><b>Can't reach ${esc(pc().name)}</b><p class="muted">${esc(S.error)}</p>
      <button class="btn primary" data-act="refresh">Try again</button>${wakeBox()}</div>`;
  }
  return `<div class="state"><span class="spin"></span><p class="muted">Connecting to your PC…</p></div>`;
}
function tabView() {
  if (S.tab === 'files') return filesView();
  if (S.tab === 'live') return liveView();
  if (S.tab === 'media') return mediaView();
  if (S.tab === 'home') return homeView();
  if (S.tab === 'ai') return aiView();
  return moreView();
}

// ---------- pairing ----------
function pairView() {
  return `<div class="pair">
    <img class="logo" src="icon-192.png" alt="" />
    <h1>${esc(appName)}</h1>
    <p class="muted">Use your PC from this phone: tasks, files, mouse and media keys, live screen and the Assistant.</p>
    <ol>
      <li>On your PC, open <b>${esc(appName)} &gt; Settings &gt; Phone app</b> and press <b>Turn on</b>.</li>
      <li>Scan the QR code with this phone's camera, <b>or</b> press <b>Get a code</b> there and type it here:</li>
    </ol>
    <input class="field code" id="pairCode" maxlength="9" placeholder="ABCD 1234" autocomplete="off" autocapitalize="characters" spellcheck="false" />
    <div class="err" id="pairErr"></div>
    <button class="btn primary block" data-act="claim">Connect</button>
    ${store.pcs.length ? '<button class="btn block" style="margin-top:8px" data-act="switch" data-i="0">Back</button>' : ''}
    ${installHint()}
  </div>`;
}
function installHint() {
  if (standalone()) return '';
  if (installEvt) return `<div class="install"><b>Install the app</b><p class="muted small">Add ${esc(appName)} to your home screen so it opens like an app.</p><button class="btn block" data-act="install">Install</button></div>`;
  if (isIos()) return `<div class="install"><b>Install on iPhone</b><p class="muted small">In Safari, tap Share <b>⬆︎</b> then <b>Add to Home Screen</b>. Open the app from the home screen and connect again with a code (iPhone keeps the app separate from Safari).</p></div>`;
  return `<div class="install"><b>Install the app</b><p class="muted small">In the browser menu (⋮), tap <b>Install app</b> or <b>Add to Home screen</b>.</p></div>`;
}
async function claim() {
  const code = $('#pairCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const err = $('#pairErr');
  if (code.length !== 8) { err.textContent = 'The code has 8 letters and numbers.'; return; }
  err.textContent = '';
  // A brand new code can take a few seconds to reach every Cloudflare server.
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(SERVER + '/remote/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
      const j = await r.json();
      if (j.ok && addPair(j.pair)) { start(); return; }
      if (r.status !== 404 || i === 3) { err.textContent = j.error || 'That did not work'; return; }
    } catch { if (i === 3) { err.textContent = 'No internet connection?'; return; } }
    err.textContent = 'Checking…';
    await new Promise((r) => setTimeout(r, 4000));
  }
}

// ---------- files ----------
function filesView() {
  const info = S.info || {};
  const chips = [...(info.places || []).map((p) => [p.name, p.path]), ...(info.drives || []).map((d) => [d.replace(/\\$/, ''), d])];
  const list = S.loading ? '<div class="empty"><span class="spin"></span></div>'
    : S.items.length ? S.items.map((it, i) => `<div class="item-wrap"><button class="item" data-act="item" data-i="${i}">
        <span class="ic">${!it.dir && EXT.img.test(it.name) && it.size < 40e6 ? `<img loading="lazy" src="${esc(url('thumb', { p: it.path }))}" alt="" onerror="this.outerHTML = ic('🖼️')" />` : ic(fileIcon(it))}</span>
        <span class="tx"><b>${esc(it.name)}</b><span>${it.dir ? (S.search ? esc(it.path) : 'Folder') : esc(size(it.size) + (it.mtime ? ' · ' + when(it.mtime) : '') + (S.search ? ' · ' + it.path.replace(/\\[^\\]*$/, '') : ''))}</span></span>
        ${it.dir ? '<span class="go">›</span>' : ''}</button>${it.dir ? `<button class="more-btn" data-act="itemMore" data-i="${i}" aria-label="More">⋯</button>` : ''}</div>`).join('')
      : `<div class="empty">${S.search ? 'Nothing found' : 'Empty folder'}</div>`;
  return `<div class="row" style="margin-bottom:10px">
      <input class="field" id="q" type="search" placeholder="Find a file by name" value="${esc(S.search)}" enterkeyhint="search" />
    </div>
    <div class="chips">${chips.map(([n, p]) => `<button class="chip ${S.path === p ? 'on' : ''}" data-act="open" data-p="${esc(p)}">${esc(n)}</button>`).join('')}</div>
    ${S.search ? `<div class="crumbs"><button class="btn" data-act="clearSearch">← Back</button><span class="path">Results for “${esc(S.search)}”${S.path ? ' in ' + esc(S.path) : ''}</span></div>`
      : `<div class="crumbs">${S.path ? `<button class="btn" data-act="open" data-p="${esc(S.parent)}">↑ Up</button>` : ''}<span class="path"><span dir="ltr">${esc(S.path || 'This PC')}</span></span>${S.path ? `<button class="btn sm" data-act="newFolder">${ic('📁')} New folder</button>` : ''}</div>`}
    <div class="list">${list}</div>
    <div id="upBox" class="card hidden" style="margin-top:12px"><div id="upText" class="small"></div><div class="progress"><div id="upBar"></div></div></div>
    <button class="fab" data-act="upload" aria-label="Send files to the PC">${ic('＋')}</button>
    <input type="file" id="upFile" multiple class="hidden" />`;
}
async function openPath(p) {
  S.search = ''; S.loading = true; S.path = p; render();
  try {
    const j = await api('ls?' + new URLSearchParams({ p }));
    S.items = j.items; S.parent = j.parent || ''; S.path = j.path;
  } catch (e) { toast(e.message, true); S.items = []; }
  S.loading = false; render();
}
async function find(q) {
  S.search = q; S.loading = true; render();
  try { S.items = (await api('find?' + new URLSearchParams({ q, p: S.path }))).items; } catch (e) { toast(e.message, true); S.items = []; }
  S.loading = false; render();
}
function fileSheet(it) {
  const canView = EXT.img.test(it.name) || EXT.vid.test(it.name) || EXT.pdf.test(it.name) || EXT.aud.test(it.name) || /\.txt$/i.test(it.name);
  sheet(`<h3>${fileIcon(it)} ${esc(it.name)}</h3>
    <div class="muted small">${esc(size(it.size))}${it.mtime ? ' · ' + when(it.mtime) : ''}<br>${esc(it.path)}</div>
    ${EXT.img.test(it.name) && it.size < 40e6 ? `<img class="preview" src="${esc(url('dl', { p: it.path, inline: 1 }))}" alt="" />` : ''}
    <div class="acts">
      <a class="btn primary" href="${esc(url('dl', { p: it.path }))}" download="${esc(it.name)}" target="_blank" rel="noopener">⬇️ Download to phone</a>
      ${canView ? `<a class="btn" href="${esc(url('dl', { p: it.path, inline: 1 }))}" target="_blank" rel="noopener">👁️ Open</a>` : ''}
      <button class="btn" data-act="openOnPc" data-p="${esc(it.path)}" data-n="${esc(it.name)}">🖥️ Open on the PC</button>
      ${navigator.canShare && it.size < 300e6 ? `<button class="btn" data-act="share" data-p="${esc(it.path)}" data-n="${esc(it.name)}">📤 Share / Save to Photos</button>` : ''}
      <button class="btn danger" data-act="delItem" data-p="${esc(it.path)}" data-n="${esc(it.name)}">🗑️ Delete</button>
      <button class="btn" data-act="closeSheet">Close</button>
    </div>`);
}
function folderSheet(it) {
  sheet(`<h3>📁 ${esc(it.name)}</h3><div class="muted small">${esc(it.path)}</div>
    <div class="acts">
      <button class="btn primary" data-act="open" data-p="${esc(it.path)}">📂 Open</button>
      <button class="btn" data-act="openOnPc" data-p="${esc(it.path)}" data-n="${esc(it.name)}">🖥️ Open on the PC</button>
      <button class="btn danger" data-act="delItem" data-p="${esc(it.path)}" data-n="${esc(it.name)}">🗑️ Delete folder</button>
      <button class="btn" data-act="closeSheet">Close</button>
    </div>`);
}
// New folder / delete need AutoKeys 2.29 on the PC (older ones answer 404).
async function fsCall(body) {
  try { return await api('fs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch (e) {
    toast(/404|^Not found$/.test(e.message) ? `Update ${appName} on the PC (2.29 or newer) to do this` : e.message, true); return null;
  }
}
async function newFolder() {
  sheet(`<h3>📁 New folder</h3><p class="muted small">In ${esc(S.path)}</p>
    <input class="field" id="nfName" placeholder="Folder name" autocomplete="off" enterkeyhint="done" />
    <div class="acts"><button class="btn primary" id="nfGo">Create</button><button class="btn" data-act="closeSheet">Cancel</button></div>`);
  const inp = $('#nfName'); inp.focus();
  const go = async () => {
    const name = inp.value.trim(); if (!name) { inp.focus(); return; }
    const j = await fsCall({ op: 'mkdir', dir: S.path, name });
    if (j) { closeSheet(); toast('Folder made'); openPath(S.path); }
  };
  $('#nfGo').onclick = go;
  inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
}
async function delItem(p, name) {
  if (!(await ask('Delete ' + name + '?', 'It goes to the Recycle Bin on the PC, so you can bring it back from there.', 'Delete'))) return;
  if (await fsCall({ op: 'delete', p })) { toast('Moved to the Recycle Bin'); if (S.search) find(S.search); else openPath(S.path); }
}
async function share(p, name) {
  toast('Getting the file…');
  try {
    const r = await fetch(url('dl', { p }));
    if (!r.ok) throw new Error('Could not get the file');
    const blob = await r.blob();
    const f = new File([blob], name, { type: blob.type || 'application/octet-stream' });
    if (!navigator.canShare({ files: [f] })) throw new Error('This phone cannot share this file type. Use Download.');
    await navigator.share({ files: [f] });
  } catch (e) { if (e.name !== 'AbortError') toast(e.message, true); }
}
// Sends phone files to the PC (into the open folder, or Downloads\From phone).
function upload(files) {
  const box = $('#upBox');
  const list = [...files];
  const dir = S.path && !S.search ? S.path : '';
  let i = 0;
  box.classList.remove('hidden');
  const next = () => {
    if (i >= list.length) {
      box.classList.add('hidden');
      toast(`Sent ${list.length} file${list.length > 1 ? 's' : ''} to ${dir || (S.info && S.info.uploads) || 'the PC'}`);
      if (dir) openPath(dir);
      return;
    }
    const f = list[i];
    const x = new XMLHttpRequest();
    x.open('POST', url('up', { name: f.name, ...(dir ? { dir } : {}) }));
    x.setRequestHeader('Content-Type', 'application/octet-stream');
    x.upload.onprogress = (e) => {
      $('#upText').textContent = `Sending ${f.name} (${i + 1} of ${list.length}) · ${size(e.loaded)} of ${size(e.total)}`;
      $('#upBar').style.width = (e.total ? (e.loaded / e.total) * 100 : 0) + '%';
    };
    x.onload = () => { if (x.status !== 200) { toast('Could not send ' + f.name, true); box.classList.add('hidden'); return; } i++; next(); };
    x.onerror = () => { toast('Sending stopped. Check the connection.', true); box.classList.add('hidden'); };
    x.send(f);
  };
  next();
}

// ---------- live ----------
function liveView() {
  return `<div class="live" id="live">
      <div class="live-in" id="liveIn"><img id="liveImg" alt="" /></div>
      <div class="tag" id="liveTag">Connecting…</div>
      <div class="tag kbd-tag hidden" id="kbdTag">⌨️ Your keyboard types on the PC · click outside to stop</div>
      <button class="snd${snd.on ? ' on' : ''}" id="sndBtn" data-act="sound" aria-label="PC sound">${ic(snd.on ? '🔊' : '🔇')}</button>
      <div class="live-ctl">
        <button class="icon-btn" data-act="zoomOut" aria-label="Zoom out">${ic('−')}</button>
        <span class="zl" id="zoomLbl">${Math.round(S.zoom * 100)}%</span>
        <button class="icon-btn" data-act="zoomIn" aria-label="Zoom in">${ic('＋')}</button>
        <button class="icon-btn mic live-b${liveTalk ? ' on' : ''}" data-act="liveTalk" aria-label="Talk">${MIC}</button>
        <button class="icon-btn" data-act="shot" aria-label="Screenshot">${ic('📸')}</button>
        <button class="icon-btn" data-act="full" aria-label="Exit full screen">${ic('✕')}</button>
      </div>
    </div>
    <div class="lock-box hidden" id="lockBox"></div>
    ${remoteView()}`;
}
let liveRun = 0;
function startLive() {
  const img = $('#liveImg');
  if (!img) return;
  const run = ++liveRun;
  S.liveOn = true;
  let got = false;
  const tag = $('#liveTag');
  img.onload = () => { got = true; if (tag) tag.textContent = '● Live'; };
  img.onerror = () => { if (run === liveRun && !got) poll(); };
  img.src = url('stream', { t: Date.now() });
  setTimeout(() => { if (run === liveRun && !got) poll(); }, 6000);
  lockLoop(run);
  // Some networks hold back a never-ending stream: then fetch one picture after another.
  async function poll() {
    img.onerror = null;
    img.removeAttribute('src');
    while (run === liveRun && S.tab === 'live') {
      try {
        const r = await fetch(url('frame.jpg', { t: Date.now() }), { cache: 'no-store' });
        if (r.ok) {
          const u = URL.createObjectURL(await r.blob());
          const old = img.src; img.src = u; if (old.startsWith('blob:')) URL.revokeObjectURL(old);
          if (tag) tag.textContent = '● Live';
        } else await new Promise((z) => setTimeout(z, 500));
      } catch { if (tag) tag.textContent = 'Reconnecting…'; await new Promise((z) => setTimeout(z, 1500)); }
    }
  }
}
// The Windows lock screen. The PC shows it here only when its owner turned on "Unlock this PC from
// the phone" there. The password is encrypted for that PC, sent once, and not kept on the phone.
const UNLOCK_VER = '4.1.0'; const WAKE_VER = '4.1.0';
let lockNow = null;
async function lockLoop(run) {
  if (!atLeast(S.info && S.info.version, UNLOCK_VER)) return;
  while (run === liveRun && S.tab === 'live' && !document.hidden) {
    try { const j = await api('lock', {}, false); if (run !== liveRun) return; lockNow = j; drawLock(); } catch { /* try again */ }
    await new Promise((z) => setTimeout(z, 2500));
  }
}
function drawLock() {
  const box = $('#lockBox'); if (!box) return;
  const mode = !lockNow || !lockNow.locked ? '' : lockNow.helper ? 'on' : 'off';
  if (box.dataset.mode === mode) return; // keep what is being typed
  box.dataset.mode = mode;
  box.classList.toggle('hidden', !mode);
  if (mode) { setKbd(false); const l = $('#live'); if (l && l.classList.contains('full')) toggleFull(false); }
  box.innerHTML = mode === 'on' ? `<b>${ic('🔒')} This PC is locked</b>
      <form id="lockForm" autocomplete="off"><input class="field" id="lockPw" type="password" placeholder="Windows password or PIN" aria-label="Windows password or PIN" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="256" enterkeyhint="go" /><button class="btn primary" id="lockGo">Unlock</button></form>
      <small id="lockNote">Sent encrypted, never saved.</small>`
    : mode === 'off' ? `<b>${ic('🔒')} This PC is locked</b><small>To unlock it from here, turn on "Unlock this PC from the phone" in ${esc(appName)} Settings > Phone. Do it once, at the PC.</small>` : '';
  const f = $('#lockForm');
  if (f) f.onsubmit = (e) => { e.preventDefault(); unlockPc(); };
}
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function sealFor(pub, text, pairKey) {
  const te = new TextEncoder(); const sub = crypto.subtle;
  const mine = await sub.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
  const theirs = await sub.importKey('raw', unb64(pub), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const bits = await sub.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256);
  const hk = await sub.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  const k = await sub.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: te.encode(pairKey), info: te.encode('autokeys-unlock-v1') }, hk, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await sub.encrypt({ name: 'AES-GCM', iv }, k, te.encode(text));
  return { pub: b64(await sub.exportKey('raw', mine.publicKey)), iv: b64(iv), data: b64(data) };
}
let unlocking = false;
async function unlockPc() {
  const el = $('#lockPw'); const go = $('#lockGo');
  if (!el || !el.value || unlocking) return;
  unlocking = true;
  const say = (t, bad) => { const n = $('#lockNote'); if (n) { n.textContent = t; n.classList.toggle('bad', !!bad); } };
  go.disabled = true; say('Unlocking…');
  try {
    const now = await api('lock', {}, false); // a new key for every try
    const sealed = await sealFor(now.pub, el.value, pc().key);
    el.value = '';
    const r = await api('unlock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sealed) }, false);
    if (r.unlocked) { toast('Unlocked'); lockNow = { locked: false }; drawLock(); } else say(`That did not unlock it. Check the password${r.left != null ? ` (${r.left} more ${r.left === 1 ? 'try' : 'tries'})` : ''}.`, true);
  } catch (e) { el.value = ''; say(e.message, true); }
  unlocking = false; go.disabled = false;
}
// PC sound: the PC records what it plays; we fetch the new pieces again and again and play
// them a little behind, so small delays on the way don't cut the sound.
const snd = { on: false, ctx: null, run: 0, next: 0, rate: 32000 };
async function soundToggle() {
  snd.on = !snd.on;
  const b = $('#sndBtn'); if (b) { b.innerHTML = ic(snd.on ? '🔊' : '🔇'); b.classList.toggle('on', snd.on); }
  if (!snd.on) { snd.run++; if (snd.ctx) snd.ctx.suspend().catch(() => {}); return; }
  try {
    if (!snd.ctx) snd.ctx = new (window.AudioContext || window.webkitAudioContext)();
    await snd.ctx.resume();
  } catch { /* plays once allowed */ }
  soundLoop();
}
async function soundLoop() {
  const run = ++snd.run;
  let since = -1; let fails = 0;
  while (run === snd.run && snd.on && S.tab === 'live' && !document.hidden) {
    try {
      if (snd.ctx && snd.ctx.state !== 'running') snd.ctx.resume().catch(() => {});
      const r = await fetch(url('audio', { since }), { cache: 'no-store' });
      if (r.status === 404) throw new Error('old');
      if (!r.ok) throw new Error('bad');
      const seq = Number(r.headers.get('X-Seq')); if (seq >= 0) since = seq;
      snd.rate = Number(r.headers.get('X-Rate')) || snd.rate;
      const buf = await r.arrayBuffer();
      if (run === snd.run) playPcm(new Int16Array(buf, 0, buf.byteLength >> 1));
      fails = 0;
    } catch (e) {
      if (e.message === 'old' || ++fails > 6) {
        if (run === snd.run) { snd.on = false; const b = $('#sndBtn'); if (b) { b.innerHTML = ic('🔇'); b.classList.remove('on'); } }
        toast(e.message === 'old' ? `Update ${appName} on the PC to hear its sound` : 'Could not get the PC sound', true);
        return;
      }
      await new Promise((z) => setTimeout(z, 1000));
    }
  }
}
function playPcm(pcm) {
  const c = snd.ctx;
  if (!c || !pcm.length) return;
  const b = c.createBuffer(1, pcm.length, snd.rate);
  const d = b.getChannelData(0);
  for (let i = 0; i < pcm.length; i++) d[i] = pcm[i] / 32768;
  const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination);
  const now = c.currentTime;
  if (snd.next < now + 0.03 || snd.next > now + 1.2) snd.next = now + 0.25; // too late or too far behind: start fresh
  s.start(snd.next); snd.next += b.duration;
}
// Zoom: the picture gets wider than the box, and the box scrolls to every side.
function setZoom(d) {
  const steps = [1, 1.5, 2, 3, 4];
  const box = $('#liveIn');
  const i = Math.max(0, Math.min(steps.length - 1, steps.indexOf(S.zoom) + d));
  if (steps[i] === S.zoom) return;
  // Keep the middle of what you see in the middle.
  const cx = box ? (box.scrollLeft + box.clientWidth / 2) / (box.scrollWidth || 1) : 0.5;
  const cy = box ? (box.scrollTop + box.clientHeight / 2) / (box.scrollHeight || 1) : 0.5;
  S.zoom = steps[i];
  applyZoom();
  if (box) { box.scrollLeft = cx * box.scrollWidth - box.clientWidth / 2; box.scrollTop = cy * box.scrollHeight - box.clientHeight / 2; }
}
function applyZoom() {
  const live = $('#live'); const img = $('#liveImg');
  if (!live || !img) return;
  live.classList.toggle('zoomed', S.zoom > 1);
  img.style.width = S.zoom > 1 ? S.zoom * 100 + '%' : '';
  const l = $('#zoomLbl'); if (l) l.textContent = Math.round(S.zoom * 100) + '%';
}
// Full view: sideways. Android turns the screen for real; on iPhone the picture is turned instead.
function toggleFull(on) {
  const live = $('#live'); if (!live) return;
  on = on == null ? !live.classList.contains('full') : on;
  live.classList.toggle('full', on);
  document.body.classList.toggle('noscroll', on);
  try {
    if (on && document.documentElement.requestFullscreen && screen.orientation && screen.orientation.lock) {
      document.documentElement.requestFullscreen().then(() => screen.orientation.lock('landscape')).catch(() => {});
    } else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } catch { /* not supported */ }
  applyZoom();
}
function stopLive() {
  liveRun++;
  snd.run++;
  S.liveOn = false;
  const img = $('#liveImg');
  if (img) { img.onerror = null; img.removeAttribute('src'); }
}

// ---------- home: one tap tasks, now or later ----------
const TILES = [
  ['shot', '📸', 'Screenshot'], ['rec', '🎥', 'Record screen'], ['open', '📂', 'Open app, folder or link'],
  ['steps', '🧩', 'Many steps'], ['lock', '🔒', 'Lock'], ['sleep', '😴', 'Sleep'],
  ['restart', '🔄', 'Restart'], ['shutdown', '⏻', 'Shut down'],
];
// Key colours in the Keyboard design
const TILE_COLORS = { shot: 'sky', rec: 'sky', open: 'green', steps: 'lime' };
const POWER = ['shutdown', 'restart', 'sleep'];
const MEDIA_KEYS = [['voldown', '🔉', 'Vol −'], ['mute', '🔇', 'Mute'], ['volup', '🔊', 'Vol +']];
const skipIcon = (back) => `<svg class="skip" viewBox="0 0 24 24" aria-hidden="true"${back ? '' : ' style="transform:scaleX(-1)"'}><path d="M12 4a8 8 0 1 1-7.4 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3.2 3.6l1.4 5.6 5.4-1.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><text x="12" y="16" text-anchor="middle" font-size="8.5" font-weight="700" fill="currentColor"${back ? '' : ' transform="scale(-1,1) translate(-24,0)"'}>5</text></svg>`;
const VIDEO_KEYS = [['left', skipIcon(true), '5 s back'], ['space', '⏯', 'Space'], ['right', skipIcon(false), '5 s ahead'], ['f', '⛶', 'Full screen'], ['esc', '<b class="esc">ESC</b>', 'Esc'], ['alttab', '🗔', 'Switch app'], ['up', '⬆️', 'Up'], ['down', '⬇️', 'Down'], ['desk', '🖥️', 'Desktop']];

// ---------- Home shortcuts: the user picks and orders them (saved per PC on this phone) ----------
const DEFAULT_SHORT = TILES.map(([k]) => 'tile:' + k);
function shortcuts() { const p = pc(); return (p && Array.isArray(p.short)) ? p.short : DEFAULT_SHORT; }
function setShortcuts(list) { const p = pc(); if (!p) return; p.short = list; saveStore(); }
function shortInfo(id) {
  const [type, k] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
  if (type === 'tile') { const t = TILES.find((x) => x[0] === k); return t && { icon: t[1], label: t[2], attrs: `data-act="do" data-v="${k}"`, warn: POWER.includes(k), color: TILE_COLORS[k], group: 'PC' }; }
  if (type === 'key') { const t = [...MEDIA_KEYS, ...VIDEO_KEYS].find((x) => x[0] === k); return t && { icon: t[1], label: t[2], attrs: `data-act="key" data-v="${k}"`, group: MEDIA_KEYS.includes(t) ? 'Media' : 'Video player' }; }
  if (type === 'ak') { const a = (S.keys || []).find((x) => x.id === k); return a ? { icon: '⚡', color: 'orange', label: a.title, attrs: `data-act="runKey" data-id="${esc(k)}"`, group: 'Your AutoKeys' } : null; }
  return null;
}
function shortGrid() {
  const items = shortcuts().map((id) => [id, shortInfo(id)]).filter(([, x]) => x);
  return `<div class="h2row"><h2>Shortcuts</h2><button class="link" data-act="editShort">✎ Edit</button></div>
    <div class="tiles">${items.map(([, x]) => `<button class="tile${x.warn ? ' warn' : ''} t-${x.color || 'plain'}" ${x.attrs}><i>${ic(x.icon)}</i><span>${esc(x.label)}</span></button>`).join('')}
    <button class="tile add" data-act="editShort"><i>${ic('＋')}</i><span>Add</span></button></div>`;
}
function shortSheet() {
  const cur = shortcuts().filter((id) => shortInfo(id));
  const all = [...TILES.map(([k]) => 'tile:' + k), ...MEDIA_KEYS.map(([k]) => 'key:' + k), ...VIDEO_KEYS.map(([k]) => 'key:' + k), ...(S.keys || []).map((a) => 'ak:' + a.id)];
  const rest = all.filter((id) => !cur.includes(id));
  const groups = {};
  rest.forEach((id) => { const x = shortInfo(id); (groups[x.group] = groups[x.group] || []).push([id, x]); });
  sheet(`<h3>Your shortcuts</h3>
    <p class="muted small">They show on Home in this order. Hold ☰ and drag up or down to move one.</p>
    <div class="list" id="shortList">${cur.length ? cur.map((id, i) => { const x = shortInfo(id); return `<div class="item key" data-id="${esc(id)}">
      <span class="drag" aria-label="Drag to move">☰</span>
      <span class="ic">${ic(x.icon)}</span><span class="tx"><b>${esc(x.label)}</b><span>${esc(x.group)}</span></span>
      <button class="btn sm danger" data-act="shortDel" data-i="${i}" aria-label="Remove">✕</button></div>`; }).join('') : '<div class="empty">No shortcuts. Add some below.</div>'}</div>
    ${Object.entries(groups).map(([g, list]) => `<h2>Add: ${esc(g)}</h2><div class="chips">${list.map(([id, x]) => `<button class="chip" data-act="shortAdd" data-v="${esc(id)}">${ic(x.icon)} ${esc(x.label)}</button>`).join('')}</div>`).join('')}
    <div class="acts"><button class="btn" data-act="shortReset">Reset</button><button class="btn primary" data-act="closeSheet">Done</button></div>`);
  bindDrag($('#shortList'), (ids) => { setShortcuts(ids); render(); });
}
// Drag rows by their ☰ handle; done() gets the new order of data-id.
function bindDrag(list, done) {
  if (!list) return;
  list.querySelectorAll('.drag').forEach((h) => h.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const row = h.closest('[data-id]');
    row.classList.add('dragging');
    const move = (ev) => {
      const rows = [...list.querySelectorAll('[data-id]')].filter((r) => r !== row);
      const after = rows.find((r) => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
      if (after) { if (row.nextSibling !== after) list.insertBefore(row, after); } else if (list.lastElementChild !== row) list.appendChild(row);
    };
    const up = () => {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      row.classList.remove('dragging');
      done([...list.querySelectorAll('[data-id]')].map((r) => r.dataset.id));
      list.querySelectorAll('[data-act="shortDel"]').forEach((b, i) => { b.dataset.i = i; });
    };
    // On the document: moving the row in the list would drop a capture on the handle.
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  }));
}
function laterText() {
  if (S.when === 'at' && /^\d{2}:\d{2}$/.test(S.at)) return 'at ' + when(atTime());
  return 'in ' + (S.mins < 60 ? S.mins + ' min' : S.mins / 60 + ' h');
}
function atTime() {
  const [h, m] = S.at.split(':').map(Number);
  const d = new Date(); d.setHours(h, m, 0, 0);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
  return d.getTime();
}
function homeView() {
  const keys = S.keys;
  const mins = [1, 5, 10, 15, 30, 60, 120];
  const ak = keys == null ? '<div class="empty"><span class="spin"></span></div>'
    : keys.length ? keys.map((k) => `<div class="item key">
        <span class="ic">${ic('⚡')}</span>
        <span class="tx"><b>${esc(k.title)}</b>${k.trigger && k.trigger !== k.title ? `<span>${esc(k.trigger)}</span>` : ''}</span>
        <button class="btn sm ${S.later ? '' : 'primary'}" data-act="runKey" data-id="${esc(k.id)}">${S.later ? '⏱ ' + esc(laterText()) : '▶ Run'}</button></div>`).join('')
      : `<div class="empty">No AutoKeys yet. Ask the Assistant to make one, or make some in ${esc(appName)} on the PC.</div>`;
  return `<div class="seg big">
      <button class="${S.later ? '' : 'on'}" data-act="later" data-v="0">Do it now</button>
      <button class="${S.later ? 'on' : ''}" data-act="later" data-v="1">⏱ Later</button>
    </div>
    ${S.later ? `<div class="when card">
      <div class="chips">${mins.map((m) => `<button class="chip ${S.when === 'in' && S.mins === m ? 'on' : ''}" data-act="mins" data-v="${m}">${m < 60 ? m + ' min' : m / 60 + ' h'}</button>`).join('')}</div>
      <div class="row"><span class="muted small">or at</span><input class="field" id="atIn" type="time" value="${esc(S.at)}" /></div>
      <p class="muted small">Tap a task below. It runs ${esc(laterText())}.</p>
    </div>` : ''}
    ${shortGrid()}
    <h2>Your AutoKeys</h2>
    <div class="list">${ak}</div>
    <h2>Tasks</h2>
    <div id="taskList">${taskList()}</div>`;
}
function actionLabel(a) {
  if (a.kind === 'autokey') return '⚡ ' + (a.label || 'AutoKey');
  if (a.kind === 'rec') return '🎥 Record ' + a.secs + ' s';
  if (a.kind === 'open') return '📂 Open ' + (a.label || a.target);
  const b = TILES.find((x) => x[0] === a.kind);
  return b ? b[1] + ' ' + b[2] : a.kind;
}
function taskList() {
  if (!S.tasks.length) return '<div class="empty card">Nothing yet. Tasks you start or schedule show here.</div>';
  const label = { waiting: 'Waiting', running: 'Running', done: 'Done', failed: 'Failed', missed: 'Missed (PC was off)', cancelled: 'Cancelled' };
  return S.tasks.slice(0, 15).map((t) => `<div class="task">
    <div class="hd"><b>${t.status === 'waiting' ? esc(fromNow(t.at)) + ' · ' + when(t.at) : when(t.ranAt || t.at)}</b><span class="badge ${t.status}">${label[t.status] || t.status}</span></div>
    <div class="what">${t.actions.map((a) => esc(actionLabel(a))).join('<br>')}</div>
    ${t.error ? `<div class="small" style="color:var(--bad);margin-top:4px">${esc(t.error)}</div>` : ''}
    ${(t.files || []).length ? `<div class="files">${t.files.map((f) => {
      const n = f.split('\\').pop();
      return `<a href="${esc(url('dl', { p: f, inline: 1 }))}" target="_blank" rel="noopener">${EXT.vid.test(n) ? '🎬' : '🖼️'} ${esc(n)}</a>`;
    }).join('')}</div>` : ''}
    <div class="acts">${t.status === 'waiting' ? `<button class="btn danger" data-act="cancel" data-id="${t.id}">Cancel</button>` : t.status !== 'running' ? `<button class="btn" data-act="cancel" data-id="${t.id}">Remove</button>` : ''}</div>
  </div>`).join('');
}
// Finished tasks are removed from the PC 24 hours after they ran.
const TASK_KEEP = 24 * 60 * 60 * 1000;
const taskOld = (t) => !['waiting', 'running'].includes(t.status) && Date.now() - (t.ranAt || t.at || 0) > TASK_KEEP;
async function loadTasks() {
  try { S.tasks = (await api('tasks')).items; } catch { return; }
  const old = S.tasks.filter(taskOld);
  if (old.length) {
    S.tasks = S.tasks.filter((t) => !taskOld(t));
    old.forEach((t) => api('tasks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cancel: t.id }) }).catch(() => {}));
  }
  const box = $('#taskList');
  if (box && S.tab === 'home') box.innerHTML = taskList();
}
async function loadKeys() {
  try { S.keys = (await api('keys')).items; } catch (e) { S.keys = []; toast(e.message, true); }
  if (S.tab === 'home') render();
}
function readTaskInputs() {
  const a = $('#atIn'); if (a && a.value) { S.at = a.value; }
}
async function doTile(k) {
  if (k === 'remote') { S.tab = 'live'; render(); onTab(); return; }
  if (k === 'steps') { S.steps = S.steps || []; stepsSheet(); return; }
  if (k === 'open') { openPicker(); return; }
  if (k === 'rec') { recSheet((a) => runOrSchedule(a)); return; }
  runOrSchedule({ kind: k });
}
function recSheet(done) {
  {
    sheet(`<h3>🎥 Record the screen</h3><p class="muted">How long?</p>
      <div class="tiles three">${[5, 10, 30, 60, 120, 300].map((n) => `<button class="tile" data-recs="${n}"><i>${n < 60 ? n : n / 60}</i><span>${n < 60 ? 'seconds' : n === 60 ? 'minute' : 'minutes'}</span></button>`).join('')}</div>
      <div class="acts"><button class="btn" data-act="closeSheet">Cancel</button></div>`);
    $('#sheetCard').onclick = (e) => { const b = e.target.closest('[data-recs]'); if (b) { $('#sheetCard').onclick = null; closeSheet(); done({ kind: 'rec', secs: Number(b.dataset.recs) }); } };
  }
}
// Runs one task now, or schedules it when "Later" is on.
async function runOrSchedule(action, now) {
  readTaskInputs();
  const later = S.later && !now;
  const list = Array.isArray(action) ? action : [action];
  const body = { actions: list };
  if (later) {
    if (S.when === 'at') {
      if (!/^\d{2}:\d{2}$/.test(S.at)) { toast('Pick a time', true); return; }
      body.at = atTime();
    } else body.minutes = S.mins;
  }
  const power = list.find((a) => POWER.includes(a.kind));
  if (power && !(await ask(`${actionLabel(power)}${later ? ' ' + laterText() : ' now'}?`, 'You will lose the connection to your PC until it is back on.', 'Yes, do it'))) return;
  try {
    await api('tasks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    toast(later ? `Scheduled ${laterText()} ✓` : list.length === 1 && list[0].kind === 'rec' ? `Recording ${list[0].secs} s…` : 'Sent to your PC ✓');
    if (S.tab === 'home') render();
    setTimeout(loadTasks, 400); setTimeout(loadTasks, 2500);
  } catch (e) { toast(e.message, true); }
}

// ---------- open picker: apps, folders, links ----------
function openPicker(onPick) {
  S.picker = { tab: 'apps', path: '', items: null, q: '', onPick };
  pickerRender();
  if (S.apps == null) api('apps').then((j) => { S.apps = j.items; }, (e) => { S.apps = []; toast(e.message, true); }).then(() => { if (S.picker && S.picker.tab === 'apps') pickerRender(); });
}
function pickerRender() {
  const P = S.picker;
  let body = '';
  if (P.tab === 'apps') {
    body = S.apps == null ? '<div class="empty"><span class="spin"></span><p class="muted small">Finding the apps on your PC…</p></div>'
      : `<input class="field" id="pickQ" type="search" placeholder="Search apps" value="${esc(P.q)}" />
        <div class="list pick-list">${S.apps.map((a, i) => `<button class="item" data-act="pickApp" data-i="${i}" data-name="${esc(a.name.toLowerCase())}">
          <span class="ic">${a.icon ? `<img src="${esc(a.icon)}" alt="" />` : ic('🧩')}</span><span class="tx"><b>${esc(a.name)}</b></span><span class="go">▶</span></button>`).join('') || '<div class="empty">No apps found</div>'}</div>`;
  } else if (P.tab === 'folders') {
    const info = S.info || {};
    if (!P.path) {
      const roots = [...(info.places || []).map((p) => [p.name, p.path]), ...(info.drives || []).map((d) => ['Drive ' + d.replace(/\\$/, ''), d])];
      body = `<div class="list pick-list">${roots.map(([n, p]) => `<button class="item" data-act="pickDir" data-p="${esc(p)}"><span class="ic">${/^[A-Z]:\\$/.test(p) ? ic('💽') : ic('📁')}</span><span class="tx"><b>${esc(n)}</b></span><span class="go">›</span></button>`).join('')}</div>`;
    } else {
      const dirs = (P.items || []).filter((x) => x.dir);
      body = `<div class="crumbs"><button class="btn" data-act="pickDir" data-p="${esc(P.parent || '')}">↑ Up</button><span class="path"><span dir="ltr">${esc(P.path)}</span></span></div>
        <button class="btn primary block" data-act="pickOpenDir" data-p="${esc(P.path)}">📂 Open this folder on the PC</button>
        <div class="list pick-list">${P.items == null ? '<div class="empty"><span class="spin"></span></div>'
          : dirs.map((d) => `<button class="item" data-act="pickDir" data-p="${esc(d.path)}"><span class="ic">${ic('📁')}</span><span class="tx"><b>${esc(d.name)}</b></span><span class="go">›</span></button>`).join('') || '<div class="empty">No folders inside</div>'}</div>`;
    }
  } else {
    const quick = [['YouTube', 'https://www.youtube.com'], ['Google', 'https://www.google.com'], ['Facebook', 'https://www.facebook.com'], ['Gmail', 'https://mail.google.com']];
    body = `<input class="field" id="pickLinkIn" type="url" inputmode="url" placeholder="youtube.com or any web address" autocomplete="off" autocapitalize="none" spellcheck="false" />
      <button class="btn primary block" style="margin-top:8px" data-act="pickLink">🔗 Open on the PC</button>
      <div class="chips" style="margin-top:12px">${quick.map(([n, u]) => `<button class="chip" data-quicklink="${esc(u)}">${esc(n)}</button>`).join('')}</div>`;
  }
  sheet(`<h3>📂 Open on the PC${S.later ? ' <span class="muted small">' + esc(laterText()) + '</span>' : ''}</h3>
    <div class="seg">${[['apps', 'Apps'], ['folders', 'Folders'], ['link', 'Link']].map(([k, t]) => `<button class="${P.tab === k ? 'on' : ''}" data-act="pickTab" data-v="${k}">${t}</button>`).join('')}</div>
    <div class="pick-body">${body}</div>
    <div class="acts"><button class="btn" data-act="closeSheet">Close</button></div>`);
  const q = $('#pickQ');
  if (q) q.oninput = () => { P.q = q.value; const t = q.value.toLowerCase(); document.querySelectorAll('[data-act="pickApp"]').forEach((b) => { b.style.display = b.dataset.name.includes(t) ? '' : 'none'; }); };
  if (q && P.q) q.oninput();
  document.querySelectorAll('[data-quicklink]').forEach((b) => { b.onclick = () => { closeSheet(); pickDone({ kind: 'open', target: b.dataset.quicklink, label: b.textContent }); }; });
}
function pickDone(a) {
  const cb = S.picker && S.picker.onPick;
  S.picker = null;
  if (cb) cb(a); else runOrSchedule(a);
}
async function pickerLs(p) {
  const P = S.picker;
  P.path = p; P.items = null; pickerRender();
  if (!p) return;
  try { const j = await api('ls?' + new URLSearchParams({ p })); P.items = j.items; P.parent = j.parent || ''; P.path = j.path; } catch (e) { P.items = []; toast(e.message, true); }
  if (S.picker === P) pickerRender();
}

// ---------- many steps: one task with several actions, run in order ----------
const STEP_KINDS = [['shot', '📸', 'Screenshot'], ['rec', '🎥', 'Record'], ['open', '📂', 'Open…'], ['autokey', '⚡', 'AutoKey…'],
  ['lock', '🔒', 'Lock'], ['sleep', '😴', 'Sleep'], ['restart', '🔄', 'Restart'], ['shutdown', '⏻', 'Shut down']];
function stepsSheet() {
  const st = S.steps;
  sheet(`<h3>🧩 Many steps</h3>
    <p class="muted small">Add steps. The PC does them one after another${S.later ? ', ' + esc(laterText()) : ''}.</p>
    <div class="list steps">${st.map((a, i) => `<div class="item"><span class="ic">${i + 1}</span><span class="tx"><b>${esc(actionLabel(a))}</b></span>
      ${i ? `<button class="btn sm" data-act="stepUp" data-i="${i}" aria-label="Move up">↑</button>` : ''}<button class="btn sm danger" data-act="stepDel" data-i="${i}" aria-label="Remove">✕</button></div>`).join('') || '<div class="empty">No steps yet. Tap below to add.</div>'}</div>
    <h2>Add a step</h2>
    <div class="tiles">${STEP_KINDS.map(([k, i, t]) => `<button class="tile" data-act="stepAdd" data-v="${k}"><i>${ic(i)}</i><span>${t}</span></button>`).join('')}</div>
    <div class="acts"><button class="btn primary" data-act="stepsGo" ${st.length ? '' : 'disabled'}>${S.later ? '⏱ Schedule ' + esc(laterText()) : '▶ Do it now'}${st.length ? ` (${st.length} step${st.length > 1 ? 's' : ''})` : ''}</button>
    <button class="btn" data-act="closeSheet">Close</button></div>`);
}
function stepAdd(k) {
  if (k === 'rec') { recSheet((a) => { S.steps.push(a); stepsSheet(); }); return; }
  if (k === 'open') { openPicker((a) => { S.steps.push(a); stepsSheet(); }); return; }
  if (k === 'autokey') {
    const show = () => sheet(`<h3>⚡ Pick an AutoKey</h3><div class="list pick-list">${S.keys == null ? '<div class="empty"><span class="spin"></span></div>'
      : S.keys.map((x, i) => `<button class="item" data-act="stepKey" data-i="${i}"><span class="ic">${ic('⚡')}</span><span class="tx"><b>${esc(x.title)}</b></span><span class="go">＋</span></button>`).join('') || '<div class="empty">No AutoKeys yet</div>'}</div>
      <div class="acts"><button class="btn" data-act="stepsBack">Back</button></div>`);
    show();
    if (S.keys == null) api('keys').then((j) => { S.keys = j.items; }, () => { S.keys = []; }).then(show);
    return;
  }
  S.steps.push({ kind: k });
  stepsSheet();
}

// ---------- remote: touchpad, media keys, typing ----------
const VK = {
  prev: [0xB1], play: [0xB3], next: [0xB0], voldown: [0xAE], mute: [0xAD], volup: [0xAF],
  space: [0x20], left: [0x25], right: [0x27], up: [0x26], down: [0x28], f: [0x46], k: [0x4B], esc: [0x1B],
  enter: [0x0D], back: [0x08], alttab: [0x12, 0x09], fs: [0x7A], close: [0x12, 0x73], desk: [0x5B, 0x44],
};
function remoteView() {
  const b = (k, i, t, cls) => `<button class="btn key${cls ? ' ' + cls : ''}" data-act="key" data-v="${k}"><i>${ic(i)}</i>${t}</button>`;
  const o = S.keysOpen;
  return `<div class="pull-row"><button class="media-pull" data-act="keysToggle" id="keysBtn">${keysLabel()}</button><button class="media-pull talk-b live-b${liveTalk ? ' on' : ''}" data-act="liveTalk" aria-label="Talk to the PC">${MIC} Live</button></div>
    <div id="talkBox"></div><div id="aiJob"></div><div class="live-note" id="liveNote">${liveBar()}</div>
    <div class="keys-panel${o ? '' : ' hidden'}" id="keysPanel">${liveTools()}${typeBox()}${mediaKeys()}</div>
    <div class="pad${o ? ' hidden' : ''}" id="pad"><span>Touchpad</span><small>Tap = click · Two-finger tap = right click<br>Two fingers up/down = scroll · Double tap the screen = full view</small></div>
    <div class="pad-lr${o ? ' hidden' : ''}" id="padLr"><button id="btnL" aria-label="Left click (hold to drag)">Left</button><button id="btnR" aria-label="Right click">Right</button></div>`;
}
function typeBox() {
  const b = (k, i, t, cls) => `<button class="btn key${cls ? ' ' + cls : ''}" data-act="key" data-v="${k}"><i>${ic(i)}</i>${t}</button>`;
  return `<h2>Type on the PC</h2>
    <div class="row"><input class="field" id="typeIn" placeholder="Type here…" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="enter" /><button class="btn primary" data-act="key" data-v="enter">↵ Enter</button></div>
    <div class="keys two" style="margin-top:8px">${b('close', '✕', 'Close window', 'danger')}${b('back', '⌫', 'Backspace')}</div>`;
}
function mediaKeys() {
  const b = ([k, i, t]) => `<button class="btn key" data-act="key" data-v="${k}"><i>${ic(i)}</i>${t}</button>`;
  return `<h2>Video player keys</h2>
    <div class="keys">${VIDEO_KEYS.map(b).join('')}</div>
    <h2>Volume</h2>
    <div class="keys">${MEDIA_KEYS.map(b).join('')}</div>`;
}
function mediaView() {
  return mediaKeys() + '<p class="muted small" style="margin-top:12px"></p>';
}
// Type & media keys open in the touchpad's place (the live screen stays); the button then says Touchpad.
const keysLabel = () => (S.keysOpen ? ic('🖱️') + ' Touchpad <span>⌄</span>' : ic('⌨️') + ' Type &amp; media keys <span>⌃</span>');
function liveTools() {
  return `<h2 style="margin-top:4px">Live screen</h2>
    <div class="keys four">
      <button class="btn key" data-act="zoomOut"><i>${ic('−')}</i>Zoom out</button>
      <button class="btn key" data-act="zoomIn"><i>${ic('＋')}</i>Zoom in</button>
      <button class="btn key" data-act="shot"><i>${ic('📸')}</i>Screenshot</button>
      <button class="btn key" data-act="full"><i>${ic('⛶')}</i>Full view</button>
    </div>`;
}
function keysToggle() {
  S.keysOpen = !S.keysOpen; typed = '';
  const t = $('#typeIn'); if (t) { t.value = ''; if (!S.keysOpen) t.blur(); }
  $('#keysBtn').innerHTML = keysLabel();
  $('#keysPanel').classList.toggle('hidden', !S.keysOpen);
  $('#pad').classList.toggle('hidden', S.keysOpen);
  $('#padLr').classList.toggle('hidden', S.keysOpen);
  if (S.keysOpen) $('#keysPanel').scrollTop = 0;
}
// Typing on the PC as you type: only what changed is sent (new letters, or Backspace).
let typed = '';
function typeLive(el) {
  const v = el.value;
  let i = 0;
  while (i < typed.length && i < v.length && typed[i] === v[i]) i++;
  const ev = [];
  if (typed.length > i) ev.push(...Array.from({ length: typed.length - i }, () => ({ t: 'k', keys: VK.back })));
  if (v.length > i) ev.push({ t: 'txt', s: v.slice(i) });
  typed = v;
  if (ev.length) input(ev);
}
let inQ = [];
let inTimer = null;
function input(events) {
  inQ.push(...events);
  if (!inTimer && !inBusy) inTimer = setTimeout(flushInput, 8);
}
let inBusy = false;
async function flushInput() {
  inTimer = null;
  if (!inQ.length || inBusy) return;
  inBusy = true;
  // Mouse moves in one batch are added up, so a slow link does not fall behind.
  const out = [];
  for (const e of inQ.splice(0)) {
    const last = out[out.length - 1];
    if (e.t === 'pf' && last && last.t === 'pf') { last.x = e.x; last.y = e.y; } else if (e.t === 'm' && last && last.t === 'm') { last.x += e.x; last.y += e.y; } else if (e.t === 'w' && last && last.t === 'w') last.n += e.n; else out.push({ ...e });
  }
  try { await api('input', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ events: out }) }); } catch (e) { toast(e.message, true); }
  inBusy = false;
  if (inQ.length) flushInput();
}
function sendKeys(name) {
  const ks = VK[name];
  if (ks) input([{ t: 'k', keys: ks }]);
  if (navigator.vibrate) navigator.vibrate(10);
}
function sendText(enter) {
  const el = $('#typeIn');
  const s = el ? el.value : '';
  const ev = [];
  if (s) ev.push({ t: 'txt', s });
  if (enter) ev.push({ t: 'k', keys: VK.enter });
  if (ev.length) input(ev);
  if (el) el.value = '';
}
function bindPad() {
  const pad = $('#pad');
  if (!pad) return;
  const pts = new Map();
  let start = 0; let moved = 0; let maxPts = 0; let scrollAcc = 0;
  // Faster finger = further pointer; leftovers below one pixel are kept, so slow moves still count.
  let fx = 0; let fy = 0;
  const speed = (d) => d * (1.7 + Math.min(Math.abs(d), 24) * 0.11);
  pad.addEventListener('pointerdown', (e) => {
    pad.setPointerCapture(e.pointerId);
    if (!pts.size) { start = Date.now(); moved = 0; maxPts = 0; scrollAcc = 0; }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    maxPts = Math.max(maxPts, pts.size);
    e.preventDefault();
  });
  pad.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x; const dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) {
      fx += speed(dx); fy += speed(dy);
      const mx = Math.trunc(fx); const my = Math.trunc(fy);
      if (mx || my) { fx -= mx; fy -= my; input([{ t: 'm', x: mx, y: my }]); }
    }
    else if ([...pts.keys()][0] === e.pointerId) {
      scrollAcc += dy;
      const n = Math.trunc(scrollAcc / 18);
      if (n) { scrollAcc -= n * 18; input([{ t: 'w', n }]); }
    }
    e.preventDefault();
  });
  const end = (e) => {
    if (!pts.delete(e.pointerId) || pts.size) return;
    if (Date.now() - start < 300 && moved < 12) {
      input([{ t: 'c', b: maxPts >= 2 ? 'r' : 'l' }]);
      if (navigator.vibrate) navigator.vibrate(10);
    }
  };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
  // Hold "Left click" to drag with the other finger on the touchpad.
  const L = $('#btnL'); const R = $('#btnR');
  let held = false; let downAt = 0;
  L.addEventListener('pointerdown', (e) => { e.preventDefault(); downAt = Date.now(); held = false; L._t = setTimeout(() => { held = true; L.classList.add('on'); input([{ t: 'd', b: 'l' }]); }, 350); });
  const lUp = () => { clearTimeout(L._t); if (held) { input([{ t: 'u', b: 'l' }]); L.classList.remove('on'); held = false; } else if (Date.now() - downAt < 350) input([{ t: 'c', b: 'l' }]); downAt = 0; };
  L.addEventListener('pointerup', lUp);
  L.addEventListener('pointercancel', lUp);
  // Right click goes out as soon as the button is pressed (touch or pointer, whichever comes first).
  let rAt = 0;
  const right = (e) => {
    if (e.cancelable) e.preventDefault();
    if (Date.now() - rAt < 400) return;
    rAt = Date.now();
    input([{ t: 'c', b: 'r' }]);
    R.classList.add('on'); setTimeout(() => R.classList.remove('on'), 150);
    if (navigator.vibrate) navigator.vibrate(10);
  };
  R.addEventListener('touchstart', right, { passive: false });
  R.addEventListener('pointerdown', right);
  R.addEventListener('click', right);
  // Live screen. Normal view: double tap opens full view.
  // Full view: the screen is a touchpad. Drag = move, tap = left click, double tap = right click,
  // two-finger tap = double click, two fingers up/down = scroll (or move the zoomed picture).
  const box = $('#liveIn'); const live = $('#live');
  let tapAt = 0; let tx = 0; let ty = 0; let tapTimer = null;
  const fp = new Map(); let fStart = 0; let fMoved = 0; let fMax = 0; let fScroll = 0; let gx = 0; let gy = 0;
  const isFull = () => live.classList.contains('full');
  const turned = () => isFull() && matchMedia('(orientation: portrait)').matches;
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !isFull()) return;
    e.preventDefault();
    if (!fp.size) { fStart = Date.now(); fMoved = 0; fMax = 0; fScroll = 0; }
    fp.set(e.pointerId, { x: e.clientX, y: e.clientY });
    fMax = Math.max(fMax, fp.size);
  });
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') return;
    const p = fp.get(e.pointerId);
    if (!p || !isFull()) return;
    e.preventDefault();
    let dx = e.clientX - p.x; let dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    fMoved += Math.abs(dx) + Math.abs(dy);
    if (turned()) [dx, dy] = [dy, -dx]; // the picture is turned sideways, so the finger is too
    if (fp.size === 1) {
      gx += speed(dx); gy += speed(dy);
      const mx = Math.trunc(gx); const my = Math.trunc(gy);
      if (mx || my) { gx -= mx; gy -= my; input([{ t: 'm', x: mx, y: my }]); }
    } else if ([...fp.keys()][0] === e.pointerId) {
      if (S.zoom > 1) { box.scrollLeft -= dx; box.scrollTop -= dy; return; } // zoomed: two fingers move the picture
      fScroll += dy;
      const n = Math.trunc(fScroll / 18);
      if (n) { fScroll -= n * 18; input([{ t: 'w', n }]); }
    }
  });
  const fEnd = (e) => {
    if (!fp.delete(e.pointerId) || fp.size) return;
    if (Date.now() - fStart > 300 || fMoved > 12) return;
    if (fMax > 1) { input([{ t: 'c', b: 'l', n: 2 }]); if (navigator.vibrate) navigator.vibrate(10); return; } // two-finger tap = double click
    // A tap: wait a moment to see if a second tap follows (then it is a right click).
    if (tapTimer) { clearTimeout(tapTimer); tapTimer = null; input([{ t: 'c', b: 'r' }]); if (navigator.vibrate) navigator.vibrate(15); return; }
    tapTimer = setTimeout(() => { tapTimer = null; input([{ t: 'c', b: 'l' }]); if (navigator.vibrate) navigator.vibrate(10); }, 260);
  };
  box.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') return;
    if (isFull()) { fEnd(e); return; }
    const near = Math.abs(e.clientX - tx) < 30 && Math.abs(e.clientY - ty) < 30;
    if (Date.now() - tapAt < 320 && near) { tapAt = 0; toggleFull(); return; }
    tapAt = Date.now(); tx = e.clientX; ty = e.clientY;
  });
  box.addEventListener('pointercancel', (e) => { if (e.pointerType !== 'mouse' && isFull()) fEnd(e); });
  bindMouse(box);
}

// A real mouse on the live screen (the app opened on a computer): the PC's pointer goes exactly
// where you point; clicks, drags and the wheel go to the PC. After you click the live screen,
// your keyboard types on the PC too, until you click somewhere else in the app.
const VER = (v) => String(v || '0').split('.').map((n) => parseInt(n, 10) || 0);
const atLeast = (v, w) => { const a = VER(v); const b = VER(w); for (let i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); } return true; };
const mouseOk = () => atLeast(S.info && S.info.version, '3.0.1');
let kbdOn = false;
function setKbd(on) {
  kbdOn = on;
  const l = $('#live'); if (l) l.classList.toggle('kbd', on);
  const t = $('#kbdTag'); if (t) t.classList.toggle('hidden', !on);
}
function bindMouse(box) {
  const img = $('#liveImg');
  if (!img) return;
  setKbd(false);
  // Where the picture is drawn inside the img box (object-fit: contain), as 0..1 of the PC screen.
  const at = (e) => {
    const r = img.getBoundingClientRect(); const w = img.naturalWidth || 16; const h = img.naturalHeight || 9;
    const k = Math.min(r.width / w, r.height / h); const dw = w * k; const dh = h * k;
    const x = (e.clientX - (r.left + (r.width - dw) / 2)) / dw; const y = (e.clientY - (r.top + (r.height - dh) / 2)) / dh;
    return x < 0 || y < 0 || x > 1 || y > 1 ? null : { t: 'pf', x: +x.toFixed(5), y: +y.toFixed(5) };
  };
  const B = ['l', 'm', 'r'];
  const held = new Set();
  let warned = false;
  const ok = () => { if (mouseOk()) return true; if (!warned) { warned = true; toast(`Update ${appName} on the PC to 3.0.1 or newer to use your mouse on the live screen`, true); } return false; };
  let moveAt = 0; let moveTimer = null; let last = null;
  const sendMove = () => { moveTimer = null; moveAt = Date.now(); if (last) input([last]); last = null; };
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !mouseOk()) return;
    const p = at(e); if (!p) return;
    last = p;
    const wait = 40 - (Date.now() - moveAt);
    if (wait <= 0) sendMove(); else if (!moveTimer) moveTimer = setTimeout(sendMove, wait);
  });
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    e.preventDefault();
    if (!ok()) return;
    const p = at(e); if (!p) return;
    const b = B[e.button] || 'l';
    held.add(b); last = null;
    try { box.setPointerCapture(e.pointerId); } catch { /* fine */ }
    input([p, { t: 'd', b }]);
    setKbd(true);
  });
  const up = (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = B[e.button] || 'l';
    if (!held.delete(b)) return;
    const p = at(e);
    input(p ? [p, { t: 'u', b }] : [{ t: 'u', b }]);
  };
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', (e) => { if (e.pointerType === 'mouse') for (const b of held) input([{ t: 'u', b }]); held.clear(); });
  box.addEventListener('contextmenu', (e) => { if (mouseOk()) e.preventDefault(); });
  box.addEventListener('dblclick', (e) => e.preventDefault());
  let wheel = 0;
  box.addEventListener('wheel', (e) => {
    if (!mouseOk() || e.ctrlKey) return;
    e.preventDefault();
    // A wheel notch is about 100 px; line/page based wheels count each event as a notch.
    if (e.deltaMode !== 0) { input([{ t: 'w', n: e.deltaY < 0 ? 1 : -1 }]); return; }
    wheel += e.deltaY;
    const n = Math.trunc(wheel / 100);
    if (n) { wheel -= n * 100; input([{ t: 'w', n: -n }]); }
  }, { passive: false });
}
// Clicking anywhere else in the app gives the keyboard back to the app.
document.addEventListener('pointerdown', (e) => { if (kbdOn && !e.target.closest('#liveIn')) setKbd(false); }, true);
document.addEventListener('keydown', (e) => {
  if (!kbdOn || S.tab !== 'live' || !$('#liveIn')) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.key && e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) { input([{ t: 'txt', s: e.key }]); return; }
  if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(e.key) || !e.keyCode) return;
  const keys = [];
  if (e.ctrlKey) keys.push(0x11);
  if (e.shiftKey) keys.push(0x10);
  if (e.altKey) keys.push(0x12);
  if (e.metaKey) keys.push(0x5B);
  keys.push(e.keyCode);
  input([{ t: 'k', keys }]);
}, true);

// ---------- one voice button ----------
// Listens all the time and cuts the talk at each pause; every sentence is written down (server/worker.js,
// /voice) and sent in order. "Stop" words stop the PC at once, without asking the AI. A tap on the button
// ends the listening, but what was said before the tap is still done; stop() drops it.
const LIVE_STOP = /^[\s"“]*(stop|stop it|cancel|থামো|থাম|থামাও|বন্ধ করো সব|স্টপ|thamo)[\s.!।"”]*$/i;
function liveListener({ send, onState, onText, onError, onStop }) {
  let run = null; let queue = Promise.resolve(); let stops = 0;
  const toB64 = async (blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer()); let bin = '';
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(bin);
  };
  const say = (r, s) => { if (run === r) onState(s); };
  async function heard(blob, type, me) {
    let r;
    try { r = await send({ type, data: await toB64(blob) }); } catch (e) { r = { ok: false, error: e.message }; }
    if (me.cut) return;
    if (!r.ok) { onError(r.error || 'Could not hear that.'); if (++me.fails >= 3) me.on = false; return; }
    me.fails = 0;
    if (!r.text) return;
    if (LIVE_STOP.test(r.text)) { stops++; onStop(); return; }
    const n = stops; // a "stop" also drops what still waits
    queue = queue.then(() => (me.cut || n !== stops ? null : onText(r.text))).catch((e) => onError(e.message));
  }
  async function start() {
    const me = run = { on: true, cut: false, fails: 0 }; onState('on');
    let stream; let lock = null; let last = Promise.resolve(); // last = the writing down that still goes on
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { say(me, ''); if (run === me) run = null; onError(e.name === 'NotFoundError' ? 'No microphone found.' : 'Allow the microphone to talk to the Assistant.'); return; }
    const ctx = new AudioContext(); if (ctx.state === 'suspended') ctx.resume();
    try { if (navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); } catch { lock = null; }
    const an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
    let floor = 0.006;
    try {
      while (me.on) {
        // One sentence: recording starts before the first word, so its beginning is not lost.
        const parts = []; const rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
        rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
        const ended = new Promise((r) => { rec.onstop = r; });
        rec.start();
        const t0 = Date.now(); let talk = 0; let at = 0;
        for (let prev = t0; me.on; ) {
          await new Promise((r) => setTimeout(r, 50));
          const now = Date.now(); const dt = Math.min(200, now - prev); prev = now;
          an.getFloatTimeDomainData(buf);
          let sum = 0; for (const x of buf) sum += x * x;
          const level = Math.sqrt(sum / buf.length);
          const loud = level > Math.max(0.012, floor * 3);
          if (loud) { talk += dt; at = now; } else floor = floor * 0.95 + level * 0.05;
          if (talk >= 250 && now - at > 1000) break;
          if (talk >= 250 && now - t0 > 30000) break;
          if (talk < 250 && now - t0 > 6000 && now - at > 500) break;
        }
        if (rec.state !== 'inactive') rec.stop();
        await ended;
        if (!me.cut && talk >= 250) { say(me, 'heard'); last = heard(new Blob(parts), rec.mimeType || type, me).finally(() => { if (me.on) say(me, 'on'); }); }
      }
    } catch (e) { onError(e.message); }
    me.on = false;
    stream.getTracks().forEach((t) => t.stop());
    ctx.close().catch(() => {});
    if (lock) lock.release().catch(() => {});
    await last;
    if (run === me) { onState(''); run = null; }
  }
  return {
    toggle() { if (run && run.on) run.on = false; else start(); },
    stop() { if (run) { run.on = false; run.cut = true; onState(''); run = null; } },
    isOn: () => !!(run && run.on),
  };
}

const post = (path, body) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
let liveTalk = '';
S.talkFrom = -1; // where in the chat this talk began, for the Live PC page
const liveMode = liveListener({
  send: (b) => post('voice', b).catch((e) => ({ ok: false, error: /Not found/.test(e.message) ? `Talking needs ${appName} 4.0 or newer on the PC` : e.message })),
  onState: (s) => { liveTalk = s; drawMic(); },
  onText: async (t) => { while (S.chatBusy) await new Promise((r) => setTimeout(r, 150)); await aiSend(t); },
  onError: (m) => toast(m, true),
  onStop: async () => { try { const v = await api('jobs'); if (v.now) await post('jobs', { id: v.now.id, op: 'stop' }); toast('Stopped'); } catch (e) { toast(e.message, true); } },
});
function talkToggle() {
  if (!liveMode.isOn()) {
    S.talkFrom = S.chat.length;
    // The PC's own sound from this phone's speaker would be heard as talk.
    if (S.tab === 'live' && snd.on) soundToggle();
  }
  liveMode.toggle();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) liveMode.stop(); });
const MIC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const liveBar = () => (liveTalk ? `<b>● Listening</b> ${liveTalk === 'heard' ? 'Heard you…' : 'Say what to do now, or when to do it. Say “stop” or “থামো” to stop the PC.'}` : '');
function drawMic() {
  document.querySelectorAll('.live-b').forEach((b) => b.classList.toggle('on', !!liveTalk));
  const n = $('#liveNote'); if (n) n.innerHTML = liveBar();
  drawTalk();
}
// Live PC page: the last thing said and its answer, with Yes / No when the Assistant asks.
function drawTalk() {
  const box = $('#talkBox'); if (!box) return;
  const now = S.talkFrom < 0 ? [] : S.chat.slice(S.talkFrom);
  const me = now.map((m) => m.role).lastIndexOf('user');
  const said = now[me]; const ans = now.slice(me + 1).pop();
  let sure = false;
  try { sure = !!ans && !S.chatBusy && JSON.parse(ans.raw).asking === true; } catch { sure = false; }
  const more = ans ? [ans.text, ...(ans.added || []).map((a) => `⚡ ${a.title || a.trigger || 'AutoKey'}${a.schedule ? ' · ' + a.schedule : ''}`), ...(ans.problems || [])].filter(Boolean).join('\n') : '';
  const html = (said ? `<div class="talk"><b>${esc(said.text)}</b>${S.chatBusy ? '<span><span class="spin sm"></span> Thinking…</span>' : more ? `<span class="${ans.bad ? 'bad' : ''}">${linked(more)}</span>` : ''}
    ${sure ? '<div class="row"><button class="btn sm" data-act="talkNo">No</button><button class="btn sm primary" data-act="talkYes">Yes</button></div>' : ''}</div>` : '');
  if (box.innerHTML !== html) box.innerHTML = html;
  if (sure) { const l = $('#live'); if (l && l.classList.contains('full')) toggleFull(false); }
}
function growText(t) { t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight + 2) + 'px'; }

// ---------- Assistant ----------
// The AI job that runs on the PC now: what it does, Stop, and Yes / No when it asks.
let jobLast;
async function loadJob() {
  let v;
  try { v = await api('jobs'); } catch { return; } // PCs older than 3.4 don't have jobs
  const box = $('#aiJob');
  if (!box || (S.tab !== 'ai' && S.tab !== 'live')) return;
  const j = v.now; const ask = j && j.status === 'asking';
  const html = !j ? '' : `<div class="job" data-id="${esc(j.id)}"><div class="tx"><b>${esc(j.title)}</b><span>${esc(ask ? j.question : j.note)}</span></div>
    ${ask ? '<button class="btn sm" data-act="jobNo">No</button><button class="btn sm primary" data-act="jobYes">Yes</button>' : '<button class="btn sm" data-act="jobStop">Stop</button>'}</div>`;
  if (box.innerHTML !== html) box.innerHTML = html;
  if (ask) { const f = $('#live'); if (f && f.classList.contains('full')) toggleFull(false); } // the question must be seen
  const l = (v.last || [])[0];
  const id = l ? l.id : '';
  if (jobLast !== undefined && l && id !== jobLast) {
    S.chat.push({ role: 'assistant', note: true, bad: l.status !== 'done', text: `${l.status === 'done' ? '✓ ' : ''}${l.title}: ${l.result}` });
    jobLast = id; showChat();
  }
  jobLast = id;
}
async function jobSay(el, op) {
  const box = el.closest('.job');
  try { await api('jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: box.dataset.id, op }) }); } catch (e) { toast(e.message, true); }
  loadJob();
}
// Live PC is not drawn again for a chat message: that would restart the picture.
function showChat() { if (S.tab === 'live') { drawTalk(); return; } if (S.tab === 'ai') { keepDraft(); render(); onTab(); } }
const keepDraft = () => { const t = $('#aiText'); if (t) S.draft = t.value; };
const AI_IDEAS = ['রাত ১০টায় Facebook খুলে রহিমকে “কাল দেখা হবে” লিখে পাঠাও, তারপর বন্ধ করো', 'Open YouTube and play the newest video of BBC News', 'Every day at 9 PM take a screenshot', 'Lock the PC at 11 PM every night'];
function aiView() {
  const msgs = S.chat.map((m) => m.role === 'user' ? `<div class="msg me"><span class="t">${esc(m.text)}</span></div>`
    : `<div class="msg ai${m.bad ? ' bad' : ''}"><span class="t">${linked(m.text)}</span>${(m.added || []).map((a) => `<div class="made">
        <b>⚡ ${esc(a.title || a.trigger || 'AutoKey')}</b><span>${esc([a.trigger, a.schedule, a.does].filter(Boolean).join(' · '))}</span>
        ${a.now ? '' : `<button class="btn sm" data-act="runKey" data-id="${esc(a.id)}">▶ Run now</button>`}</div>`).join('')}
        ${(m.problems || []).length ? `<div class="small" style="color:var(--bad)">${m.problems.map(esc).join('<br>')}</div>` : ''}</div>`).join('');
  return `<div class="chat">
    <div class="chat-log" id="chatLog">${msgs || `<div class="chat-hi"><b>${look === 'keys' ? '' : '✨ '}Assistant</b><p class="muted">Tell me what your PC should do, in Bangla, Banglish or English, now or at a certain time. I do it on the PC, and ask you before I send anything in your name.</p>
      <div class="chips col">${AI_IDEAS.map((t) => `<button class="chip" data-act="aiChip">${esc(t)}</button>`).join('')}</div></div>`}
      ${S.chatBusy ? '<div class="msg ai"><span class="spin sm"></span> Thinking… (the PC is making it)</div>' : ''}</div>
    <div id="aiJob"></div>
    <div class="live-note" id="liveNote">${liveBar()}</div>
    <div class="chat-in">
      ${S.chat.length ? `<button class="icon-btn" data-act="aiNew" aria-label="New chat">${ic('＋')}</button>` : ''}
      <textarea id="aiText" rows="1" placeholder="Write or say it" ${S.chatBusy ? 'disabled' : ''}>${esc(S.draft || '')}</textarea>
      <button class="icon-btn mic live-b${liveTalk ? ' on' : ''}" data-act="liveTalk" aria-label="Talk">${MIC}</button>
      <button class="btn primary" data-act="aiSend" ${S.chatBusy ? 'disabled' : ''}>Send</button>
    </div></div>`;
}
async function aiSend(said) {
  const t = $('#aiText');
  const text = said || (t ? t.value.trim() : '');
  if (!text || S.chatBusy) return;
  if (!said) { S.draft = ''; if (t) t.value = ''; } // what is being typed stays while talking
  S.chat.push({ role: 'user', text });
  S.chatBusy = true; showChat();
  const history = S.chat.filter((m) => !m.bad && !m.note).map((m) => ({ role: m.role, text: m.raw || m.text }));
  try {
    const r = await api('assistant', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ history, live: !!said, rid: Date.now() + '-' + Math.random().toString(36).slice(2, 8) }) });
    if (r.reply || (r.added || []).length || (r.problems || []).length || !said) S.chat.push({ role: 'assistant', text: r.reply || (r.added && r.added.length ? 'Done.' : ''), raw: r.raw, added: r.added || [], problems: r.problems || [] });
    if ((r.added || []).length) S.keys = null;
  } catch (e) {
    S.chat.push({ role: 'assistant', text: e.message, bad: true });
  }
  S.chatBusy = false;
  showChat();
}

// ---------- PC (more) ----------
function moreView() {
  const others = store.pcs.map((p, i) => i === store.cur ? '' : `<button class="item" data-act="switch" data-i="${i}"><span class="ic">${ic('💻')}</span><span class="tx"><b>${esc(p.name)}</b><span>Switch to this PC</span></span></button>`).join('');
  const i = S.info;
  return `<div class="card pc-card"><div class="grow"><b>${look === 'keys' ? '' : '💻 '}${esc(pc().name)}</b><div class="muted small">${i ? `Windows user ${esc(i.user)} · ${esc(appName)} ${esc(i.version)}` : esc(S.error || 'Not connected')}</div></div>
      <button class="forget-btn" data-act="forget" aria-label="Forget this PC" title="Forget this PC">${ic('🗑️')}</button></div>
    ${others ? `<h2>Other PCs</h2><div class="list">${others}</div>` : ''}
    <h2>This phone</h2>
    <div class="list">
      <button class="item" data-act="addPc"><span class="ic">${ic('➕')}</span><span class="tx"><b>Connect another PC</b></span></button>
    </div>
    <h2>App</h2>
    <div class="list">
      <button class="item" data-act="${newVersion ? 'appUpdate' : 'appCheck'}"><span class="ic">${ic('🔄')}</span><span class="tx"><b>${newVersion ? 'Update the app now' : 'Check for updates'}</b><span>Version ${APP_VERSION}${newVersion ? ' · new: ' + esc(newVersion) : ''}</span></span></button>
    </div>
    ${installHint()}
    <p class="muted small" style="margin-top:18px">Files you send from the phone go to the open folder, or to Downloads\\From phone. Screenshots and recordings are kept in Pictures\\AutoKeys Phone on the PC.</p>`;
}

// Tap the PC name at the top: pick another PC in one tap.
function pcSheet() {
  sheet(`<h3>Your PCs</h3><div class="list">${store.pcs.map((p, i) => `<button class="item" data-act="switch" data-i="${i}">
      <span class="ic">${ic('💻')}</span><span class="tx"><b>${esc(p.name)}</b><span>${i === store.cur ? (S.conn === 'online' ? '● Connected now' : 'This one') : 'Tap to switch'}</span></span>${i === store.cur ? '<span class="go">✓</span>' : ''}</button>`).join('')}
      <button class="item" data-act="addPc"><span class="ic">${ic('➕')}</span><span class="tx"><b>Connect another PC</b></span></button>
      <button class="item" data-act="tab" data-v="more"><span class="ic">${ic('⚙️')}</span><span class="tx"><b>PC settings</b></span></button></div>
    <div class="acts"><button class="btn" data-act="closeSheet">Close</button></div>`);
}

// ---------- sheet / confirm ----------
function sheet(html) {
  // Keyboard has no emoji in its titles.
  if (look === 'keys') html = html.replace(/^(\s*<h3>)(\p{Extended_Pictographic}\uFE0F?) /u, '$1');
  $('#sheetCard').innerHTML = html; $('#sheet').classList.remove('hidden'); $('#sheetCard').scrollTop = 0;
}
function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheetCard').innerHTML = ''; }
function ask(title, text, yes) {
  return new Promise((resolve) => {
    sheet(`<h3>${esc(title)}</h3><p class="muted">${esc(text)}</p><div class="acts"><button class="btn primary" id="askYes">${esc(yes)}</button><button class="btn" id="askNo">Cancel</button></div>`);
    $('#askYes').onclick = () => { closeSheet(); resolve(true); };
    $('#askNo').onclick = () => { closeSheet(); resolve(false); };
  });
}

// ---------- events ----------
let taskTimer = null;
function onTab() {
  clearInterval(taskTimer);
  if (S.tab !== 'live') stopLive();
  if (S.conn !== 'online') return;
  if (S.tab === 'files' && !S.items.length && !S.loading && !S.search) openPath(S.path || (S.info.places[0] || {}).path || '');
  if (S.tab === 'home') { if (S.keys == null) loadKeys(); loadTasks(); taskTimer = setInterval(() => { if (!document.hidden) loadTasks(); }, 4000); }
  if (S.tab === 'live') { loadJob(); taskTimer = setInterval(() => { if (!document.hidden) loadJob(); }, 2500); }
  if (S.tab === 'ai') { const l = $('#chatLog'); if (l) l.scrollTop = l.scrollHeight; loadJob(); taskTimer = setInterval(() => { if (!document.hidden) loadJob(); }, 2500); }
}
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) { if (e.target.id === 'sheet') closeSheet(); return; }
  const v = el.dataset.v;
  switch (el.dataset.act) {
    case 'tab': closeSheet(); if (S.tab === 'home') readTaskInputs(); if (v !== 'live') stopLive(); S.tab = v; render(); onTab(); break;
    case 'refresh': stopLive(); S.items = []; S.keys = null; await connect(true); break;
    case 'claim': claim(); break;
    case 'install': if (installEvt) { installEvt.prompt(); installEvt = null; } break;
    case 'open': closeSheet(); openPath(el.dataset.p); break;
    case 'clearSearch': S.search = ''; openPath(S.path); break;
    case 'item': { const it = S.items[Number(el.dataset.i)]; if (it.dir) openPath(it.path); else fileSheet(it); break; }
    case 'share': closeSheet(); share(el.dataset.p, el.dataset.n); break;
    case 'closeSheet': closeSheet(); break;
    case 'newFolder': newFolder(); break;
    case 'itemMore': folderSheet(S.items[Number(el.dataset.i)]); break;
    case 'delItem': closeSheet(); delItem(el.dataset.p, el.dataset.n); break;
    case 'upload': $('#upFile').click(); break;
    case 'full': closeSheet(); toggleFull(); break;
    case 'zoomIn': setZoom(1); break;
    case 'zoomOut': setZoom(-1); break;
    case 'shot': {
      toast('Taking a screenshot…');
      try {
        const r = await fetch(url('shot'));
        if (!r.ok) throw new Error('Could not take the screenshot');
        const blob = await r.blob();
        const u = URL.createObjectURL(blob);
        const name = 'PC screenshot ' + new Date().toLocaleString().replace(/[/:]/g, '-') + '.png';
        sheet(`<h3>📸 Screenshot</h3><img class="preview" src="${u}" alt="" style="max-height:50vh" /><div class="acts">
          <a class="btn primary" href="${u}" download="${esc(name)}">⬇️ Save to phone</a>
          ${navigator.canShare && navigator.canShare({ files: [new File([blob], name, { type: 'image/png' })] }) ? '<button class="btn" id="shotShare">📤 Share</button>' : ''}
          <button class="btn" data-act="closeSheet">Close</button></div>`);
        const sb = $('#shotShare');
        if (sb) sb.onclick = () => navigator.share({ files: [new File([blob], name, { type: 'image/png' })] }).catch(() => {});
      } catch (err) { toast(err.message, true); }
      break;
    }
    case 'later': readTaskInputs(); S.later = v === '1'; if (S.later && S.when === 'now') S.when = 'in'; render(); break;
    case 'mins': S.when = 'in'; S.mins = Number(v); S.at = ''; render(); break;
    case 'do': doTile(v); break;
    case 'runKey': {
      const k = (S.keys || []).find((x) => x.id === el.dataset.id);
      const made = el.closest('.made');
      runOrSchedule({ kind: 'autokey', id: el.dataset.id, label: k ? k.title : made ? made.querySelector('b').textContent.replace(/^⚡ /, '') : '' });
      break;
    }
    case 'openOnPc': closeSheet(); runOrSchedule({ kind: 'open', target: el.dataset.p, label: el.dataset.n }, true); break;
    case 'pickTab': S.picker.tab = v; S.picker.path = ''; pickerRender(); break;
    case 'pickApp': { const a = S.apps[Number(el.dataset.i)]; closeSheet(); pickDone({ kind: 'open', target: a.target, label: a.name }); break; }
    case 'pickDir': pickerLs(el.dataset.p); break;
    case 'pickOpenDir': closeSheet(); pickDone({ kind: 'open', target: el.dataset.p, label: el.dataset.p.split('\\').filter(Boolean).pop() || el.dataset.p }); break;
    case 'pickLink': {
      let t = ($('#pickLinkIn').value || '').trim();
      if (t && !/^https?:\/\//i.test(t)) t = 'https://' + t;
      if (!/^https?:\/\/[^\s.]+\.[^\s]+/i.test(t)) { toast('Write a web address', true); return; }
      closeSheet(); pickDone({ kind: 'open', target: t, label: t.replace(/^https?:\/\//i, '') });
      break;
    }
    case 'key': sendKeys(v); if (v === 'enter') { const t = $('#typeIn'); if (t) { t.value = ''; typed = ''; } } break;
    case 'keysToggle': keysToggle(); break;
    case 'sound': soundToggle(); break;
    case 'appCheck': checkAppUpdate(true); break;
    case 'appUpdate': updateApp(); break;
    case 'editShort': if (S.keys == null) await loadKeys(); shortSheet(); break;
    case 'shortAdd': setShortcuts([...shortcuts().filter((id) => shortInfo(id)), v]); shortSheet(); render(); break;
    case 'shortDel': { const l = shortcuts().filter((id) => shortInfo(id)); l.splice(Number(el.dataset.i), 1); setShortcuts(l); shortSheet(); render(); break; }
    case 'shortUp': { const l = shortcuts().filter((id) => shortInfo(id)); const i = Number(el.dataset.i); if (i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]]; setShortcuts(l); shortSheet(); render(); break; }
    case 'shortReset': setShortcuts(DEFAULT_SHORT.slice()); shortSheet(); render(); break;
    case 'stepAdd': stepAdd(v); break;
    case 'stepDel': S.steps.splice(Number(el.dataset.i), 1); stepsSheet(); break;
    case 'stepUp': { const i = Number(el.dataset.i); if (i > 0) { [S.steps[i - 1], S.steps[i]] = [S.steps[i], S.steps[i - 1]]; } stepsSheet(); break; }
    case 'stepKey': { const k = (S.keys || [])[Number(el.dataset.i)]; if (k) S.steps.push({ kind: 'autokey', id: k.id, label: k.title }); stepsSheet(); break; }
    case 'stepsBack': stepsSheet(); break;
    case 'stepsGo': { const list = S.steps.slice(); if (!list.length) { toast('Add a step first', true); return; } closeSheet(); S.steps = []; runOrSchedule(list); break; }
    case 'sendText': sendText(); break;
    case 'aiSend': aiSend(); break;
    case 'liveTalk': talkToggle(); break;
    case 'talkYes': aiSend('হ্যাঁ, yes'); break;
    case 'talkNo': aiSend('না, no'); break;
    case 'jobStop': jobSay(el, 'stop'); break;
    case 'jobYes': jobSay(el, 'yes'); break;
    case 'jobNo': jobSay(el, 'no'); break;
    case 'aiNew': S.chat = []; S.talkFrom = -1; render(); break;
    case 'aiChip': { const t = $('#aiText'); if (t) { t.value = el.textContent; aiSend(); } break; }
    case 'cancel': try { await api('tasks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cancel: el.dataset.id }) }); loadTasks(); } catch (err) { toast(err.message, true); } break;
    case 'pcSheet': pcSheet(); break;
    case 'wake': wakePc(); break;
    case 'switch': closeSheet(); if (Number(el.dataset.i) === store.cur) { if (S.conn !== 'online') connect(true); break; } stopLive(); store.cur = Number(el.dataset.i); saveStore(); resetPc(); connect(); break;
    case 'addPc': closeSheet(); store.cur = store.pcs.length; render(); break;
    case 'forget':
      if (!(await ask('Forget ' + pc().name + '?', 'This phone stops using this PC. You can connect it again with a new code.', 'Forget'))) return;
      stopLive(); store.pcs.splice(store.cur, 1); store.cur = 0; saveStore(); resetPc();
      if (pc()) connect(); else render();
      break;
    default: break;
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'atIn' && e.target.value) { S.at = e.target.value; S.when = 'at'; render(); }
  if (e.target.id === 'upFile' && e.target.files.length) upload(e.target.files);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'q') { const q = e.target.value.trim(); if (q) find(q); else { S.search = ''; openPath(S.path); } e.target.blur(); }
  if (e.target.id === 'pairCode') claim();
  if (e.target.id === 'typeIn') { e.preventDefault(); typeLive(e.target); sendKeys('enter'); e.target.value = ''; typed = ''; }
  if (e.target.id === 'aiText' && !e.shiftKey) { e.preventDefault(); aiSend(); }
  if (e.target.id === 'pickLinkIn') $('[data-act="pickLink"]').click();
});
document.addEventListener('visibilitychange', () => {
  if (!pc()) return;
  if (document.hidden) stopLive();
  // Back in the app: check the PC is still there (its address may have changed meanwhile).
  else if (S.conn === 'online') { tryInfo(pc().url).then((i) => { S.info = i; if (S.tab === 'live') render(); }, () => connect(true)); }
  else connect(true);
});
window.addEventListener('pageshow', (e) => { if (e.persisted && pc()) connect(true); });
window.addEventListener('online', () => { if (pc() && S.conn !== 'online') connect(true); });

// While the PC can't be reached, try again every 20 s (the PC makes a new address after sleep).
setInterval(() => { if (pc() && S.conn !== 'online' && !document.hidden) connect(); }, 20000);

function resetPc() { lockNow = null; S.waking = ''; S.wakeNote = ''; liveMode.stop(); S.info = null; S.items = []; S.path = ''; S.keys = null; S.tasks = []; S.search = ''; S.tab = 'home'; S.conn = 'connecting'; S.apps = null; S.chat = []; S.talkFrom = -1; }
function start() {
  resetPc();
  if (!pc()) { render(); return; }
  render();
  connect();
}

// A QR code / link opens the app with #p=<id>.<key>: save it and remove it from the address bar.
(function boot() {
  const m = location.hash.match(/p=([A-Za-z0-9_.-]+)/);
  if (m) { addPair(m[1]); history.replaceState(null, '', location.pathname + location.search); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  checkAppUpdate();
  loadLook();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkAppUpdate(); loadLook(); } });
  start();
  whatsNew();
}());

document.addEventListener('input', (e) => { if (e.target.id === 'typeIn') typeLive(e.target); });

// Phone keyboard: iPhone pushes the whole page up to show the text box, hiding the live screen.
// Keep the app exactly the size of what is still visible, so the live screen stays on top
// and the keys panel scrolls to the text box instead.
(function keepVisible() {
  const vv = window.visualViewport;
  if (!vv) return;
  const fit = () => {
    const sh = document.querySelector('.shell');
    const typing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && vv.height < window.innerHeight - 80;
    document.body.classList.toggle('kb', !!typing);
    if (!sh) return;
    if (typing) { sh.style.height = vv.height + 'px'; sh.style.transform = `translateY(${vv.offsetTop}px)`; } else { sh.style.height = ''; sh.style.transform = ''; }
    const t = document.activeElement;
    if (typing && t && t.id === 'typeIn') { const pnl = $('#keysPanel'); if (pnl) pnl.scrollTop += t.getBoundingClientRect().top - pnl.getBoundingClientRect().top - 36; }
  };
  vv.addEventListener('resize', fit);
  vv.addEventListener('scroll', fit);
  document.addEventListener('focusin', () => setTimeout(fit, 50));
  document.addEventListener('focusout', () => setTimeout(fit, 50));
}());
