import { bugun, cozumle, gunEkle, hatirlatmalar, sonGun, tarihYaz, uyarilar } from "./cekirdek.js";
import { ics, kayitlar } from "./takvim.js";
import { belgeleriOku, pdfMi, zipMi } from "./okuyucu.js";
import { eksikler, fotoOku } from "./oku.js";
import { temizle } from "./goruntu.js";

const $ = (id) => document.getElementById(id);
const EKRANLAR = ["basla", "okunuyor", "form", "takvim"];
let belge, sira, onaylanan = [], son = null, resimAdresleri = [], icsAdres = "", icsDosya, denemeMi = false, isNo = 0;

function ekran(ad) {
  for (const e of EKRANLAR) $(e).hidden = e !== ad;
  scrollTo(0, 0);
  if (ad === "basla") bekleyenGoster();
  document.dispatchEvent(new CustomEvent("ekran", { detail: ad }));
}

// ---------- takvime eklendiği onaylanmamış süreler ----------
const bekleyenOku = () => { try { return JSON.parse(localStorage.getItem("bekleyen")) ?? []; } catch { return []; } };
function bekleyenYaz(l) { try { l.length ? localStorage.setItem("bekleyen", JSON.stringify(l)) : localStorage.removeItem("bekleyen"); } catch { /* gizli sekme */ } }
// Sayfa belge kontrol edilirken kapanırsa (telefon belleği, yanlış dokunuş) açılışta söylenir.
function yarimYaz(var_) { try { var_ ? localStorage.setItem("yarim", "1") : localStorage.removeItem("yarim"); } catch { /* gizli sekme */ } }
let oncekiBekleyen = [];
function bekleyenGoster() {
  try { $("yarim").hidden = !localStorage.getItem("yarim"); } catch { /* gizli sekme */ }
  const l = bekleyenOku().filter((s) => s.son >= bugun());
  $("bekleyen").hidden = !l.length;
  $("bekleyenMetin").textContent = l.map((s) => `${tarihYaz(s.son)}: ${s.isAdi}`).join("\n");
}

// ---------- fotoğraf okuma ----------
let isci;
function isciAc() {
  isci ??= (async () => {
    const { default: T } = await import("./lib/tesseract.esm.min.js");
    const yol = (y) => new URL(y, import.meta.url).href;
    const w = await T.createWorker("tur", 1, {
      workerPath: yol("lib/worker.min.js"), corePath: yol("lib/cekirdek"), langPath: yol("lib"), workerBlobURL: false, cacheMethod: "none", gzip: true,
      logger: (m) => { if (m.status === "recognizing text") $("ilerleme").value = m.progress; else $("ilerleme").removeAttribute("value"); },
    });
    await w.setParameters({ tessedit_pageseg_mode: "3", user_defined_dpi: "300" });
    return w;
  })();
  isci.catch(() => { isci = null; });
  return isci;
}
// Okuma motoru belleği geri vermez; iPhone sayfayı kapatmasın diye her belgeden sonra bırakılır.
function isciBirak() { const i = isci; isci = null; i?.then((w) => w.terminate()).catch(() => {}); }
async function resimOku(dosya, durum) {
  const adres = URL.createObjectURL(dosya), im = new Image();
  im.src = adres;
  try { await im.decode(); } catch { URL.revokeObjectURL(adres); throw new Error("resim"); }
  const w = await isciAc(), t = document.createElement("canvas"), c = t.getContext("2d", { willReadFrequently: true });
  const hazirla = (uzun, aci) => {
    const o = Math.min(1.6, uzun / Math.max(im.naturalWidth, im.naturalHeight)), g = Math.round(im.naturalWidth * o), y = Math.round(im.naturalHeight * o), yan = aci % 180 !== 0;
    t.width = yan ? y : g; t.height = yan ? g : y;
    c.imageSmoothingQuality = "high"; c.translate(t.width / 2, t.height / 2); c.rotate((aci * Math.PI) / 180); c.drawImage(im, -g / 2, -y / 2, g, y); c.resetTransform();
    const d = c.getImageData(0, 0, t.width, t.height);
    temizle(d.data, t.width, t.height); c.putImageData(d, 0, 0);
    return t;
  };
  const r = await fotoOku(hazirla, async (g) => ({ ...(await w.recognize(g, { rotateAuto: true }, { text: true, blocks: true })).data, en: g.width }), durum);
  // Ekranda küçük kopya gösterilir, telefonun büyük fotoğrafı bellekte tutulmaz.
  const o = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight));
  t.width = Math.round(im.naturalWidth * o); t.height = Math.round(im.naturalHeight * o); c.drawImage(im, 0, 0, t.width, t.height);
  const kopya = await new Promise((k) => t.toBlob(k, "image/jpeg", 0.8));
  t.width = t.height = 0; im.src = ""; URL.revokeObjectURL(adres);
  if (kopya) resimAdresleri.push(URL.createObjectURL(kopya));
  return r;
}

