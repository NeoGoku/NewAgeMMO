import React, { useCallback, useEffect, useState } from 'react';
import { EVENT_THEMES, type EventTheme } from '@nam/game-data';
import { set } from '../store'; import { call } from '../game'; import { audio } from '../audio'; import { Win } from './kit';

interface Ev {
  key: string; title: string; place?: string; theme: EventTheme; themeName: string; color: string; blurb: string; stages: string[]; stage: number; prog: number; goal: number;
  done: boolean; endsAt: number; lvl: number; distance: number | null; mine: number; players: number; board: { n: string; pts: number }[]; status: string; minPoints: number;
  reward?: { gold: number; exp: number; rank: string; items: string[] };
}
interface Sky { label: string; aspectLabel: string; hint: string }
const left = (t: number) => { const m = Math.max(0, Math.round((t - Date.now()) / 60e3)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} Min.` : `${m} Min.`; };
const dist = (d: number | null) => d === null ? '' : d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${d} m`;

export function WorldEventsPanel() {
  const [data, setData] = useState<{ events: Ev[]; sky?: Sky } | null>(null);
  const [busy, setBusy] = useState('');
  const load = useCallback(() => { void call('weList', {}, true).then(r => r && setData(r as any)); }, []);
  useEffect(() => { load(); const id = setInterval(load, 8000); return () => clearInterval(id); }, [load]);
  const claim = async (key: string) => {
    setBusy(key);
    const r = await call('weClaim', { key });
    setBusy('');
    if (r) { audio.sfx('notify'); load(); }
  };
  return <Win title="Weltereignisse" icon="🌀" onClose={() => set({ panel: null })} w={480}><div className="col">
    {data?.sky && <div className="card"><div className="b">{data.sky.label} · Strömung: {data.sky.aspectLabel}</div><div className="dim xs">{data.sky.hint}</div></div>}
    {!data && <div className="dim">Lade…</div>}
    {data && !data.events.length && <div className="dim">Keine Ereignisse in der Nähe. Ereignisse entstehen überall – auch auf dem Land – und wechseln etwa stündlich. Bewege dich oder warte kurz.</div>}
    {data?.events.map(e => <div key={e.key} className="card" style={{ borderLeft: `3px solid ${e.color}` }}>
      <div className="row"><div className="grow"><div className="b">{e.done ? '✔ ' : ''}{EVENT_THEMES[e.theme].name}: {e.title}</div>
        <div className="dim xs">{e.place ? `${e.place} · ` : ''}{dist(e.distance)}{e.distance !== null ? ' · ' : ''}{e.done ? `Abholung noch ${left(e.endsAt)}` : `endet in ${left(e.endsAt)}`} · Lv {e.lvl} · {e.players} Teilnehmer</div></div></div>
      <div className="dim xs" style={{ margin: '4px 0' }}>{e.blurb}</div>
      <div className="row wrap" style={{ gap: 4 }}>{e.stages.map((name, i) => <span key={name} className={`btn sm${i + 1 === e.stage && !e.done ? ' on' : ''}`} style={{ opacity: e.done || i + 1 <= e.stage ? 1 : .5 }}>{i + 1}. {name}</span>)}</div>
      {!e.done && <div className="bar" style={{ marginTop: 6, height: 12 }}><i style={{ width: `${Math.min(100, e.prog / e.goal * 100)}%`, background: e.color }} /><span>{e.stage === 3 ? 'Wächter' : `${e.prog} / ${e.goal}`}</span></div>}
      <div className="dim xs" style={{ marginTop: 4 }}>Dein Beitrag: <b>{e.mine}</b> Punkte (ab {e.minPoints} für die Belohnung){e.board.length > 0 && ` · Spitze: ${e.board.slice(0, 3).map(b => `${b.n} ${b.pts}`).join(', ')}`}</div>
      {e.status === 'ready' && e.reward && <div className="row" style={{ marginTop: 6 }}><div className="grow dim xs">{e.reward.rank}: {e.reward.gold} Gold, {e.reward.exp} EXP, {e.reward.items.join(', ')}</div>
        <button className="btn on sm" disabled={busy === e.key} onClick={() => claim(e.key)}>Belohnung abholen</button></div>}
      {e.status === 'claimed' && <div className="dim xs" style={{ marginTop: 4 }}>✔ Belohnung abgeholt</div>}
      {e.status === 'low' && <div className="dim xs" style={{ marginTop: 4 }}>Zu wenig Beitrag für eine Belohnung.</div>}
    </div>)}
  </div></Win>;
}
