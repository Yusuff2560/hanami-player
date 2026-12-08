import { useEffect, useState } from 'react';
import { Browser } from '@capacitor/browser';
import appPackage from '../../package.json';
import { isAndroidApp } from '../engine/deviceMusic';
import Icon from './Icon';

const RELEASE_API = 'https://api.github.com/repos/Yusuff2560/hanami-player/releases/latest';
const RELEASE_PAGE = 'https://github.com/Yusuff2560/hanami-player/releases/latest';
const CURRENT_VERSION = appPackage.version;

type UpdateState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'current'; version: string }
  | { kind: 'available'; version: string; manual: boolean }
  | { kind: 'downloading'; percent: number }
  | { kind: 'downloaded'; version: string }
  | { kind: 'error' };

type ReleaseInfo = { tag_name?: unknown; html_url?: unknown };

function parseVersion(value: string): number[] | null {
  const match = value.replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
  return match ? match.slice(1, 4).map(Number) : null;
}

function isNewerVersion(candidate: string, current: string): boolean {
  const next = parseVersion(candidate);
  const installed = parseVersion(current);
  if (!next || !installed) throw new Error('Geçersiz sürüm biçimi');
  for (let i = 0; i < 3; i += 1) {
    if (next[i] !== installed[i]) return next[i] > installed[i];
  }
  return false;
}

async function getLatestRelease(): Promise<{ version: string; url: string }> {
  const response = await fetch(RELEASE_API, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store'
  });
  if (!response.ok) throw new Error('Sürüm bilgisi alınamadı');
  const release = (await response.json()) as ReleaseInfo;
  const version = typeof release.tag_name === 'string' ? release.tag_name.replace(/^v/i, '') : '';
  const url = typeof release.html_url === 'string' && release.html_url.startsWith('https://github.com/')
    ? release.html_url
    : RELEASE_PAGE;
  if (!parseVersion(version)) throw new Error('Sürüm bilgisi okunamadı');
  return { version, url };
}

export default function UpdateControl() {
  const desktop = window.hanamiDesktop;
  const android = isAndroidApp();
  const [state, setState] = useState<UpdateState>({ kind: 'idle' });
  const [releaseUrl, setReleaseUrl] = useState(RELEASE_PAGE);

  useEffect(() => {
    if (!desktop) return;
    return desktop.onUpdateEvent(event => {
      switch (event.state) {
        case 'checking':
          setState({ kind: 'checking' });
          break;
        case 'current':
          setState({ kind: 'current', version: event.version ?? CURRENT_VERSION });
          break;
        case 'available':
          setState({ kind: 'available', version: event.version ?? '', manual: false });
          break;
        case 'downloading':
          setState({ kind: 'downloading', percent: Math.round(event.percent ?? 0) });
          break;
        case 'downloaded':
          setState({ kind: 'downloaded', version: event.version ?? '' });
          break;
        case 'error':
          setState({ kind: 'error' });
          break;
      }
    });
  }, [desktop]);

  if (!desktop && !android) return null;

  async function checkReleaseManually() {
    const latest = await getLatestRelease();
    setReleaseUrl(latest.url);
    if (isNewerVersion(latest.version, CURRENT_VERSION)) {
      setState({ kind: 'available', version: latest.version, manual: true });
    } else {
      setState({ kind: 'current', version: CURRENT_VERSION });
    }
  }

  async function checkForUpdates() {
    setState({ kind: 'checking' });
    try {
      if (desktop) {
        const result = await desktop.checkForUpdates();
        if (result.mode === 'auto' && !result.error) return;
      }
      await checkReleaseManually();
    } catch {
      setState({ kind: 'error' });
    }
  }

  async function openReleasePage() {
    if (android) {
      await Browser.open({ url: releaseUrl });
    } else {
      window.open(releaseUrl, '_blank', 'noopener,noreferrer');
    }
  }

  async function onClick() {
    try {
      if (state.kind === 'available') {
        if (state.manual) {
          await openReleasePage();
        } else if (desktop) {
          setState({ kind: 'downloading', percent: 0 });
          await desktop.downloadUpdate();
        }
        return;
      }
      if (state.kind === 'downloaded' && desktop) {
        desktop.installUpdate();
        return;
      }
      await checkForUpdates();
    } catch {
      setState({ kind: 'error' });
    }
  }

  let label = 'Sürümü denetle';
  let description = `Yüklü sürüm v${CURRENT_VERSION}; güncellemeleri denetle`;
  if (state.kind === 'checking') label = 'Kontrol ediliyor…';
  if (state.kind === 'current') {
    label = 'Güncel';
    description = `HANAMI v${state.version} güncel`;
  }
  if (state.kind === 'available') {
    label = state.manual ? `Yeni v${state.version}` : `v${state.version} var · indir`;
    description = state.manual
      ? `v${state.version} APK/kurulum dosyasını sürüm sayfasından indir`
      : `v${state.version} güncellemesini indir`;
  }
  if (state.kind === 'downloading') label = `İndiriliyor %${state.percent}`;
  if (state.kind === 'downloaded') {
    label = 'Yeniden başlatıp yükle';
    description = `v${state.version} indirildi; uygulamayı yeniden başlatıp yükle`;
  }
  if (state.kind === 'error') {
    label = 'Tekrar dene';
    description = 'Sürüm denetimi başarısız oldu; yeniden dene';
  }

  const busy = state.kind === 'checking' || state.kind === 'downloading';
  return (
    <button
      className={`update-control update-control-${state.kind}`}
      type="button"
      aria-label={description}
      title={description}
      aria-live="polite"
      disabled={busy}
      onClick={() => void onClick()}
    >
      <Icon name="refresh" size={15} />
      <span>{label}</span>
    </button>
  );
}
