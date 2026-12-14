// AutoKeys Remote: the phone app for Pixenor AutoKeys.
// The PC (AutoKeys > Settings > Phone app) runs a small web server behind a Cloudflare tunnel.
// Its address changes now and then, so we look it up in the AutoKeys address book by the PC's
// id. Every request to the PC carries its secret key; both come from the QR link or a code.
'use strict';

const SERVER = 'https://pixenor-automate-ai.thepixenor.workers.dev';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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
  const entry = { id: m[1], key: m[2], name: old >= 0 ? store.pcs[old].name : 'My PC', url: '' };
  if (old >= 0) store.pcs[old] = entry; else store.pcs.push(entry);
  store.cur = old >= 0 ? old : store.pcs.length - 1;
  saveStore();
  return true;
}

// ---------- state ----------
const S = {
  tab: 'files', conn: 'connecting', error: '', info: null,
  path: '', parent: '', items: [], search: '', loading: false,
  keys: null, tasks: [], picks: {}, when: 'now', mins: 5, at: '', recSecs: 10, openTarget: '',
  liveOn: false,
};

// ---------- talking to the PC ----------
async function where(p) {
  const r = await fetch(SERVER + '/remote/where?id=' + encodeURIComponent(p.id), { cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (r.status === 404) throw Object.assign(new Error('This PC is not connected. Turn on Settings > Phone app in AutoKeys.'), { off: true });
  if (!j.ok) throw new Error(j.error || 'Could not reach the AutoKeys server');
  if (j.name) p.name = j.name;
  if (j.off || !j.url) throw Object.assign(new Error('The phone app is turned off on this PC.'), { off: true });
  return j;
}
const base = () => pc().url + '/r/' + pc().key + '/';
function timeout(ms) { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }

async function tryInfo(url) {
  const r = await fetch(url + '/r/' + pc().key + '/info', { cache: 'no-store', signal: timeout(9000) });
  if (r.status === 404) throw Object.assign(new Error('This phone is no longer linked to the PC. Scan the new QR code.'), { unlinked: true });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'PC error');
  return j;
}

// Finds the PC: the last known address first, then the address book (a new address can take
// up to a minute to show there, so it tries a few times).
let connecting = null;
function connect() {
  if (connecting) return connecting;
  connecting = (async () => {
    const p = pc();
    S.conn = 'connecting'; S.error = ''; render();
    if (p.url) { try { S.info = await tryInfo(p.url); return online(); } catch (e) { if (e.unlinked) return fail(e); } }
    for (let i = 0; i < 6; i++) {
      try {
        const w = await where(p);
        if (w.url !== p.url || i === 0) {
          try { S.info = await tryInfo(w.url); p.url = w.url; saveStore(); return online(); } catch (e) { if (e.unlinked) return fail(e); }
        }
      } catch (e) { if (e.off || i === 5) return fail(e); }
      await new Promise((r) => setTimeout(r, 6000));
    }
    return fail(new Error('Could not reach your PC. Is it on and connected to the internet?'));
  })().finally(() => { connecting = null; });
  return connecting;
}
function online() {
  S.conn = 'online';
  if (S.info && S.info.name) { pc().name = S.info.name; saveStore(); }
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
    await connect();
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
  const app = $('#app');
  if (!pc()) { app.innerHTML = pairView(); return; }
  const dot = S.conn === 'online' ? 'on' : S.conn === 'offline' ? 'off' : '';
  const label = S.conn === 'online' ? 'Connected' : S.conn === 'offline' ? 'Not connected' : 'Connecting…';
  app.innerHTML = `<div class="shell">
    <div class="top">
      <button class="pc" data-act="tab" data-v="more"><img src="icon-192.png" alt="" /><div style="min-width:0"><b>${esc(pc().name)}</b><span><i class="dot ${dot}"></i>${label}</span></div></button>
      <button class="icon-btn" data-act="refresh" aria-label="Refresh">⟳</button>
    </div>
    <div class="main" id="main">${S.conn === 'online' || S.tab === 'more' ? tabView() : stateView()}</div>
    <nav class="nav">
      ${[['files', '📁', 'Files'], ['live', '🖥️', 'Live'], ['tasks', '⏱️', 'Tasks'], ['more', '⚙️', 'PC']].map(([k, i, t]) =>
        `<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-v="${k}"><i>${i}</i>${t}</button>`).join('')}
    </nav>
  </div>`;
  if (S.tab === 'live' && S.conn === 'online') startLive();
}
function stateView() {
  if (S.conn === 'offline') {
    return `<div class="state"><i>🔌</i><b>Can't reach ${esc(pc().name)}</b><p class="muted">${esc(S.error)}</p>
      <button class="btn primary" data-act="refresh">Try again</button></div>`;
  }
  return `<div class="state"><span class="spin"></span><p class="muted">Connecting to your PC…</p></div>`;
}
function tabView() {
  if (S.tab === 'files') return filesView();
  if (S.tab === 'live') return liveView();
  if (S.tab === 'tasks') return tasksView();
  return moreView();
}

// ---------- pairing ----------
function pairView() {
  return `<div class="pair">
    <img class="logo" src="icon-192.png" alt="" />
    <h1>AutoKeys Remote</h1>
    <p class="muted">Use your PC from this phone: files, live screen and tasks.</p>
    <ol>
      <li>On your PC, open <b>AutoKeys &gt; Settings &gt; Phone app</b> and press <b>Turn on</b>.</li>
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
  if (installEvt) return `<div class="install"><b>Install the app</b><p class="muted small">Add AutoKeys to your home screen so it opens like an app.</p><button class="btn block" data-act="install">Install</button></div>`;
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
    : S.items.length ? S.items.map((it, i) => `<button class="item" data-act="item" data-i="${i}">
        <span class="ic">${!it.dir && EXT.img.test(it.name) && it.size < 40e6 ? `<img loading="lazy" src="${esc(url('thumb', { p: it.path }))}" alt="" onerror="this.replaceWith('🖼️')" />` : fileIcon(it)}</span>
        <span class="tx"><b>${esc(it.name)}</b><span>${it.dir ? (S.search ? esc(it.path) : 'Folder') : esc(size(it.size) + (it.mtime ? ' · ' + when(it.mtime) : '') + (S.search ? ' · ' + it.path.replace(/\\[^\\]*$/, '') : ''))}</span></span>
        ${it.dir ? '<span class="go">›</span>' : ''}</button>`).join('')
      : `<div class="empty">${S.search ? 'Nothing found' : 'Empty folder'}</div>`;
  return `<div class="row" style="margin-bottom:10px">
      <input class="field" id="q" type="search" placeholder="Find a file by name" value="${esc(S.search)}" enterkeyhint="search" />
    </div>
    <div class="chips">${chips.map(([n, p]) => `<button class="chip ${S.path === p ? 'on' : ''}" data-act="open" data-p="${esc(p)}">${esc(n)}</button>`).join('')}</div>
    ${S.search ? `<div class="crumbs"><button class="btn" data-act="clearSearch">← Back</button><span class="path">Results for “${esc(S.search)}”${S.path ? ' in ' + esc(S.path) : ''}</span></div>`
      : `<div class="crumbs">${S.path ? `<button class="btn" data-act="open" data-p="${esc(S.parent)}">↑ Up</button>` : ''}<span class="path"><span dir="ltr">${esc(S.path || 'This PC')}</span></span></div>`}
    <div class="list">${list}</div>
    <div id="upBox" class="card hidden" style="margin-top:12px"><div id="upText" class="small"></div><div class="progress"><div id="upBar"></div></div></div>
    <button class="fab" data-act="upload" aria-label="Send files to the PC">＋</button>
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
      ${navigator.canShare && it.size < 300e6 ? `<button class="btn" data-act="share" data-p="${esc(it.path)}" data-n="${esc(it.name)}">📤 Share / Save to Photos</button>` : ''}
      <button class="btn" data-act="closeSheet">Close</button>
    </div>`);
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
      <img id="liveImg" alt="" />
      <div class="tag" id="liveTag">Connecting…</div>
      <button class="icon-btn close" data-act="full" aria-label="Close">✕</button>
    </div>
    <div class="tools">
      <button class="btn" data-act="full"><i>⛶</i>Full screen</button>
      <button class="btn" data-act="zoom"><i>🔍</i>Zoom</button>
      <button class="btn" data-act="shot"><i>📸</i>Screenshot</button>
    </div>
    <p class="muted small" style="margin-top:12px">You are watching your PC screen. Turn the phone sideways for a bigger view. The PC only sends pictures while this page is open.</p>`;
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
function stopLive() {
  liveRun++;
  S.liveOn = false;
  const img = $('#liveImg');
  if (img) { img.onerror = null; img.removeAttribute('src'); }
}

// ---------- tasks ----------
const BUILTIN = [
  ['shot', '📸', 'Take a screenshot', 'Saved on the PC, and you can download it here'],
  ['rec', '🎥', 'Record the screen', 'Seconds:'],
  ['open', '🔗', 'Open a link, file or folder', ''],
  ['lock', '🔒', 'Lock the PC', ''],
  ['sleep', '😴', 'Sleep', ''],
  ['restart', '🔄', 'Restart', ''],
  ['shutdown', '⏻', 'Shut down', ''],
];
function tasksView() {
  const keys = S.keys;
  const picked = Object.keys(S.picks).filter((k) => S.picks[k]);
  const pick = (id, icon, title, sub, extra) => `<label class="pick"><input type="checkbox" data-act="pick" data-id="${esc(id)}" ${S.picks[id] ? 'checked' : ''} />
      <div class="tx"><b>${icon} ${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}${extra || ''}</div></label>`;
  const builtins = BUILTIN.map(([k, i, t, s]) => {
    if (k === 'rec') return pick(k, i, t, '', `<span>Seconds: <input class="mini" id="recSecs" type="number" min="1" max="600" value="${S.recSecs}" inputmode="numeric" /></span>`);
    if (k === 'open') return pick(k, i, t, '', S.picks.open ? `<input class="field wide" id="openTarget" placeholder="https://… or D:\\Work\\file.pdf" value="${esc(S.openTarget)}" />` : '');
    return pick(k, i, t, s);
  }).join('');
  const ak = keys == null ? '<div class="empty"><span class="spin"></span></div>'
    : keys.length ? keys.map((k) => pick('ak:' + k.id, '⚡', k.title, k.trigger && k.trigger !== k.title ? k.trigger : '')).join('')
      : '<div class="empty">No AutoKeys yet. Make some in AutoKeys on the PC.</div>';
  const mins = [1, 5, 10, 15, 30, 60, 120];
  return `<h2>What should the PC do?</h2>
    <div class="list">${builtins}</div>
    <h2>Your AutoKeys</h2>
    <div class="list">${ak}</div>
    <h2>When?</h2>
    <div class="seg">${[['now', 'Now'], ['in', 'In…'], ['at', 'At a time']].map(([k, t]) => `<button class="${S.when === k ? 'on' : ''}" data-act="when" data-v="${k}">${t}</button>`).join('')}</div>
    ${S.when === 'in' ? `<div class="when"><div class="chips">${mins.map((m) => `<button class="chip ${S.mins === m ? 'on' : ''}" data-act="mins" data-v="${m}">${m < 60 ? m + ' min' : m / 60 + ' h'}</button>`).join('')}</div>
      <div class="row"><input class="field" id="minsIn" type="number" min="1" inputmode="numeric" value="${S.mins}" /><span class="muted">minutes</span></div></div>` : ''}
    ${S.when === 'at' ? `<div class="when"><input class="field" id="atIn" type="time" value="${esc(S.at)}" /><p class="muted small">If the time has passed today, it runs tomorrow.</p></div>` : ''}
    <div style="margin-top:14px"><button class="btn primary block" data-act="go" ${picked.length ? '' : 'disabled'}>${S.when === 'now' ? 'Do it now' : 'Schedule'}${picked.length ? ` (${picked.length})` : ''}</button></div>
    <h2>Tasks</h2>
    <div id="taskList">${taskList()}</div>`;
}
function actionLabel(a) {
  if (a.kind === 'autokey') return '⚡ ' + (a.label || 'AutoKey');
  if (a.kind === 'rec') return '🎥 Record ' + a.secs + ' s';
  if (a.kind === 'open') return '🔗 Open ' + a.target;
  const b = BUILTIN.find((x) => x[0] === a.kind);
  return b ? b[1] + ' ' + b[2] : a.kind;
}
function taskList() {
  if (!S.tasks.length) return '<div class="empty card">Nothing scheduled.</div>';
  const label = { waiting: 'Waiting', running: 'Running', done: 'Done', failed: 'Failed', missed: 'Missed (PC was off)', cancelled: 'Cancelled' };
  return S.tasks.map((t) => `<div class="task">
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
async function loadTasks() {
  try { S.tasks = (await api('tasks')).items; } catch { return; }
  const box = $('#taskList');
  if (box && S.tab === 'tasks') box.innerHTML = taskList();
}
async function loadKeys() {
  try { S.keys = (await api('keys')).items; } catch (e) { S.keys = []; toast(e.message, true); }
  if (S.tab === 'tasks') render();
}
function readTaskInputs() {
  const r = $('#recSecs'); if (r) S.recSecs = Math.max(1, Math.min(600, Number(r.value) || 10));
  const o = $('#openTarget'); if (o) S.openTarget = o.value.trim();
  const m = $('#minsIn'); if (m) S.mins = Math.max(1, Number(m.value) || 1);
  const a = $('#atIn'); if (a) S.at = a.value;
}
async function go() {
  readTaskInputs();
  const ids = Object.keys(S.picks).filter((k) => S.picks[k]);
  const actions = ids.map((id) => {
    if (id.startsWith('ak:')) { const k = (S.keys || []).find((x) => 'ak:' + x.id === id); return { kind: 'autokey', id: id.slice(3), label: k ? k.title : '' }; }
    if (id === 'rec') return { kind: 'rec', secs: S.recSecs };
    if (id === 'open') return { kind: 'open', target: S.openTarget };
    return { kind: id };
  });
  if (actions.some((a) => a.kind === 'open' && !a.target)) { toast('Write what to open', true); return; }
  const body = { actions };
  if (S.when === 'in') body.minutes = S.mins;
  if (S.when === 'at') {
    if (!/^\d{2}:\d{2}$/.test(S.at)) { toast('Pick a time', true); return; }
    const [h, m] = S.at.split(':').map(Number);
    const d = new Date(); d.setHours(h, m, 0, 0);
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    body.at = d.getTime();
  }
  const power = actions.find((a) => ['shutdown', 'restart', 'sleep'].includes(a.kind));
  if (power && S.when === 'now' && !(await ask(`${actionLabel(power)} now?`, 'You will lose the connection to your PC until it is back on.', 'Yes, do it'))) return;
  try {
    await api('tasks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    toast(S.when === 'now' ? 'Sent to your PC' : 'Scheduled ✓');
    S.picks = {};
    render();
    setTimeout(loadTasks, 400); setTimeout(loadTasks, 2500);
  } catch (e) { toast(e.message, true); }
}

// ---------- PC (more) ----------
function moreView() {
  const others = store.pcs.map((p, i) => i === store.cur ? '' : `<button class="item" data-act="switch" data-i="${i}"><span class="ic">💻</span><span class="tx"><b>${esc(p.name)}</b><span>Switch to this PC</span></span></button>`).join('');
  const i = S.info;
  return `<div class="card"><b>💻 ${esc(pc().name)}</b><div class="muted small">${i ? `Windows user ${esc(i.user)} · AutoKeys ${esc(i.version)}` : esc(S.error || 'Not connected')}</div></div>
    ${S.conn === 'online' ? `<h2>Quick actions</h2>
    <div class="tools">
      <button class="btn" data-act="quick" data-v="lock"><i>🔒</i>Lock</button>
      <button class="btn" data-act="quick" data-v="sleep"><i>😴</i>Sleep</button>
      <button class="btn" data-act="quick" data-v="shutdown"><i>⏻</i>Shut down</button>
    </div>` : ''}
    ${others ? `<h2>Other PCs</h2><div class="list">${others}</div>` : ''}
    <h2>This phone</h2>
    <div class="list">
      <button class="item" data-act="addPc"><span class="ic">➕</span><span class="tx"><b>Connect another PC</b></span></button>
      <button class="item" data-act="forget"><span class="ic">🗑️</span><span class="tx"><b>Forget ${esc(pc().name)}</b><span>This phone stops using it</span></span></button>
    </div>
    ${installHint()}
    <p class="muted small" style="margin-top:18px">Files you send from the phone go to the open folder, or to Downloads\\From phone. Screenshots and recordings are kept in Pictures\\AutoKeys Phone on the PC.</p>`;
}

// ---------- sheet / confirm ----------
function sheet(html) { $('#sheetCard').innerHTML = html; $('#sheet').classList.remove('hidden'); }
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
  if (S.tab === 'tasks') { if (S.keys == null) loadKeys(); loadTasks(); taskTimer = setInterval(() => { if (!document.hidden) loadTasks(); }, 4000); }
}
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) { if (e.target.id === 'sheet') closeSheet(); return; }
  const v = el.dataset.v;
  switch (el.dataset.act) {
    case 'tab': if (S.tab === 'tasks') readTaskInputs(); if (v !== 'live') stopLive(); S.tab = v; render(); onTab(); break;
    case 'refresh': stopLive(); S.items = []; S.keys = null; await connect(); break;
    case 'claim': claim(); break;
    case 'install': if (installEvt) { installEvt.prompt(); installEvt = null; } break;
    case 'open': openPath(el.dataset.p); break;
    case 'clearSearch': S.search = ''; openPath(S.path); break;
    case 'item': { const it = S.items[Number(el.dataset.i)]; if (it.dir) openPath(it.path); else fileSheet(it); break; }
    case 'share': closeSheet(); share(el.dataset.p, el.dataset.n); break;
    case 'closeSheet': closeSheet(); break;
    case 'upload': $('#upFile').click(); break;
    case 'full': $('#live').classList.toggle('full'); break;
    case 'zoom': $('#live').classList.toggle('zoom'); break;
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
    case 'pick': break;
    case 'when': readTaskInputs(); S.when = v; render(); break;
    case 'mins': S.mins = Number(v); render(); break;
    case 'go': go(); break;
    case 'cancel': try { await api('tasks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cancel: el.dataset.id }) }); loadTasks(); } catch (err) { toast(err.message, true); } break;
    case 'quick': {
      const t = { lock: 'Lock the PC?', sleep: 'Put the PC to sleep?', shutdown: 'Shut down the PC?' }[v];
      if (v !== 'lock' && !(await ask(t, 'You will lose the connection to your PC until it is back on.', 'Yes'))) return;
      try { await api('run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: v }) }); toast('Done'); } catch (err) { toast(err.message, true); }
      break;
    }
    case 'switch': stopLive(); store.cur = Number(el.dataset.i); saveStore(); resetPc(); connect(); break;
    case 'addPc': store.cur = store.pcs.length; render(); break;
    case 'forget':
      if (!(await ask('Forget ' + pc().name + '?', 'This phone stops using this PC. You can connect it again with a new code.', 'Forget'))) return;
      stopLive(); store.pcs.splice(store.cur, 1); store.cur = 0; saveStore(); resetPc();
      if (pc()) connect(); else render();
      break;
    default: break;
  }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset && e.target.dataset.act === 'pick') {
    readTaskInputs();
    S.picks[e.target.dataset.id] = e.target.checked;
    render();
  }
  if (e.target.id === 'upFile' && e.target.files.length) upload(e.target.files);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'q') { const q = e.target.value.trim(); if (q) find(q); else { S.search = ''; openPath(S.path); } e.target.blur(); }
  if (e.target.id === 'pairCode') claim();
});
document.addEventListener('visibilitychange', () => {
  if (!pc()) return;
  if (document.hidden) stopLive();
  else if (S.conn === 'online' && S.tab === 'live') render();
  else if (S.conn === 'offline') connect();
});

function resetPc() { S.info = null; S.items = []; S.path = ''; S.keys = null; S.tasks = []; S.search = ''; S.tab = 'files'; S.conn = 'connecting'; }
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
  start();
}());
