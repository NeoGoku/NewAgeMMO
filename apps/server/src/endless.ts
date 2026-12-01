import { MOBS, ITEMS } from '@nam/game-data';
import { BAL, type Rarity } from '@nam/shared';
import { G, now, rnd, rint, sys, type DungeonState, type LocState, type Mob, type Player } from './state';
import { H } from './handlers';
import { instanceBlocked, joinDungeon } from './world';
import { spawnMob, scaledMobDef, rollRarityBoost, mobDeathHooks } from './game';
import { invAdd, mailOverflow, mkItem, addTrainExp } from './chars';
/** Endgame auf Stufe 100: Endlosturm (Wellen mit steigender Härte) und Bossansturm (alle Bosse nacheinander). Belohnungen je Welle, kein Zeitzwang, keine Tagespflicht. */
export interface EndlessState { mode: 'endless' | 'rush'; wave: number; started: number; done?: boolean }
const BACKDROP = 'voidherz';
const POOL = () => Object.values(MOBS).filter(m => !m.tag && m.role === 'normal' && m.lvl >= 76);
const RUSH = () => Object.values(MOBS).filter(m => m.role === 'boss' || m.tag === 'legendary').sort((a, b) => a.lvl - b.lvl);
export const endlessScale = (wave: number) => ({ hp: 1 + wave * .14 + wave * wave * .004, atk: 1 + wave * .05 + wave * wave * .0012 });
function spawnWave(d: DungeonState & { endless?: EndlessState }) {
  const e = d.endless!; e.wave++;
  const place = (id: string, hpMul: number, atkMul: number) => {
    const m = spawnMob(d, id, false, { x: rnd(35, 85), y: rnd(55, 85) }); const sd = scaledMobDef(MOBS[id], BAL.maxLevel);
    m.def = { ...sd, hp: Math.round(sd.hp * hpMul), atk: Math.round(sd.atk * atkMul) }; m.lvl = m.def.lvl; m.maxHp = m.hp = m.def.hp; m.skills = MOBS[id].skills; m.dungeon = d; return m;
  };
  if (e.mode === 'rush') {
    const boss = RUSH()[e.wave - 1]; if (!boss) { e.done = true; return; }
    const k = 1 + (e.wave - 1) * .18; place(boss.id, k * 1.1, k); return;
  }
  const sc = endlessScale(e.wave); const pool = POOL(); const boss = e.wave % 5 === 0;
  if (boss) { const b = RUSH(); const id = b[(e.wave / 5 - 1) % b.length].id; place(id, sc.hp * .7, sc.atk); }
  const n = Math.min(6, 2 + Math.floor(e.wave / 4));
  for (let i = 0; i < n; i++) place(pool[rint(0, pool.length - 1)].id, sc.hp, sc.atk);
}
function reward(p: Player, e: EndlessState) {
  const c = p.c; const w = e.wave; c.endless ||= { best: 0, rush: 0, runs: 0, mark: 0 };
  const gold = Math.round((e.mode === 'rush' ? 4000 : 600) + w * (e.mode === 'rush' ? 2500 : 140)); c.gold += gold; addTrainExp(p, (e.mode === 'rush' ? 90 : 25) + w * 6);
  const lines = [`+${gold} Gold`]; const give = (id: string, q = 1, rar: Rarity = 0) => { const left = invAdd(c, id, q, rar); if (left > 0) mailOverflow(c, id, left, rar); lines.push(ITEMS[id].name + (q > 1 ? ` x${q}` : '')); };
  if (e.mode === 'endless') { c.endless.mark += 1; if (w % 3 === 0) give(`gem_${['ruby', 'sapphire', 'topaz', 'emerald', 'amethyst', 'diamond'][rint(0, 5)]}_${Math.min(5, 1 + Math.floor(w / 10))}`); if (w % 5 === 0) give('tome_9'); if (w % 10 === 0) { const sl = ['weapon', 'head', 'chest', 'legs', 'boots', 'gloves', 'ring', 'amulet'][rint(0, 7)]; const id = sl === 'weapon' ? `w_${c.cls}_9` : sl === 'ring' || sl === 'amulet' ? `r_${sl}_9` : `a_${sl}_${Math.random() < .5 ? 'plate' : 'cloth'}_9`; give(id, 1, Math.max(3, rollRarityBoost(3)) as Rarity); } c.endless.best = Math.max(c.endless.best, w); }
  else { give('tome_9', 2); give(`gem_${['ruby', 'diamond', 'amethyst'][rint(0, 2)]}_${Math.min(5, 2 + Math.floor(w / 3))}`); if (w >= 4) give(`lw_${c.cls}`, 1, 4); c.endless.rush = Math.max(c.endless.rush, w); }
  p.dirty = true; sys(p, `${e.mode === 'rush' ? 'Bossansturm' : 'Endlosturm'} – Stufe ${w} gemeistert: ${lines.join(', ')}`, 'loot');
}
/** Aufruf bei jedem Gegnertod in der Instanz. */
export function endlessMobDead(l: LocState, m: Mob) {
  const d = l as DungeonState & { endless?: EndlessState }; const e = d.endless; if (!e || m.add || e.done) return;
  if (d.mobs.some(x => !x.add && !x.dead && x !== m)) return;
  for (const p of d.players) reward(p, e);
  if (e.mode === 'rush' && e.wave >= RUSH().length) { e.done = true; for (const p of d.players) sys(p, 'Bossansturm vollständig bezwungen! Verlasse die Instanz über die Karte.', 'boss'); return; }
  d.mobs = d.mobs.filter(x => !x.dead || x.add); spawnWave(d);
  for (const p of d.players) sys(p, `${e.mode === 'rush' ? 'Nächster Boss' : 'Welle ' + e.wave} erscheint!`, 'boss');
}
mobDeathHooks.push(endlessMobDead);
H.endlessStart = (p, m) => {
  const mode = m.mode === 'rush' ? 'rush' : 'endless'; if (p.c.level < BAL.maxLevel) return 'Nur auf Stufe 100 verfügbar'; if (instanceBlocked(p)) return 'Gerade nicht möglich';
  const key = 'endless:' + p.id + ':' + now(); const def = (G.locs.get(BACKDROP) ?? [...G.locs.values()][0]).def;
  const d: DungeonState & { endless?: EndlessState } = { key, id: def.id, def, players: new Set(), mobs: [], nodes: [], weather: 'clear', weatherUntil: 0, evts: [], bossText: [] };
  d.endless = { mode, wave: 0, started: now() }; p.c.endless ||= { best: 0, rush: 0, runs: 0, mark: 0 }; p.c.endless.runs++; spawnWave(d); joinDungeon(p, d); p.dirty = true;
  sys(p, mode === 'rush' ? `Bossansturm: ${RUSH().length} Bosse nacheinander. Jeder Sieg gibt Beute.` : 'Endlosturm: Wellen werden stetig härter. Jede Welle gibt Beute; du kannst jederzeit gehen.', 'boss'); return { ok: true };
};
H.endlessInfo = p => ({ ...(p.c.endless ?? { best: 0, rush: 0, runs: 0, mark: 0 }), rushTotal: RUSH().length, eligible: p.c.level >= BAL.maxLevel });
