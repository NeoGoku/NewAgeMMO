import { DUNGEON_LAYOUT, DIFFS, RUNS, ITEMS } from '@nam/game-data';
import { H } from './handlers';
import { sys, rnd, clamp, dist, type Player, type DungeonState } from './state';
import { publishProgress } from './character-save';
import { invAdd, recalc } from './chars';
import { heal, damagePlayer } from './game';
import { enterRoom, rewardMult } from './dungeon-run';
const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');
const run = (p: Player): DungeonState | null => (p.dungeon?.dungeon.run ? p.dungeon.dungeon : null);
const guard = (p: Player) => { const d = run(p); return !d ? 'Du bist in keinem Dungeon-Lauf' : p.dead ? 'Du bist tot' : d; };
/** Schwierigkeit für den nächsten Dungeon-Betritt (außerhalb des Dungeons). */
H.dungeonDiff = (p, m) => {
  const diff = S(m.diff, 12); if (!DIFFS[diff]) return 'Unbekannte Schwierigkeit'; if (p.dungeon) return 'Nur vor dem Betreten wählbar';
  p.c.choices.dungDiff = diff; p.dirty = true; sys(p, `Dungeon-Schwierigkeit: ${DIFFS[diff].name}`); return { diff };
};
H.dungeonNext = (p) => {
  const d = guard(p); if (typeof d === 'string') return d; const r = d.run!, def = RUNS[d.id], room = def.rooms[r.room];
  if (r.done) return 'Der Dungeon ist bereits bezwungen – verlasse ihn über „Zur Karte“';
  if (!r.cleared) return room.kind === 'trap' ? 'Löse zuerst die Falle' : 'Besiege zuerst alle Gegner';
  if (r.room + 1 >= def.rooms.length) return 'Letzter Raum';
  if (dist(p, DUNGEON_LAYOUT.door) > 5) return 'Geh zuerst zur Tür';
  r.room++; enterRoom(d);
};
/** Falle: entschärfen (INT/DEX), ausweichen (AGI/DEX) oder aushalten (VIT/STA). Der Wurf gilt für die ganze Gruppe. */
H.dungeonTrap = (p, m) => {
  const d = guard(p); if (typeof d === 'string') return d; const r = d.run!, room = RUNS[d.id].rooms[r.room];
  if (room.kind !== 'trap' || !room.trap) return 'Hier ist keine Falle'; if (r.trapDone) return 'Die Falle ist bereits gelöst';
  const mode = S(m.mode, 8); const a = p.c.attrs;
  const stat = mode === 'disarm' ? a.int + a.dex : mode === 'evade' ? a.agi + a.dex : mode === 'endure' ? a.vit + a.sta : -1; if (stat < 0) return 'Unbekannte Vorgehensweise';
  if (dist(p, DUNGEON_LAYOUT.fixture) > 8) return 'Geh zuerst zur Falle';
  const need = 20 + p.c.level * 2.4; const chance = clamp(.3 + .6 * stat / need, mode === 'endure' ? .45 : .25, .93);
  const ok = Math.random() < chance; r.trapDone = true; r.cleared = true;
  for (const q of d.players) {
    if (ok) { const g = Math.round(q.c.level * 30 * rewardMult(d)); q.c.gold += g; q.dirty = true; sys(q, `${room.trap.name}: ${mode === 'disarm' ? 'entschärft' : mode === 'evade' ? 'ausgewichen' : 'überstanden'} (+${g} Gold)`, 'loot'); }
    else { const dmg = Math.round(q.st.maxHp * room.trap.dmg * (mode === 'endure' ? .5 : 1)); q.c.hp = Math.max(1, q.c.hp - dmg); sys(q, `${room.trap.name} löst aus! −${dmg} Leben`, 'err'); }
  }
  r.trapText = ok ? `Erfolg (${Math.round(chance * 100)} %)` : `Fehlgeschlagen (${Math.round(chance * 100)} %)`;
};
H.dungeonLoot = (p) => {
  const d = guard(p); if (typeof d === 'string') return d; const r = d.run!, def = RUNS[d.id];
  if (def.rooms[r.room].kind !== 'treasure') return 'Hier ist keine Truhe'; if (r.looted.includes(p.id)) return 'Du hast die Truhe bereits geleert';
  if (dist(p, DUNGEON_LAYOUT.fixture) > 8) return 'Geh zuerst zur Truhe';
  r.looted.push(p.id); const t = def.tier, rew = rewardMult(d), gold = Math.round(p.c.level * 55 * rew);
  publishProgress(p, () => {
    p.c.gold += gold; invAdd(p.c, `pot_hp_${t}`, 3); invAdd(p.c, `m_gem_${t}`, 2 + Math.floor(rew)); invAdd(p.c, `elx_atk_${t}`, 1);
    if (Math.random() < .08 * rew) invAdd(p.c, 'reset_stone', 1);
    sys(p, `Truhe: +${gold} Gold, Tränke, Edelsteine und ein Elixier.`, 'loot');
  });
};
H.dungeonRest = (p) => {
  const d = guard(p); if (typeof d === 'string') return d; const r = d.run!;
  if (RUNS[d.id].rooms[r.room].kind !== 'rest') return 'Hier kannst du nicht rasten'; if (r.rested) return 'Die Rast wurde bereits genutzt';
  if (dist(p, DUNGEON_LAYOUT.fixture) > 8) return 'Geh zuerst zur Raststelle';
  r.rested = true; for (const q of d.players) { q.c.hp = q.st.maxHp; q.c.res = q.st.maxRes; q.dirty = true; sys(q, 'Du rastest und kommst vollständig zu Kräften.', 'sys'); }
};
void heal; void damagePlayer; void rnd; void recalc; void ITEMS;
