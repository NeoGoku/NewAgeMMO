import { useState } from 'react';
import { ITEMS, RECIPES, PROF_SPECS, PROF_SPEC_LEVEL, PROF_RESPEC_GOLD, MASTER_MAT } from '@nam/game-data';
import { ENH_MAX, enhMult, RARITY_COLORS, type ItemInst } from '@nam/shared';
import { useS } from '../store';
import { call } from '../game';
import { Icon } from './kit';
const cost = (it: ItemInst) => { const d = ITEMS[it.id], plus = it.plus ?? 0, cloth = d.style === 'cloth'; return { prof: cloth ? 'tailoring' : 'smithing', mat: `${cloth ? 'enhc' : 'enh'}_${d.tier}`, n: plus + 1, gold: Math.round(d.price * .12 * Math.pow(plus + 1, 1.35)) + 50, chance: plus < 4 ? 1 : [.8, .65, .5, .4, .3, .22][plus - 4] ?? .2 }; };
/** Verbessern (Schmieden/Schneiderei) und Experimentieren (Rezeptentdeckung) im Berufsfenster. */
export function CraftExtras({ prof, can }: { prof: string; can: boolean }) {
  const c = useS(s => s.char)!; const [mode, setMode] = useState<'' | 'enh' | 'exp' | 'spec'>(''); const [a, setA] = useState(''); const [b, setB] = useState(''); const [msg, setMsg] = useState('');
  const have = (id: string) => c.inventory.filter(i => i.id === id).reduce((s, i) => s + i.qty, 0);
  const gear = [...Object.values(c.equipment) as ItemInst[], ...c.inventory].filter(i => i && ['weapon', 'armor', 'accessory'].includes(ITEMS[i.id]?.type));
  const mats = [...new Set(c.inventory.filter(i => ITEMS[i.id]?.type === 'material').map(i => i.id))];
  const hidden = Object.values(RECIPES).filter(r => r.hidden && r.prof === prof);
  const known = hidden.filter(r => c.known?.includes(r.id)).length; const lvl = c.prof[prof]?.lvl ?? 1;
  const hints = hidden.filter(r => !c.known?.includes(r.id) && r.lvl <= lvl + 2).slice(0, 3);
  return <div className="card col" style={{ marginTop: 8 }}>
    <div className="row wrap"><b className="grow sm">Meisterwerkstatt</b>
      {(prof === 'smithing' || prof === 'tailoring') && <button className={`btn sm${mode === 'enh' ? ' on' : ''}`} onClick={() => setMode(mode === 'enh' ? '' : 'enh')}>Ausrüstung verbessern</button>}
      {PROF_SPECS[prof] && <button className={`btn sm${mode === 'spec' ? ' on' : ''}`} onClick={() => setMode(mode === 'spec' ? '' : 'spec')}>Spezialisierung</button>}
      <button className={`btn sm${mode === 'exp' ? ' on' : ''}`} onClick={() => setMode(mode === 'exp' ? '' : 'exp')}>Experimentieren ({known}/{hidden.length})</button></div>
    {mode === 'enh' && <div className="col scroll" style={{ maxHeight: 220 }}>{gear.length === 0 ? <span className="dim xs">Keine verbesserbare Ausrüstung.</span> : gear.map(it => { const d = ITEMS[it.id], k = cost(it), max = (it.plus ?? 0) >= ENH_MAX, wrong = k.prof !== prof;
      return <div key={it.uid} className="row card" style={{ padding: 5, opacity: wrong ? .45 : 1 }}><Icon shape={d.icon.shape} color={d.icon.color} size={32} /><div className="grow xs"><b style={{ color: RARITY_COLORS[it.rar] }}>{d.name}{it.plus ? ` +${it.plus}` : ''}</b> <span className="dim">×{enhMult(it.plus).toFixed(2)}</span>
        {!max && <div>{ITEMS[k.mat].name} {have(k.mat)}/{k.n} · {k.gold} Gold · Chance {Math.round(k.chance * 100)} %{(it.plus ?? 0) >= 5 ? ' · Risiko: −1 Stufe' : ''}</div>}</div>
        <button className="btn sm pri" disabled={max || wrong || !can || have(k.mat) < k.n || c.gold < k.gold} onClick={async () => { const r: any = await call('enhance', { uid: it.uid }); if (r) setMsg(r.ok ? 'Gelungen!' : 'Fehlgeschlagen'); }}>{max ? 'Max' : 'Verbessern'}</button></div>; })}{msg && <span className="xs">{msg}</span>}</div>}
    {mode === 'spec' && PROF_SPECS[prof] && <div className="col"><span className="xs dim">Ab Berufsstufe {PROF_SPEC_LEVEL} wählbar. Wechsel kostet {PROF_RESPEC_GOLD.toLocaleString('de')} Gold. Meisterfertigung (Schalter bei „Herstellen“) verbraucht 1 {ITEMS[MASTER_MAT[prof]]?.name} je Stück.</span>
      {PROF_SPECS[prof].map(sp => <div key={sp.id} className="row card" style={{ padding: 5 }}><div className="grow xs"><b>{sp.name}</b><div className="dim">{sp.desc}</div></div>
        <button className="btn sm pri" disabled={lvl < PROF_SPEC_LEVEL || c.profSpec?.[prof] === sp.id} onClick={async () => { const r: any = await call('profSpec', { prof, id: sp.id }); if (r) setMsg('Spezialisiert'); }}>{c.profSpec?.[prof] === sp.id ? 'Aktiv' : 'Wählen'}</button></div>)}</div>}
    {mode === 'exp' && <div className="col"><span className="xs dim">Kombiniere zwei Materialien am Werktisch, um verborgene Meisterrezepte zu entdecken (Chance 60 %, Materialien werden verbraucht). Hinweise:</span>
      {hints.map(r => <span key={r.id} className="xs">• „{r.name}“ – Tipp: {ITEMS[r.hint![0]]?.name} + {ITEMS[r.hint![1]]?.name}</span>)}{!hints.length && <span className="xs dim">Keine weiteren Rezepte auf deinem Berufslevel.</span>}
      <div className="row wrap"><select value={a} onChange={e => setA(e.target.value)}><option value="">Material A</option>{mats.map(m => <option key={m} value={m}>{ITEMS[m].name} ({have(m)})</option>)}</select>
        <select value={b} onChange={e => setB(e.target.value)}><option value="">Material B</option>{mats.map(m => <option key={m} value={m}>{ITEMS[m].name} ({have(m)})</option>)}</select>
        <button className="btn sm pri" disabled={!a || !b || a === b || !can} onClick={async () => { const r: any = await call('craftExperiment', { prof, a, b }); if (r) setMsg(r.found ? `Entdeckt: ${RECIPES[r.found].name}` : 'Nichts entdeckt'); }}>Kombinieren</button></div>{msg && <span className="xs">{msg}</span>}</div>}
  </div>;
}
