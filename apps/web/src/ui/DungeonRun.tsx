import { DIFFS } from '@nam/game-data';
import { act } from '../game';
const KIND: Record<string, string> = { combat: '⚔ Kampfraum', trap: '⚠ Fallenraum', treasure: '💰 Schatzkammer', rest: '🔥 Rastplatz', boss: '👑 Bossraum' };
/** Raumfortschritt des aktuellen Dungeon-Laufs (mobil: schmale Karte unter der Kopfzeile). */
export function DungeonRunBar({ run, me }: { run: any; me: string }) {
  const can = run.cleared && !run.done && run.room + 1 < run.total;
  return <div className="card col" style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: 'calc(104px + var(--sat))', width: 'min(360px,92vw)', zIndex: 8, pointerEvents: 'auto', gap: 4, padding: 8 }}>
    <div className="row"><b className="grow sm">{run.title} · {DIFFS[run.diff]?.name}</b><span className="pill">Raum {run.room + 1}/{run.total}</span></div>
    <div className="xs dim">{KIND[run.kind]} – {run.name}</div>
    <div className="xs">{run.text}</div>
    {run.kind === 'trap' && !run.trapDone && <div className="row" style={{ flexWrap: 'wrap' }}>
      <button className="pill-btn" onClick={() => act('dungeonTrap', { mode: 'disarm' })}>Entschärfen (INT/DEX)</button>
      <button className="pill-btn" onClick={() => act('dungeonTrap', { mode: 'evade' })}>Ausweichen (AGI/DEX)</button>
      <button className="pill-btn" onClick={() => act('dungeonTrap', { mode: 'endure' })}>Aushalten (VIT/STA)</button></div>}
    {run.trap && run.trapDone && <div className="xs">{run.trap}: {run.trapText}</div>}
    {run.kind === 'treasure' && !run.looted.includes(me) && <button className="pill-btn" onClick={() => act('dungeonLoot')}>Truhe öffnen</button>}
    {run.kind === 'rest' && !run.rested && <button className="pill-btn" onClick={() => act('dungeonRest')}>Rasten (volle Heilung)</button>}
    {can && <button className="pill-btn" style={{ borderColor: '#5ef2ff' }} onClick={() => act('dungeonNext')}>Weiter zum nächsten Raum ▶</button>}
    {run.done && <div className="xs" style={{ color: '#7fff9a' }}>Dungeon bezwungen! Verlasse ihn über „Zur Karte“.</div>}
    {!run.cleared && (run.kind === 'combat' || run.kind === 'boss') && <div className="xs dim">Besiege alle Gegner, um weiterzuziehen.</div>}
  </div>;
}
