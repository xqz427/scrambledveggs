/* Scrambled Veggs Mobil – Service Worker: offline lesbar, Teilen-Ziel */
const CACHE = "svm-0.0.2-M0";
const DATEIEN = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("svm-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

function idb() {
  return new Promise((ok, err) => { const r = indexedDB.open("svm", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => err(r.error); });
}
async function idbSet(k, v) {
  const d = await idb();
  return new Promise((ok, err) => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = ok; t.onerror = () => err(t.error); });
}

async function teilen(req) {
  const ziel = new URL("./?geteilt=1", self.registration.scope).href;
  try {
    const fd = await req.formData();
    const bilder = fd.getAll("bilder").filter(f => f && typeof f === "object" && f.size > 0).slice(0, 6)
      .map(f => ({ name: f.name || "bild", typ: f.type || "image/jpeg", blob: f }));
    await idbSet("geteilt", { title: String(fd.get("title") || ""), text: String(fd.get("text") || ""), url: String(fd.get("url") || ""), bilder, zeit: Date.now() });
  } catch (e) { /* trotzdem öffnen */ }
  return Response.redirect(ziel, 303);
}

self.addEventListener("fetch", e => {
  const req = e.request, u = new URL(req.url);
  if (u.origin !== location.origin) return;                       // Sync-Dienst nie zwischenspeichern
  if (req.method === "POST" && u.pathname.endsWith("/teilen")) { e.respondWith(teilen(req)); return; }
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {                                  // Seite: erst Netz, sonst Kopie
    e.respondWith(fetch(req).then(r => { const k = r.clone(); caches.open(CACHE).then(c => c.put("./index.html", k)); return r; })
      .catch(() => caches.match("./index.html").then(r => r || caches.match("./"))));
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req)));
});
