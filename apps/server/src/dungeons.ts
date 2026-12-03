import { DEPTH, affixesFor, weekIndex, DUNGEON_LAYOUT, dungeonX, dungeonRoomAt, DIFFS, RUNS, ITEMS, EXPEDITION_ROOM, expeditionAt } from '@nam/game-data';
import { H } from './handlers';
import { sys, now, rnd, clamp, dist, type Player, type DungeonState } from './state';
import { publishProgress } from './character-save';
import { invAdd, recalc } from './chars';
import { heal, damagePlayer } from './game';
import { activeRoom, enterRoom, revealDungeonGuard, rewardMult, PUZZLE_TRIES } from './dungeon-run';
const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');
const run = (p: Player): DungeonState | null => (p.dungeon?.dungeon.run ? p.dungeon.dungeon : null);
const guard = (p: Player) => { const d = run(p); return !d ? 'Du bist in keinem Dungeon-Lauf' : p.dead ? 'Du bist tot' : d; };
/** Schwierigkeit für den nächsten Dungeon-Betritt (außerhalb des Dungeons). */
H.dungeonDiff = (p, m) => {
  const diff = S(m.diff, 12); if (!Object.hasOwn(DIFFS, diff)) return 'Unbekannte Schwierigkeit'; if (p.dungeon) return 'Nur vor dem Betreten wählbar';
  p.c.choices.dungDiff = diff; p.dirty = true; sys(p, `Dungeon-Schwierigkeit: ${DIFFS[diff].name}`); return { diff };
};
/** Tiefenstufe (1–20) für den nächsten Betritt; wirkt nur auf Aufstieg, Stufe 100 und außerhalb des Dungeons. */
H.dungeonDepth = (p, m) => {
  if (p.dungeon) return 'Nur vor dem Betreten wählbar'; if (p.c.level < DEPTH.minLevel) return `Tiefenstufen gibt es ab Stufe ${DEPTH.minLevel}`;
  const depth = Math.floor(Number(m.depth)); if (!Number.isFinite(depth) || depth < 0 || depth > DEPTH.max) return 'Unbekannte Tiefenstufe';
  p.c.choices.dungDepth = String(depth); p.dirty = true; return { depth, affixes: affixesFor(weekIndex(now())) };
};
H.dungeonNext = (p, m) => {
  const d = guard(p); if (typeof d === 'string') return d; const r = d.run!, def = RUNS[d.id], room = activeRoom(d)!;
  if (r.done) return 'Der Dungeon ist bereits bezwungen – verlasse ihn über „Zur Karte“';
  if (r.secret === 'fighting') return 'Besiege zuerst den verborgenen Wächter';
  if (!r.cleared) return room.kind === 'trap' ? 'Löse zuerst die Falle' : 'Besiege zuerst alle Gegner';
  if (r.room + 1 >= def.rooms.length) return 'Letzter Raum';
  const expedition = m.route === 'expedition' && r.room + 1 === EXPEDITION_ROOM ? expeditionAt(d.id) : undefined;
  if (m.route !== undefined && !expedition) return 'Hier gibt es keinen Expeditionspfad';
  if (expedition && p.c.level < expedition.level) return `Der Expeditionspfad benötigt Stufe ${expedition.level}`;
  const door = expedition ? DUNGEON_LAYOUT.expeditionDoor : DUNGEON_LAYOUT.door;
  if (dist(p, { ...door, x: dungeonX(r.room, door.x) }) > 5) return 'Geh zuerst zur Tür';
  if (expedition) {
    r.route = 'expedition';
    for (const member of d.players) sys(member, `Die Gruppe nimmt den Expeditionspfad: ${expedition.name}.`, 'boss');
  }
  r.room++;
  enterRoom(d);
  p.dx = dungeonX(r.room, DUNGEON_LAYOUT.entry.x);
  p.dy = DUNGEON_LAYOUT.entry.y;
};
/** Falle: entschärfen (INT/DEX), ausweichen (AGI/DEX) oder aushalten (VIT/STA). Der Wurf gilt für die ganze Gruppe. */
H.dungeonTrap = (p, m) => {
  const d = guard(p); if (typeof d === 'string') return d; const r = d.run!, room = RUNS[d.id].rooms[r.room];
  if (dungeonRoomAt(p.x) !== r.room || room.kind !== 'trap' || !room.trap) return 'Hier ist keine Falle'; if (r.trapDone) return 'Die Falle ist bereits gelöst';
  const mode = S(m.mode, 8); const a = p.c.attrs;
  const stat = mode === 'disarm' ? a.int + a.dex : mode === 'evade' ? a.agi + a.dex : mode === 'endure' ? a.vit + a.sta : -1; if (stat < 0) return 'Unbekannte Vorgehensweise';
  if (dist(p, { ...DUNGEON_LAYOUT.fixture, x: dungeonX(dungeonRoomAt(p.x), DUNGEON_LAYOUT.fixture.x) }) > 8) return 'Geh zuerst zur Falle';
  const need = 20 + p.c.level * 2.4; const chance = clamp(.3 + .6 * stat / need, mode === 'endure' ? .45 : .25, .93);
  const ok = Math.random() < chance; r.trapDone = true; r.cleared = true;
  for (const q of d.players) {
    if (dungeonRoomAt(q.x) !== r.room || q.dead) continue;
    if (ok) { const g = Math.round(q.c.level * 30 * rewardMult(d)); q.c.gold += g; q.dirty = true; sys(q, `${room.trap.name}: ${mode === 'disarm' ? 'entschärft' : mode === 'evade' ? 'ausgewichen' : 'überstanden'} (+${g} Gold)`, 'loot'); }
    else { const dmg = Math.round(q.st.maxHp * room.trap.dmg * (mode === 'endure' ? .5 : 1)); q.c.hp = Math.max(1, q.c.hp - dmg); sys(q, `${room.trap.name} löst aus! −${dmg} Leben`, 'err'); }
  }
  r.trapText = ok ? `Erfolg (${Math.round(chance * 100)} %)` : `Fehlgeschlagen (${Math.round(chance * 100)} %)`;
};
/** Runenschloss: Code aus 3 von 4 Runen (Wiederholung möglich). Rückmeldung wie bei Mastermind: richtige Rune am richtigen Platz / richtige Rune am falschen Platz. Maximal 6 Versuche, danach löst die Falle aus. */
H.dungeonPuzzle = (p, m) => {
  const d = guard(p); if (typeof d === 'string') return d; const r = d.run!, room = RUNS[d.id].rooms[r.room];
  if (dungeonRoomAt(p.x) !== r.room || room.kind !== 'trap' || !room.trap) return 'Hier ist kein Runenschloss'; if (r.trapDone) return 'Das Schloss ist bereits geöffnet';
  if (dist(p, { ...DUNGEON_LAYOUT.fixture, x: dungeonX(dungeonRoomAt(p.x), DUNGEON_LAYOUT.fixture.x) }) > 8) return 'Geh zuerst zum Schloss';
  const g: number[] = Array.isArray(m.guess) ? m.guess.slice(0, 3).map((v: any) => Math.floor(Number(v))) : []; if (g.length !== 3 || g.some(v => !(v >= 0 && v <= 3))) return 'Wähle drei Runen';
  const pz = (r.puzzle ||= { code: [0, 1, 2].map(() => Math.floor(Math.random() * 4)), hist: [] });
  const exact = g.filter((v, i) => v === pz.code[i]).length; const rest = pz.code.filter((v, i) => g[i] !== v), left = [...rest]; let near = 0;
  for (const v of g.filter((v, i) => v !== pz.code[i])) { const k = left.indexOf(v); if (k >= 0) { near++; left.splice(k, 1); } }
  pz.hist.push({ g, exact, near });
  if (exact === 3) {
    r.trapDone = true; r.cleared = true; r.trapText = `Runenschloss geöffnet (${pz.hist.length} Versuche)`;
    for (const q of d.players) { if (dungeonRoomAt(q.x) !== r.room || q.dead) continue; const gold = Math.round(q.c.level * 45 * rewardMult(d)); q.c.gold += gold; q.dirty = true; sys(q, `Runenschloss geöffnet: +${gold} Gold`, 'loot'); if (Math.random() < .35) { const left2 = invAdd(q.c, `gem_${['ruby', 'sapphire', 'topaz', 'emerald', 'amethyst', 'diamond'][Math.floor(Math.random() * 6)]}_${Math.min(5, 1 + Math.floor(q.c.level / 25))}`, 1); if (left2) sys(q, 'Inventar voll – Edelstein verfallen.', 'err'); } }
  } else if (pz.hist.length >= PUZZLE_TRIES) {
    r.trapDone = true; r.cleared = true; r.trapText = 'Runenschloss gescheitert – die Falle löst aus';
    for (const q of d.players) { if (dungeonRoomAt(q.x) !== r.room || q.dead) continue; const dmg = Math.round(q.st.maxHp * room.trap.dmg); q.c.hp = Math.max(1, q.c.hp - dmg); sys(q, `${room.trap.name} löst aus! −${dmg} Leben`, 'err'); }
  }
  return { exact, near };
};
H.dungeonSecret = (p) => {
  const d = guard(p);
  if (typeof d === 'string') return d;
  const r = d.run!;
  if (dungeonRoomAt(p.x) !== r.room || RUNS[d.id].rooms[r.room].kind !== 'treasure') return 'Hier ist keine lose Wandplatte';
  if (!r.looted.includes(p.id)) return 'Untersuche zuerst die Truhe';
  if (r.secret) return 'Die Wandplatte wurde bereits geöffnet';
  const point = { ...DUNGEON_LAYOUT.secret, x: dungeonX(r.room, DUNGEON_LAYOUT.secret.x) };
  if (dist(p, point) > 8) return 'Geh zur losen Wandplatte';
  const name = revealDungeonGuard(d);
  sys(p, `${name} tritt aus der Nische hervor.`, 'boss');
};
H.dungeonLoot = (p) => {
  const d = guard(p); if (typeof d === 'string') return d; const r = d.run!, def = RUNS[d.id];
  if (def.rooms[dungeonRoomAt(p.x)]?.kind !== 'treasure') return 'Hier ist keine Truhe'; if (r.looted.includes(p.id)) return 'Du hast die Truhe bereits geleert';
  if (dist(p, { ...DUNGEON_LAYOUT.fixture, x: dungeonX(dungeonRoomAt(p.x), DUNGEON_LAYOUT.fixture.x) }) > 8) return 'Geh zuerst zur Truhe';
  const day = String(Math.floor(Date.now() / 864e5));
  const key = 'dungeonTreasure:' + d.id + ':' + r.diff;
  if (p.c.choices[key] === day) return 'Diese Truhe wurde heute bereits geöffnet';
  r.looted.push(p.id); const t = def.tier, rew = rewardMult(d), gold = Math.round(p.c.level * 55 * rew);
  publishProgress(p, () => {
    p.c.choices[key] = day;
    p.c.gold += gold; invAdd(p.c, `pot_hp_${t}`, 3); invAdd(p.c, `m_gem_${t}`, 2 + Math.floor(rew)); invAdd(p.c, `elx_atk_${t}`, 1);
    if (Math.random() < .08 * rew) invAdd(p.c, 'reset_stone', 1);
    sys(p, `Truhe: +${gold} Gold, Tränke, Edelsteine und ein Elixier.`, 'loot');
  });
};
H.dungeonRest = (p) => {
  const d = guard(p); if (typeof d === 'string') return d; const r = d.run!;
  if (RUNS[d.id].rooms[dungeonRoomAt(p.x)]?.kind !== 'rest') return 'Hier kannst du nicht rasten'; if (r.rested) return 'Die Rast wurde bereits genutzt';
  if (dist(p, { ...DUNGEON_LAYOUT.fixture, x: dungeonX(dungeonRoomAt(p.x), DUNGEON_LAYOUT.fixture.x) }) > 8) return 'Geh zuerst zur Raststelle';
  r.checkpoint = dungeonRoomAt(p.x);
  r.rested = true; for (const q of d.players) { q.c.hp = q.st.maxHp; q.c.res = q.st.maxRes; q.dirty = true; sys(q, 'Du rastest und kommst vollständig zu Kräften.', 'sys'); }
};
void heal; void damagePlayer; void rnd; void recalc; void ITEMS;
