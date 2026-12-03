import React, { useState } from 'react';
import { MOBS, ITEMS } from '@nam/game-data';
import { set, useS } from '../store'; import { Win } from './kit';
const FAM: Record<string, string> = { beast: 'Bestien', demon: 'Dämonen', human: 'Menschen', robot: 'Maschinen', magic: 'Magische Wesen', elite: 'Elite', boss: 'Bosse' };
const ROLE: Record<string, string> = { normal: '', elite: ' · Elite', boss: ' · Boss' };
const tier = (n: number) => (n >= 1000 ? 'Meister' : n >= 250 ? 'Experte' : n >= 50 ? 'Kenner' : n >= 1 ? 'Bekannt' : 'Unbekannt');
export function BestiaryPanel() {
  const c = useS(s => s.char)!; const [fam, setFam] = useState('all'); const [sel, setSel] = useState<string | null>(null);
  const all = Object.values(MOBS).sort((a, b) => a.lvl - b.lvl); const fams = ['all', ...Array.from(new Set(all.map(m => m.fam)))];
  const list = all.filter(m => fam === 'all' || m.fam === fam); const known = all.filter(m => (c.kills[m.id] || 0) > 0).length; const m = sel ? MOBS[sel] : null;
  return <Win title="Bestiarium" icon="📖" onClose={() => set({ panel: null })} w={460}><div className="col">
    <div className="dim sm">Entdeckt: {known}/{all.length} Monsterarten</div>
    <div className="row wrap">{fams.map(f => <button key={f} className={`btn sm${fam === f ? ' on' : ''}`} onClick={() => setFam(f)}>{f === 'all' ? 'Alle' : FAM[f] || f}</button>)}</div>
    {m && <div className="card sel"><div className="b">{(c.kills[m.id] || 0) > 0 ? m.name : '???'}<span className="dim xs">{ROLE[m.role]}</span></div>
      {(c.kills[m.id] || 0) > 0 ? <div className="sm">Basisstufe {m.lvl} (passt sich der Spielerstufe an) · {FAM[m.fam] || m.fam}<br />Leben {m.hp.toLocaleString('de-DE')} · Angriff {m.atk} · Verteidigung {m.def}<br />Belohnung: ~{m.exp} EXP, {m.gold[0]}–{m.gold[1]} Gold<br />Besiegt: {c.kills[m.id]} · Rang: {tier(c.kills[m.id])}</div> : <div className="dim sm">Besiege dieses Monster, um Einträge freizuschalten.</div>}</div>}
    {list.map(x => { const k = c.kills[x.id] || 0; return <div key={x.id} className="card row" style={{ cursor: 'pointer', padding: 7, opacity: k ? 1 : .55 }} onClick={() => setSel(x.id)}><div className="grow"><div className="b">{k ? x.name : '???'}</div><div className="dim xs">Stufe {x.lvl}{ROLE[x.role]}</div></div><span className="pill">{tier(k)}{k ? ` · ${k}` : ''}</span></div>; })}
  </div></Win>;
}
