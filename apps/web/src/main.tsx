import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BUILD, ensureWorker, nativeApp, remoteBuild, remoteComplete, startUpdates } from './update';
import { UpdateBanner } from './ui/UpdatePanel';
import { App } from './App';
import { startAccount } from './game';
import { startViewportSync } from './viewport';
import { startPerfMonitor } from './perf';
import { loadSprites } from './render';
import { state as gameState } from './store';
import './styles.css';

startViewportSync();
setTimeout(loadSprites, 800); // Sprite-Atlas (≈200 KB) nach dem ersten Bild nachladen
// Schrift für HUD/Canvas früh anfordern (font-display: swap; fehlt sie, greifen die Systemschriften).
try { void document.fonts.load('700 14px "NAM UI"'); void document.fonts.load('600 14px "NAM UI"'); } catch { /* ältere Browser */ }
startPerfMonitor(() => (gameState.settings.quality === 'low' ? 1 : 0));
function Client() {
  useEffect(() => { startUpdates(); }, []);
  return <>
    <App />
    <UpdateBanner />
  </>;
}

const root = createRoot(document.getElementById('root')!);
function launch() {
  startAccount();
  root.render(<Client />);
}

let checking = false;
let retry: number | undefined;
async function boot() {
  if (checking) return;
  checking = true;
  window.clearTimeout(retry);
  root.render(<p role="status">Spielversion wird geprüft …</p>);
  try {
    const remote = await remoteBuild();
    if (remote === BUILD.buildId) {
      window.removeEventListener('online', boot);
      launch();
      return;
    }
    void ensureWorker().catch(() => undefined);
    const next = new URL(location.href);
    if (!await remoteComplete(remote)) throw new Error('incomplete deployment');
    next.searchParams.set('build', remote);
    if (next.searchParams.has('reload') && next.searchParams.get('reload') !== ''
      && Date.now() - Number(next.searchParams.get('reload')) < 15_000) throw new Error('deployment propagating');
    next.searchParams.set('reload', String(Date.now()));
    location.replace(next.href);
  } catch {
    root.render(<div role="alert">Aktuelle Spielversion nicht erreichbar. <button onClick={() => void boot()}>Erneut versuchen</button></div>);
    retry = window.setTimeout(boot, 15_000);
  } finally {
    checking = false;
  }
}
if (import.meta.env.DEV || nativeApp) {
  launch();
} else {
  window.addEventListener('online', boot);
  void boot();
}
