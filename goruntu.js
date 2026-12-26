// Fotoğrafı okumaya hazırlar: gri tonlama, gölge giderme, karşıtlık. Yalnızca sayı dizileriyle çalışır.
export function temizle(rgba, w, h) {
  const n = w * h, gri = new Uint8ClampedArray(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) gri[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  // Zemin: her karenin parlak ucu. Yazı koyu olduğundan kâğıdın o yerdeki aydınlığını verir.
  const k = Math.max(16, Math.round(Math.max(w, h) / 60)), gw = Math.ceil(w / k), gh = Math.ceil(h / k), zemin = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const say = new Uint32Array(256); let t = 0;
    for (let y = gy * k; y < Math.min(h, (gy + 1) * k); y += 2) for (let x = gx * k; x < Math.min(w, (gx + 1) * k); x += 2) { say[gri[y * w + x]]++; t++; }
    let b = 255, s = 0;
    while (b > 0 && (s += say[b]) < t * 0.2) b--;
    zemin[gy * gw + gx] = Math.max(30, b);
  }
  for (let y = 0; y < h; y++) {
    const fy = Math.min(gh - 1, Math.max(0, (y + 0.5) / k - 0.5)), y0 = Math.floor(fy), y1 = Math.min(gh - 1, y0 + 1), dy = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(gw - 1, Math.max(0, (x + 0.5) / k - 0.5)), x0 = Math.floor(fx), x1 = Math.min(gw - 1, x0 + 1), dx = fx - x0;
      const z = (zemin[y0 * gw + x0] * (1 - dx) + zemin[y0 * gw + x1] * dx) * (1 - dy) + (zemin[y1 * gw + x0] * (1 - dx) + zemin[y1 * gw + x1] * dx) * dy;
      const i = y * w + x, v = Math.max(0, Math.min(255, (gri[i] / z - 0.35) * 392));
      const j = i * 4;
      rgba[j] = rgba[j + 1] = rgba[j + 2] = v; rgba[j + 3] = 255;
    }
  }
  return rgba;
}
