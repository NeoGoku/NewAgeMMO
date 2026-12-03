import { buzz } from '../haptic';
import { saveTutorial } from '../tutorial';
import React, { useEffect, useRef, useState } from 'react';
import { CLASS_IDS, CLASS_BASE, ATTRS, ATTR_NAMES, NAME_RE, type ClassId, type Look } from '@nam/shared'; import { CLASSES } from '@nam/game-data';
import { drawBackground, drawCharacter, portraitUrl, drawWeather } from '../render'; import { audio } from '../audio';
import { UpdatePanel } from './UpdatePanel';
import { state, set, useS, saveSettings } from '../store';
import { PASSWORD_MIN, supabase } from '../account';
import { accountLogin, enterGame, logoutAccount, applySettings, call, renewRecoveryCodes } from '../game';
import { Icon } from './kit';
function useCanvas(draw: (c: CanvasRenderingContext2D, w: number, h: number, t: number) => void, deps: any[] = []) {
  const ref = useRef<HTMLCanvasElement>(null); const fn = useRef(draw); fn.current = draw;
  useEffect(() => { const cv = ref.current!; const ctx = cv.getContext('2d')!; let raf = 0; const rs = () => { const d = Math.min(2, window.devicePixelRatio || 1); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); }; rs(); const ro = new ResizeObserver(rs); ro.observe(cv);
    const loop = (t: number) => { try { fn.current(ctx, cv.clientWidth, cv.clientHeight, t); } catch { /* Zeichenfehler ignorieren */ } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); ro.disconnect(); }; }, deps);
  return ref;
}
const authLabels = { login: 'Anmelden', register: 'Konto erstellen', recover: 'Passwort zurücksetzen' };

