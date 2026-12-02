import React, { useEffect, useRef, useState } from 'react';
import { CLASS_IDS, CLASS_BASE, ATTRS, ATTR_NAMES, NAME_RE, type ClassId, type Look } from '@nam/shared'; import { CLASSES } from '@nam/game-data';
import { drawBackground, drawCharacter, portraitUrl, drawWeather } from '../render'; import { audio } from '../audio';
import { UpdatePanel } from './UpdatePanel';
import { state, set, useS, saveSettings } from '../store';
import { accountRedirect, accountStorage, authError, invalidLink, supabase } from '../account';
import { showCharacters, enterGame, logoutAccount, applySettings, call } from '../game';
import { Icon } from './kit';
function useCanvas(draw: (c: CanvasRenderingContext2D, w: number, h: number, t: number) => void, deps: any[] = []) {
  const ref = useRef<HTMLCanvasElement>(null); const fn = useRef(draw); fn.current = draw;
  useEffect(() => { const cv = ref.current!; const ctx = cv.getContext('2d')!; let raf = 0; const rs = () => { const d = Math.min(2, window.devicePixelRatio || 1); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); }; rs(); const ro = new ResizeObserver(rs); ro.observe(cv);
    const loop = (t: number) => { try { fn.current(ctx, cv.clientWidth, cv.clientHeight, t); } catch { /* Zeichenfehler ignorieren */ } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); ro.disconnect(); }; }, deps);
  return ref;
}
const authLabels = {
  login: 'Anmelden',
  register: 'Konto erstellen',
  recover: 'Wiederherstellungslink anfordern',
  password: 'Neues Passwort speichern',
};

