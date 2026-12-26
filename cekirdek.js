// Süre bulma ve son gün hesabı. Tarihler "YYYY-AA-GG" metnidir; ağ ve DOM kullanılmaz.
const H = "A-Za-zÇĞİÖŞÜçğıöşüâîûÂÎÛ";
const GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const SABIT_TATIL = new Set(["01-01", "04-23", "05-01", "05-19", "07-15", "08-30", "10-29"]);
const BIRLER = { bir: 1, iki: 2, uc: 3, dort: 4, dord: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9 };
const ONLAR = { on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90 };
const B = Object.keys(BIRLER).join("|"), O = Object.keys(ONLAR).join("|");
const SAYI = `\\d{1,3}|(?:yuz ?)?(?:${O}) ?(?:${B})|(?:yuz ?)?(?:${O})|(?:yuz ?)?(?:${B})|yuz`;
// Kalıplar sadeleştirilmiş metinde (küçük harf, aksansız) aranır: "2 hafta", "(2) haftalık", "iki (2) haftalık", "ikişer haftalık".
const SURE = new RegExp(`(?<![a-z\\d_./,])(${SAYI})(?:['’]? ?(?:ser|sar|er|ar))? ?\\)? ?(?:\\([^)]{1,24}\\) ?)?[-–]? ?(hafta|gun(?!u)|ay(?=lik|[^a-z\\d_]|$)|yil(?=lik|[^a-z\\d_]|$)|is gunu|saat(?=lik| ic))[a-z\\d_]*`, "g");
const KESIN = /kesin (?:sure|mehil|onel)/;
const BAGLAM = /sure|icinde|icerisinde|mehil|onel|itibaren|kadar|zarfinda|veril/;
const SAYISIZ = /kesin (?:sure|mehil|onel)|(?:sure|mehil|onel)(?:si)? (?:verilmes(?!\S* yer olma)|taninmas)|(?:haftalik|gunluk|aylik|yillik) (?:kesin )?(?:sure|mehil|onel)/g;
const TARIHE_KADAR = /(?<![\d./])(\d{1,2})[./](\d{1,2})[./](20\d{2})(?![\d./])[^.;]{0,40}?kadar/g;
const TEBLIGDEN = /teblig(?:inden|den)|teblig\S* (?:tarih|gun)\S*nden|teblig\S*(?: \S+){0,5} (?:itibaren|baslayarak|sonra)/;
const MADDE = new RegExp(`(?:(?<=\\s)|^)(?=\\d{1,2} ?[-–)] ?[${H}])`);
const ISLER = [
  [/istinaf/, "İstinaf başvurusu"], [/temyiz/, "Temyiz başvurusu"], [/cevaba cevap/, "Cevaba cevap dilekçesi"],
  [/ikinci cevap/, "İkinci cevap dilekçesi"], [/cevap dilekce/, "Cevap dilekçesi"], [/tanik/, "Tanık listesi / tanık işlemleri"],
  [/delil avans/, "Delil avansı yatırılacak"], [/gider avans/, "Gider avansı yatırılacak"], [/bilirkisi ucret/, "Bilirkişi ücreti yatırılacak"],
  [/bilirkisi/, "Bilirkişi raporuna beyan / itiraz"], [/kesif (?:avans|ucret|harc|gider|masraf)/, "Keşif gideri yatırılacak"], [/islah/, "Islah dilekçesi"], [/teminat/, "Teminat yatırılacak"], [/harc/, "Harç tamamlanacak"],
  [/vekaletname/, "Vekâletname sunulacak"], [/delil/, "Deliller sunulacak"], [/itiraz/, "İtiraz"], [/sikayet/, "Şikâyet"],
  [/beyan/, "Beyan sunulacak"], [/belge/, "Belge sunulacak"],
];

const SADE = { İ: "i", I: "i", ı: "i", î: "i", Î: "i", ş: "s", Ş: "s", ğ: "g", Ğ: "g", ü: "u", Ü: "u", û: "u", Û: "u", ö: "o", Ö: "o", ç: "c", Ç: "c", â: "a", Â: "a" };
// Uzunluğu değiştirmez; bulunan konumlar asıl metinde de geçerlidir.
export const sade = (s) => s.replace(/[A-ZİıîÎşŞğĞüÜûÛöÖçÇâÂ]/g, (h) => SADE[h] ?? h.toLowerCase());

function sayiyaCevir(s) {
  if (/^\d/.test(s)) return Number(s);
  let k = s.replaceAll(" ", ""), n = 0;
  if (k.startsWith("yuz")) { n = 100; k = k.slice(3); }
  const on = Object.keys(ONLAR).find((x) => k.startsWith(x));
  if (on) { n += ONLAR[on]; k = k.slice(on.length); }
  return n + (BIRLER[k] ?? 0);
}

