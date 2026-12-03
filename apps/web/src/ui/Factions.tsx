import { useEffect, useState } from 'react';
import { ITEMS } from '@nam/game-data';
import { set, useS } from '../store'; import { call } from '../game';
import { Win, ItemSlot, Bar, Tabs, fmt } from './kit';

const SLOT_NAMES: Record<string, string> = { head: 'Kopf', chest: 'Brust', gloves: 'Hände', legs: 'Beine', boots: 'Füße' };
/** Fraktionen: Ruf, regionale Herrschaft, Ausrüstung und Kosmetik. Alle Fraktionen sind parallel erreichbar. */
export function FactionsPanel() {
  const c = useS(s => s.char)!;
  const [d, setD] = useState<any>(null); const [tab, setTab] = useState('rep'); const [fac, setFac] = useState('rat');
  const load = async () => { const r = await call('factionInfo', {}, true); if (r) setD(r); };
  useEffect(() => { void load(); const i = setInterval(() => void load(), 15000); return () => clearInterval(i); }, []);
  if (!d) return <Win title="Fraktionen" icon="⚑" onClose={() => set({ panel: null })} w={760}><div className="dim">Lade …</div></Win>;
  const f = d.factions.find((x: any) => x.id === fac) ?? d.factions[0];
  const names = Object.fromEntries(d.factions.map((x: any) => [x.id, x.name]));
  return <Win title="Fraktionen" icon="⚑" onClose={() => set({ panel: null })} w={760}>
    <Tabs tabs={[['rep', 'Ruf & Region'], ['gear', 'Ausrüstung'], ['cos', 'Kosmetik & Titel']]} v={tab} set={setTab} />
    {tab === 'rep' && <div className="col" data-testid="factions-rep">
      {d.factions.map((x: any) => <div key={x.id} className="card col"><div className="row"><b style={{ color: x.color }}>{x.name}</b><span className="pill">{x.rankName}</span>{x.title && <span className="pill">{x.title}</span>}<span className="grow" /><span className="xs dim">Marken {x.marks}</span></div>
        <Bar v={x.next ? x.rep - 0 : 1} max={x.next ? x.next.rep : 1} color={x.color} h={10} label={x.next ? `${x.rep}/${x.next.rep} → ${x.next.name}` : 'Höchster Rang'} /><div className="xs dim">{x.deed}</div></div>)}
      <div className="card col"><b className="sm">Einfluss in deiner Region</b>
        {d.region ? <>{d.factions.map((x: any) => <div key={x.id} className="row"><span style={{ color: x.color, minWidth: 130 }}>{x.name}</span><div className="grow"><Bar v={Math.round((d.region.shares[x.id] ?? 0) * 100)} max={100} color={x.color} h={8} label={`${d.region.values[x.id]} (${Math.round((d.region.shares[x.id] ?? 0) * 100)} %)`} /></div></div>)}
          <div className="xs">{d.region.ruler ? <>Herrschende Fraktion: <b style={{ color: d.factions.find((x: any) => x.id === d.region.ruler)?.color }}>{names[d.region.ruler]}</b>{d.perk ? <span className="ok"> · deine Stufe wirkt: +{Math.round(d.perk.exp * 100)} % EXP, +{Math.round(d.perk.gold * 100)} % Gold, −{Math.round(d.perk.discount * 100)} % Preise bei ihr</span> : <span className="dim"> · ab „Vertrauensperson“ erhältst du ihre Vorteile</span>}</> : <span className="dim">Noch keine herrschende Fraktion – Beiträge entscheiden.</span>}</div></> : <div className="dim">Aktiviere die Kartenposition.</div>}
        <div className="xs dim">Einfluss entsteht durch Quests, Weltereignisse, Erfolge und Gildengebiete. Er klingt langsam ab und wird nie zurückgesetzt. Keine Fraktion sperrt eine andere – alle Ränge bleiben erreichbar.</div></div></div>}
    {tab === 'gear' && <div className="col"><div className="row wrap">{d.factions.map((x: any) => <button key={x.id} className={`btn sm${fac === x.id ? ' on' : ''}`} onClick={() => setFac(x.id)} style={{ borderColor: x.color }}>{x.name} · {x.marks} Marken</button>)}</div>
      <div className="col scroll" style={{ maxHeight: 360 }}>{d.gear.filter((g: any) => g.faction === f.id).map((g: any) => { const locked = f.rank < g.rank, need = d.factions.find((x: any) => x.id === g.faction); return <div key={g.id} className="card row" style={{ padding: 5, opacity: locked ? .55 : 1 }}>
        <ItemSlot it={{ uid: g.id, id: g.id, rar: 1, qty: 1 }} size={44} /><div className="grow"><b>{ITEMS[g.id].name}</b><div className="xs dim">{SLOT_NAMES[g.slot]} · Lv {ITEMS[g.id].lvl} · Drei Teile: Fraktionsbonus</div><div className="xs">{locked ? <span className="err">Benötigt Rang {g.rank}: {need.next?.name ?? ''}</span> : <>{g.marks} Marken · {fmt(g.gold)} 🪙</>}</div></div>
        <button className="btn sm pri" disabled={locked || g.owned || f.marks < g.marks || c.gold < g.gold} onClick={async () => { await call('factionBuy', { id: g.id }); void load(); }}>{g.owned ? 'Im Besitz' : 'Erwerben'}</button></div>; })}</div></div>}
    {tab === 'cos' && <div className="col"><div className="card col"><b className="sm">Titel (Rang)</b><div className="row wrap"><button className={`btn sm${!d.title ? ' on' : ''}`} onClick={async () => { await call('factionTitle', { title: '' }); void load(); }}>keiner</button>{d.factions.flatMap((x: any) => [x.title].filter(Boolean).map((t: string) => <button key={t} className={`btn sm${d.title === t ? ' on' : ''}`} onClick={async () => { await call('factionTitle', { title: t }); void load(); }}>{t}</button>))}</div></div>
      {d.cosmetics.map((x: any) => { const fx = d.factions.find((y: any) => y.id === x.faction); const locked = !x.owned && (fx.rank < x.rank || fx.marks < x.marks); return <div key={x.id} className="card row"><span style={{ width: 14, height: 14, borderRadius: 7, background: x.color, display: 'inline-block' }} /><b className="grow">{x.name}</b><span className="xs dim">{x.owned ? 'im Besitz' : `${x.marks} Marken · Rang ${x.rank}`}</span><button className={`btn sm${d.active === x.id ? ' on' : ' pri'}`} disabled={locked && !x.owned} onClick={async () => { await call('factionCosmetic', { id: d.active === x.id ? '' : x.id }); void load(); }}>{d.active === x.id ? 'Aktiv' : x.owned ? 'Anlegen' : 'Freischalten'}</button></div>; })}</div>}
  </Win>;
}
