import { useEffect, useRef, useState } from 'react';
import { RARITY_COLORS, RARITY_NAMES } from '@nam/shared';
import { set, useS, type RewardEntry } from '../store';
import { Win, fmt } from './kit';

/** Dauerhaft sichtbare HP-/Mana-Leiste im Kampf: Zahlen, Prozent, nachlaufender Schaden, Heilblitz und Warnung bei niedrigem Leben. */
function Gauge({ cur, max, kind, label }: { cur: number; max: number; kind: 'hp' | 'mp'; label: string }) {
  const pct = Math.max(0, Math.min(100, max > 0 ? cur / max * 100 : 0));
  const prev = useRef(pct); const [flash, setFlash] = useState<'' | 'heal' | 'hit'>('');
  useEffect(() => { if (Math.abs(pct - prev.current) >= 1) { setFlash(pct > prev.current ? 'heal' : 'hit'); const t = setTimeout(() => setFlash(''), 450); prev.current = pct; return () => clearTimeout(t); } prev.current = pct; }, [pct]);
  const low = kind === 'hp' && pct <= 30 && cur > 0;
  return <div className={`pg ${kind}${low ? ' low' : ''}${flash ? ' ' + flash : ''}`} role="progressbar" aria-label={label} aria-valuenow={Math.round(cur)} aria-valuemax={Math.round(max)}>
    <i className="ghost" style={{ width: `${pct}%` }} /><i className="fill" style={{ width: `${pct}%` }} />
    <span className="n"><b>{label}</b> {fmt(Math.round(cur))}/{fmt(Math.round(max))} · {Math.round(pct)} %</span>
  </div>;
}
export function PlayerBars({ me, hasRes }: { me: { hp: number; maxHp: number; res: number; maxRes: number } | undefined; hasRes: boolean }) {
  if (!me) return null;
  const low = me.maxHp > 0 && me.hp / me.maxHp <= .3 && me.hp > 0;
  return <>{low && <div className="lowhp-vignette" aria-hidden />}
    <div className="pbars" data-testid="player-bars"><Gauge cur={me.hp} max={me.maxHp} kind="hp" label="LP" />{hasRes && <Gauge cur={me.res} max={me.maxRes} kind="mp" label="Mana" />}{low && <div className="lowhp-text">Kritisch! Heiltrank einsetzen</div>}</div></>;
}

const itemLine = (i: RewardEntry['items'][number]) => <span key={i.id + i.rar} style={{ color: RARITY_COLORS[i.rar] ?? RARITY_COLORS[0] }} title={RARITY_NAMES[i.rar]}>{i.name}{i.qty > 1 ? ` ×${i.qty}` : ''}</span>;
function Lines({ r, full }: { r: RewardEntry; full?: boolean }) {
  const prof = Object.entries(r.prof);
  return <div className="rw-lines">
    {r.exp > 0 && <span className="xp">+{fmt(r.exp)} EP</span>}{r.gold > 0 && <span className="gd">+{fmt(r.gold)} Gold</span>}
    {r.level ? <b className="lv">Stufe {r.level}!</b> : null}
    {prof.map(([k, v]) => <span key={k} className="pf">{k} +{fmt(Math.round(v))}{r.plv[k] ? ` · Stufe ${r.plv[k]}` : ''}</span>)}
    {r.items.length > 0 && <span className="its">{r.items.map((i, n) => <span key={n}>{n ? ', ' : ''}{itemLine(i)}</span>)}</span>}
    {full && !r.exp && !r.gold && !r.items.length && !prof.length && <span className="dim">–</span>}
  </div>;
}
/** Kompakte, selbst ausblendende Belohnungsübersicht. Keine Bestätigung nötig, blockiert keine Eingabe. */
export function RewardPop({ inScene }: { inScene: boolean }) {
  const r = useS(s => s.rewardPop);
  if (!r) return null;
  return <div className={`rwpop${inScene ? ' scene' : ''}`} role="status" aria-live="polite" onClick={() => set({ panel: 'rewards', rewardPop: null })} data-testid="reward-pop"><b className="src">{r.src || 'Belohnung'}</b><Lines r={r} /></div>;
}
/** Verlauf der letzten Kämpfe und Funde (bleibt je Charakter im Browser gespeichert). */
export function RewardHistory() {
  const list = useS(s => s.rewards); const rev = [...list].reverse();
  const sum = list.reduce((a, r) => ({ exp: a.exp + r.exp, gold: a.gold + r.gold }), { exp: 0, gold: 0 });
  return <Win title="Kampf- & Beuteverlauf" icon="📜" onClose={() => set({ panel: null })} w={440}>
    <div className="xs dim">{list.length} Einträge · gesamt {fmt(sum.exp)} EP, {fmt(sum.gold)} Gold</div>
    <div className="rwlist" data-testid="reward-history">{rev.length === 0 ? <div className="dim">Noch keine Belohnungen.</div> : rev.map((r, i) => <div key={r.at + ':' + i} className="rwrow"><div className="row"><b className="grow">{r.src || 'Belohnung'}</b><span className="xs dim">{new Date(r.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span></div><Lines r={r} full /></div>)}</div>
  </Win>;
}
