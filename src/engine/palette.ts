// Renk yardımcıları: görselden en yoğun 3 rengi bulma ve ana renkten tema üretme.

export type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

export const hslHex = (h: number, s: number, l: number) => rgbToHex(hslToRgb(h, s, l));
export const rgba = (hex: string, a: number) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};

/** Rengin tonunu ve doygunluğunu korur, açıklığı verilen değere çeker (kenar panel / zemin için). */
export function withLightness(hex: string, l: number, satMul = 1): string {
  const [h, s] = rgbToHsl(hexToRgb(hex));
  return hslHex(h, Math.min(1, s * satMul), l);
}

const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * Bir görselin (kapak ya da video karesi) en yoğun 3 rengini döndürür.
 * Çok koyu, çok açık ve renksiz pikseller sayılmaz; birbirine yakın renkler tek sayılır.
 */
export function extractTopColors(source: CanvasImageSource, count = 3): string[] | null {
  try {
    const size = 40;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    const buckets = new Map<number, { w: number; r: number; g: number; b: number }>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue;
      const rgb: RGB = [data[i], data[i + 1], data[i + 2]];
      const [, s, l] = rgbToHsl(rgb);
      if (l < 0.1 || l > 0.93) continue;
      const weight = 0.35 + s; // canlı renkler biraz daha çok ağırlık alır
      const key = ((rgb[0] >> 4) << 8) | ((rgb[1] >> 4) << 4) | (rgb[2] >> 4);
      const cur = buckets.get(key) ?? { w: 0, r: 0, g: 0, b: 0 };
      cur.w += weight;
      cur.r += rgb[0] * weight;
      cur.g += rgb[1] * weight;
      cur.b += rgb[2] * weight;
      buckets.set(key, cur);
    }
    const ranked = [...buckets.values()]
      .sort((a, b) => b.w - a.w)
      .map(b => [b.r / b.w, b.g / b.w, b.b / b.w] as RGB);
    if (!ranked.length) return null;

    const picked: RGB[] = [];
    for (const c of ranked) {
      if (picked.every(p => dist(p, c) > 70)) picked.push(c);
      if (picked.length === count) break;
    }
    // Yeterince farklı renk yoksa, bulunan renklerin açık/koyu tonlarıyla tamamla.
    let k = 0;
    while (picked.length < count) {
      const [h, s, l] = rgbToHsl(picked[k % picked.length]);
      picked.push(hslToRgb(h, s, Math.max(0.18, Math.min(0.75, l + (k % 2 ? -0.16 : 0.16)))));
      k++;
    }
    return picked.map(rgbToHex);
  } catch {
    return null; // çapraz kaynak / çözülemeyen kare
  }
}

export interface DerivedColors {
  pink: string;
  pale: string;
  accentDark: string;
  glow: string;
  accentBg: string;
  bgGradient: string;
}

/** Seçilen ana renkten arayüzün tüm renk değişkenlerini üretir. */
export function deriveFromAccent(accent: string): DerivedColors {
  const [h, s, l] = rgbToHsl(hexToRgb(accent));
  const sat = Math.max(0.35, s);
  const pink = hslHex(h, sat, Math.max(0.52, Math.min(0.72, l)));
  return {
    pink,
    pale: hslHex(h, Math.min(1, sat * 0.8), 0.9),
    accentDark: hslHex(h, sat, 0.32),
    glow: rgba(pink, 0.45),
    accentBg: rgba(pink, 0.12),
    bgGradient: `radial-gradient(ellipse at 70% 0%, ${rgba(hslHex(h, sat * 0.7, 0.2), 0.45)}, transparent 50%), ${hslHex(h, sat * 0.3, 0.07)}`
  };
}

/** Kenar panel için koyu, tema renginde iki ton ve bir çizgi rengi. */
export function sidebarColors(accent: string): { a: string; b: string; line: string } {
  return {
    a: withLightness(accent, 0.15, 0.85),
    b: withLightness(accent, 0.075, 0.7),
    line: rgba(withLightness(accent, 0.55, 1), 0.3)
  };
}
