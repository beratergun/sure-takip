// iCloud takvimine CalDAV ile yazma ve .ics üretme.
import { tarihYaz } from "./cekirdek.js";
const SUNUCU = "https://caldav.icloud.com/";
const DAV = "DAV:", CAL = "urn:ietf:params:xml:ns:caldav";
export class TakvimHatasi extends Error {}

export function guvenli(adres) {
  const u = new URL(adres);
  return u.protocol === "https:" && !u.port && u.hostname.endsWith(".icloud.com");
}

export class ICloud {
  constructor(eposta, parola) {
    this.yetki = "Basic " + new TextEncoder().encode(`${eposta}:${parola}`).toBase64();
  }
  async istek(method, url, body, headers) {
    for (let i = 0; i < 4; i++) {
      if (!guvenli(url)) throw new TakvimHatasi("Beklenmeyen bir sunucuya yönlendirildi, bağlantı kesildi.");
      let r;
      try {
        r = await fetch(url, { method, body, headers: { ...headers, Authorization: this.yetki }, credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(20000) });
      } catch { throw new TakvimHatasi("iCloud'a ulaşılamadı. İnternet bağlantısını kontrol et."); }
      if (r.ok) return { metin: await r.text(), url: r.url };
      // Tarayıcı başka sunucuya yönlenirken parolayı düşürür; adres güvenliyse yeniden denenir.
      if (r.status === 401 && r.redirected && r.url !== url) { url = r.url; continue; }
      if (r.status === 401 || r.status === 403) throw new TakvimHatasi("Apple e-postası ya da uygulamaya özel parola kabul edilmedi.");
      if (method === "PUT" && [404, 409, 410].includes(r.status)) throw new TakvimHatasi("Süreler takvimi bulunamadı, silinmiş olabilir. Ayarlar'dan yeniden bağlan.");
      throw new TakvimHatasi(`iCloud hata verdi (kod ${r.status}).`);
    }
    throw new TakvimHatasi("iCloud yönlendirmesi tamamlanamadı.");
  }
  async propfind(url, prop, Depth = "0") {
    const r = await this.istek("PROPFIND", url, `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="${DAV}" xmlns:c="${CAL}"><d:prop>${prop}</d:prop></d:propfind>`, { Depth, "Content-Type": "application/xml; charset=utf-8" });
    const x = new DOMParser().parseFromString(r.metin, "application/xml");
    if (x.querySelector("parsererror")) throw new TakvimHatasi("iCloud'dan anlaşılmayan bir yanıt geldi.");
    return { x, url: r.url };
  }
  async adres(url, prop, ns, ad) {
    const r = await this.propfind(url, prop);
    const h = r.x.getElementsByTagNameNS(ns, ad)[0]?.getElementsByTagNameNS(DAV, "href")[0]?.textContent.trim();
    if (!h) throw new TakvimHatasi("iCloud takvim adresi bulunamadı.");
    return new URL(h, r.url).href;
  }
  async evAdresi() {
    const kisi = await this.adres(SUNUCU, "<d:current-user-principal/>", DAV, "current-user-principal");
    return this.adres(kisi, "<c:calendar-home-set/>", CAL, "calendar-home-set");
  }
  // Adı verilen takvimin adresini bulur, yoksa takvimi oluşturur.
  async takvimHazirla(ad) {
    const ev = await this.evAdresi();
    let url = (await this.takvimler(ev))[ad];
    if (url) return url;
    try {
      await this.istek("MKCALENDAR", new URL(crypto.randomUUID() + "/", ev.replace(/\/?$/, "/")).href, `<?xml version="1.0" encoding="utf-8"?><c:mkcalendar xmlns:d="${DAV}" xmlns:c="${CAL}"><d:set><d:prop><d:displayname>${ad}</d:displayname><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set></d:prop></d:set></c:mkcalendar>`, { "Content-Type": "application/xml; charset=utf-8" });
      url = (await this.takvimler(ev))[ad];
    } catch (e) { if (!(e instanceof TakvimHatasi)) throw e; }
    if (!url) throw new TakvimHatasi(`Parola doğru ama "${ad}" takvimini açamadım. iPhone'da Takvim uygulamasında, iCloud altında "${ad}" adlı bir takvim oluştur ve düğmeye yeniden bas.`);
    return url;
  }
  async takvimler(ev) {
    const { x, url } = await this.propfind(ev, "<d:displayname/><d:resourcetype/><c:supported-calendar-component-set/>", "1");
    const l = {};
    for (const r of x.getElementsByTagNameNS(DAV, "response")) {
      if (!r.getElementsByTagNameNS(DAV, "resourcetype")[0]?.getElementsByTagNameNS(CAL, "calendar").length) continue;
      const turler = [...r.getElementsByTagNameNS(CAL, "comp")].map((c) => c.getAttribute("name"));
      const ad = r.getElementsByTagNameNS(DAV, "displayname")[0]?.textContent.trim();
      if (ad && (!turler.length || turler.includes("VEVENT"))) l[ad] = new URL(r.getElementsByTagNameNS(DAV, "href")[0].textContent.trim(), url).href;
    }
    return l;
  }
  async yaz(takvimUrl, kayit) {
    await this.istek("PUT", new URL(kayit.uid + ".ics", takvimUrl.replace(/\/?$/, "/")).href, ics([kayit]), { "Content-Type": "text/calendar; charset=utf-8" });
  }
}

// Aynı süre yeniden gönderilirse aynı uid üretilir, çift kayıt oluşmaz.
export async function kayitlar(isAdi, dosya, son, hatirlatmalar) {
  return Promise.all(hatirlatmalar.map(async ({ kalan, zaman }) => {
    const o = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`suretakip|${dosya}|${isAdi}|${son}|${kalan}`));
    return { uid: "suretakip-" + new Uint8Array(o).toHex().slice(0, 32), baslik: `${kalan ? `${kalan} gün kaldı` : "SON GÜN"}: ${isAdi} · ${dosya}`, zaman, aciklama: `Son gün: ${tarihYaz(son)}` };
  }));
}
const kacis = (s) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function katla(satir) {
  const p = [""], e = new TextEncoder();
  for (const ch of satir) {
    if (e.encode(p.at(-1) + ch).length > 73) p.push("");
    p[p.length - 1] += ch;
  }
  return p.join("\r\n ");
}
export function ics(liste) {
  const z = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const s = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SureTakip//TR", "CALSCALE:GREGORIAN"];
  for (const k of liste) s.push("BEGIN:VEVENT", `UID:${k.uid}`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(k.zaman)}`, `DTEND:${z(new Date(k.zaman.getTime() + 9e5))}`,
    `SUMMARY:${kacis(k.baslik)}`, `DESCRIPTION:${kacis(k.aciklama)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${kacis(k.baslik)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
  return [...s, "END:VCALENDAR"].map(katla).join("\r\n") + "\r\n";
}
