import { useRef, useState } from 'react';
import { matchClipFiles } from '../clips';
import { useStore } from '../store';
import { ANIM_OPTIONS, PRESET_BGS, PRESET_COLORS, isVideoFile, useThemeStore, type Anim } from '../themeStore';
import Icon from './Icon';

/** "Özel" tema: kendi arka planını, animasyonunu ve rengini seç; hepsini karıştır. */
function CustomPanel() {
  const custom = useThemeStore(s => s.custom);
  const bgUrl = useThemeStore(s => s.bgUrl);
  const { setCustom, pickBackground, clearBackground } = useThemeStore.getState();
  const imgInput = useRef<HTMLInputElement>(null);
  const vidInput = useRef<HTMLInputElement>(null);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const ok = await pickBackground(f);
    if (!ok) useStore.getState().notify('Bu dosya arka plan olarak kullanılamadı. Resim ya da video seç.');
  };

  return (
    <div className="theme-extra custom-panel" aria-label="Özel tema ayarları">
      <div className="te-title">Kendi temanı oluştur</div>

      <div className="te-group">
        <span className="te-label">1 · Arka plan</span>
        <div className="te-row">
          <button className="btn" onClick={() => imgInput.current?.click()}>
            Resim seç
          </button>
          <button className="btn" onClick={() => vidInput.current?.click()}>
            Video seç
          </button>
        </div>
        <div className="te-presets" role="group" aria-label="Hazır arka planlar">
          {PRESET_BGS.map(p => (
            <button
              key={p.id}
              className={'te-swatch' + (custom.bgKind === 'preset' && custom.preset === p.id ? ' on' : '')}
              style={{ background: p.css }}
              title={p.label}
              aria-label={p.label}
              aria-pressed={custom.bgKind === 'preset' && custom.preset === p.id}
              onClick={() => setCustom({ bgKind: 'preset', preset: p.id })}
            />
          ))}
        </div>
        {(custom.bgKind === 'image' || custom.bgKind === 'video') && (
          <div className="te-current">
            <span>{custom.bgKind === 'image' ? 'Kendi resmin' : 'Kendi videon'}{bgUrl ? '' : ' (yükleniyor…)'}</span>
            <button className="btn danger" onClick={clearBackground}>
              Kaldır
            </button>
          </div>
        )}
        {custom.bgKind !== 'none' && (
          <label className="te-slider">
            <span>Karartma</span>
            <input
              type="range"
              min="0"
              max="0.85"
              step="0.05"
              value={custom.dim}
              onChange={e => setCustom({ dim: Number(e.target.value) })}
            />
          </label>
        )}
        {custom.bgKind !== 'none' && (
          <button className="btn te-none" onClick={() => setCustom({ bgKind: 'none' })}>
            Arka planı kapat
          </button>
        )}
      </div>

      <div className="te-group">
        <span className="te-label">2 · Animasyon</span>
        <select
          className="te-select"
          aria-label="Animasyon"
          value={custom.anim}
          onChange={e => setCustom({ anim: e.target.value as Anim })}
        >
          {ANIM_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="te-group">
        <span className="te-label">3 · Ana renk</span>
        <div className="te-colors" role="group" aria-label="Renk paleti">
          {PRESET_COLORS.map(c => (
            <button
              key={c.hex}
              className={'te-dot' + (custom.accent.toLowerCase() === c.hex ? ' on' : '')}
              style={{ background: c.hex }}
              title={c.label}
              aria-label={c.label}
              aria-pressed={custom.accent.toLowerCase() === c.hex}
              onClick={() => setCustom({ accent: c.hex })}
            />
          ))}
          <label className="te-picker" title="Kendi rengini seç">
            <input type="color" value={custom.accent} aria-label="Kendi rengini seç" onChange={e => setCustom({ accent: e.target.value })} />
            <span>Kendi rengim</span>
          </label>
        </div>
      </div>

      <input ref={imgInput} type="file" accept="image/*" hidden onChange={e => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={vidInput} type="file" accept="video/*,.mp4,.m4v,.webm,.mov" hidden onChange={e => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}

/** "Klipli" tema: çalan şarkının klibi arka planda oynar; kenar panel klibin renklerine uyar. */
function ClipPanel() {
  const track = useStore(s => s.tracks[s.current]);
  const hasClip = useThemeStore(s => (track ? !!s.clips[track.id] : false));
  const [busy, setBusy] = useState(false);
  const one = useRef<HTMLInputElement>(null);
  const many = useRef<HTMLInputElement>(null);
  const notify = useStore.getState().notify;

  const attachOne = async (f: File | undefined) => {
    if (!f || !track) return;
    if (!isVideoFile(f)) return notify('Bu bir video dosyası değil. MP4, WebM veya MOV seç.');
    await useThemeStore.getState().attachClip(track.id, f);
    notify('Klip bu şarkıya bağlandı.');
  };

  const attachMany = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    const { matched, unmatched } = await matchClipFiles(files);
    setBusy(false);
    if (matched && !unmatched.length) notify(matched + ' klip şarkılarla eşleştirildi.');
    else if (matched) notify(matched + ' klip eşleşti; ' + unmatched.length + ' tanesinin adına uyan şarkı bulunamadı.');
    else notify('Eşleşen şarkı bulunamadı. Klip dosyasının adı şarkı adıyla aynı olmalı.');
  };

  return (
    <div className="theme-extra clip-panel" aria-label="Klip ayarları">
      <div className="te-title">Klipli tema</div>
      <p className="te-hint">
        Şarkı değişince klip de değişir. Şarkıyla aynı adlı videoyu eklersen otomatik eşleşir.
      </p>
      <div className="te-current">
        <span>{track ? (hasClip ? 'Bu şarkının klibi var' : 'Bu şarkının klibi yok') : 'Önce bir şarkı çal'}</span>
      </div>
      <div className="te-row">
        <button className="btn" disabled={!track} onClick={() => one.current?.click()}>
          <Icon name="video" size={15} /> {hasClip ? 'Klibi değiştir' : 'Klip seç'}
        </button>
        {hasClip && track && (
          <button className="btn danger" onClick={() => useThemeStore.getState().removeClip(track.id)}>
            Kaldır
          </button>
        )}
      </div>
      <button className="btn" disabled={busy} onClick={() => many.current?.click()}>
        {busy ? 'Eşleştiriliyor…' : 'Klipleri otomatik eşleştir'}
      </button>
      <input ref={one} type="file" accept="video/*,.mp4,.m4v,.webm,.mov" hidden onChange={e => { void attachOne(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={many} type="file" accept="video/*,.mp4,.m4v,.webm,.mov" multiple hidden onChange={e => { void attachMany([...(e.target.files ?? [])]); e.target.value = ''; }} />
    </div>
  );
}

export default function ThemeExtras() {
  const theme = useStore(s => s.theme);
  if (theme === 'custom') return <CustomPanel />;
  if (theme === 'klip') return <ClipPanel />;
  return null;
}
