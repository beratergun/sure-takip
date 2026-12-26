// Sayfayı telefonda saklar. TEMEL küçüktür ve birlikte değişir; AGIR (okuma motoru, fotoğraflar) sonradan, tek tek saklanır.
// SURUM, AGIR_AD ve listeler hazirla.py ile yazılır.
const SURUM = "st-3dc991f623d0", AGIR_AD = "agir-bcb8747e6eaf", TEMEL = ["./", "cekirdek.js", "goruntu.js", "ikon/128.png", "ikon/180.png", "index.html", "luna.js", "luna/yuz.webp", "ok.svg", "oku.js", "okuyucu.js", "sim.webp", "stil.css", "takvim.js", "uygulama.js", "yazi/latin-ext.woff2", "yazi/latin.woff2", "yazi/pacifico-latin-ext.woff2", "yazi/pacifico-latin.woff2", "yildiz.svg"], AGIR = ["lib/pdf.min.mjs", "lib/pdf.worker.min.mjs", "lib/tesseract.esm.min.js", "lib/tur.traineddata.gz", "lib/worker.min.js", "luna/0.webp", "luna/1.webp", "luna/11.webp", "luna/12.webp", "luna/14.webp", "luna/15.webp", "luna/16.webp", "luna/18.webp", "luna/24.webp", "luna/25.webp", "luna/27.webp", "luna/28.webp", "luna/3.webp", "luna/8.webp"];
const YENILEMEYEN = ["st-0749a6c1c4e6", "st-0fd565e8ed53"];
const adres = (d) => new URL(d, self.registration.scope).href;
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(SURUM);
  await c.addAll(TEMEL.map((d) => new Request(d, { cache: "reload" })));
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const eski = (await caches.keys()).filter((k) => k !== SURUM && k !== AGIR_AD);
  await Promise.all(eski.map((k) => caches.delete(k)));
  await self.clients.claim();
  // İlk iki sürümün sayfası kendini yenilemeyi bilmiyor.
  if (eski.some((k) => YENILEMEYEN.includes(k))) for (const p of await self.clients.matchAll({ type: "window" })) p.navigate(p.url).catch(() => {});
})()));
self.addEventListener("message", (e) => {
  if (e.data !== "agirlari sakla") return;
  e.waitUntil((async () => {
    const c = await caches.open(AGIR_AD);
    for (const d of AGIR) if (!(await c.match(adres(d)))) await c.add(d).catch(() => {});
  })());
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const temel = await (await caches.open(SURUM)).match(e.request, { ignoreSearch: true });
    if (temel) return temel;
    const agir = await caches.open(AGIR_AD), var_ = await agir.match(e.request, { ignoreSearch: true });
    if (var_) return var_;
    const y = await fetch(e.request);
    if (y.ok && (AGIR.some((d) => adres(d) === u.href) || u.pathname.includes("/lib/cekirdek/"))) e.waitUntil(agir.put(e.request, y.clone()));
    return y;
  })());
});
