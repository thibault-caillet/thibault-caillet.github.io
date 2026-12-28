// Service worker: keeps a copy of the page on the phone, so that it opens without network. It only deals with /piano/.
// The copy is always used first. Then, if there is network, app.js asks for a check: when a file has changed on the
// site, a whole new copy is made, for the next time. A copy is never half old, half new.
'use strict';

// Every file the page uses. A new file must be added here.
const FILES = ['./', 'style.css', 'glyphs.js', 'music.js', 'score.js', 'sound.js', 'app.js', 'sounds.js', 'icon.png',
  'bravura-OFL.txt', '../theme/lora.woff2'];
const PREFIX = 'piano-';                                     // copies: piano-1, piano-2...

const number = (name) => Number(name.slice(PREFIX.length));

// Oldest first. The oldest is always complete, since it is deleted only when a newer one is finished.
async function copies() {
  return (await caches.keys()).filter((k) => k.startsWith(PREFIX)).sort((a, b) => number(a) - number(b));
}

async function find(file) {
  const [name] = await copies();
  return name && (await caches.open(name)).match(file, { ignoreSearch: true, ignoreVary: true });
}

async function refresh() {
  const files = (await Promise.all(FILES.map(async (file) => {
    const response = await fetch(file, { cache: 'no-cache' });                     // little traffic when nothing changed
    if (!response.ok && file.startsWith('../')) return null;                      // font of the site gone: not vital
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    return { file, type: response.headers.get('Content-Type'), data: await response.arrayBuffer() };
  }))).filter(Boolean);
  const names = await copies();
  let kept = names[0];
  if (!kept || !(await Promise.all(files.map(unchanged))).every(Boolean)) {
    kept = PREFIX + (names.length ? number(names[names.length - 1]) + 1 : 1);
    const copy = await caches.open(kept);
    for (const { file, type, data } of files) await copy.put(file, new Response(data, { headers: { 'Content-Type': type } }));
  }
  for (const name of names) if (name !== kept) await caches.delete(name);
}

async function unchanged({ file, data }) {
  const old = await find(file);
  if (!old) return false;
  const a = new Uint8Array(await old.arrayBuffer()), b = new Uint8Array(data);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

self.addEventListener('install', (e) => e.waitUntil(refresh().then(() => self.skipWaiting())));

self.addEventListener('message', (e) => {
  if (e.data === 'refresh') e.waitUntil(refresh().catch(() => { /* no network: the copy stays as it is */ }));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const file = url.pathname.endsWith('/index.html') ? './' : e.request;
  e.respondWith(find(file).catch(() => null).then((copy) => copy || fetch(e.request)));
});