async function dosyalarGeldi(liste) {
  if (!liste.length) return;
  const no = ++isNo;
  temizlik(); yarimYaz(true); ekran("okunuyor"); $("ilerleme").removeAttribute("value");
  const metinler = [], supheli = [], okunamayan = [], belgeler = [];
  let kesik = false;
  for (const [i, f] of liste.entries()) {
    const on = liste.length > 1 ? `${i + 1}/${liste.length}. sayfa okunuyor…` : "Okunuyor…";
    $("durum").textContent = on;
    const ad = liste.length > 1 ? `${i + 1}. dosya` : "Bu dosya";
    try {
      const b = new Uint8Array(await f.arrayBuffer());
      if (pdfMi(b) || zipMi(b)) {
        const l = await belgeleriOku(b, f.name);
        if (!l.length) okunamayan.push(`${ad}: içinde okunabilen belge yok.`);
        for (const x of l) {
          const c = x.hata ? null : cozumle(x.metin);
          if (!c?.metinVar) okunamayan.push(`${x.ad}: ${x.hata ?? "taranmış, yazısı yok. Ekran görüntüsünü seçip dene."}`);
          else { belgeler.push(c); if (x.eksik) okunamayan.push(`${x.ad}: ${x.eksik}`); }
        }
      } else {
        const r = await resimOku(f, (d) => { $("durum").textContent = d; });
        if (r.okundu) { metinler.push(r.metin); supheli.push(...r.supheli); kesik ||= r.kesik; } else okunamayan.push(`${ad} okunamadı. Daha yakından, aydınlıkta ve net çek.`);
      }
    } catch (e) {
      if (e.message !== "resim") console.error(e);
      okunamayan.push(e.message === "resim" ? `${ad} açılamadı.` : `${ad} okunurken hata oldu. İnterneti kontrol edip yeniden dene.`);
    }
    if (no !== isNo) return;
  }
  isciBirak();
  // Birlikte seçilen fotoğraflar aynı belgenin sayfalarıdır: mahkeme ilk sayfada, süre son sayfada olabilir.
  if (metinler.length) { belgeler.push(cozumle(metinler.join("\n"))); okunamayan.push(...eksikler(metinler.join("\n"), kesik)); }
  formAc({ sureler: belgeler.flatMap((b) => b.sureler.map((s) => ({ ...s, dosya: b.dosya, celse: b.celse }))), supheli, okunamayan, okunan: belgeler.length });
}

