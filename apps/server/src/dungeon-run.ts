import { DUNGEON_GUARDS, DUNGEON_LAYOUT, dungeonX, dungeonRoomAt, DIFFS, RUNS, expeditionAt, EXPEDITION_ROOM, ITEMS, LOCS, requiredLevel, type DiffDef, type RoomDef } from '@nam/game-data';
import type { Rarity } from '@nam/shared';
import { now, rnd, rint, sys, send, uid, type DungeonState, type LocState, type Mob, type Player } from './state';
import { spawnMob } from './game';
import { questEvent } from './quests';
import { invAdd, rollRarity, isEquip, gainExp, mkItem } from './chars';
/** Läuft in jedem Raum eines Dungeon-Laufs: Gegner erzeugen, Räume prüfen, Beute vergeben. */
const tell = (d: DungeonState, text: string) => { for (const p of d.players) sys(p, text, 'boss'); };
export function initRun(d: DungeonState, diff = 'normal') {
  d.run = { diff, room: 0, cleared: false, trapDone: false, looted: [], rested: false, done: false, startedAt: now(), checkpoint: 0 };
  enterRoom(d);
}
function scaleMob(m: Mob, df: DiffDef) {
  const extra: Mob['skills'] = df.extra && m.def.role !== 'normal' ? [{ k: 'stun', every: 13, pow: 1 }, ...(df.id === 'mythic' ? [{ k: 'summon' as const, every: 16, pow: 1 }] : [])] : [];
  const def = m.def;
  m.def = { ...def, hp: Math.round(def.hp * df.hp), atk: Math.round(def.atk * df.atk), exp: Math.round(def.exp * df.rew), gold: [Math.round(def.gold[0] * df.rew), Math.round(def.gold[1] * df.rew)],
    skills: [...def.skills, ...extra], phases: def.phases?.map(ph => ({ ...ph, skills: [...ph.skills, ...extra] })) };
  m.hp = m.maxHp = m.def.hp; m.skills = m.def.skills;
}
export function activeRoom(d: DungeonState, index = d.run!.room): RoomDef | undefined {
  return (d.run?.route === 'expedition' && index === EXPEDITION_ROOM ? expeditionAt(d.id)?.room : undefined)
    ?? RUNS[d.id]?.rooms[index];
}

export function recordExpeditionClear(p: Player, mob: Mob) {
  const d = mob.dungeon;
  if (!d?.run?.done || d.run.route !== 'expedition' || mob.add || mob.chamberGuard ||
      p.dead || p.dungeon?.dungeon !== d || dungeonRoomAt(p.x) !== d.run.room ||
      !activeRoom(d)?.mobs?.some(spawn => spawn.mob === mob.def.id)) return;
  const expedition = expeditionAt(d.id);
  if (!expedition || p.c.level < expedition.level) return;
  questEvent(p, 'expedition', d.id);
  const day = String(Math.floor(now() / 864e5));
  const key = 'expeditionReward:' + d.id;
  if (p.c.choices[key] === day) return;
  p.c.choices[key] = day;
  const left = invAdd(p.c, expedition.material, 1);
  if (left) p.c.mail.push({ id: uid('ml'), from: 'Expedition', subject: expedition.name, gold: 0, items: [mkItem(expedition.material, left)], t: now() });
  sys(p, `Expeditionsfund: ${expedition.materialName}`, 'loot');
}

export function enterRoom(d: DungeonState) {
  const run = d.run!, room = activeRoom(d)!, df = DIFFS[run.diff];
  d.mobs = []; run.cleared = room.kind === 'treasure' || room.kind === 'rest'; run.trapDone = false; run.trapText = undefined;
  for (const player of d.players) {
    player.target = null;
    player.auto = false;
  }
  for (const s of room.mobs ?? []) for (let i = 0; i < s.n; i++) scaleMob(spawnMob(d, s.mob, false, { x: dungeonX(run.room, room.kind === 'boss' ? 70 : rint(32, 75)), y: room.kind === 'boss' ? 66 : rint(60, 85) }), df);
  tell(d, `Raum ${run.room + 1}/${RUNS[d.id].rooms.length}: ${room.name} – ${room.text}`);
}
export function setRunDiff(d: DungeonState, diff: string) { if (d.run && d.run.room === 0 && DIFFS[diff]) { d.run.diff = diff; enterRoom(d); } }
export function revealDungeonGuard(d: DungeonState) {
  const run = d.run!;
  const guard = DUNGEON_GUARDS[d.id];
  const m = spawnMob(d, guard.mob, false, { x: dungeonX(run.room, 32), y: 60 });
  m.chamberGuard = true;
  m.def = { ...m.def, name: guard.name, skills: [...m.def.skills, { k: 'heavy', every: 4, pow: 1.7 }] };
  scaleMob(m, DIFFS[run.diff]);
  run.secret = 'fighting';
  return guard.name;
}

