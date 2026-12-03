import { AFFIX_BY_ID, DEPTH, affixesFor, depthMult, weekIndex, MARK_ID, APEX_BOSSES, APEX_SEAL, DUNGEON_GUARDS, DUNGEON_LAYOUT, dungeonX, dungeonRoomAt, DIFFS, RUNS, expeditionAt, EXPEDITION_ROOM, ITEMS, LOCS, requiredLevel, type DiffDef, type RoomDef } from '@nam/game-data';
import { apexRewardCaps, scaleMobStats, type Rarity } from '@nam/shared';
import { now, rnd, rint, sys, send, uid, type DungeonRun, type DungeonState, type LocState, type Mob, type Player } from './state';
import { spawnMob } from './game';
import { questEvent } from './quests';
import { invAdd, rollRarity, isEquip, gainExp, mkItem } from './chars';
import { progress } from './progress-hooks';
/** Läuft in jedem Raum eines Dungeon-Laufs: Gegner erzeugen, Räume prüfen, Beute vergeben. */
const tell = (d: DungeonState, text: string) => { for (const p of d.players) sys(p, text, 'boss'); };
export function initRun(d: DungeonState, diff = 'normal') {
  d.run = { diff, room: 0, cleared: false, trapDone: false, looted: [], rested: false, done: false, startedAt: now(), checkpoint: 0 };
  enterRoom(d);
}
function scaleMob(m: Mob, df: DiffDef, run?: DungeonRun) {
  const affixSkills = run?.affixes && m.def.role !== 'normal' ? run.affixes.flatMap(id => AFFIX_BY_ID[id]?.skills ?? []) : [];
  const dm = depthMult(run?.depth ?? 0);
  const extra: Mob['skills'] = [...(df.extra && m.def.role !== 'normal' ? [{ k: 'stun' as const, every: 13, pow: 1 }, ...(df.id === 'mythic' ? [{ k: 'summon' as const, every: 16, pow: 1 }] : [])] : []), ...affixSkills];
  const apex = df.id === 'apex';
  const level = Math.min(100, Math.max(m.lvl, m.def.role === 'boss' ? 100 : m.def.role === 'elite' ? 95 : 90));
  const def = apex ? scaleMobStats(m.def, level) : m.def;
  const caps = apex ? apexRewardCaps(def.lvl, def.role) : undefined;
  const gold = (amount: number) => Math.min(Math.round(amount * df.rew), caps?.gold ?? Infinity);
  m.def = { ...def, hp: Math.round(def.hp * df.hp * dm.hp), atk: Math.round(def.atk * df.atk * dm.atk),
    exp: Math.min(Math.round(def.exp * df.rew), caps?.exp ?? Infinity), gold: [gold(def.gold[0]), gold(def.gold[1])],
    skills: [...def.skills, ...extra], phases: def.phases?.map(ph => ({ ...ph, skills: [...ph.skills, ...extra] })) };
  m.lvl = m.def.lvl; m.hp = m.maxHp = m.def.hp; m.skills = m.def.skills;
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
  return true;
}

