// Fotoğraftan metin: yönü bulur, gerekirse ikinci kez okur, emin olmadığı satırları bildirir.
import { cozumle, sade } from "./cekirdek.js";

const BIRIM = "(?=[^\\S\\n]?\\)?[^\\S\\n]?(?:\\([^)\\n]{1,20}\\)[^\\S\\n]?)?(?:hafta|gün|gun|ay(?:lık|lik|[^a-zçğıöşü])|HAFTA|GÜN|AYLIK))";
// Rakam yerine okunan benzer harfler yalnızca birimin hemen önünde düzeltilir.
export function onar(metin) {
  return metin.replace(new RegExp(`(?<![A-Za-zÇĞİÖŞÜçğıöşü\\d])[|lIıİ!OoQ\\d]{1,3}${BIRIM}`, "g"), (s) => (/[|lIıİ!\d]/.test(s) ? s.replace(/[|lIıİ!]/g, "1").replace(/[OoQ]/g, "0") : s))
    .replace(/(?<![A-Za-zÇĞİÖŞÜçğıöşü])[|lI1]k[iı1l](?=(?:şer)? ?(?:\(|hafta|gün|ay))/g, "iki")
    .replace(/^\s*\S{0,3}[.,]? ?[CGO€]\.?[ \t]*\n/, "");
}

const satirlar = (d) => (d.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
function supheliler(d) {
  return satirlar(d).filter((s) => {
    const k = s.words.filter((w) => /[\p{L}\d]/u.test(w.text));
    const zayif = k.filter((w) => w.confidence < 60);
    return k.length >= 3 && zayif.length >= 1;
  }).map((s) => s.text.trim());
}
// Kâğıdın kenar boşluğu vardır; yazı fotoğrafın kenarına dayanıyorsa bir kısmı dışarıda kalmıştır.
function kesikMi(d) {
  const pay = d.en * 0.012, l = satirlar(d).filter((s) => s.words.filter((w) => w.confidence > 60 && /\p{L}{2}/u.test(w.text)).length >= 2);
  return l.filter((s) => s.bbox.x0 < pay).length >= 3 || l.filter((s) => s.bbox.x1 > d.en - pay).length >= 3;
}
export function eksikler(metin, kesik) {
  const m = sade(metin), u = [];
  if (kesik) u.push("Yazının bir kısmı fotoğrafın dışında kalmış. Bütün sayfa görünecek şekilde yeniden çek.");
  if (/durusma tutana|celse (?:no|tarihi)/.test(m) && !/dusunuldu|karar verildi|birakilmas/.test(m)) u.push("Zaptın ara karar kısmı görünmüyor. Öbür sayfasını da seç.");
  return u;
}
function sonuc(d) {
  const metin = onar(d.text), c = cozumle(metin), kelime = satirlar(d).flatMap((s) => s.words);
  const iyi = kelime.filter((w) => w.confidence > 75 && /\p{L}{3}/u.test(w.text)).length;
  return { metin, ...c, supheli: supheliler(d), kesik: kesikMi(d), iyi, okundu: c.metinVar && iyi >= 15 };
}
const puan = (s) => s.sureler.filter((x) => x.sayi || x.sonTarih).length * 100 - s.supheli.length;

// Ölçümde 2400 piksel 3000 kadar doğru ve daha hızlı çıktı; emin olunamayınca 3000 ile yeniden okunur.
// hazirla(uzunKenar, derece) hazırlanmış görüntüyü verir; tani(görüntü) Tesseract sonucunu, görüntü genişliğiyle (en) birlikte.
export async function fotoOku(hazirla, tani, durum = () => {}) {
  let aci = 0, s = sonuc(await tani(await hazirla(2400, 0)));
  if (!s.okundu) {
    durum("Fotoğrafın yönü aranıyor…");
    const l = [];
    for (const a of [90, 270, 180]) l.push([a, sonuc(await tani(await hazirla(1300, a))).iyi]);
    l.sort((a, b) => b[1] - a[1]);
    if (l[0][1] > s.iyi) { aci = l[0][0]; s = sonuc(await tani(await hazirla(2400, aci))); }
  }
  if (s.okundu && (s.supheli.length || s.sureler.some((x) => !x.sayi && !x.sonTarih))) {
    durum("Emin olmak için bir kez daha okunuyor…");
    const t = sonuc(await tani(await hazirla(3000, aci)));
    if (t.okundu && puan(t) > puan(s)) s = t;
  }
  return { ...s, aci };
}