// ---------- kontrol ----------
function formAc(b) {
  belge = b; sira = 0; onaylanan = []; oncekiBekleyen = bekleyenOku(); yarimYaz(b.sureler.length > 0 || !b.okunan);
  const u = [...b.okunamayan, ...b.supheli.map((s) => `"${s}"`)];
  $("supheli").hidden = !u.length;
  $("supheliBaslik").textContent = b.okunamayan.length ? "Eksik ya da okunamayan yer var. Süreyi kâğıttan kendin kontrol et." : "Şu satırları net okuyamadım, kâğıttan bak:";
  $("supheliListe").replaceChildren(...u.map((x) => { const li = document.createElement("li"); li.textContent = x; return li; }));
  $("resimler").replaceChildren(...resimAdresleri.map((a) => {
    const d = document.createElement("button"), im = new Image(); d.setAttribute("aria-label", "Sayfayı büyüt"); im.src = a; im.alt = "";
    d.onclick = () => { $("buyuk").firstElementChild.src = a; $("buyuk").hidden = false; };
    d.append(im); return d;
  }));
  ekran("form"); goster();
}
function goster() {
  const s = belge.sureler[sira], n = belge.sureler.length;
  $("girdiler").hidden = !s; $("bulunamadi").hidden = !!s;
  if (!s) { $("baslik").textContent = belge.okunan ? "Süre bulamadım. Kâğıtta süre olup olmadığına kendin de bak." : "Okuyamadım."; return; }
  $("baslik").textContent = s.elle ? "Süreyi elle gir" : n > 1 ? `${n} süre bulundu. ${sira + 1}. süreyi kâğıtla karşılaştır.` : "1 süre bulundu. Kâğıtla karşılaştır.";
  $("alinti").hidden = !!s.elle; $("alinti").textContent = s.alinti;
  $("isAdi").value = s.isAdi; $("dosya").value = s.dosya;
  $("tur").value = s.sonTarih ? "s" : s.tebligden ? "e" : "d";
  $("tarih").value = s.sonTarih ?? (s.celse && !s.tebligden && s.celse <= bugun() ? s.celse : "");
  $("sayi").value = s.sayi ?? ""; $("birim").value = s.birim ?? "hafta";
  hesapla(); scrollTo(0, 0);
}
function hesapla() {
  const tur = $("tur").value, teb = tur === "e", sabit = tur === "s", bas = $("tarih").value, sayi = $("sayi").value.trim(), birim = $("birim").value, g = bugun(), eksik = [];
  $("tarihAd").textContent = sabit ? "Son gün" : teb ? "UETS'e ulaştığı gün" : "Duruşma / tebliğ günü";
  $("sureAlani").hidden = sabit;
  const basTamam = /^20\d{2}-\d{2}-\d{2}$/.test(bas), sayiTamam = sabit || /^[1-9]\d{0,2}$/.test(sayi), ileri = !sabit && basTamam && bas > g;
  if (!$("isAdi").value.trim()) eksik.push("yapılacak iş");
  if (!$("dosya").value.trim()) eksik.push("dosya");
  if (!basTamam) eksik.push(sabit ? "son gün" : "başlangıç günü");
  if (!sayiTamam) eksik.push("süre");
  son = !basTamam || !sayiTamam ? null : sabit ? bas : sonGun(bas, Number(sayi), birim, teb);
  $("son").textContent = `Son gün: ${son ? tarihYaz(son) : "–"}`;
  $("hesap").textContent = !son || sabit ? "" : teb ? `${tarihYaz(bas)} + 5 gün = ${tarihYaz(gunEkle(bas, 5))} tebliğ edilmiş sayılır, üzerine ${sayi} ${birim}.` : `${tarihYaz(bas)} üzerine ${sayi} ${birim}.`;
  const u = son ? uyarilar(son, g) : [];
  if (ileri) u.unshift("Başlangıç günü ileri bir tarih olamaz, düzelt.");
  if (eksik.length) u.push(`Eksik: ${eksik.join(", ")}.`);
  $("uyari").textContent = u.join("\n");
  $("dogru").disabled = eksik.length > 0 || ileri || son < g;
}
function ilerle() {
  sira++;
  if (sira < belge.sureler.length) return goster();
  if (!onaylanan.length) { temizlik(); return ekran("basla"); }
  yarimYaz(false); takvimAc(bekleyenOku().filter((x) => x.son >= bugun()));
}

// ---------- takvim ----------
async function takvimAc(l, deneme = null) {
  denemeMi = !!deneme;
  const k = deneme ?? (await Promise.all(l.map((s) => kayitlar(s.isAdi, s.dosya, s.son, hatirlatmalar(s.son))))).flat();
  URL.revokeObjectURL(icsAdres);
  icsDosya = new File([ics(k)], "sureler.ics", { type: "text/calendar" });
  // "download" özelliği bilerek yok: iPhone dosyayı indirmek yerine takvim penceresini açar.
  $("ics").href = icsAdres = URL.createObjectURL(icsDosya);
  $("paylas").hidden = !navigator.canShare?.({ files: [icsDosya] });
  $("takvimBaslik").textContent = deneme ? "Deneme bildirimi" : `${l.length} süre hazır, henüz takvimde değil.`;
  $("ozet").replaceChildren(...(deneme ? [["Birkaç dakika sonra bildirim gelmeli.", "Gelmezse bu sayfaya güvenme."]] : l.map((s) => [`Son gün: ${tarihYaz(s.son)}`, `${s.isAdi} · ${s.dosya}`])).map(([a, b]) => {
    const li = document.createElement("li"), k = document.createElement("b"); k.textContent = a; li.append(k, b); return li;
  }));
  ekran("takvim");
}
function temizlik() {
  resimAdresleri.forEach((a) => URL.revokeObjectURL(a)); resimAdresleri = []; $("resimler").replaceChildren(); belge = null; onaylanan = []; yarimYaz(false);
}

