import { create } from 'zustand';
import { assetDelete, assetGet, assetPut } from './engine/assets';
import { deriveFromAccent } from './engine/palette';
import { themes } from './engine/themes';

export type Anim = 'none' | 'sakura' | 'rose' | 'nemophila' | 'leaves' | 'autumn' | 'rain' | 'snow' | 'storm';
export type BgKind = 'none' | 'preset' | 'image' | 'video';

export interface CustomTheme {
  /** Ana renk tonu */
  accent: string;
  /** Arka planda dönen animasyon */
  anim: Anim;
  bgKind: BgKind;
  /** Hazır arka plan kimliği (bgKind === 'preset') */
  preset: string;
  /** Arka planı karartma (0–0.85) */
  dim: number;
}

export const ANIM_OPTIONS: { value: Anim; label: string }[] = [
  { value: 'none', label: 'Animasyon yok' },
  { value: 'storm', label: '⚡ Gece fırtınası (yağmur + şimşek)' },
  { value: 'rain', label: '🌧️ Yağmur' },
  { value: 'snow', label: '❄️ Kar' },
  { value: 'sakura', label: '🌸 Sakura yaprakları' },
  { value: 'rose', label: '🌹 Gül yaprakları' },
  { value: 'nemophila', label: '💠 Mavi çiçek ve yapraklar' },
  { value: 'leaves', label: '🍃 Yeşil yapraklar' },
  { value: 'autumn', label: '🍂 Sonbahar yaprakları' }
];

export const PRESET_BGS: { id: string; label: string; css: string }[] = [
  { id: 'gece', label: 'Gece şehri', css: 'linear-gradient(160deg,#080b1f 0%,#1a2150 48%,#42306e 100%)' },
  { id: 'gunbatimi', label: 'Gün batımı', css: 'linear-gradient(170deg,#24104a 0%,#b0447a 55%,#f5a35c 100%)' },
  { id: 'okyanus', label: 'Okyanus', css: 'linear-gradient(170deg,#021a2c 0%,#05506b 55%,#10a8ad 100%)' },
  { id: 'orman', label: 'Orman', css: 'linear-gradient(170deg,#04110a 0%,#0f3d24 55%,#3a8a56 100%)' },
  { id: 'galaksi', label: 'Galaksi', css: 'radial-gradient(ellipse at 30% 20%,#5a2a8c 0%,transparent 55%),radial-gradient(ellipse at 80% 80%,#1f4ea1 0%,transparent 55%),#07060f' },
  { id: 'sakuragecesi', label: 'Sakura gecesi', css: 'linear-gradient(170deg,#170c1c 0%,#4a2040 55%,#b0548a 100%)' },
  { id: 'kor', label: 'Kor', css: 'linear-gradient(170deg,#1a0505 0%,#6b0f1a 55%,#d2402e 100%)' },
  { id: 'altin', label: 'Altın saat', css: 'linear-gradient(170deg,#181204 0%,#5a4410 55%,#d4a02a 100%)' }
];

export const PRESET_COLORS: { label: string; hex: string }[] = [
  { label: 'Mavi', hex: '#4a90e2' },
  { label: 'Mor', hex: '#9b6bff' },
  { label: 'Pembe', hex: '#ef6fa6' },
  { label: 'Kırmızı', hex: '#e0394f' },
  { label: 'Turuncu', hex: '#f08a2c' },
  { label: 'Sarı', hex: '#e8c23a' },
  { label: 'Yeşil', hex: '#3fbf72' },
  { label: 'Turkuaz', hex: '#26c6c6' }
];

const KEY_CUSTOM = 'hanami_custom_v1';
const BG_KEY = 'custom-bg';

const DEFAULT_CUSTOM: CustomTheme = { accent: '#4a90e2', anim: 'none', bgKind: 'preset', preset: 'gece', dim: 0.25 };

function loadCustom(): CustomTheme {
  try {
    const raw = localStorage.getItem(KEY_CUSTOM);
    if (raw) return { ...DEFAULT_CUSTOM, ...JSON.parse(raw) };
  } catch {
    /* depolama kapalı */
  }
  return DEFAULT_CUSTOM;
}

