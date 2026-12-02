import { useState } from 'react';
import { set, state, useS, toast } from '../store';
import { authenticate } from '../game';
import { isSoloServer } from '../net';
import { checkConfig, cloudConfig, saveCloudConfig, LS } from '../cloud/supabase';
import { cloud, cloudRecover, cloudResend, cloudSetNewPassword, cloudSignIn, cloudSignOut, cloudSignUp, deleteFromCloud, kick, resolve, restoreFromCloud, syncNow, useCloud } from '../cloud/sync';
const STATUS: Record<string, string> = { aus: 'Nicht angemeldet', bereit: 'Verbunden', sync: 'Synchronisiere …', offline: 'Offline – lokal gespeichert, Abgleich folgt', fehler: 'Achtung' };
const when = (t: number) => t ? new Date(t).toLocaleString('de-DE') : '–';
const rnd = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
/** Erstellt bzw. öffnet das an das Cloud-Konto gebundene lokale Solo-Konto (zufällige Zugangsdaten nur auf diesem Gerät). */
async function ensureLocalAccount(uid: string): Promise<string | null> {
  if (state.user && (state.screen === 'chars' || state.conn === 'ok') && state.screen !== 'title') return null;
  const key = 'nam.cloud.local.' + uid; let creds: { u: string; p: string } | null = null; try { creds = JSON.parse(LS(key) || 'null'); } catch { /* neu anlegen */ }
  if (creds) return await authenticate('login', creds.u, creds.p);
  for (let i = 0; i < 4; i++) { const c = { u: 'cloud' + rnd(8), p: rnd(28) }; const e = await authenticate('register', c.u, c.p); if (!e) { LS(key, JSON.stringify(c)); return null; } if (!/vergeben/i.test(e)) return e; }
  return 'Das lokale Konto konnte nicht angelegt werden.';
}
export function CloudScreen() {
  const c = useCloud(); const solo = useS(s => isSoloServer(s.settings.server)); const configured = !!cloudConfig();
  const [tab, setTab] = useState<'in' | 'up' | 'rec'>('in'); const [email, setEmail] = useState(c.email); const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState(LS('nam.cloud.url') || ''); const [key, setKey] = useState('');
  const back = () => set({ screen: state.user ? 'chars' : 'title' });
  const run = async (f: () => Promise<void>) => { setBusy(true); setMsg(''); try { await f(); } finally { setBusy(false); } };
  const login = () => run(async () => { const e = await cloudSignIn(email, pw); if (e) return setMsg(e); const l = await ensureLocalAccount(cloud.uid); if (l) return setMsg(l); kick(); set({ screen: 'chars' }); });
  const up = () => run(async () => { if (pw !== pw2) return setMsg('Passwörter stimmen nicht überein.'); const r = await cloudSignUp(email, pw); if (r.err) return setMsg(r.err); if (r.confirm) { setMsg('Fast geschafft: Wir haben dir eine E-Mail geschickt. Bestätige die Adresse über den Link und melde dich danach an.'); setTab('in'); } else await login(); });
  return <div className="app" style={{ background: 'radial-gradient(circle at 50% 30%,#16254a,#080c1a)' }}><div className="title"><div className="card col" style={{ width: 'min(440px,94vw)', background: 'var(--panel)', textAlign: 'left', maxHeight: '92dvh', overflow: 'auto' }}>
    <div className="b" style={{ fontSize: 20 }}>☁ Cloud-Konto</div>
    <div className="dim xs">Kostenlos. Synchronisiert Charaktere zwischen Android, iOS und PC. Ohne Cloud-Konto spielst du weiter als lokaler Gast – nichts wird hochgeladen.</div>
    {!solo && <div className="card err sm">Die Cloud-Synchronisation gilt für den Solo-Modus (lokal im Browser). Wechsle in den Optionen auf „Solo“.</div>}
    {!configured && <div className="col"><div className="sm">Die Cloud ist in dieser Version noch nicht eingerichtet. Trage die öffentlichen Zugangsdaten deines kostenlosen Supabase-Projekts ein (siehe docs/CLOUD_SETUP.md). Niemals den geheimen „service_role“-Schlüssel verwenden.</div>
      <input type="text" placeholder="Projekt-URL (https://….supabase.co)" value={url} onChange={e => setUrl(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <input type="text" placeholder="Öffentlicher anon-Schlüssel" value={key} onChange={e => setKey(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button className="btn pri" onClick={() => { const e = saveCloudConfig(url, key); if (e) setMsg(e); else { setMsg(''); toast('Cloud-Zugang gespeichert', 'ok'); set({}); } }}>Speichern</button>
      <span className="hidden">{String(!!checkConfig)}</span></div>}
    {configured && c.recovery && <div className="col"><b>Neues Passwort festlegen</b><input type="password" placeholder="Neues Passwort (min. 8 Zeichen)" value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" />
      <button className="btn pri" disabled={busy} onClick={() => run(async () => { const e = await cloudSetNewPassword(pw); if (e) setMsg(e); else { setPw(''); setTab('in'); } })}>Passwort speichern</button></div>}
    {configured && !c.recovery && !c.uid && solo && <div className="col">
      <div className="tabs">{([['in', 'Anmelden'], ['up', 'Registrieren'], ['rec', 'Passwort vergessen']] as const).map(([k, l]) => <button key={k} className={`tab${tab === k ? ' on' : ''}`} onClick={() => { setTab(k); setMsg(''); }}>{l}</button>)}</div>
      <input type="email" placeholder="E-Mail-Adresse" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" autoCapitalize="none" autoCorrect="off" inputMode="email" enterKeyHint="next" />
      {tab !== 'rec' && <input type="password" placeholder="Passwort" value={pw} onChange={e => setPw(e.target.value)} autoComplete={tab === 'up' ? 'new-password' : 'current-password'} enterKeyHint={tab === 'up' ? 'next' : 'go'} onKeyDown={e => e.key === 'Enter' && tab === 'in' && login()} />}
      {tab === 'up' && <input type="password" placeholder="Passwort wiederholen (min. 8 Zeichen)" value={pw2} onChange={e => setPw2(e.target.value)} autoComplete="new-password" onKeyDown={e => e.key === 'Enter' && up()} />}
      {tab === 'in' && <button className="btn pri" disabled={busy || !email || !pw} onClick={login}>{busy ? 'Bitte warten …' : 'Anmelden'}</button>}
      {tab === 'up' && <button className="btn pri" disabled={busy || !email || !pw} onClick={up}>{busy ? 'Bitte warten …' : 'Konto erstellen'}</button>}
      {tab === 'rec' && <button className="btn pri" disabled={busy || !email} onClick={() => run(async () => { const e = await cloudRecover(email); setMsg(e ?? 'Wenn die Adresse bekannt ist, wurde eine E-Mail mit einem Link zum Zurücksetzen versendet.'); })}>Link anfordern</button>}
      {tab === 'in' && email && <button className="btn sm" onClick={() => run(async () => { const e = await cloudResend(email); setMsg(e ?? 'Bestätigungsmail erneut gesendet.'); })}>Bestätigungsmail erneut senden</button>}
      {state.user && <div className="dim xs">Dein lokaler Spielstand ({state.user}) wird beim Anmelden mit dem Cloud-Konto verknüpft und hochgeladen – nichts geht verloren.</div>}</div>}
    {configured && !c.recovery && c.uid && <div className="col">
      <div className="sm"><b>{c.email}</b> · {STATUS[c.status]}</div><div className="dim xs">Letzter Abgleich: {when(c.last)}</div>
      <div className="row wrap"><button className="btn pri sm" disabled={c.status === 'sync'} onClick={() => void syncNow(true)}>Jetzt synchronisieren</button><button className="btn sm dng" onClick={() => cloudSignOut()}>Abmelden</button></div>
      {c.conflicts.map(k => <div key={k.id} className="card col" style={{ padding: 8 }}><b>{k.name}: Konflikt</b>
        <div className="xs">Dieses Gerät: Stufe {k.local.level} · {k.local.gold.toLocaleString('de')} Gold · {Math.round(k.local.playtime / 3600)} h · {when(k.local.at)}</div>
        <div className="xs">Cloud: Stufe {k.cloud.level} · {k.cloud.gold.toLocaleString('de')} Gold · {Math.round(k.cloud.playtime / 3600)} h · {when(k.cloud.at)}</div>
        <div className="row wrap"><button className="btn sm" onClick={() => resolve(k.id, 'local')}>Diesen Stand behalten</button><button className="btn sm" onClick={() => resolve(k.id, 'cloud')}>Cloud-Stand laden</button></div></div>)}
      {c.cloudOnly.length > 0 && <div className="col"><b className="sm">Nur in der Cloud</b>{c.cloudOnly.map(o => <div key={o.id} className="row card" style={{ padding: 6 }}><span className="grow xs">{o.name} · Stufe {o.level}</span><button className="btn sm" onClick={() => restoreFromCloud(o.id)}>Wiederherstellen</button><button className="btn sm dng" onClick={() => confirm(`${o.name} endgültig aus der Cloud löschen?`) && deleteFromCloud(o.id)}>Löschen</button></div>)}</div>}</div>}
    {(msg || c.msg) && <div className="sm err" role="alert">{msg || c.msg}</div>}
    <button className="btn" onClick={back}>Zurück</button></div></div></div>;
}