// Yanlışlıkla ikinci dokunuş sıradaki süreyi görmeden onaylamasın.
let sonDokunus = 0;
const tek = (f) => () => { if (Date.now() - sonDokunus < 900) return; sonDokunus = Date.now(); f(); };
const elleAc = () => formAc({ sureler: [{ elle: true, alinti: "", sayi: null, birim: null, isAdi: "", dosya: "", celse: null }], supheli: [], okunamayan: [], okunan: 1 });
// Kamera ya da fotoğraf listesi açıkken sayfa yenilenmemeli.
let secimde = false;
$("dosyaSec").addEventListener("cancel", () => { secimde = false; });
$("cek").onclick = $("yeniden").onclick = () => { secimde = true; isciAc().catch(() => {}); $("dosyaSec").value = ""; $("dosyaSec").click(); };
$("dosyaSec").onchange = (e) => { secimde = false; dosyalarGeldi([...e.target.files]); };
$("elle").onclick = $("elle2").onclick = tek(elleAc);
$("dogru").onclick = tek(() => {
  const s = { son, isAdi: $("isAdi").value.trim(), dosya: $("dosya").value.trim() };
  onaylanan.push(s);
  bekleyenYaz([...bekleyenOku().filter((x) => x.son >= bugun() && !(x.son === s.son && x.isAdi === s.isAdi && x.dosya === s.dosya)), s]);
  ilerle();
});
$("gec").onclick = tek(ilerle);
$("vazgec").onclick = tek(() => { if (!onaylanan.length || confirm("Onayladığın süreler silinecek. Baştan başlansın mı?")) { if (onaylanan.length) bekleyenYaz(oncekiBekleyen); temizlik(); ekran("basla"); } });
$("tamam").onclick = tek(() => { if (!denemeMi) bekleyenYaz([]); temizlik(); ekran("basla"); if (!denemeMi) document.dispatchEvent(new Event("tamamlandi")); });
$("sonra").onclick = tek(() => { temizlik(); ekran("basla"); });
$("yarimTamam").onclick = tek(() => { yarimYaz(false); bekleyenGoster(); });
$("bekleyenAc").onclick = tek(() => takvimAc(bekleyenOku().filter((s) => s.son >= bugun())));
$("paylas").onclick = () => navigator.share({ files: [icsDosya] }).catch(() => {});
$("deneme").onclick = tek(async () => {
  const zaman = new Date(Math.floor(Date.now() / 6e4) * 6e4 + 24e4), [k] = await kayitlar("Deneme (silebilirsin)", "Süre Takip", bugun(), [{ kalan: 0, zaman }]);
  takvimAc([], [{ ...k, uid: `${k.uid}-${zaman.getTime()}` }]);
});
$("buyuk").onclick = () => { $("buyuk").hidden = true; };
for (const id of ["dosya", "isAdi", "tur", "tarih", "sayi", "birim"]) $(id).addEventListener("input", hesapla);
$("uygulamaUyari").hidden = !(navigator.standalone || matchMedia("(display-mode: standalone)").matches);
ekran("basla");
// Okuma motoru fotoğraf gelmeden hazır olsun.
setTimeout(() => isciAc().catch(() => {}), 1200);

// Yeni sürüm inince sayfa kendini yeniler; belge kontrol edilirken yenilemez, ana ekrana dönülmesini bekler.
if (navigator.serviceWorker) {
  const eskiden = !!navigator.serviceWorker.controller;
  let yeniVar = false;
  const yenile = () => { if (yeniVar && !$("basla").hidden && !secimde) { yeniVar = false; location.reload(); } };
  navigator.serviceWorker.addEventListener("controllerchange", () => { yeniVar = eskiden; yenile(); });
  document.addEventListener("ekran", () => setTimeout(yenile, 2500));
  navigator.serviceWorker.register("sw.js").then((k) => {
    // Büyük dosyalar sayfa açıldıktan sonra saklanır, güncellemeyi bekletmez.
    navigator.serviceWorker.ready.then((h) => setTimeout(() => h.active.postMessage("agirlari sakla"), 4000));
    document.addEventListener("visibilitychange", () => { if (!document.hidden) k.update().catch(() => {}); });
  }).catch(() => {});
}
