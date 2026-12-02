import React, { useEffect, useRef, useState } from 'react';
import { CLASS_IDS, CLASS_BASE, ATTRS, ATTR_NAMES, NAME_RE, type ClassId, type Look } from '@nam/shared'; import { CLASSES } from '@nam/game-data';
import { drawBackground, drawCharacter, portraitUrl, drawWeather } from '../render'; import { audio } from '../audio';
import { UpdatePanel } from './UpdatePanel';
import { state, set, useS, loadToken, saveSettings, saveToken } from '../store';
import { isSoloServer, net } from '../net';
import { exportSoloBackup, importSoloBackup } from '../solo/idbstore';
import { parseSoloBackup } from '../solo/backup';
import { authenticate, tryResume, enterGame, logoutAccount, applySettings, quit, call } from '../game';
import { Win, Icon, Bar, skillIcon } from './kit';
function useCanvas(draw: (c: CanvasRenderingContext2D, w: number, h: number, t: number) => void, deps: any[] = []) {
  const ref = useRef<HTMLCanvasElement>(null); const fn = useRef(draw); fn.current = draw;
  useEffect(() => { const cv = ref.current!; const ctx = cv.getContext('2d')!; let raf = 0; const rs = () => { const d = Math.min(2, window.devicePixelRatio || 1); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); }; rs(); const ro = new ResizeObserver(rs); ro.observe(cv);
    const loop = (t: number) => { try { fn.current(ctx, cv.clientWidth, cv.clientHeight, t); } catch { /* Zeichenfehler ignorieren */ } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); ro.disconnect(); }; }, deps);
  return ref;
}
export function Title() {
  const ref = useCanvas((ctx, w, h, t) => { drawBackground(ctx, w, h, 'city', .02 + (t / 600000) % 1 * .0, 'clear', t, 'title'); drawWeather(ctx, w, h, 'rain', t); const x = (t / 40) % (w + 200) - 100; drawCharacter(ctx, x, h * .86, Math.max(.8, h / 600), { cls: 'dual_sword', look: { gender: 'f', face: 1, body: 1, hair: 3, hairColor: '#35e0ff', tattoo: 2, skin: '#e8c0a0' }, eq: { weapon: 'w_dual_sword_3', chest: 'a_chest_cloth_3', head: 'a_head_cloth_3' } as any, facing: 1, t, moving: true, attack: 0 }); });
  const token = useS(s => s.token); const user = useS(s => s.user); const [busy, setBusy] = useState(false);
  const moderationNotice = useS(s => s.toasts.find(notice => notice.kind === 'moderation'));
  const loadGame = async () => { audio.sfx('click'); if (token) { setBusy(true); const e = await tryResume(); setBusy(false); if (!e) return; } set({ screen: 'auth', authMode: 'login' }); };
  return <div className="app" onPointerDown={() => audio.unlock()}><canvas ref={ref} className="full" /><div className="title">
    <div className="logo">NewAgeMMO</div><div className="tag">Aurelia · Anno 2030 · Magie ist öffentlich</div>
    {moderationNotice && <div className="card err sm" role="alert">{moderationNotice.text}</div>}
    <div className="menu"><button className="btn pri" onClick={() => { audio.unlock(); audio.sfx('click'); set({ screen: 'auth', authMode: 'register' }); }}>▶ Neues Spiel</button>
      <button className="btn" disabled={busy} onClick={loadGame}>{busy ? 'Verbinde…' : '⟳ Spiel laden'}</button><button className="btn" onClick={() => { audio.sfx('click'); set({ screen: 'cloud' }); }}>☁ Cloud-Konto</button><button className="btn" onClick={() => { audio.sfx('click'); set({ screen: 'options' }); }}>⚙ Optionen</button><button className="btn dng" onClick={() => { audio.sfx('click'); quit(); }}>⏻ Verlassen</button></div>
    <div className="dim xs" style={{ position: 'absolute', bottom: 'calc(10px + var(--sab))' }}>Kostenlos · Keine Echtgeld-Shops · Alles erspielbar · v0.2 Alpha · Modus: {state.settings.server.startsWith('solo') ? 'Solo (lokal im Browser)' : 'Online'}</div></div></div>;
}
export function Bye() { return <div className="app"><div className="title"><div className="logo" style={{ fontSize: 48 }}>Bis bald!</div><div className="dim">Danke fürs Spielen. Du kannst dieses Fenster / die App jetzt schließen.</div><button className="btn" onClick={() => set({ screen: 'title' })}>Zurück zum Titel</button></div></div>; }
export function Auth() {
  const mode = useS(s => s.authMode); const [u, setU] = useState(''); const [p, setP] = useState(''); const [p2, setP2] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const bg = useCanvas((ctx, w, h, t) => { drawBackground(ctx, w, h, 'residential', .85, 'fog', t, 'auth'); });
  const go = async () => { setErr(''); if (mode === 'register' && p !== p2) return setErr('Passwörter stimmen nicht überein'); if (!u || !p) return setErr('Bitte alles ausfüllen'); setBusy(true); const e = await authenticate(mode, u.trim(), p); setBusy(false); if (e) { setErr(e); audio.sfx('error'); } else audio.sfx('notify'); };
  return <div className="app"><canvas ref={bg} className="full" /><div className="title"><div className="card col" style={{ width: 'min(380px,92vw)', background: 'var(--panel)' }}>
    <div className="b" style={{ fontSize: 20 }}>{mode === 'register' ? 'Neues Spiel – Account anlegen' : 'Spiel laden – Anmelden'}</div>
    <input type="text" placeholder="Benutzername" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" value={u} onChange={e => setU(e.target.value)} autoComplete="username" maxLength={20} /><input type="password" placeholder="Passwort (min. 6 Zeichen)" value={p} onChange={e => setP(e.target.value)} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} onKeyDown={e => e.key === 'Enter' && mode === 'login' && go()} />
    {mode === 'register' && <input type="password" placeholder="Passwort wiederholen" value={p2} onChange={e => setP2(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} />}
    {err && <div className="err">{err}</div>}<button className="btn pri" disabled={busy} onClick={go}>{busy ? 'Bitte warten…' : mode === 'register' ? 'Account erstellen' : 'Anmelden'}</button>
    <button className="btn sm" onClick={() => set({ authMode: mode === 'register' ? 'login' : 'register' })}>{mode === 'register' ? 'Ich habe schon einen Account' : 'Neuen Account anlegen'}</button><button className="btn sm" onClick={() => set({ screen: 'title' })}>← Zurück</button></div></div></div>;
}
export function CharSelect() {
  const chars = useS(s => s.chars); const user = useS(s => s.user); const [sel, setSel] = useState(state.createSlot); const [err, setErr] = useState(''); const [del, setDel] = useState(''); const [busy, setBusy] = useState(false);
  const bg = useCanvas((ctx, w, h, t) => { drawBackground(ctx, w, h, 'arena', .7, 'clear', t, 'cs'); const c = chars.find((ch, index) => (ch.slot ?? index) === sel); if (c) drawCharacter(ctx, w * .5, h * .82, Math.max(1.2, h / 380), { cls: c.cls, look: c.look, eq: c.eq || {}, facing: 1, t, moving: false, attack: 0 }); }, [sel, chars]);
  const c = chars.find((ch, index) => (ch.slot ?? index) === sel); const play = async () => { setBusy(true); const e = await enterGame(c.id); setBusy(false); if (e) setErr(e); };
  return <div className="app"><canvas ref={bg} className="full" /><div className="hud" style={{ pointerEvents: 'none' }}>
    <div className="card col" style={{ position: 'absolute', left: 'calc(10px + var(--sal))', top: 'calc(10px + var(--sat))', width: 'min(300px,50vw)' }}><div className="b">Charakterauswahl · {user}</div>
      {[0, 1, 2].map(i => { const ch = chars.find((ch, index) => (ch.slot ?? index) === i); return <div key={i} className={`card row${sel === i ? ' sel' : ''}`} style={{ cursor: 'pointer' }} onClick={() => { audio.sfx('click'); setSel(i); setDel(''); }}>{ch ? <><img src={portraitUrl(ch.cls, ch.look, ch.eq || {}, 56)} width={44} height={44} style={{ borderRadius: 8 }} /><div className="grow"><div className="b">{ch.name}</div><div className="dim xs">{CLASSES[ch.cls as ClassId].name} · Lv {ch.level}{ch.prestige ? ` · P${ch.prestige}` : ''}</div></div></> : <div className="dim grow">Leerer Platz {i + 1}</div>}</div>; })}
      <button className="btn sm" onClick={() => set({ screen: 'cloud' })}>☁ Cloud-Konto</button><button className="btn sm" onClick={() => { logoutAccount(); }}>← Abmelden</button></div>
    <div className="card col c" style={{ position: 'absolute', right: 'calc(10px + var(--sar))', bottom: 'calc(10px + var(--sab))', width: 'min(300px,60vw)', pointerEvents: 'auto' }}>
      {c ? <><div className="b" style={{ fontSize: 18 }}>{c.name}</div><div className="dim">{CLASSES[c.cls as ClassId].name} · Level {c.level}</div>{err && <div className="err">{err}</div>}<button className="btn pri" disabled={busy} onClick={play}>{busy ? 'Lade…' : '▶ Spielen'}</button>
        {del === '' ? <button className="btn sm dng" onClick={() => setDel(' ')}>Löschen…</button> : <><input type="text" placeholder={`„${c.name}“ eintippen zum Löschen`} value={del.trim()} onChange={e => setDel(e.target.value)} /><button className="btn sm dng" onClick={async () => { const r = await call('deleteChar', { id: c.id, confirm: del.trim() }); if (r) { set({ chars: r.chars }); setDel(''); setSel(0); } }}>Endgültig löschen</button></>}</>
        : <><div className="dim">Dieser Platz ist frei.</div><button className="btn pri" onClick={() => { audio.sfx('click'); set({ screen: 'create', createSlot: sel }); }}>✚ Neuen Charakter erstellen</button></>}</div></div></div>;
}
const SKIN = ['#f3d4b8', '#e8c0a0', '#d9a77f', '#b98560', '#8f5f40', '#5c3a26', '#c9d9e8', '#a8d8a0']; const HAIRC = ['#1a1a1a', '#5a3a22', '#a8652a', '#e8c46a', '#d8d8d8', '#aa3311', '#35e0ff', '#c46cff', '#ff5de0', '#5ee06a'];
const N1 = ['Ka', 'Ly', 'Mo', 'Ri', 'Se', 'Tha', 'Vi', 'Zo', 'Ar', 'Ni', 'Dra', 'El'], N2 = ['ren', 'ra', 'lin', 'dor', 'xis', 'na', 'ven', 'kai', 'mar', 'th'], N3 = ['', 'a', 'us', 'is', 'on'];
const rn = () => N1[Math.random() * N1.length | 0] + N2[Math.random() * N2.length | 0] + N3[Math.random() * N3.length | 0];
export function CharCreate() {
  const slot = useS(s => s.createSlot); const [cls, setCls] = useState<ClassId>('dark_mage'); const [name, setName] = useState(rn()); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [look, setLook] = useState<Look>({ gender: 'm', face: 0, body: 1, hair: 2, hairColor: HAIRC[2], tattoo: 0, skin: SKIN[1] });
  const cur = (k: keyof Look, d: number, max: number) => setLook(l => ({ ...l, [k]: ((l[k] as number) + d + max) % max })); const cd = CLASSES[cls]; const cb = CLASS_BASE[cls];
  const pv = useCanvas((ctx, w, h, t) => { drawBackground(ctx, w, h, 'crystal', .6, 'clear', t, 'cc'); drawCharacter(ctx, w / 2, h * .9, Math.max(1.2, h / 330), { cls, look, eq: { weapon: `w_${cls}_0` } as any, facing: 1, t, moving: false, attack: 0, emote: undefined }); }, [cls, look]);
  const create = async () => { setErr(''); if (!NAME_RE.test(name.trim())) return setErr('Name: 3–16 Zeichen (Buchstaben, Zahlen, _ -)'); setBusy(true); const r = await call('createChar', { name: name.trim(), cls, look, slot }, true); if (!r) { setBusy(false); return setErr('Charakter konnte nicht erstellt werden. Bitte Verbindung prüfen und erneut versuchen.'); } if ((r as any).t === 'err') { setBusy(false); return; } set({ chars: r.chars, screen: 'chars' }); audio.sfx('levelup'); setBusy(false); };
  const Pick = ({ label, k, max }: { label: string; k: keyof Look; max: number }) => <div className="row"><span className="grow">{label}</span><button className="btn sm" onClick={() => { audio.sfx('click'); cur(k, -1, max); }}>◀</button><span style={{ width: 22, textAlign: 'center' }}>{(look[k] as number) + 1}</span><button className="btn sm" onClick={() => { audio.sfx('click'); cur(k, 1, max); }}>▶</button></div>;
  return <div className="app" style={{ background: '#0b0f1e' }}><div className="hud ccscroll" style={{ pointerEvents: 'auto' }}><div className="cc" style={{ minHeight: '100%' }}>
    <div className="col scroll"><div className="b" style={{ fontSize: 17 }}>Klasse wählen</div><div className="col" style={{ gap: 5 }}>{CLASS_IDS.map(c => <div key={c} className={`card row${cls === c ? ' sel' : ''}`} style={{ cursor: 'pointer', padding: 7 }} onClick={() => { audio.sfx('click'); setCls(c); }}><span style={{ width: 10, height: 34, borderRadius: 4, background: CLASSES[c].color }} /><div><div className="b">{CLASSES[c].name}</div><div className="dim xs">{CLASSES[c].role}</div></div></div>)}</div></div>
    <div className="col"><div className="ccprev" style={{ position: 'relative', flex: 1, minHeight: 260, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--line)' }}><canvas ref={pv} className="full" /></div>
      <div className="card"><div className="b" style={{ color: cd.color }}>{cd.name}</div><div className="dim sm">{cd.desc}</div><div className="row wrap" style={{ marginTop: 6 }}>{cd.skills.slice(0, 6).map(s => <div key={s.id} className="slot" title={s.name + ': ' + s.desc} style={{ width: 40, height: 40 }}><Icon shape={s.icon.shape} color={s.icon.color} size={34} /></div>)}</div>
        <div className="sm dim" style={{ marginTop: 6 }}>{cd.skills.length} aktive Skills · {cd.passives.length} Passive · Ressource: {cd.resource} · {cb.melee ? 'Nahkampf' : 'Fernkampf'}</div><div className="row wrap xs" style={{ marginTop: 4 }}>{ATTRS.map(a => <span key={a} className="pill">{ATTR_NAMES[a].slice(0, 4)} {cb.attrs[a]}</span>)}</div></div></div>
    <div className="col scroll"><div className="b" style={{ fontSize: 17 }}>Aussehen</div><input type="text" value={name} maxLength={16} autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="done" onChange={e => setName(e.target.value)} placeholder="Name" /><button className="btn sm" onClick={() => { audio.sfx('click'); setName(rn()); }}>🎲 Zufallsname</button>
      <div className="row"><span className="grow">Geschlecht</span>{(['m', 'f'] as const).map(g => <button key={g} className={`btn sm${look.gender === g ? ' on' : ''}`} onClick={() => setLook(l => ({ ...l, gender: g }))}>{g === 'm' ? 'Männlich' : 'Weiblich'}</button>)}</div>
      <Pick label="Gesicht" k="face" max={6} /><Pick label="Körperbau" k="body" max={4} /><Pick label="Frisur" k="hair" max={10} /><Pick label="Tattoo" k="tattoo" max={7} />
      <div className="dim sm">Haarfarbe</div><div className="row wrap">{HAIRC.map(c => <div key={c} className={`swatch${look.hairColor === c ? ' on' : ''}`} style={{ background: c }} onClick={() => setLook(l => ({ ...l, hairColor: c }))} />)}</div>
      <div className="dim sm">Hautton</div><div className="row wrap">{SKIN.map(c => <div key={c} className={`swatch${look.skin === c ? ' on' : ''}`} style={{ background: c }} onClick={() => setLook(l => ({ ...l, skin: c }))} />)}</div>
      {err && <div className="err" role="alert">{err}</div>}<div className="col ccact"><button className="btn pri" disabled={busy} onClick={create}>{busy ? 'Erstelle…' : `✔ Charakter erstellen (Platz ${slot + 1})`}</button><button className="btn sm" onClick={() => set({ screen: 'chars' })}>← Abbrechen</button></div></div></div></div></div>;
}
const ONLINE_DEFAULT = ((import.meta as any).env?.VITE_DEFAULT_SERVER as string) || (location.protocol === 'https:' ? 'wss://' : 'ws://') + (location.hostname.endsWith('github.io') ? 'newagemmo.onrender.com' : location.host);
const VOLUMES = [['master', 'Gesamtlautstärke'], ['music', 'Musik'], ['ambience', 'Umgebungsgeräusche'], ['sfx', 'Soundeffekte']] as const;

interface CapacitorBackup {
  isPluginAvailable(name: string): boolean;
  Plugins: {
    Filesystem: {
      writeFile(options: { path: string; data: string; directory: 'CACHE'; encoding: 'utf8' }): Promise<{ uri: string }>;
    };
    Share: { share(options: { title: string; files: string[] }): Promise<unknown> };
  };
}

async function saveBackupFile(json: string) {
  const filename = 'newagemmo-solo-' + new Date().toISOString().slice(0, 10) + '.json';
  const capacitor = (window as Window & { Capacitor?: CapacitorBackup }).Capacitor;
  if (capacitor?.isPluginAvailable('Filesystem') && capacitor.isPluginAvailable('Share')) {
    const { Filesystem, Share } = capacitor.Plugins;
    const { uri } = await Filesystem.writeFile({ path: filename, data: json, directory: 'CACHE', encoding: 'utf8' });
    await Share.share({ title: 'NewAgeMMO-Solo-Sicherung', files: [uri] });
    return;
  }

  const file = new File([json], filename, { type: 'application/json' });
  if (capacitor && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SoloBackupOptions() {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ name: string; json: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setStatus(null);
    try { await action(); } catch (error) {
      setStatus({ text: error instanceof Error ? error.message : 'Der Solo-Spielstand konnte nicht verarbeitet werden.', error: true });
    } finally { setBusy(false); }
  };

  const download = () => run(async () => {
    await net.closeSolo();
    await saveBackupFile(await exportSoloBackup());
    setStatus({ text: 'Die Solo-Sicherung wurde erstellt.' });
  });

  const choose = (file: File) => run(async () => {
    setPending(null);
    const json = await file.text();
    parseSoloBackup(json);
    setPending({ name: file.name, json });
  });

  const restore = () => {
    if (!pending) return;
    void run(async () => {
      await net.closeSolo();
      await importSoloBackup(pending.json);
      saveToken('solo:', '');
      if (isSoloServer(state.settings.server)) set({ token: '' });
      setPending(null);
      setStatus({ text: 'Solo-Spielstand wiederhergestellt. Anmelden kannst du dich mit dem Benutzernamen und Passwort aus der Sicherung.' });
    });
  };

  return <section className="col" aria-label="Solo-Spielstand sichern">
    <div className="b">Solo-Spielstand</div>
    <div className="dim xs">Sichere deine lokalen Konten, Charaktere und ihren Fortschritt als Datei. Bewahre sie privat auf.</div>
    <div className="row wrap">
      <button className="btn sm" disabled={busy} onClick={download}>Sicherung exportieren</button>
      <button className="btn sm" disabled={busy} onClick={() => input.current?.click()}>Sicherung auswählen</button>
    </div>
    <input ref={input} type="file" accept=".json,application/json" hidden onChange={e => {
      const file = e.currentTarget.files?.[0];
      e.currentTarget.value = '';
      if (file) void choose(file);
    }} />
    {pending && <div className="card col">
      <div>„{pending.name}“ ersetzt den gesamten Solo-Spielstand in diesem Browser.</div>
      <div className="row wrap">
        <button className="btn sm dng" disabled={busy} onClick={restore}>Solo-Spielstand ersetzen</button>
        <button className="btn sm" disabled={busy} onClick={() => setPending(null)}>Abbrechen</button>
      </div>
    </div>}
    {status && <div className={status.error ? 'err' : 'dim sm'} role={status.error ? 'alert' : 'status'}>{status.text}</div>}
  </section>;
}

export function OptionsBody({ ingame }: { ingame?: boolean }) {
  const s = useS(x => x.settings);
  const up = (p: Partial<typeof s>) => {
    const settings = { ...state.settings, ...p };
    set(settings.server === state.settings.server ? { settings } : { settings, token: loadToken(settings.server) });
    applySettings();
  };
  return <div className="col">{VOLUMES.map(([key, label]) => <label key={key}>
    <span className="row"><span className="grow">{label}</span><span className="dim" aria-hidden="true">{Math.round(s[key] * 100)}%</span></span>
    <input type="range" min={0} max={1} step={.05} value={s[key]} onChange={e => up({ [key]: +e.target.value })}
      onPointerUp={key === 'sfx' ? () => { audio.unlock(); audio.sfx('click'); } : undefined} />
  </label>)}
    <div className="row"><span className="grow">Schadenszahlen anzeigen</span><button className={`btn sm${s.showDmg ? ' on' : ''}`} onClick={() => up({ showDmg: !s.showDmg })}>{s.showDmg ? 'An' : 'Aus'}</button></div>
    <div className="row"><span className="grow">Bildschirmwackeln</span><button className={`btn sm${s.shake ? ' on' : ''}`} onClick={() => up({ shake: !s.shake })}>{s.shake ? 'An' : 'Aus'}</button></div>
    <div className="row"><span className="grow">Grafikqualität (Partikel)</span><button className="btn sm" onClick={() => up({ quality: s.quality === 'high' ? 'low' : 'high' })}>{s.quality === 'high' ? 'Hoch' : 'Niedrig (Akku)'}</button></div>
    <div><div className="row"><span className="grow">Kartengrafik (3D-Gebäude)</span></div><div className="row wrap">{([['auto', 'Automatisch'], ['low', 'Niedrig'], ['medium', 'Mittel'], ['high', 'Hoch']] as const).map(([id, label]) => <button key={id} className={`btn sm${s.mapQuality === id ? ' on' : ''}`} onClick={() => up({ mapQuality: id })}>{label}</button>)}</div><div className="dim xs">Automatisch wählt nach Gerät und senkt die Qualität bei niedriger Bildrate. Niedrig spart Akku (weniger Gebäude, keine Schatten und Bäume).</div></div>
    <div><div className="row"><span className="grow">Oberflächengröße</span><span className="dim">{Math.round(s.uiScale * 100)}%</span></div><input type="range" min={.8} max={1.4} step={.05} value={s.uiScale} onChange={e => up({ uiScale: +e.target.value })} /></div>
    {!ingame && <div><div className="dim sm">Spielmodus</div><div className="row wrap"><button className={`btn sm${isSoloServer(s.server) ? ' on' : ''}`} onClick={() => up({ server: 'solo:' })}>Solo (lokal, offline)</button><button className={`btn sm${isSoloServer(s.server) ? '' : ' on'}`} onClick={() => up({ server: ONLINE_DEFAULT })}>Online (Multiplayer)</button></div><div className="dim xs">Solo: dein Spielstand liegt lokal im Browser (IndexedDB), kein Server nötig. Online: gemeinsame Welt mit anderen Spielern.</div><div className="dim sm">Serveradresse (WebSocket)</div><input type="text" value={s.server} onChange={e => up({ server: e.target.value.trim() })} placeholder="wss://dein-server.example" /></div>}
    {!ingame && isSoloServer(s.server) && <SoloBackupOptions />}
    <button className="btn sm" onClick={() => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch { /* */ } }}>⛶ Vollbild</button>
    <div className="hr" /><UpdatePanel />
    <div className="dim xs">Steuerung: Tippen/Klicken auf Boden = laufen · auf Gegner = angreifen · Skills 1–6 / Tasten 1–6 · Leertaste = Auto-Angriff · I Inventar, C Charakter, M Karte, Q Quests, Enter Chat.</div></div>;
}
export function OptionsScreen() { return <div className="app" style={{ background: 'radial-gradient(circle at 50% 30%,#16254a,#080c1a)' }}><div className="title"><div className="card col" style={{ width: 'min(440px,94vw)', background: 'var(--panel)', textAlign: 'left', maxHeight: '92vh', overflow: 'auto' }}><div className="b" style={{ fontSize: 20 }}>⚙ Optionen</div><OptionsBody /><button className="btn pri" onClick={() => { saveSettings(); set({ screen: 'title' }); }}>Fertig</button></div></div></div>; }
void Bar; void skillIcon;
