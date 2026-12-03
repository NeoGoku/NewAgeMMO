import { useEffect, useState } from 'react';
import { set } from '../store'; import { call } from '../game';
import { Win, Bar, Tabs, fmt } from './kit';

/** Fortschritt: Kampagne „Zwielichtjahre 2030“, Klassenmeisterschaft, Sammlungen, Weltenverträge und Tiefenstufen. */
export function ProgressPanel() {
  const [tab, setTab] = useState('campaign'); const [camp, setCamp] = useState<any>(null); const [ms, setMs] = useState<any>(null); const [cols, setCols] = useState<any[]>([]); const [ct, setCt] = useState<any>(null);
  const load = async () => {
    const [a, b, c, d] = await Promise.all([call('campaignInfo', {}, true), call('masteryInfo', {}, true), call('collectionInfo', {}, true), call('contractInfo', {}, true)]);
    if (a) setCamp(a); if (b) setMs(b); if (c) setCols((c as any).collections); if (d) setCt(d);
  };
  useEffect(() => { void load(); }, []);
  const act = async (cmd: string, p: any) => { await call(cmd, p); await load(); };
  return <Win title="Fortschritt" icon="📜" onClose={() => set({ panel: null })} w={720}>
    <Tabs tabs={[['campaign', 'Kampagne'], ['mastery', 'Meisterschaft'], ['col', 'Sammlungen'], ['ct', 'Verträge']]} v={tab} set={setTab} />
    {tab === 'campaign' && camp && <div className="col" data-testid="campaign">
      <div className="card col"><b>{camp.title}</b><div className="sm dim">Zehn Kapitel für die Stufen 1–100. Mira nimmt Aufträge weltweit per Feldfunk an{camp.radio ? '' : ' (benötigt eine Kartenposition)'}. {camp.done}/{camp.total} Aufträge abgeschlossen.</div><Bar v={camp.done} max={camp.total} color="#c46cff" h={10} label={`Kapitel ${camp.chapter}/10`} /></div>
      {camp.chapters.map((c: any) => <div key={c.id} className="card col" style={{ opacity: c.locked ? .55 : 1 }}><div className="row"><b>{c.n}. {c.title}</b><span className="pill">ab Stufe {c.lvl}</span>{c.done === 4 && <span className="pill">✔</span>}{c.active && <span className="pill">aktiv</span>}</div><div className="xs dim">{c.story}</div><Bar v={c.done} max={4} color="#7fd6a0" h={8} label={`${c.done}/4`} /></div>)}
    </div>}
    {tab === 'mastery' && ms && <div className="col" data-testid="mastery">
      <div className="card col"><div className="row"><b>Meisterschaft Rang {ms.rank}/{ms.max}</b>{ms.rank > 0 && <span className="pill">{ms.ranks[ms.rank - 1].title}</span>}</div>
        <Bar v={ms.xp - ms.floor} max={ms.need ? ms.need - ms.floor : 1} color="#ffd34d" h={10} label={ms.need ? `${fmt(ms.xp)}/${fmt(ms.need)} MP` : 'Höchster Rang'} />
        <div className="xs dim">Meisterschaftspunkte gibt es für Kämpfe, Bosse, Dungeons, Kapitel und Verträge. Belohnungen sind Titel, Gold, Trainings-EXP und Attributpunkte – keine zusätzlichen Kampfwerte.</div>
        <button className="btn pri sm" disabled={ms.claimed >= ms.rank} onClick={() => act('masteryClaim', {})}>Belohnungen abholen ({ms.rank - ms.claimed})</button></div>
      {ms.ranks.map((r: any) => <div key={r.rank} className="row xs" style={{ opacity: r.rank <= ms.rank ? 1 : .5 }}><b>{r.rank}.</b><span className="grow">{r.title}</span><span>{fmt(r.need)} MP · {fmt(r.reward.gold)} Gold{r.reward.stat ? ' · +1 Punkt' : ''}</span></div>)}
    </div>}
    {tab === 'col' && <div className="col" data-testid="collections">{cols.map(c => <div key={c.id} className="card col"><div className="row"><b>{c.name}</b><span className="pill">{c.have}/{c.total}</span>{c.claimed && <span className="pill">✔</span>}</div><div className="xs dim">{c.desc}</div><Bar v={c.have} max={c.total} color="#80e9e2" h={8} />
      <div className="row xs"><span className="grow">Belohnung: {fmt(c.reward.gold)} Gold{c.reward.stat ? ` · +${c.reward.stat} Punkte` : ''}{c.reward.title ? ` · Titel „${c.reward.title}“` : ''}</span><button className="btn sm" disabled={c.claimed || c.have < c.total} onClick={() => act('collectionClaim', { id: c.id })}>Abholen</button></div></div>)}</div>}
    {tab === 'ct' && ct && <div className="col" data-testid="contracts">
      {!ct.eligible && <div className="warn sm">Weltenverträge gibt es auf Stufe 100. Sie wechseln täglich; erreichte Werte gehen nie verloren.</div>}
      <div className="row"><b>Zwielichtmarken: {ct.marks}</b><span className="xs dim">nur durch Spielen verdient, nicht handelbar</span></div>
      {ct.contracts.map((k: any) => <div key={k.id} className="card col"><div className="row"><b>{k.name}</b><span className="pill">{k.marks} Marken</span></div><div className="xs">{k.desc}</div><Bar v={k.prog} max={k.n} color="#ffd34d" h={8} label={`${k.prog}/${k.n}`} />
        <button className="btn sm pri" disabled={!ct.eligible || k.claimed || k.prog < k.n} onClick={() => act('contractClaim', { id: k.id })}>{k.claimed ? 'Abgeholt' : `Abholen (+${fmt(k.gold)} Gold)`}</button></div>)}
      <div className="card col"><b>Tiefenstufen</b><div className="xs dim">Nur auf Schwierigkeit „Aufstieg“, Stufe {ct.depth.minLevel}. Stufe 1–{ct.depth.max}: stärkere Gegner, mehr Marken. Wochenaffixe:</div>
        {ct.depth.affixes.map((a: any) => <div key={a.id} className="xs"><b>{a.name}</b> – {a.desc}</div>)}
        <div className="row"><span className="xs">Stufe</span><select value={ct.depth.chosen} data-testid="depth-select" onChange={e => act('dungeonDepth', { depth: +e.target.value })}>{Array.from({ length: ct.depth.max + 1 }, (_, i) => <option key={i} value={i}>{i === 0 ? 'aus' : i}</option>)}</select></div></div>
      <div className="card col"><b>Marken-Ladentisch</b>{ct.shop.map((e: any) => <div key={e.id} className="row xs"><span className="grow">{e.name}</span><span>{e.cost} Marken</span><button className="btn sm" disabled={e.owned || ct.marks < e.cost} onClick={() => act('contractBuy', { id: e.id })}>{e.owned ? 'Freigeschaltet' : 'Kaufen'}</button></div>)}</div>
    </div>}
  </Win>;
}
