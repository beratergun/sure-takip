// Sayfayı telefonda saklar; ikinci açılıştan sonra internet gerekmez. SURUM ve DOSYALAR hazirla.py ile yazılır.
const SURUM = "st-58149712ff15", DOSYALAR = ["./", "cekirdek.js", "goruntu.js", "ikon/128.png", "ikon/180.png", "index.html", "lib/pdf.min.mjs", "lib/pdf.worker.min.mjs", "lib/tesseract.esm.min.js", "lib/tur.traineddata.gz", "lib/worker.min.js", "luna.js", "luna/0.webp", "luna/1.webp", "luna/11.webp", "luna/12.webp", "luna/14.webp", "luna/15.webp", "luna/16.webp", "luna/18.webp", "luna/24.webp", "luna/25.webp", "luna/27.webp", "luna/28.webp", "luna/3.webp", "luna/8.webp", "luna/yuz.webp", "ok.svg", "oku.js", "okuyucu.js", "sim.webp", "stil.css", "takvim.js", "uygulama.js", "yazi/latin-ext.woff2", "yazi/latin.woff2", "yazi/pacifico-latin-ext.woff2", "yazi/pacifico-latin.woff2", "yildiz.svg"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(SURUM).then((c) => c.addAll(DOSYALAR.map((d) => new Request(d, { cache: "reload" })))).then(() => self.skipWaiting())));
// Bu iki sürümün sayfası kendini yenilemeyi bilmiyor, onu buradan yeniletiyoruz.
const YENILEMEYEN = ["st-0749a6c1c4e6", "st-0fd565e8ed53"];
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const eski = (await caches.keys()).filter((k) => k !== SURUM);
  await Promise.all(eski.map((k) => caches.delete(k)));
  await self.clients.claim();
  if (eski.some((k) => YENILEMEYEN.includes(k))) for (const p of await self.clients.matchAll({ type: "window" })) p.navigate(p.url).catch(() => {});
})()));
self.addEventListener("fetch", (e) => {
  if (e.request.method === "GET" && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? fetch(e.request).then((y) => { if (y.ok && e.request.url.includes("/lib/cekirdek/")) { const k = y.clone(); e.waitUntil(caches.open(SURUM).then((c) => c.put(e.request, k))); } return y; })));
});
