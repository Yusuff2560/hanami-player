import { useEffect, useRef } from 'react';
import { extractTopColors, deriveFromAccent, hexToRgb, rgbToHex, rgbToHsl, rgba, sidebarColors, withLightness } from '../engine/palette';
import { themes } from '../engine/themes';
import { useStore } from '../store';
import { useThemeStore } from '../themeStore';

const CYCLE_MS = 7000; // renkler arasında geçiş aralığı
const SAMPLE_MS = 2500; // klip karesinden renk örnekleme aralığı

const near = (a: string, b: string) => {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
};

/** Yeni renkleri öncekilerle eşleştirip yarı yarıya karıştırır: renkler zıplamaz, yumuşakça kayar. */
function blend(prev: string[], next: string[]): string[] {
  if (prev.length !== 3) return next;
  return prev.map(p => {
    const n = [...next].sort((a, b) => near(p, a) - near(p, b))[0];
    const [r1, g1, b1] = hexToRgb(p);
    const [r2, g2, b2] = hexToRgb(n);
    return rgbToHex([(r1 + r2) / 2, (g1 + g2) / 2, (b1 + b2) / 2]);
  });
}

/**
 * Arka planın ve (Klipli temada) kenar panelinin renklerini yönetir.
 * Kaynak: klip karesi > şarkı kapağı > tema rengi. Her zaman yalnızca en yoğun 3 renk kullanılır
 * ve renkler yalnızca bu üçü arasında yavaşça geçiş yapar.
 */
export default function PaletteDriver() {
  const theme = useStore(s => s.theme);
  const cover = useStore(s => s.tracks[s.current]?.coverUrl ?? null);
  const trackId = useStore(s => s.tracks[s.current]?.id ?? null);
  const clip = useThemeStore(s => (trackId !== null ? s.clips[trackId] : undefined));
  const accent = useThemeStore(s => s.custom.accent);
  const colorsRef = useRef<string[]>([]);
  const shiftRef = useRef(0);

  const apply = (klip: boolean) => {
    const colors = colorsRef.current;
    if (colors.length !== 3) return;
    const k = shiftRef.current % 3;
    const rot = [colors[k], colors[(k + 1) % 3], colors[(k + 2) % 3]];
    const root = document.documentElement.style;
    root.setProperty('--pal-a', rgba(withLightness(rot[0], 0.3, 0.95), 0.78));
    root.setProperty('--pal-b', rgba(withLightness(rot[1], 0.26, 0.9), 0.7));
    root.setProperty('--pal-c', rgba(withLightness(rot[2], 0.22, 0.85), 0.62));
    if (klip) {
      const side = sidebarColors(rot[0]);
      root.setProperty('--side-a', side.a);
      root.setProperty('--side-b', sidebarColors(rot[1]).b);
      root.setProperty('--side-line', side.line);
    }
  };

  // Kaynağa göre en yoğun 3 rengi bul
  useEffect(() => {
    const klip = theme === 'klip';
    const t = themes[theme] ?? themes.sakura;
    const fallbackBase = theme === 'custom' ? accent : t.pink;
    const fallback = [fallbackBase, withLightness(fallbackBase, 0.34), withLightness(fallbackBase, 0.62, 0.8)];
    let cancelled = false;
    let timer = 0;

    const setColors = (colors: string[], smooth: boolean) => {
      if (cancelled) return;
      colorsRef.current = smooth ? blend(colorsRef.current, colors) : colors;
      if (klip) {
        // Ana vurgu rengi: üç renkten en canlısı
        const vivid = [...colorsRef.current].sort((a, b) => rgbToHsl(hexToRgb(b))[1] - rgbToHsl(hexToRgb(a))[1])[0];
        const d = deriveFromAccent(vivid);
        const root = document.documentElement.style;
        root.setProperty('--pink', d.pink);
        root.setProperty('--pale', d.pale);
        root.setProperty('--accent-dark', d.accentDark);
        root.setProperty('--glow', d.glow);
        root.setProperty('--accent-bg', d.accentBg);
      }
      apply(klip);
    };

    const fromVideo = () => {
      const v = document.querySelector<HTMLVideoElement>('.backdrop video');
      if (v && v.readyState >= 2) {
        const c = extractTopColors(v, 3);
        if (c) setColors(c, true);
      }
    };

    if (klip && clip) {
      setColors(fallback, false);
      timer = window.setInterval(fromVideo, SAMPLE_MS);
      window.setTimeout(fromVideo, 600);
    } else if (cover) {
      const img = new Image();
      img.onload = () => {
        const c = extractTopColors(img, 3);
        setColors(c ?? fallback, false);
      };
      img.onerror = () => setColors(fallback, false);
      img.src = cover;
    } else {
      setColors(fallback, false);
    }
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, cover, clip, accent]);

  // Üç renk arasında yavaş geçiş
  useEffect(() => {
    const id = window.setInterval(() => {
      shiftRef.current++;
      apply(theme === 'klip');
    }, CYCLE_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  return null;
}