export function Auth() {
  const moderation = useS(s => s.toasts.find(notice => notice.kind === 'moderation'));
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const bg = useCanvas((ctx, w, h, t) => drawBackground(ctx, w, h, 'city', .7, 'fog', t, 'auth'));

  function changeMode(next: typeof mode) {
    setMode(next);
    setPassword('');
    setCode('');
    setError('');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (mode !== 'login' && password.length < PASSWORD_MIN) {
      setError(`Das Passwort braucht mindestens ${PASSWORD_MIN} Zeichen.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const failure = await accountLogin(mode, mode === 'recover'
        ? { username: username.trim(), code, password }
        : { username: username.trim(), password });
      if (failure) setError(failure);
    } catch {
      setError('Die Verbindung ist fehlgeschlagen. Bitte versuche es erneut.');
    } finally { setBusy(false); }
  }

  return <div className="app" onPointerDown={() => audio.unlock()}>
    <canvas ref={bg} className="full" />
    <div className="title">
      <div className="logo">NewAgeMMO</div>
      <form className="card col" style={{ width: 'min(380px,92vw)', background: 'var(--panel)', textAlign: 'left', maxHeight: '70dvh', overflow: 'auto' }} onSubmit={submit}>
        <h1 className="b" style={{ fontSize: 20, margin: 0 }}>{authLabels[mode]}</h1>
        {moderation && <div className="err" role="alert">{moderation.text}</div>}
        {!supabase && <div className="err" role="alert">Die Kontoanmeldung ist derzeit nicht konfiguriert.</div>}
        <label className="col">Benutzername<input type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={200} value={username} onChange={event => setUsername(event.target.value)} /></label>
        {mode === 'recover' && <label className="col">Wiederherstellungscode<input type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} required placeholder="XXXX-XXXX-XXXX-XXXX" value={code} onChange={event => setCode(event.target.value)} /></label>}
        <label className="col">{mode === 'recover' ? 'Neues Passwort' : 'Passwort'}<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required maxLength={72} value={password} onChange={event => setPassword(event.target.value)} /></label>
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn pri" disabled={busy || !supabase}>{busy ? 'Bitte warten…' : authLabels[mode]}</button>
        {mode !== 'login' && <button className="btn sm" type="button" disabled={busy} onClick={() => changeMode('login')}>Zur Anmeldung</button>}
        {mode === 'login' && <>
          <button className="btn sm" type="button" disabled={busy} onClick={() => changeMode('register')}>Konto erstellen</button>
          <button className="btn sm" type="button" disabled={busy} onClick={() => changeMode('recover')}>Passwort vergessen?</button>
          <button className="btn sm" type="button" disabled={busy} onClick={() => set({ screen: 'options' })}>Optionen</button>
        </>}
      </form>
    </div>
  </div>;
}

/** Einmalige Anzeige der Wiederherstellungscodes (nach Registrierung, Zurücksetzen oder Erneuern). */
export function CodesScreen() {
  const codes = useS(s => s.newCodes) ?? [];
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const bg = useCanvas((ctx, w, h, t) => drawBackground(ctx, w, h, 'city', .7, 'fog', t, 'codes'));
  const text = codes.join('\n');
  return <div className="app"><canvas ref={bg} className="full" />
    <div className="title">
      <form className="card col" style={{ width: 'min(380px,92vw)', background: 'var(--panel)', textAlign: 'left', maxHeight: '86dvh', overflow: 'auto' }} onSubmit={event => { event.preventDefault(); set({ newCodes: null }); }}>
        <h1 className="b" style={{ fontSize: 20, margin: 0 }}>Wiederherstellungscodes</h1>
        <div className="dim sm">Ohne E-Mail sind diese Codes der einzige Weg, ein vergessenes Passwort zurückzusetzen. Jeder Code funktioniert einmal. Bewahre sie sicher auf – sie werden nicht erneut angezeigt.</div>
        <div className="col" style={{ fontFamily: 'monospace', fontSize: 16, userSelect: 'all' }} data-testid="recovery-codes">{codes.map(c => <div key={c}>{c}</div>)}</div>
        <button className="btn sm" type="button" onClick={() => { void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => undefined); }}>{copied ? 'Kopiert' : 'Kopieren'}</button>
        <label className="row"><input type="checkbox" checked={saved} onChange={event => setSaved(event.target.checked)} /> Ich habe die Codes gesichert</label>
        <button className="btn pri" disabled={!saved}>Weiter</button>
      </form>
    </div></div>;
}
function RecoveryControl() {
  const count = useS(s => s.recoveryCodes);
  const [open, setOpen] = useState(false); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const renew = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    const failure = await renewRecoveryCodes(password);
    setBusy(false); if (failure) setError(failure); else { setOpen(false); setPassword(''); }
  };
  return <>
    {count === 0 && <div className="err sm" role="status">Keine Wiederherstellungscodes – ohne sie ist ein vergessenes Passwort nicht rücksetzbar.</div>}
    {!open ? <button className="btn sm" onClick={() => setOpen(true)}>{count === 0 ? 'Wiederherstellungscodes erstellen' : `Codes erneuern (${count} übrig)`}</button>
      : <form className="col" onSubmit={renew}>
        <input type="password" autoComplete="current-password" placeholder="Passwort zur Bestätigung" required maxLength={200} value={password} onChange={event => setPassword(event.target.value)} />
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn sm pri" disabled={busy}>Neue Codes erstellen</button>
      </form>}
  </>;
}
export function CharSelect() {
  const chars = useS(s => s.chars); const user = useS(s => s.user); const [sel, setSel] = useState(state.createSlot); const [err, setErr] = useState(''); const [del, setDel] = useState(''); const [busy, setBusy] = useState(false);
  const bg = useCanvas((ctx, w, h, t) => { drawBackground(ctx, w, h, 'arena', .7, 'clear', t, 'cs'); const c = chars.find((ch, index) => (ch.slot ?? index) === sel); if (c) drawCharacter(ctx, w * .5, h * .82, Math.max(1.2, h / 380), { cls: c.cls, look: c.look, eq: c.eq || {}, facing: 1, t, moving: false, attack: 0 }); }, [sel, chars]);
  const c = chars.find((ch, index) => (ch.slot ?? index) === sel); const play = async () => { setBusy(true); const e = await enterGame(c.id); setBusy(false); if (e) setErr(e); };
  return <div className="app"><canvas ref={bg} className="full" /><div className="hud" style={{ pointerEvents: 'none' }}>
    <div className="card col" style={{ position: 'absolute', left: 'calc(10px + var(--sal))', top: 'calc(10px + var(--sat))', width: 'min(300px,50vw)' }}><div className="b">Charakterauswahl · {user}</div>
      {[0, 1, 2].map(i => { const ch = chars.find((ch, index) => (ch.slot ?? index) === i); return <div key={i} className={`card row${sel === i ? ' sel' : ''}`} style={{ cursor: 'pointer' }} onClick={() => { audio.sfx('click'); setSel(i); setDel(''); }}>{ch ? <><img src={portraitUrl(ch.cls, ch.look, ch.eq || {}, 56)} width={44} height={44} style={{ borderRadius: 8 }} /><div className="grow"><div className="b">{ch.name}</div><div className="dim xs">{CLASSES[ch.cls as ClassId].name} · Lv {ch.level}{ch.prestige ? ` · P${ch.prestige}` : ''}</div></div></> : <div className="dim grow">Leerer Platz {i + 1}</div>}</div>; })}
      <RecoveryControl />
      <button className="btn sm" disabled={busy} onClick={() => void logoutAccount()}>Abmelden</button></div>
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
const VOLUMES = [['master', 'Gesamtlautstärke'], ['music', 'Musik'], ['ambience', 'Umgebung (Wetter, Ort)'], ['sfx', 'Effekte (Kampf, Zauber, Beute)'], ['ui', 'Oberfläche']] as const;

export function OptionsBody() {
  const s = useS(x => x.settings);
  const up = (p: Partial<typeof s>) => {
    const settings = { ...state.settings, ...p };
    set({ settings });
    applySettings();
  };
  return <div className="col">{VOLUMES.map(([key, label]) => <label key={key}>
    <span className="row"><span className="grow">{label}</span><span className="dim" aria-hidden="true">{Math.round(s[key] * 100)}%</span></span>
    <input type="range" min={0} max={1} step={.05} value={s[key]} onChange={e => up({ [key]: +e.target.value })}
      onPointerUp={key === 'sfx' ? () => { audio.unlock(); audio.sfx('hit'); } : key === 'ui' ? () => { audio.unlock(); audio.sfx('click'); } : undefined} />
  </label>)}
    <div className="row"><span className="grow">Ton stummschalten</span><button className={`btn sm${s.muted ? ' on' : ''}`} aria-pressed={s.muted} onClick={() => up({ muted: !s.muted })}>{s.muted ? 'Stumm' : 'An'}</button></div>
    <div className="row"><span className="grow">Vibration</span><button className={`btn sm${s.vibrate ? ' on' : ''}`} aria-pressed={s.vibrate} onClick={() => { up({ vibrate: !s.vibrate }); if (!s.vibrate) buzz('tap'); }}>{s.vibrate ? 'An' : 'Aus'}</button></div>
    <div><div className="row"><span className="grow">Akkusparmodus</span><button className={`btn sm${s.saver ? ' on' : ''}`} aria-pressed={s.saver} onClick={() => up({ saver: !s.saver })}>{s.saver ? 'An' : 'Aus'}</button></div><div className="dim xs">Senkt Auflösung und Effekte und schaltet Vibration ab. Unter 20 % Akku greift die Absenkung automatisch.</div></div>
    <div className="row"><span className="grow">Einführung</span><button className="btn sm" onClick={() => { saveTutorial(0); set({ tutorial: 0, panel: null, navPanel: '' }); }}>Wiederholen</button></div>
    <div className="row"><span className="grow">Schadenszahlen anzeigen</span><button className={`btn sm${s.showDmg ? ' on' : ''}`} onClick={() => up({ showDmg: !s.showDmg })}>{s.showDmg ? 'An' : 'Aus'}</button></div>
    <div className="row"><span className="grow">Bildschirmwackeln</span><button className={`btn sm${s.shake ? ' on' : ''}`} onClick={() => up({ shake: !s.shake })}>{s.shake ? 'An' : 'Aus'}</button></div>
    <div className="row"><span className="grow">Grafikqualität (Partikel)</span><button className="btn sm" onClick={() => up({ quality: s.quality === 'high' ? 'low' : 'high' })}>{s.quality === 'high' ? 'Hoch' : 'Niedrig (Akku)'}</button></div>
    <div><div className="row"><span className="grow">Kartengrafik (3D-Gebäude)</span></div><div className="row wrap">{([['auto', 'Automatisch'], ['low', 'Niedrig'], ['medium', 'Mittel'], ['high', 'Hoch']] as const).map(([id, label]) => <button key={id} className={`btn sm${s.mapQuality === id ? ' on' : ''}`} onClick={() => up({ mapQuality: id })}>{label}</button>)}</div><div className="dim xs">Automatisch wählt nach Gerät und senkt die Qualität bei niedriger Bildrate. Niedrig spart Akku (weniger Gebäude, keine Schatten und Bäume).</div></div>
    <div><div className="row"><span className="grow">Oberflächengröße</span><span className="dim">{Math.round(s.uiScale * 100)}%</span></div><input type="range" min={.8} max={1.4} step={.05} value={s.uiScale} onChange={e => up({ uiScale: +e.target.value })} /></div>
    <button className="btn sm" onClick={() => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch { /* */ } }}>⛶ Vollbild</button>
    <div className="hr" /><UpdatePanel />
    <div className="dim xs">Steuerung: Tippen/Klicken auf Boden = laufen · auf Gegner = angreifen · Skills 1–6 / Tasten 1–6 · Leertaste = Auto-Angriff · I Inventar, C Charakter, M Karte, Q Quests, Enter Chat.</div></div>;
}
export function OptionsScreen() { return <div className="app" style={{ background: 'radial-gradient(circle at 50% 30%,#16254a,#080c1a)' }}><div className="title"><div className="card col" style={{ width: 'min(440px,94vw)', background: 'var(--panel)', textAlign: 'left', maxHeight: '92vh', overflow: 'auto' }}><div className="b" style={{ fontSize: 20 }}>⚙ Optionen</div><OptionsBody /><button className="btn pri" onClick={() => { saveSettings(); set({ screen: 'auth' }); }}>Fertig</button></div></div></div>; }
