// Downloads the whole game before it starts, then hands over to main.js.
// The file list is worked out from the sources, so a new module, picture, texture or voice line needs no edit here.
// sw.js keeps a copy of everything fetched, so the next visit is quick and works offline.
const $ = (id) => document.getElementById(id);
const root = new URL('../', import.meta.url);
const local = (path) => new URL(path, root).href;
const bn = (n) => n.toLocaleString('bn-BD');

const maps = JSON.parse(document.querySelector('script[type="importmap"]')?.textContent || '{}').imports || {};
function resolve(spec, from) {
  for (const [key, to] of Object.entries(maps)) {
    if (spec === key) return to;
    if (key.endsWith('/') && spec.startsWith(key)) return to + spec.slice(key.length);
  }
  return /^(\.|\/|https?:)/.test(spec) ? new URL(spec, from).href : null;
}

async function get(url, type = 'arrayBuffer') {
  const res = await fetch(url, { signal: AbortSignal.timeout?.(60000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res[type]();
}

async function pool(items, task, size = 6) {
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) await task(items[next++]);
  }));
}

function progress(ratio, text) {
  const pct = Math.round(ratio * 100);
  $('boot-fill').style.width = pct + '%';
  $('boot-bar').setAttribute('aria-valuenow', pct);
  $('boot-text').textContent = text || `${bn(pct)}%`;
}

async function cacheReady() {
  const sw = navigator.serviceWorker;
  if (!sw) return;                                     // plain http or a locked-down browser: just download
  try {
    await sw.register(local('sw.js'));
    if (sw.controller) return;
    await Promise.race([
      new Promise((ok) => sw.addEventListener('controllerchange', ok, { once: true })),
      new Promise((ok) => setTimeout(ok, 4000)),
    ]);
  } catch { /* play without the offline copy */ }
}

// every module the game imports, plus the text of each (to find the assets they name)
async function loadCode() {
  const seen = new Set();
  const sources = [];
  let queue = [local('js/main.js')];
  const spec = /(?:^|\n)\s*(?:import|export)\s+(?:[^'"`;]*?\sfrom\s*)?['"]([^'"\n]+)['"]/g;
  while (queue.length) {
    const batch = queue.filter((u) => !seen.has(u));
    batch.forEach((u) => seen.add(u));
    queue = [];
    await pool(batch, async (url) => {
      const text = await get(url, 'text');
      if (url.startsWith(root.href)) sources.push(text);
      for (const [, name] of text.matchAll(spec)) {
        const next = resolve(name, url);
        if (next) queue.push(next);
      }
    });
    progress(Math.min(0.2, seen.size / 150));
  }
  return sources;
}

async function assetList(sources) {
  const [page, style] = await Promise.all([get(local('./'), 'text'), get(local('style.css'), 'text')]);
  const all = [page, style, ...sources].join('\n');
  const files = new Set([local('js/boot.js')]);
  for (const [path] of all.matchAll(/assets\/[\w\-./]+\.(?:png|jpe?g|webp|svg|mp3|ogg|json)/g)) {
    if (!path.startsWith('assets/voice/')) files.add(local(path));
  }

  // recorded voice lines
  if (!/const VOICE = false/.test(all)) try {
    files.add(local('assets/voice/manifest.json'));
    for (const id of await get(local('assets/voice/manifest.json'), 'json')) files.add(local(`assets/voice/${id}.mp3`));
  } catch { /* the game is silent without them */ }

  // photographed rock and ground (Poly Haven), named in the calls to photoRock / photoGround
  const photos = new Set();
  for (const [, name] of all.matchAll(/(?<!function )photo(?:Rock|Ground|Tex)\([^'"\n)]*'(\w+)'/g)) photos.add(name);
  for (const name of photos) {
    for (const kind of ['diff', 'nor_gl']) {
      if (name === 'mossy_rock' && kind === 'nor_gl') continue;      // moss only lends its colour
      files.add(`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${name}/${name}_${kind}_1k.jpg`);
    }
  }

  // fonts: only the Bengali and Latin parts
  const sheet = document.querySelector('link[href^="https://fonts.googleapis.com/css"]')?.href;
  if (sheet) {
    try {
      const css = await get(sheet, 'text');
      for (const [, subset, rule] of css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*{([^}]*)}/g)) {
        const url = /url\((https:[^)]+)\)/.exec(rule)?.[1];
        if (url && (subset === 'bengali' || subset === 'latin')) files.add(url);
      }
    } catch { /* system fonts will do */ }
  }
  return [...files];
}

async function download() {
  progress(0);
  await cacheReady();
  const files = await assetList(await loadCode());
  let done = 0, missed = 0;
  await pool(files, async (url) => {
    try { await get(url); } catch { missed++; }        // a missing picture or sound never blocks the game
    progress(0.2 + 0.8 * (++done / files.length), `${bn(Math.round(20 + 80 * done / files.length))}% · ${bn(done)}/${bn(files.length)}`);
  });
  return missed;
}

async function begin() {
  await import('./main.js');
  $('boot').remove();
}

function ready(label, note, action) {
  const button = $('boot-start');
  $('boot-text').textContent = note;
  button.textContent = label;
  button.hidden = false;
  button.onclick = () => { button.disabled = true; action(); };
  button.focus();
}

if (new URLSearchParams(location.search).get('fast') === '1') begin();      // testing shortcut
else {
  download().then(
    (missed) => ready('খেলা শুরু ▸', missed ? `${bn(missed)}টি ফাইল আসেনি, তবু খেলা যাবে` : 'সব নেমে গেছে', begin),
    (err) => { console.error(err); ready('আবার চেষ্টা করো', 'নামানো গেল না। ইন্টারনেট সংযোগ দেখো।', () => location.reload()); },
  );
}
