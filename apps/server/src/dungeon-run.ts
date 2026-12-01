import { DUNGEON_LAYOUT, DIFFS, RUNS, ITEMS, LOCS, requiredLevel, type DiffDef } from '@nam/game-data';
import type { Rarity } from '@nam/shared';
import { now, rnd, rint, sys, send, uid, type DungeonState, type LocState, type Mob, type Player } from './state';
import { spawnMob } from './game';
import { publishProgress } from './character-save';
import { invAdd, rollRarity, isEquip, gainExp } from './chars';
/** Läuft in jedem Raum eines Dungeon-Laufs: Gegner erzeugen, Räume prüfen, Beute vergeben. */
const tell = (d: DungeonState, text: string) => { for (const p of d.players) sys(p, text, 'boss'); };
export function initRun(d: DungeonState, diff = 'normal') {
  d.run = { diff, room: 0, cleared: false, trapDone: false, looted: [], rested: false, done: false, startedAt: now() };
  enterRoom(d);
}
function scaleMob(m: Mob, df: DiffDef) {
  const extra: Mob['skills'] = df.extra && m.def.role !== 'normal' ? [{ k: 'stun', every: 13, pow: 1 }, ...(df.id === 'mythic' ? [{ k: 'summon' as const, every: 16, pow: 1 }] : [])] : [];
  const def = m.def;
  m.def = { ...def, hp: Math.round(def.hp * df.hp), atk: Math.round(def.atk * df.atk), exp: Math.round(def.exp * df.rew), gold: [Math.round(def.gold[0] * df.rew), Math.round(def.gold[1] * df.rew)],
    skills: [...def.skills, ...extra], phases: def.phases?.map(ph => ({ ...ph, skills: [...ph.skills, ...extra] })) };
  m.hp = m.maxHp = m.def.hp; m.skills = m.def.skills;
}
export function enterRoom(d: DungeonState) {
  const run = d.run!, room = RUNS[d.id].rooms[run.room], df = DIFFS[run.diff];
  d.mobs = []; run.cleared = room.kind === 'treasure' || room.kind === 'rest'; run.trapDone = false; run.trapText = undefined;
  for (const player of d.players) {
    player.x = player.dx = DUNGEON_LAYOUT.entry.x;
    player.y = player.dy = DUNGEON_LAYOUT.entry.y;
    player.target = null;
    player.auto = false;
  }
  for (const s of room.mobs ?? []) for (let i = 0; i < s.n; i++) scaleMob(spawnMob(d, s.mob, false, { x: room.kind === 'boss' ? 70 : rint(32, 75), y: room.kind === 'boss' ? 66 : rint(60, 85) }), df);
  tell(d, `Raum ${run.room + 1}/${RUNS[d.id].rooms.length}: ${room.name} – ${room.text}`);
}
export function setRunDiff(d: DungeonState, diff: string) { if (d.run && d.run.room === 0 && DIFFS[diff]) { d.run.diff = diff; enterRoom(d); } }
export function runMobDead(l: LocState, m: Mob) {
  const d = l as DungeonState; const run = d.run; if (!run || m.add || run.cleared) return;
  if (d.mobs.some(x => !x.add && !x.dead && x !== m)) return;
  const room = RUNS[d.id].rooms[run.room]; run.cleared = true;
  if (room.kind === 'boss') run.done = true;
  tell(d, room.kind === 'boss' ? `${m.def.name} wurde besiegt! Der Dungeon ist bezwungen (${DIFFS[run.diff].name}).` : `${room.name} gesäubert – du kannst weiterziehen.`);
}
export function runBossLoot(d: DungeonState, players: Player[]) {
  const run = d.run!, df = DIFFS[run.diff], pool = RUNS[d.id].exclusive;
  for (const p of players) {
    const mine = pool.filter(id => !ITEMS[id].cls || ITEMS[id].cls === p.c.cls);
    const win = Math.random() < df.exclusive ? mine[rint(0, mine.length - 1)] : '';
    publishProgress(p, () => {
      const rar = Math.max(df.rar, rollRarity(2 + df.rar)) as Rarity;
      if (win) {
        const left = invAdd(p.c, win, 1, rar);
        if (left) p.c.mail.push({ id: uid('ml'), from: 'Dungeon', subject: RUNS[d.id].title, gold: 0, items: [{ uid: uid('q'), id: win, rar, qty: left }], read: false, at: now() } as any);
        sys(p, `Exklusive Beute: ${ITEMS[win].name}!`, 'loot'); send(p, { t: 'loot', items: [ITEMS[win].name] });
      }
      invAdd(p.c, `tome_${RUNS[d.id].tier}`, df.rar + 1);
      const mk = `dungeonClears:${d.id}:${run.diff}`; p.c.choices[mk] = String(+(p.c.choices[mk] || 0) + 1);
    });
  }
}
export function runView(d: DungeonState) {
  const run = d.run!, def = RUNS[d.id], room = def.rooms[run.room];
  return { title: def.title, diff: run.diff, room: run.room, total: def.rooms.length, name: room.name, text: room.text, kind: room.kind, cleared: run.cleared, trapDone: run.trapDone, trapText: run.trapText, trap: room.trap?.name, looted: run.looted, rested: run.rested, done: run.done };
}
export const rewardMult = (d: DungeonState) => DIFFS[d.run?.diff ?? 'normal'].rew;
export { isEquip, gainExp, rnd };

export function allowedDiff(p: Player, locId: string): string {
  const diff = p.c.choices.dungDiff && DIFFS[p.c.choices.dungDiff] ? p.c.choices.dungDiff : 'normal'; const def = LOCS[locId];
  return p.c.level >= requiredLevel(locId, diff, def.lvl[0], def.lvl[1]) ? diff : 'normal';
}
