const CACHE = "viagem-recife-v27";
const FILES = ["./", "./index.html", "./auth.js", "./app.js", "./manifest.json", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./fonts/inter-normal.woff2", "./fonts/instrument-serif-normal.woff2", "./fonts/instrument-serif-italic.woff2",
  "./fotos/recife-hero.jpg", "./fotos/carneiros-hero.jpg", "./fotos/recife-noite.jpg", "./fotos/marco-zero.jpg", "./fotos/porto-de-galinhas.jpg", "./fotos/piscinas-galinhas.jpg",
  "./fotos/carneiros.jpg", "./fotos/gales-maragogi.jpg", "./fotos/antunes.jpg", "./fotos/boa-viagem.jpg", "./fotos/dananfer.svg"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
// rede primeiro (pega atualizações); sem internet, usa o que está guardado
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return; // Firebase etc. vão direto à rede
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
