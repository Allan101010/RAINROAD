// Para instalar el juego y jugarlo sin internet. Con señal siempre se usa lo más nuevo de la red;
// sin señal, o si tarda mucho, se usa la copia guardada. Solo toca sus propias copias.
const GUARDA = 'mirador-v1', LISTA = new URL('archivos.json', self.registration.scope).href;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(k => k.startsWith('mirador-') && k !== GUARDA).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) { e.respondWith(caches.open(GUARDA).then(async c => await c.match(q.url) || fetch(q).then(r => { if (r.ok || r.type === 'opaque') c.put(q.url, r.clone()); return r; }))); return; }
  if (u.origin !== location.origin || !u.href.startsWith(self.registration.scope) || u.href.startsWith(LISTA)) return;
  const clave = u.origin + u.pathname.replace(/\/index\.html$/, '/');
  e.respondWith((async () => {
    const c = await caches.open(GUARDA), hay = await c.match(clave);
    const red = fetch(q.mode === 'navigate' ? q.url : q, { cache: 'no-cache' }).then(r => { if (r.ok && r.status === 200) e.waitUntil(c.put(clave, r.clone()).catch(() => {})); return r; });
    if (!hay) return red; red.catch(() => {});
    return Promise.race([red.then(r => r.ok ? r : hay).catch(() => hay), new Promise(s => setTimeout(s, 8000, hay))]);
  })());
});
// guarda todo el juego: baja solo lo que falta o lo que cambió
let va = null; const baja = async () => {
  const c = await caches.open(GUARDA), L = await (await fetch(LISTA, { cache: 'no-store' })).json(), v = await c.match(LISTA), A = v ? await v.json() : {}, P = Object.keys(L), dir = f => new URL(f, self.registration.scope).href, T = P.length; let n = 0, mal = 0; const H = {};
  const avisa = async () => { for (const w of await self.clients.matchAll()) w.postMessage({ n, T, mal }); };
  await Promise.all([0, 1, 2, 3].map(async () => { for (let f; (f = P.shift()) !== undefined;) { try { if (A[f] !== L[f] || !await c.match(dir(f))) { const r = await fetch(dir(f), { cache: 'no-cache' }); if (!r.ok) throw 0; await c.put(dir(f), r); } H[f] = L[f]; n++; } catch { mal++; } if (n % 8 === 0) avisa(); } }));
  await c.put(LISTA, new Response(JSON.stringify(H), { headers: { 'content-type': 'application/json' } })); await avisa();
};
self.addEventListener('message', e => { if (e.data === 'guarda') e.waitUntil(va ||= baja().catch(() => {}).finally(() => { va = null; })); });