export function Auth() {
  const recovering = useS(s => s.recovering);
  const moderation = useS(s => s.toasts.find(notice => notice.kind === 'moderation'));
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(invalidLink ? 'Der Konto-Link ist ungültig oder abgelaufen. Bitte fordere einen neuen an.' : '');
  const [notice, setNotice] = useState(() => {
    try {
      if (!sessionStorage.getItem('nam.passwordChanged')) return '';
      sessionStorage.removeItem('nam.passwordChanged');
      return 'Dein Passwort wurde geändert. Melde dich mit dem neuen Passwort an.';
    } catch { return ''; }
  });
  const action = recovering ? 'password' : mode;
  const newPassword = action === 'register' || action === 'password';
  const bg = useCanvas((ctx, w, h, t) => drawBackground(ctx, w, h, 'city', .7, 'fog', t, 'auth'));

  function changeMode(next: typeof mode) {
    setMode(next);
    setPassword('');
    setConfirm('');
    setError('');
    setNotice('');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !supabase) return;
    if (newPassword && password !== confirm) {
      setError('Die Passwörter stimmen nicht überein.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    const auth = supabase.auth;
    try {
      if (action === 'recover') {
        const { error } = await auth.resetPasswordForEmail(email.trim(), { redirectTo: accountRedirect() });
        if (error) return setError(authError(error));
        setNotice('Wenn ein Konto zu dieser Adresse gehört, erhältst du einen Link per E-Mail.');
      } else if (action === 'password') {
        const { error } = await auth.updateUser({ password });
        if (error) return setError(authError(error));
        try {
          localStorage.removeItem(accountStorage);
          sessionStorage.setItem('nam.passwordChanged', '1');
        } catch { /* Optional. */ }
        await logoutAccount('global');
      } else {
        const credentials = { email: email.trim(), password };
        const { data, error } = action === 'register'
          ? await auth.signUp({ ...credentials, options: { emailRedirectTo: accountRedirect() } })
          : await auth.signInWithPassword(credentials);
        if (error) return setError(authError(error));
        if (data.session) {
          const connectionError = await showCharacters();
          if (connectionError) setError(connectionError);
        } else {
          changeMode('login');
          setNotice('Prüfe dein Postfach und bestätige deine E-Mail-Adresse.');
        }
      }
    } catch {
      setError('Die Verbindung ist fehlgeschlagen. Bitte versuche es erneut.');
    } finally { setBusy(false); }
  }

  return <div className="app" onPointerDown={() => audio.unlock()}>
    <canvas ref={bg} className="full" />
    <div className="title">
      <div className="logo">NewAgeMMO</div>
      <form className="card col" style={{ width: 'min(380px,92vw)', background: 'var(--panel)', textAlign: 'left', maxHeight: '70dvh', overflow: 'auto' }} onSubmit={submit}>
        <h1 className="b" style={{ fontSize: 20, margin: 0 }}>{authLabels[action]}</h1>
        {moderation && <div className="err" role="alert">{moderation.text}</div>}
        {!supabase && <div className="err" role="alert">Die Kontoanmeldung ist derzeit nicht konfiguriert.</div>}
        {action !== 'password' && <label className="col">E-Mail-Adresse<input type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={event => setEmail(event.target.value)} /></label>}
        {action !== 'recover' && <label className="col">{action === 'password' ? 'Neues Passwort' : 'Passwort'}<input type="password" autoComplete={newPassword ? 'new-password' : 'current-password'} minLength={newPassword ? 8 : undefined} required value={password} onChange={event => setPassword(event.target.value)} /></label>}
        {newPassword && <label className="col">Passwort wiederholen<input type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={event => setConfirm(event.target.value)} /></label>}
        {error && <div className="err" role="alert">{error}</div>}
        {notice && <div role="status">{notice}</div>}
        <button className="btn pri" disabled={busy || !supabase}>{busy ? 'Bitte warten…' : authLabels[action]}</button>
        {!recovering && action !== 'login' && <button className="btn sm" type="button" disabled={busy} onClick={() => changeMode('login')}>Zur Anmeldung</button>}
        {action === 'login' && <>
          <button className="btn sm" type="button" disabled={busy} onClick={() => changeMode('register')}>Konto erstellen</button>
          <button className="btn sm" type="button" disabled={busy} onClick={() => changeMode('recover')}>Passwort vergessen?</button>
          <button className="btn sm" type="button" disabled={busy} onClick={() => set({ screen: 'options' })}>Optionen</button>
        </>}
        {recovering && <button className="btn sm" type="button" disabled={busy} onClick={() => void logoutAccount()}>Abbrechen</button>}
      </form>
    </div>
  </div>;
}
export function CharSelect() {
  const chars = useS(s => s.chars); const user = useS(s => s.user); const [sel, setSel] = useState(state.createSlot); const [err, setErr] = useState(''); const [del, setDel] = useState(''); const [busy, setBusy] = useState(false);
  const bg = useCanvas((ctx, w, h, t) => { drawBackground(ctx, w, h, 'arena', .7, 'clear', t, 'cs'); const c = chars.find((ch, index) => (ch.slot ?? index) === sel); if (c) drawCharacter(ctx, w * .5, h * .82, Math.max(1.2, h / 380), { cls: c.cls, look: c.look, eq: c.eq || {}, facing: 1, t, moving: false, attack: 0 }); }, [sel, chars]);
  const c = chars.find((ch, index) => (ch.slot ?? index) === sel); const play = async () => { setBusy(true); const e = await enterGame(c.id); setBusy(false); if (e) setErr(e); };
  return <div className="app"><canvas ref={bg} className="full" /><div className="hud" style={{ pointerEvents: 'none' }}>
    <div className="card col" style={{ position: 'absolute', left: 'calc(10px + var(--sal))', top: 'calc(10px + var(--sat))', width: 'min(300px,50vw)' }}><div className="b">Charakterauswahl · {user}</div>
      {[0, 1, 2].map(i => { const ch = chars.find((ch, index) => (ch.slot ?? index) === i); return <div key={i} className={`card row${sel === i ? ' sel' : ''}`} style={{ cursor: 'pointer' }} onClick={() => { audio.sfx('click'); setSel(i); setDel(''); }}>{ch ? <><img src={portraitUrl(ch.cls, ch.look, ch.eq || {}, 56)} width={44} height={44} style={{ borderRadius: 8 }} /><div className="grow"><div className="b">{ch.name}</div><div className="dim xs">{CLASSES[ch.cls as ClassId].name} · Lv {ch.level}{ch.prestige ? ` · P${ch.prestige}` : ''}</div></div></> : <div className="dim grow">Leerer Platz {i + 1}</div>}</div>; })}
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
const VOLUMES = [['master', 'Gesamtlautstärke'], ['music', 'Musik'], ['ambience', 'Umgebungsgeräusche'], ['sfx', 'Soundeffekte']] as const;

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
      onPointerUp={key === 'sfx' ? () => { audio.unlock(); audio.sfx('click'); } : undefined} />
  </label>)}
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
