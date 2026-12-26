// Belge baytlarından metin: UDF, PDF ve bunları içeren ZIP/EYP.
const EN_BUYUK = 60 * 1024 * 1024;
export class Okunamadi extends Error {}

export const pdfMi = (b) => new TextDecoder("latin1").decode(b.subarray(0, 1024)).includes("%PDF-");
export const zipMi = (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;

async function ac(sikisik) {
  const akis = new Blob([sikisik]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const parcalar = [];
  let toplam = 0;
  for (;;) {
    const { done, value } = await akis.read();
    if (done) break;
    toplam += value.length;
    if (toplam > EN_BUYUK) { await akis.cancel(); throw new Okunamadi("Belge çok büyük."); }
    parcalar.push(value);
  }
  return new Uint8Array(await new Blob(parcalar).arrayBuffer());
}

export function zipListele(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let e = b.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Okunamadi("Arşiv açılamadı.");
  const adet = v.getUint16(e + 10, true), l = [];
  let p = v.getUint32(e + 16, true);
  for (let i = 0; i < Math.min(adet, 200) && v.getUint32(p, true) === 0x02014b50; i++) {
    const adUz = v.getUint16(p + 28, true), yerel = v.getUint32(p + 42, true);
    const ad = new TextDecoder().decode(b.subarray(p + 46, p + 46 + adUz));
    const yontem = v.getUint16(p + 10, true), boy = v.getUint32(p + 20, true);
    l.push({
      ad, oku: async () => {
        const bas = yerel + 30 + v.getUint16(yerel + 26, true) + v.getUint16(yerel + 28, true);
        const ham = b.subarray(bas, bas + boy);
        if (yontem === 0) return ham;
        if (yontem === 8) return ac(ham);
        throw new Okunamadi("Arşiv türü desteklenmiyor.");
      },
    });
    p += 46 + adUz + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return l;
}

export function udfMetni(xmlBayt) {
  const kodlama = new TextDecoder("latin1").decode(xmlBayt.subarray(0, 200)).match(/encoding=["']([\w-]+)["']/i)?.[1] ?? "utf-8";
  const xml = new TextDecoder(kodlama).decode(xmlBayt);
  const m = xml.match(/<content\s*>([\s\S]*?)<\/content>/);
  if (!m) throw new Okunamadi("UDF içinde metin bulunamadı.");
  return m[1].split(/(<!\[CDATA\[[\s\S]*?\]\]>)/).map((p) => p.startsWith("<![CDATA[") ? p.slice(9, -3)
    : p.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&")).join("");
}

async function pdfMetni(b) {
  const pdfjs = await import("./lib/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("./lib/pdf.worker.min.mjs", import.meta.url).href;
  const is = pdfjs.getDocument({ data: b.slice(), verbosity: 0, disableFontFace: true, isOffscreenCanvasSupported: false });
  try {
    const d = await is.promise, sayfalar = [], taranmis = [];
    for (let i = 1; i <= Math.min(d.numPages, 500); i++) {
      const sayfa = await d.getPage(i), { items } = await sayfa.getTextContent();
      const metin = items.map((x) => (x.str ?? "") + (x.hasEOL ? "\n" : "")).join("");
      sayfalar.push(metin);
      // Az yazılı ve resimli sayfa büyük olasılıkla taranmıştır.
      if (metin.trim().length < 200) {
        const { OPS } = pdfjs, resim = [OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageMaskXObject];
        if ((await sayfa.getOperatorList()).fnArray.some((f) => resim.includes(f))) taranmis.push(i);
      }
    }
    if (d.numPages > 500) taranmis.push("500 sonrası");
    return { metin: sayfalar.join("\n"), eksik: taranmis.length ? `okunamayan sayfa: ${taranmis.join(", ")}` : "" };
  } finally {
    await is.destroy();
  }
}

// [{ad, metin}] ya da [{ad, hata}]; ilgisiz dosyada boş dizi.
export async function belgeleriOku(b, ad) {
  if (b.length > EN_BUYUK) return [{ ad, hata: "Belge çok büyük." }];
  const dene = async (a, f) => {
    try { const r = await f(); return typeof r?.metin === "string" ? { ad: a, ...r } : { ad: a, metin: r }; } catch (e) { return { ad: a, hata: e instanceof Okunamadi ? e.message : "Belge okunamadı." }; }
  };
  // Arşivin ilk 1 KB'ında gömülü bir PDF başlayabilir, bu yüzden önce zip denenir.
  if (!zipMi(b)) return pdfMi(b) ? [await dene(ad, () => pdfMetni(b))] : [];
  let l;
  try { l = zipListele(b); } catch { return [{ ad, hata: "Arşiv açılamadı." }]; }
  const govde = l.find((x) => x.ad === "content.xml");
  if (govde) return [await dene(ad, async () => udfMetni(await govde.oku()))];
  const sonuc = [];
  for (const g of l.filter((x) => /\.(udf|pdf)$/i.test(x.ad))) {
    const r = await dene(g.ad, () => g.oku());
    if (r.hata) { sonuc.push(r); continue; }
    if (!zipMi(r.metin)) sonuc.push(pdfMi(r.metin) ? await dene(g.ad, () => pdfMetni(r.metin)) : { ad: g.ad, hata: "Belge okunamadı." });
    else sonuc.push(await dene(g.ad, async () => {
      const c = zipListele(r.metin).find((x) => x.ad === "content.xml");
      if (!c) throw new Okunamadi("UDF dosyası açılamadı.");
      return udfMetni(await c.oku());
    }));
  }
  return sonuc;
}
