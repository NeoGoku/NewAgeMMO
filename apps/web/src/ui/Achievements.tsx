import React, { useEffect, useState } from 'react';
import { set } from '../store'; import { call } from '../game'; import { audio } from '../audio'; import { Win } from './kit';
interface Row { id: string; name: string; desc: string; target: number; cur: number; gold: number; title: string; claimed: boolean }
export function AchievementPanel() {
  const [d, setD] = useState<{ title: string; list: Row[] } | null>(null);
  useEffect(() => { void call('achList').then(r => r && setD(r as any)); }, []);
  const act = async (t: string, o: Record<string, any>) => { const r = await call(t, o); if (r) { setD(r as any); audio.sfx('notify'); } };
  if (!d) return <Win title="Erfolge" icon="🏆" onClose={() => set({ panel: null })}><div className="dim">Lade…</div></Win>;
  const rank = (r: Row) => (r.claimed ? 2 : r.cur >= r.target ? 0 : 1);
  const list = [...d.list].sort((a, b) => rank(a) - rank(b));
  const titles = d.list.filter(r => r.claimed && r.title);
  return <Win title="Erfolge" icon="🏆" onClose={() => set({ panel: null })} w={460}><div className="col">
    <div className="dim sm">Abgeschlossen: {d.list.filter(r => r.claimed).length}/{d.list.length} · Titel: <b>{d.title || 'keiner'}</b></div>
    {titles.length > 0 && <div className="row wrap"><button className={`btn sm${!d.title ? ' on' : ''}`} onClick={() => act('achTitle', { title: '' })}>Kein Titel</button>{titles.map(r => <button key={r.id} className={`btn sm${d.title === r.title ? ' on' : ''}`} onClick={() => act('achTitle', { title: r.title })}>{r.title}</button>)}</div>}
    {list.map(r => { const ready = !r.claimed && r.cur >= r.target; return <div key={r.id} className={`card${ready ? ' sel' : ''}`} style={{ opacity: r.claimed ? .6 : 1 }}><div className="row"><div className="grow"><div className="b">{r.claimed ? '✔ ' : ''}{r.name}</div><div className="dim xs">{r.desc}{r.title ? ` · Titel „${r.title}“` : ''}</div></div>{ready ? <button className="btn sm pri" onClick={() => act('achClaim', { id: r.id })}>+{r.gold} Gold</button> : !r.claimed && <span className="gold xs">{r.gold} G</span>}</div>
      {!r.claimed && <div className="bar" style={{ marginTop: 6, height: 12 }}><i style={{ width: `${r.cur / r.target * 100}%`, background: 'var(--cy)' }} /><span>{r.cur.toLocaleString('de-DE')} / {r.target.toLocaleString('de-DE')}</span></div>}</div>; })}
  </div></Win>;
}
