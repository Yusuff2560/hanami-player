import { useEffect, useRef } from 'react';
import { audio } from '../engine/audio';
import { useStore } from '../store';
import { PRESET_BGS, useThemeStore } from '../themeStore';

/** Klip videosu: müzikle aynı yerde kalır (oynat, duraklat, ileri sar, hız). Sesi çalmaz. */
function ClipVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const target = () => {
      const d = v.duration;
      const t = audio.currentTime;
      return d && isFinite(d) && t > d ? t % d : t;
    };
    const sync = (force: boolean) => {
      const t = target();
      if (force || Math.abs(v.currentTime - t) > 0.6) {
        try {
          v.currentTime = t;
        } catch {
          /* henüz hazır değil */
        }
      }
    };
    const play = () => {
      v.playbackRate = audio.playbackRate || 1;
      v.play().catch(() => {});
    };
    const onMeta = () => {
      sync(true);
      if (!audio.paused) play();
    };
    const onPlay = () => {
      sync(true);
      play();
    };
    const onPause = () => v.pause();
    const onSeek = () => sync(true);
    const onTime = () => sync(false);
    v.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('seeked', onSeek);
    audio.addEventListener('timeupdate', onTime);
    if (v.readyState >= 1) onMeta();
    return () => {
      v.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('seeked', onSeek);
      audio.removeEventListener('timeupdate', onTime);
    };
  }, [src]);
  return <video ref={ref} className="backdrop-media" src={src} muted loop playsInline preload="auto" aria-hidden="true" />;
}

/** Seçili temaya göre arka plan: özel görsel/video/hazır zemin ya da şarkının klibi. */
export default function BackdropLayer() {
  const theme = useStore(s => s.theme);
  const trackId = useStore(s => s.tracks[s.current]?.id ?? null);
  const custom = useThemeStore(s => s.custom);
  const bgUrl = useThemeStore(s => s.bgUrl);
  const clips = useThemeStore(s => s.clips);

  useEffect(() => {
    if (theme === 'klip' && trackId !== null) void useThemeStore.getState().ensureClip(trackId);
  }, [theme, trackId]);

  if (theme === 'klip') {
    const clip = trackId !== null ? clips[trackId] : undefined;
    return (
      <div className="backdrop" aria-hidden="true">
        {clip ? (
          <ClipVideo key={clip} src={clip} />
        ) : (
          <div className="backdrop-media backdrop-pal" />
        )}
        <div className="backdrop-dim" style={{ opacity: 0.5 }} />
      </div>
    );
  }

  if (theme === 'custom') {
    const preset = PRESET_BGS.find(p => p.id === custom.preset) ?? PRESET_BGS[0];
    return (
      <div className="backdrop" aria-hidden="true">
        {custom.bgKind === 'preset' && <div className="backdrop-media" style={{ background: preset.css }} />}
        {custom.bgKind === 'image' && bgUrl && (
          <div className="backdrop-media backdrop-cover" style={{ backgroundImage: `url("${bgUrl}")` }} />
        )}
        {custom.bgKind === 'video' && bgUrl && (
          <video className="backdrop-media" src={bgUrl} autoPlay muted loop playsInline aria-hidden="true" />
        )}
        {custom.bgKind !== 'none' && <div className="backdrop-dim" style={{ opacity: custom.dim }} />}
      </div>
    );
  }

  return null;
}