export function duzle(metin) {
  return metin.normalize("NFC").replace(/[\u00ad\u200b]/g, "").replace(/\ufffe/g, "-").replace(/\ufffc/g, " ")
    .replace(new RegExp(`(?<=[${H}])-[ \\t]*[\\r\\n]+\\s*(?=[${H}])`, "g"), "").replace(/\s+/g, " ").trim();
}

function isBul(metin, bas, son) {
  for (const [once, sonra] of [[90, 50], [160, 100]]) {
    const y = metin.slice(Math.max(0, bas - once), son + sonra), i = ISLER.find(([d]) => d.test(y));
    if (i) return i[1];
  }
  return "";
}

export function sureleriBul(metin) {
  const sonuc = [], gorulen = new Set();
  for (const madde of metin.split(MADDE)) {
    const m = sade(madde), bulunan = [];
    for (const k of m.matchAll(TARIHE_KADAR)) {
      const son = k.index + k[0].length, sonTarih = tarihGecerli(+k[3], +k[2], +k[1]);
      if (sonTarih && /sure|mehil|onel|beyan|sunul|sunma|yatir|ibraz|tamamla/.test(m.slice(Math.max(0, k.index - 100), son + 60))) bulunan.push({ bas: k.index, son, sayi: null, birim: null, sonTarih });
    }
    for (const k of m.matchAll(SURE)) {
      const son = k.index + k[0].length, arka = m.slice(son);
      if (!BAGLAM.test(m.slice(Math.max(0, k.index - 40), son + 60)) || /^ ?(?:hapis|adli para|\d+ ay hapis)/.test(arka)) continue;
      let sayi = sayiyaCevir(k[1]), birim = { hafta: "hafta", gun: "gün", ay: "ay" }[k[2]] ?? null;
      if (k[2] === "yil") {
        if (!/^ (?:icinde|icerisinde|(?:kesin |hak dusurucu )?sure(?! ile))/.test(arka)) continue;
        birim = "ay"; sayi *= 12;
      }
      if (sayi > 0) bulunan.push({ bas: k.index, son, sayi: birim && sayi, birim });
    }
    for (const k of m.matchAll(SAYISIZ)) {
      const son = k.index + k[0].length;
      if (bulunan.some((b) => b.bas < son + 60 && k.index - 60 < b.son)) continue;
      // Süre maddede zaten yazıyorsa "kesin süre içinde yapılmazsa" ihtarı ayrı bir süre değildir.
      if (bulunan.length && !/veril|tanin/.test(m.slice(k.index, son + 40))) continue;
      bulunan.push({ bas: k.index, son, sayi: null, birim: null });
    }
    bulunan.sort((a, b) => a.bas - b.bas);
    for (const { bas, son, sayi, birim, sonTarih } of bulunan) {
      const a = Math.max(0, bas - 220), z = Math.min(madde.length, son + 160);
      const alinti = (a ? "…" : "") + madde.slice(a, z).trim() + (z < madde.length ? "…" : "");
      const anahtar = `${alinti}|${sayi}|${birim}|${sonTarih}`;
      if (gorulen.has(anahtar)) continue;
      gorulen.add(anahtar);
      const yakin = m.slice(Math.max(0, bas - 160), son + 100);
      sonuc.push({
        alinti, sayi, birim, ...(sonTarih && { sonTarih }), kesin: KESIN.test(m.slice(Math.max(0, bas - 60), son + 60)),
        tebligden: !sonTarih && TEBLIGDEN.test(yakin), tebligGeciyor: yakin.includes("teblig"), isAdi: isBul(m, bas, son),
      });
    }
  }
  return sonuc;
}

