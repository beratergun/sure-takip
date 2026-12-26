// Luna: karşılama, dokununca oynayan avatar, albüm. Süre hesabından bağımsızdır; bozulsa da sayfa çalışır.
const $ = (id) => document.getElementById(id);
const SOZLER = [
  "Canım ablam, bugün de harikasın.", "Mır mır mır… Bu, seni seviyorum demek.", "Dünyanın en güzel avukatı benim ablam.",
  "Gereği düşünüldü: Ablam çok tatlı.", "Ara karar: Ablama bir bardak çay verilmesine.", "İtirazım var! Bugün yeterince sevilmedim.",
  "Sen yaparsın ablam, hep yaptın.", "Yorulduysan gel, biraz beni sev.", "Cübben sana çok yakışıyor.",
  "Bugün kendine de bir mola ver.", "Kardeşin bu sayfayı seni çok sevdiği için yaptı.", "Savunma güçlü, ablam daha güçlü.",
  "Bir gülümse bakayım. İşte böyle.", "Tanık olarak dinlendim: Ablam bir tane.",
];
const ALBUM = [
  [11, "Bana mı baktın ablam?"], [24, "Yüksek mahkeme burası."], [16, "Bugün işi ben devraldım."], [15, "Bu benim duruşma yüzüm."],
  [3, "Delilleri inceledim, beğenmedim."], [27, "Göbek sevme saati geldi."], [0, "Poz verdim, hadi çek."], [8, "Beş dakika daha…"],
  [28, "Ufukta mama görünüyor mu?"], [14, "Mır mır mır."], [12, "Mesai bitti."], [25, "Utandım ama."], [1, "Müzakereye çekildim."], [18, "Kararımı bekleyin."],
];
const BEKLERKEN = ["Luna kâğıdı inceliyor…", "Gözlüğünü taktı, okuyor…", "Satır satır bakıyor…", "Patisiyle işaretliyor…"];
const HAREKET = ["zipla", "salla", "selam"];
const az = matchMedia("(prefers-reduced-motion: reduce)");
const YILDIZ = "M12 1c1.600 8.200 2.800 9.400 11 11-8.200 1.600-9.400 2.800-11 11-1.600-8.200-2.800-9.400-11-11 8.200-1.600 9.400-2.800 11-11z";
const KALP = "M12 21s-7.5-4.7-9.6-9.2C.8 8.300 2.700 4.500 6.300 4.500c2.300 0 4 1.300 5.700 3.500 1.700-2.200 3.400-3.500 5.700-3.500 3.600 0 5.500 3.800 3.900 7.300C19.500 16.300 12 21 12 21z";

function karistir(l) {
  const y = [...l];
  for (let i = y.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [y[i], y[j]] = [y[j], y[i]]; }
  return y;
}
// Hepsi bir kez görünmeden aynısı gelmez.
function sirayla(l) { let kalan = []; return () => (kalan.length ? kalan : (kalan = karistir(l))).pop(); }
const sozSec = sirayla(SOZLER), hareketSec = sirayla(HAREKET);

function kalpler(x, y, n) {
  if (az.matches) return;
  for (let i = 0; i < n; i++) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(s.namespaceURI, "path");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "kalp"); p.setAttribute("d", i % 3 === 2 ? YILDIZ : KALP); s.append(p);
    const v = { left: `${x}px`, top: `${y}px`, "--x": `${(Math.random() - 0.5) * 240}px`, "--y": `${-90 - Math.random() * 170}px`, "--b": 0.6 + Math.random() * 0.9, "--d": `${(Math.random() - 0.5) * 70}deg`, "animation-delay": `${i * 35}ms` };
    for (const [k, d] of Object.entries(v)) s.style.setProperty(k, d);
    s.addEventListener("animationend", () => s.remove());
    document.body.append(s);
  }
}
function soyle(metin) {
  const b = $("balon"); b.textContent = metin;
  b.classList.remove("yeni"); void b.offsetWidth; b.classList.add("yeni");
}

const luna = $("luna");
let bitis;
luna.addEventListener("click", () => {
  const r = luna.getBoundingClientRect();
  luna.classList.remove(...HAREKET); void luna.offsetWidth;
  luna.classList.add("mutlu", hareketSec());
  clearTimeout(bitis); bitis = setTimeout(() => luna.classList.remove("mutlu", ...HAREKET), 1700);
  soyle(sozSec()); kalpler(r.left + r.width / 2, r.top + r.height * 0.4, 14);
});

const saat = new Date().getHours();
$("selam").textContent = `${saat < 5 ? "İyi geceler" : saat < 12 ? "Günaydın" : saat < 18 ? "İyi günler" : saat < 22 ? "İyi akşamlar" : "İyi geceler"} canım ablam`;

$("album").append(...ALBUM.map(([no, soz]) => {
  const li = document.createElement("li"), d = document.createElement("button"), im = new Image(320, 320), y = document.createElement("span");
  im.loading = "lazy"; im.decoding = "async"; im.src = `luna/${no}.webp`; im.alt = ""; y.textContent = soz; d.append(im, y); li.append(d);
  d.addEventListener("click", () => {
    $("pozResim").src = im.src; $("pozSoz").textContent = soz; $("poz").showModal();
    kalpler(innerWidth / 2, innerHeight * 0.6, 7);
  });
  return li;
}));
$("poz").addEventListener("click", () => $("poz").close());

// Okuma sürerken sırayla fotoğraf gösterir.
let sayac;
function bekletici(acik) {
  clearInterval(sayac);
  if (!acik) return;
  const foto = sirayla(ALBUM.map(([n]) => n)), soz = sirayla(BEKLERKEN);
  const degis = () => { $("bekleResim").src = `luna/${foto()}.webp`; $("bekleSoz").textContent = soz(); };
  degis(); sayac = setInterval(degis, 3500);
}
document.addEventListener("ekran", (e) => bekletici(e.detail === "okunuyor"));
document.addEventListener("tamamlandi", () => { soyle("Aferin ablam, bu da takvimde!"); luna.classList.add("mutlu", "zipla"); clearTimeout(bitis); bitis = setTimeout(() => luna.classList.remove("mutlu", ...HAREKET), 1900); kalpler(innerWidth / 2, innerHeight * 0.45, 22); });
