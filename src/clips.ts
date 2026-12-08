import { useStore } from './store';
import { isVideoFile, normName, useThemeStore } from './themeStore';

/**
 * Seçilen video dosyalarını şarkılarla ada göre otomatik eşleştirir.
 * Önce adın birebir aynı olması, sonra birinin diğerini içermesi aranır.
 */
export async function matchClipFiles(files: File[]): Promise<{ matched: number; unmatched: string[] }> {
  const tracks = useStore.getState().tracks;
  const unmatched: string[] = [];
  let matched = 0;
  for (const f of files.filter(isVideoFile)) {
    const n = normName(f.name);
    const song =
      tracks.find(t => normName(t.name) === n) ??
      tracks.find(t => {
        const tn = normName(t.name);
        return tn.length >= 4 && n.length >= 4 && (tn.includes(n) || n.includes(tn));
      });
    if (song) {
      await useThemeStore.getState().attachClip(song.id, f);
      matched++;
    } else {
      unmatched.push(f.name);
    }
  }
  return { matched, unmatched };
}