export function cozumle(ham) {
  const metin = duzle(ham), m = sade(metin);
  const mahkeme = metin.match(/((?:[A-ZÇĞİÖŞÜ0-9][A-ZÇĞİÖŞÜ0-9.]* ){1,12}(?:MAHKEMES[İI]|M[ÜU]D[ÜU]RL[ÜU][ĞG][ÜU]|DA[İI]RES[İI])(?: \d{1,2}\. (?:[A-ZÇĞİÖŞÜ]+ ){1,3}DA[İI]RES[İI])?)/);
  const esas = m.match(/(?:esas|dosya)(?: no| numarasi| sayisi)? ?:? ?(20\d{2} ?\/ ?\d{1,6})/) ?? m.match(/(20\d{2} ?\/ ?\d{1,6}) ?(?:esas|e(?![a-z]))/);
  const c = m.match(/(?:celse|durusma|oturum) tarihi ?:? ?(\d{1,2})(?:[./](\d{1,2})[./]| ([a-z]+) )(20\d{2})/);
  const celse = c && tarihGecerli(+c[4], c[2] ? +c[2] : AYLAR.findIndex((a) => sade(a) === c[3]) + 1, +c[1]);
  return {
    dosya: [mahkeme && mahkeme[1].replace(/^.*(?:ADINA|TUTANAĞI|KARAR|T\. ?C\.?|T ?C) /, ""), esas && esas[1].replaceAll(" ", "") + " E."].filter(Boolean).join(" "),
    celse: celse || null, sureler: sureleriBul(metin),
    // Yazı katmanı bozuk PDF'te harfler anlamsız çıkar; tanıdık sözcük yoksa okunmuş sayılmaz.
    metinVar: metin.length > 40 && /(?<![a-z])(?:ve|bir|ile|karar|mahkeme|dava|dosya|tarih|teblig|icra|sayili)/.test(m),
    tutanak: /tutanagi|tensip|ara karar|celse/.test(m),
  };
}

// ---------- tarih ----------
const iki = (n) => String(n).padStart(2, "0");
const yaz = (y, a, g) => `${y}-${iki(a)}-${iki(g)}`;
const utc = (t) => new Date(t + "T00:00:00Z");
function tarihGecerli(y, a, g) {
  const d = new Date(Date.UTC(y, a - 1, g));
  return d.getUTCMonth() === a - 1 && d.getUTCDate() === g ? yaz(y, a, g) : null;
}
export const bugun = (simdi = new Date()) => new Date(simdi.getTime() + 3 * 36e5).toISOString().slice(0, 10);
export const gunEkle = (t, n) => new Date(utc(t).getTime() + n * 864e5).toISOString().slice(0, 10);
export function tarihYaz(t) {
  const d = utc(t);
  return `${d.getUTCDate()} ${AYLAR[d.getUTCMonth()]} ${d.getUTCFullYear()} ${GUNLER[d.getUTCDay()]}`;
}

// HMK 92 ve Tebligat Kanunu 7/a. Tatil nedeniyle uzatma yapılmaz.
export function sonGun(baslangic, sayi, birim, eTebligat) {
  const b = eTebligat ? gunEkle(baslangic, 5) : baslangic;
  if (birim === "gün") return gunEkle(b, sayi);
  if (birim === "hafta") return gunEkle(b, sayi * 7);
  const [y, a, g] = b.split("-").map(Number), top = a - 1 + sayi;
  const yil = y + Math.floor(top / 12), ay = (top % 12) + 1;
  return yaz(yil, ay, Math.min(g, new Date(Date.UTC(yil, ay, 0)).getUTCDate()));
}

export function uyarilar(son, bugunku) {
  const u = [], g = utc(son).getUTCDay(), ag = son.slice(5);
  if (son < bugunku) u.push("Bu tarih geçmiş. Başlangıç gününü ve süreyi kontrol et.");
  if (g === 0 || g === 6 || SABIT_TATIL.has(ag)) u.push("Son gün tatile geliyor. Süre ilk iş gününe uzayabilir, takvime yine bu erken tarih yazılır.");
  if (ag >= "07-20" && ag <= "08-31") u.push("Son gün adli tatile geliyor. Uzayıp uzamadığını kendin değerlendir.");
  return u;
}

// [{kalan, zaman: Date}] Türkiye saatiyle 09:00. Geçmiş saatlere kayıt üretmez.
export function hatirlatmalar(son, simdi = new Date()) {
  const l = [7, 3, 1, 0].map((kalan) => ({ kalan, zaman: new Date(gunEkle(son, -kalan) + "T06:00:00Z") })).filter((x) => x.zaman > simdi);
  if (!l.length && son === bugun(simdi)) l.push({ kalan: 0, zaman: new Date(Math.floor(simdi.getTime() / 6e4) * 6e4 + 5 * 6e4) });
  return l;
}

// Belgede yazan bilgilerle bulunabilen son gün; bulunamıyorsa null.
export const tahminiSon = (belge, s) => s.sonTarih ?? (belge.celse && s.sayi && !s.tebligden ? sonGun(belge.celse, s.sayi, s.birim, false) : null);

export function kendiAcilsin(belge, bugunku) {
  return belge.tutanak && !!belge.celse && gunEkle(belge.celse, 120) >= bugunku && belge.sureler.some((s) => !s.tebligden && (tahminiSon(belge, s) ?? bugunku) >= bugunku);
}
