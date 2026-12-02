import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { startUpdates } from './update';
import { UpdateBanner } from './ui/UpdatePanel';
import { App } from './App';
import { startAccount } from './game';
import { invalidateLegacySaves } from './account';
import { startViewportSync } from './viewport';
import './styles.css';

startViewportSync();
invalidateLegacySaves();


function Client() {
  useEffect(() => { startUpdates(); }, []);
  return <>
    <App />
    <UpdateBanner />
  </>;
}

const root = createRoot(document.getElementById('root')!);
async function boot() {
  root.render(<p role="status">Spielversion wird geprüft …</p>);
  try {
    const version = await fetch(new URL('version.json?t=' + Date.now(), document.baseURI), { cache: 'no-store' });
    if (!version.ok) throw new Error('version');
    const remote = await version.json();
    if (typeof __NAM_BUILD__ !== 'undefined' && remote.buildId !== __NAM_BUILD__.buildId) {
      const registration = await navigator.serviceWorker?.getRegistration();
      await registration?.update().catch(() => undefined);
      const next = new URL(location.href);
      if (next.searchParams.get('build') === remote.buildId) throw new Error('update');
      next.searchParams.set('build', remote.buildId);
      location.replace(next.href);
      return;
    }
    startAccount();
    root.render(<Client />);
  } catch {
    root.render(<div role="alert">Aktuelle Spielversion nicht erreichbar. <button onClick={() => void boot()}>Erneut versuchen</button></div>);
  }
}
if (import.meta.env.DEV) {
  startAccount();
  root.render(<Client />);
} else {
  void boot();
}