export function enterRoom(d: DungeonState) {
  const run = d.run!, room = activeRoom(d)!, df = DIFFS[run.diff];
  d.mobs = []; run.cleared = room.kind === 'treasure' || room.kind === 'rest'; run.trapDone = false; run.trapText = undefined;
  for (const player of d.players) {
    player.target = null;
    player.auto = false;
  }
  for (const s of room.mobs ?? []) for (let i = 0; i < s.n; i++) {
    const boss = room.kind === 'boss';
    const mob = spawnMob(d, s.mob, false, { x: dungeonX(run.room, boss ? 70 : rint(32, 75)), y: boss ? 66 : rint(60, 85) });
    const apex = boss && run.diff === 'apex' ? APEX_BOSSES[d.id as keyof typeof APEX_BOSSES] : undefined;
    if (apex) {
      mob.def = { ...mob.def, name: apex, phases: [...(mob.def.phases ?? []).filter(phase => phase.hp > .2),
        { hp: .2, text: `${apex} entfesselt seine letzte Reserve!`, skills: [...mob.def.skills,
          { k: 'enrage', every: 8, pow: .12 }, { k: 'aoe', every: 10, pow: 1.55 }] }] };
    }
    scaleMob(mob, df, run);
  }
  tell(d, `Raum ${run.room + 1}/${RUNS[d.id].rooms.length}: ${room.name} – ${room.text}`);
}
export function setRunDiff(d: DungeonState, diff: string, depth = 0) {
  if (d.run && d.run.room === 0 && Object.hasOwn(DIFFS, diff)) {
    d.run.diff = diff;
    if (diff === 'apex' && depth > 0) { d.run.depth = Math.min(DEPTH.max, Math.floor(depth)); d.run.affixes = affixesFor(weekIndex(now())).map(a => a.id); } else { delete d.run.depth; delete d.run.affixes; }
    enterRoom(d);
  }
}
/** Gefahr der Kammer: eigene Umweltgefahr oder – bei Tiefenstufen – der Wochenaffix in Kampfkammern. */
export function hazardOf(d: DungeonState, index: number) {
  const room = activeRoom(d, index); if (!room) return undefined;
  if (room.hazard) return room.hazard;
  if (!d.run?.affixes || (room.kind !== 'combat' && room.kind !== 'boss')) return undefined;
  for (const id of d.run.affixes) { const h = AFFIX_BY_ID[id]?.hazard; if (h) return h; }
}
export function revealDungeonGuard(d: DungeonState) {
  const run = d.run!;
  const guard = DUNGEON_GUARDS[d.id];
  const m = spawnMob(d, guard.mob, false, { x: dungeonX(run.room, 32), y: 60 });
  m.chamberGuard = true;
  m.def = { ...m.def, name: guard.name, skills: [...m.def.skills, { k: 'heavy', every: 4, pow: 1.7 }] };
  scaleMob(m, DIFFS[run.diff], run);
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
  if (run.diff === 'apex' && run.done && p.c.level >= requiredLevel(d.id, run.diff, d.def.lvl[0], d.def.lvl[1])) {
    const left = invAdd(p.c, APEX_SEAL, 1);
    if (left) p.c.mail.push({ id: uid('ml'), from: 'Aufstieg', subject: RUNS[d.id].title, gold: 0, items: [mkItem(APEX_SEAL, left)], t: now() });
    sys(p, 'Aufstiegssiegel erhalten.', 'loot');
  }
  invAdd(p.c, `tome_${RUNS[d.id].tier}`, df.rar + 1);
  if (run.depth) {
    const marks = DEPTH.marks + Math.floor(run.depth / 4); const left = invAdd(p.c, MARK_ID, marks);
    if (left) p.c.mail.push({ id: uid('ml'), from: 'Tiefenstufe', subject: RUNS[d.id].title, gold: 0, items: [mkItem(MARK_ID, left)], t: now() });
    const best = `depthBest:${d.id}`; if (run.done && run.depth > +(p.c.choices[best] || 0)) p.c.choices[best] = String(run.depth);
    sys(p, `Tiefenstufe ${run.depth}: +${marks} Zwielichtmarken`, 'loot');
  }
  progress(p, 'dungeon', d.id);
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
  return { routeOption, routeName: run.route && expedition?.name, title: def.title, diff: run.diff, depth: run.depth, affixes: run.affixes, room: index, frontier: run.room, explored: [...visited.explored], checkpoint: run.checkpoint, rooms: def.rooms.slice(0, run.room + 1).map((_, i) => activeRoom(d, i)!.kind), total: def.rooms.length, name: room.name, text: room.text, kind: room.kind, cleared: index < run.room || run.cleared, trapDone: index < run.room || run.trapDone, trapText: run.trapText, hazard: room.hazard ? { name: room.hazard.name, el: room.hazard.el } : undefined, puzzle: room.kind === 'trap' ? { hist: run.puzzle?.hist ?? [], max: PUZZLE_TRIES } : undefined, trap: room.trap?.name, looted: run.looted, rested: run.rested, done: run.done, secret: room.kind === 'treasure' ? run.secret ?? 'hidden' : undefined };
}
export const rewardMult = (d: DungeonState) => DIFFS[d.run?.diff ?? 'normal'].rew;
export { isEquip, gainExp, rnd };

/** Gewählte Tiefenstufe – nur auf Aufstieg und Stufe 100. */
export function allowedDepth(p: Player, diff: string): number {
  if (diff !== 'apex' || p.c.level < DEPTH.minLevel) return 0;
  const d = Number(p.c.choices.dungDepth); return Number.isFinite(d) && d > 0 ? Math.min(DEPTH.max, Math.floor(d)) : 0;
}
export function allowedDiff(p: Player, locId: string): string {
  const diff = p.c.choices.dungDiff && Object.hasOwn(DIFFS, p.c.choices.dungDiff) ? p.c.choices.dungDiff : 'normal'; const def = LOCS[locId];
  return p.c.level >= requiredLevel(locId, diff, def.lvl[0], def.lvl[1]) ? diff : 'normal';
}