export const PUZZLE_TRIES = 6;
export function runMobDead(l: LocState, m: Mob) {
  const d = l as DungeonState; const run = d.run;
  if (run && m.chamberGuard) {
    run.secret = 'done';
    return;
  }
  if (!run || m.add || run.cleared) return;
  if (d.mobs.some(x => !x.add && !x.dead && x !== m)) return;
  const room = activeRoom(d)!; run.cleared = true;
  if (room.kind === 'boss') run.done = true;
  tell(d, room.kind === 'boss' ? `${m.def.name} wurde besiegt! Der Dungeon ist bezwungen (${DIFFS[run.diff].name}).` : `${room.name} gesäubert – du kannst weiterziehen.`);
}
export function runBossLoot(d: DungeonState, p: Player, guard = false) {
  const run = d.run!, df = DIFFS[run.diff], pool = RUNS[d.id].exclusive;
  const mine = pool.filter(id => !ITEMS[id].cls || ITEMS[id].cls === p.c.cls);
  const win = Math.random() < (guard ? df.exclusive * .7 : df.exclusive) ? mine[rint(0, mine.length - 1)] : '';
  if (win) {
    const rar: Rarity = run.diff === 'mythic' && Math.random() < .08 ? 4 : Math.max(df.rar, rollRarity(2 + df.rar)) as Rarity;
    const left = invAdd(p.c, win, 1, rar);
    if (left) p.c.mail.push({ id: uid('ml'), from: 'Dungeon', subject: RUNS[d.id].title, gold: 0, items: [mkItem(win, left, rar)], t: now() });
    sys(p, `Exklusive Beute: ${ITEMS[win].name}!`, 'loot');
    send(p, { t: 'loot', items: [ITEMS[win].name] });
  }
  if (guard) return;
  invAdd(p.c, `tome_${RUNS[d.id].tier}`, df.rar + 1);
  const mk = `dungeonClears:${d.id}:${run.diff}`;
  p.c.choices[mk] = String(+(p.c.choices[mk] || 0) + 1);
}
export function runView(d: DungeonState, p: Player) {
  const run = d.run!, def = RUNS[d.id];
  const index = Math.min(run.room, dungeonRoomAt(p.x));
  const room = activeRoom(d, index)!;
  const visited = p.dungeon!;
  visited.explored ??= new Set();
  visited.explored.add(index);
  const expedition = expeditionAt(d.id);
  const routeOption = run.room + 1 === EXPEDITION_ROOM && expedition && p.c.level >= expedition.level
    ? expedition.name : undefined;
  return { routeOption, routeName: run.route && expedition?.name, title: def.title, diff: run.diff, room: index, frontier: run.room, explored: [...visited.explored], checkpoint: run.checkpoint, rooms: def.rooms.slice(0, run.room + 1).map((_, i) => activeRoom(d, i)!.kind), total: def.rooms.length, name: room.name, text: room.text, kind: room.kind, cleared: index < run.room || run.cleared, trapDone: index < run.room || run.trapDone, trapText: run.trapText, hazard: room.hazard ? { name: room.hazard.name, el: room.hazard.el } : undefined, puzzle: room.kind === 'trap' ? { hist: run.puzzle?.hist ?? [], max: PUZZLE_TRIES } : undefined, trap: room.trap?.name, looted: run.looted, rested: run.rested, done: run.done, secret: room.kind === 'treasure' ? run.secret ?? 'hidden' : undefined };
}
export const rewardMult = (d: DungeonState) => DIFFS[d.run?.diff ?? 'normal'].rew;
export { isEquip, gainExp, rnd };

export function allowedDiff(p: Player, locId: string): string {
  const diff = p.c.choices.dungDiff && DIFFS[p.c.choices.dungDiff] ? p.c.choices.dungDiff : 'normal'; const def = LOCS[locId];
  return p.c.level >= requiredLevel(locId, diff, def.lvl[0], def.lvl[1]) ? diff : 'normal';
}
