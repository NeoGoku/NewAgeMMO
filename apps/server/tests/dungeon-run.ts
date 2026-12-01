// Dungeon-Lauf: Räume, Falle, Schatz, Rast, Boss, Schwierigkeit, exklusive Beute.
import assert from 'node:assert/strict';
import { DUNGEON_LAYOUT, DIFFS, ITEMS, LOCS, RUNS, validateData } from '@nam/game-data';
import { newChar, recalc } from '../src/chars';
import { H } from '../src/handlers';
import { G, type Player } from '../src/state';
import { newDungeon, damageMob } from '../src/game';
import { geoObjects } from '../src/geo-world';
import { GEO_ANCHORS } from '@nam/game-data';
import { runView, setRunDiff } from '../src/dungeon-run'; import '../src/dungeons';
import { makeStore } from '../src/store-node';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nam-dun-'));
G.store = makeStore(); await G.store.init();
const look = { gender: 'f', face: 0, hair: 0, body: 0, tattoo: 0, skin: '#eeeeee', hairColor: '#222222' } as const;
let ok = 0; const pass = (m: string) => { ok++; console.log('✓', m); };
assert.deepEqual(validateData(), []);
for (const run of Object.values(RUNS)) { assert.equal(run.rooms.at(-1)!.kind, 'boss'); assert.ok(run.exclusive.every(id => ITEMS[id])); }
const [neonLat, neonLon] = GEO_ANCHORS.neonkrater;
assert(geoObjects(neonLat, neonLon).some(marker => marker.id === 'x:d:neonkrater'));
assert.equal(RUNS.neonkrater.rooms.at(-1)?.mobs?.[0].mob, 'omega');
pass('Alle Dungeon-Läufe enden mit Boss, exklusive Items existieren');
const mk = (loc: string, diff: string) => {
  const c = newChar('d', 'Probe', 'tank', look); c.level = 100; c.hp = 1e9;
  const p = { id: c.id, c, loc, x: 50, y: 70, fx: [], online: true, dead: false, dirty: false, evq: [], stunnedUntil: 0, st: {}, ws: { readyState: 3, send() {} }, rid: 0, tokens: 99, tokAt: 0, summons: [], acc: { id: 'a' } } as unknown as Player;
  recalc(p); c.hp = p.st.maxHp; G.players.set(p.id, p);
  const d = newDungeon('t:' + loc + diff, LOCS[loc]); setRunDiff(d, diff); G.dungeons.set(d.key, d);
  d.players.add(p); p.dungeon = { dungeon: d, origin: 'aurelia_plaza', x: 50, y: 70 } as any; p.loc = loc;
  return { p, d };
};
const kill = (p: Player, d: any) => { for (const m of [...d.mobs]) if (!m.dead) damageMob(p, m, m.maxHp * 2, false, 'phys'); };
for (const diff of ['normal', 'mythic']) {
  const { p, d } = mk('daemonenkluft', diff); const run = d.run!;
  assert.match(String(H.dungeonNext(p, {})), /Besiege zuerst/);
  p.auto = true;
  p.target = d.mobs[0].uid;
  H.walk(p, { x: 65, y: 80 });
  assert.equal(p.auto, false);
  assert.equal(p.target, d.mobs[0].uid);
  const hp0 = d.mobs[0].maxHp; assert.ok(diff === 'normal' || hp0 > 1000);
  const next = () => {
    const x = run.room * 100 + DUNGEON_LAYOUT.door.x;
    Object.assign(p, { x, y: DUNGEON_LAYOUT.door.y });
    const result = H.dungeonNext(p, {});
    assert.equal(p.x, x, 'Die Tür darf die Figur nicht versetzen');
    if (!result) {
      assert.ok(p.dx >= run.room * 100, 'Die Figur läuft in die nächste Kammer');
      p.x = p.dx;
    }
    return result;
  };
  const fixture = () => Object.assign(p, { ...DUNGEON_LAYOUT.fixture, x: run.room * 100 + DUNGEON_LAYOUT.fixture.x });
  kill(p, d); assert.ok(run.cleared); assert.match(String(H.dungeonNext(p, {})), /zur Tür/); assert.equal(next(), undefined); assert.equal(run.room, 1);
  assert.match(String(H.dungeonNext(p, {})), /Falle/); assert.equal(H.dungeonTrap(p, { mode: 'x' }), 'Unbekannte Vorgehensweise');
  assert.match(String(H.dungeonPuzzle(p, { guess: [0, 0, 0] })), /Geh zuerst/); fixture(); assert.equal(H.dungeonPuzzle(p, { guess: [9, 0, 0] }), 'Wähle drei Runen');
  { const code = [1, 2, 3]; run.puzzle = { code, hist: [] }; const r1: any = H.dungeonPuzzle(p, { guess: [1, 0, 0] }); assert.equal(r1.exact, 1); const r2: any = H.dungeonPuzzle(p, { guess: [2, 1, 3] }); assert.deepEqual([r2.exact, r2.near], [1, 2]); assert.ok(!run.trapDone); H.dungeonPuzzle(p, { guess: code }); assert.ok(run.trapDone && run.cleared); assert.match(String(H.dungeonPuzzle(p, { guess: code })), /bereits/); run.trapDone = false; run.cleared = false; run.puzzle = undefined; }
  fixture(); assert.equal(H.dungeonTrap(p, { mode: 'endure' }), undefined); assert.ok(run.trapDone && p.c.hp >= 1);
  assert.equal(next(), undefined); kill(p, d); next(); assert.equal(run.room, 3);
  fixture(); const g = p.c.gold; H.dungeonLoot(p, {}); assert.ok(p.c.gold > g); assert.match(String(H.dungeonLoot(p, {})), /bereits/);
  assert.match(String(H.dungeonSecret(p, {})), /Wandplatte/);
  Object.assign(p, { ...DUNGEON_LAYOUT.secret, x: run.room * 100 + DUNGEON_LAYOUT.secret.x });
  assert.equal(H.dungeonSecret(p, {}), undefined);
  assert.match(String(H.dungeonNext(p, {})), /verborgenen Wächter/);
  kill(p, d);
  assert.equal(run.secret, 'done');
  next(); fixture(); assert.equal(H.dungeonRest(p, {}), undefined); assert.match(String(H.dungeonRest(p, {})), /bereits/);
  assert.equal(run.checkpoint, 4);
  assert.deepEqual(runView(d, p).explored, [4]);
  next(); assert.equal(run.room, 5); assert.equal(d.mobs.length, 1);
  assert.ok(Math.abs(d.mobs[0].maxHp - Math.round(d.mobs[0].def.hp)) < 1);
  kill(p, d); assert.ok(run.done); assert.match(String(H.dungeonNext(p, {})), /bezwungen/);
  pass(`Dungeon-Lauf ${DIFFS[diff].name}: Kampf, Falle, Schatz, Rast, Boss`);
}
{ const { p } = mk('himmelsturm', 'normal'); p.dungeon = undefined; assert.equal(H.dungeonDiff(p, { diff: 'heroic' }) && 1, 1); assert.equal(p.c.choices.dungDiff, 'heroic'); assert.equal(H.dungeonDiff(p, { diff: 'x' }), 'Unbekannte Schwierigkeit'); pass('Schwierigkeit wählbar'); }
console.log(`Dungeon-Läufe OK (${ok})`);