/** `themes.custom` girdisini seçilen ana renk ve animasyonla günceller (çizim motoru bu girdiyi okur). */
export function syncCustomTheme(c: CustomTheme) {
  Object.assign(themes.custom, deriveFromAccent(c.accent), { mode: c.anim });
}

interface ThemeState {
  custom: CustomTheme;
  /** Özel arka plan dosyasının (resim/video) geçici adresi */
  bgUrl: string | null;
  /** Şarkı kimliği -> klip videosunun geçici adresi (yüklenenler) */
  clips: Record<number, string>;
  /** Kapaktan / klipten bulunan en yoğun 3 renk */
  palette: string[];

  setCustom: (patch: Partial<CustomTheme>) => void;
  pickBackground: (file: File) => Promise<boolean>;
  clearBackground: () => void;
  loadCustomAssets: () => Promise<void>;
  attachClip: (trackId: number, blob: Blob) => Promise<void>;
  removeClip: (trackId: number) => void;
  ensureClip: (trackId: number) => Promise<string | null>;
  setPalette: (colors: string[]) => void;
}

const clipMissing = new Set<number>();

export const useThemeStore = create<ThemeState>((set, get) => {
  const initial = loadCustom();
  syncCustomTheme(initial);
  return {
    custom: initial,
    bgUrl: null,
    clips: {},
    palette: [],

    setCustom(patch) {
      const custom = { ...get().custom, ...patch };
      try {
        localStorage.setItem(KEY_CUSTOM, JSON.stringify(custom));
      } catch {
        /* depolama kapalı */
      }
      syncCustomTheme(custom);
      set({ custom });
    },

    async pickBackground(file) {
      const isVideo = file.type.startsWith('video/') || /\.(mp4|m4v|webm|mov)$/i.test(file.name);
      const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.name);
      if (!isVideo && !isImage) return false;
      const saved = await assetPut(BG_KEY, file);
      const old = get().bgUrl;
      if (old) URL.revokeObjectURL(old);
      set({ bgUrl: URL.createObjectURL(file) });
      get().setCustom({ bgKind: isVideo ? 'video' : 'image' });
      return saved;
    },

    clearBackground() {
      const old = get().bgUrl;
      if (old) URL.revokeObjectURL(old);
      void assetDelete(BG_KEY);
      set({ bgUrl: null });
      get().setCustom({ bgKind: 'none' });
    },

    async loadCustomAssets() {
      const { bgKind } = get().custom;
      if (bgKind !== 'image' && bgKind !== 'video') return;
      const blob = await assetGet(BG_KEY);
      if (blob) set({ bgUrl: URL.createObjectURL(blob) });
      else get().setCustom({ bgKind: 'none' });
    },

    async attachClip(trackId, blob) {
      clipMissing.delete(trackId);
      await assetPut('clip:' + trackId, blob);
      const old = get().clips[trackId];
      if (old) URL.revokeObjectURL(old);
      set(s => ({ clips: { ...s.clips, [trackId]: URL.createObjectURL(blob) } }));
    },

    removeClip(trackId) {
      const old = get().clips[trackId];
      if (old) URL.revokeObjectURL(old);
      void assetDelete('clip:' + trackId);
      clipMissing.add(trackId);
      set(s => {
        const clips = { ...s.clips };
        delete clips[trackId];
        return { clips };
      });
    },

    /** Şarkının klibi bellekte yoksa kayıtlı depodan yükler. Klip yoksa null. */
    async ensureClip(trackId) {
      const have = get().clips[trackId];
      if (have) return have;
      if (clipMissing.has(trackId)) return null;
      const blob = await assetGet('clip:' + trackId);
      if (!blob) {
        clipMissing.add(trackId);
        return null;
      }
      const url = URL.createObjectURL(blob);
      set(s => ({ clips: { ...s.clips, [trackId]: url } }));
      return url;
    },

    setPalette(colors) {
      set({ palette: colors });
    }
  };
});

export const normName = (name: string) =>
  name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');

export const isVideoFile = (f: File) => f.type.startsWith('video/') || /\.(mp4|m4v|webm|mov)$/i.test(f.name);
