// Sayfayı telefonda saklar; ikinci açılıştan sonra internet gerekmez. SURUM ve DOSYALAR hazirla.py ile yazılır.
const SURUM = "st-0749a6c1c4e6", DOSYALAR = ["./", "cekirdek.js", "goruntu.js", "ikon/128.png", "ikon/180.png", "index.html", "lib/pdf.min.mjs", "lib/pdf.worker.min.mjs", "lib/tesseract.esm.min.js", "lib/tur.traineddata.gz", "lib/worker.min.js", "oku.js", "okuyucu.js", "stil.css", "takvim.js", "uygulama.js"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(SURUM).then((c) => c.addAll(DOSYALAR.map((d) => new Request(d, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k !== SURUM).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method === "GET" && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? fetch(e.request).then((y) => { if (y.ok && e.request.url.includes("/lib/cekirdek/")) { const k = y.clone(); e.waitUntil(caches.open(SURUM).then((c) => c.put(e.request, k))); } return y; })));
});
