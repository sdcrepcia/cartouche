/** Offline app shell, updates, and "Install as an app" (the browser's prompt, or the Share sheet on iPhone and iPad). */
import { create } from 'zustand';

interface InstallPrompt extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallPrompt | null = null;
const VERSION_KEY = 'cartouche-version';

/**
 * How this browser can install the app right now, for the menus: 'prompt' (its own install dialog),
 * 'ios' (Share › Add to Home Screen, in Safari), or null (installed, or no way offered).
 */
export const useInstall = create<{ can: 'prompt' | 'ios' | null }>(() => ({ can: null }));
const refresh = () => useInstall.setState({ can: isInstalled() ? null : deferred ? 'prompt' : isIos() ? 'ios' : null });

export function setupPwa(onUpdated: () => void) {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallPrompt; refresh(); });
  window.addEventListener('appinstalled', () => { deferred = null; useInstall.setState({ can: null }); });
  matchMedia('(display-mode: standalone)').addEventListener?.('change', refresh);
  refresh();
  if (isInstalled()) navigator.storage?.persist?.().catch(() => {});
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('message', (e) => {
    const version = (e.data as { version?: string } | null)?.version;
    if (!version) return;
    try {
      const seen = localStorage.getItem(VERSION_KEY);
      localStorage.setItem(VERSION_KEY, version);
      if (seen && seen !== version) onUpdated();
    } catch { /* storage blocked */ }
  });
  navigator.serviceWorker.controller?.postMessage('version');
  window.addEventListener('load', async () => {
    const reg = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => null);
    if (reg?.waiting && navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      reg.waiting.postMessage('activate');
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg?.update().catch(() => {}); });
  });
}

export const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const isIosSafari = () =>
  isIos() && /Safari\\//.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|Instagram|Line\\/|GSA\\//.test(navigator.userAgent);

/**
 * Android TV document providers often report unknown MIME types for .gb/.gbc files.
 * Remove the picker filter on Android and iOS; the importer validates the actual file.
 */
export const fileAccept = (extensions: string) => (/Android|iPhone|iPad|iPod/.test(navigator.userAgent) ? undefined : extensions);

export const isIosBrowser = () => {
  const v = /OS (\\d+)_(\\d+)/.exec(navigator.userAgent);
  return isIos() && /CriOS|FxiOS|EdgiOS/.test(navigator.userAgent) && !!v && +v[1] * 100 + +v[2] >= 1604;
};

export const device = () => (/iPhone|iPod/.test(navigator.userAgent) ? 'iPhone' : 'iPad');

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const d = deferred;
  deferred = null;
  refresh();
  await d.prompt();
  return (await d.userChoice).outcome === 'accepted';
}
