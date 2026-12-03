// Dungeon-Lauf: Räume, Falle, Schatz, Rast, Boss, Schwierigkeit, exklusive Beute.
import assert from 'node:assert/strict';
import { DUNGEON_LAYOUT, DIFFS, CLASSES, EXPEDITION_SETS, EXPEDITION_SET_SLOTS, EXPEDITIONS, FACTION_TRACKS, QUESTS, RECIPES, SKILLS, ITEMS, LOCS, RUNS, validateData } from '@nam/game-data';
import { CLASS_IDS, combatGoldFactor, combatLevelFactor, companionCombatXP, craftDuration, fieldReward, setBonusOf } from '@nam/shared';
import { invAdd, invCount, mkItem, newChar, recalc } from '../src/chars';
import { H } from '../src/handlers';
import { G, type Player } from '../src/state';
import { newDungeon, damageMob } from '../src/game';
import { geoObjects } from '../src/geo-world';
import { GEO_ANCHORS } from '@nam/game-data';
import { runView, setRunDiff } from '../src/dungeon-run'; import '../src/dungeons';
import { acceptQuest, questEvent, turnIn } from '../src/quests';
import { pendingReward } from '../src/character-save';
import '../src/pethouse';
import { makeStore } from './store-fixture';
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

{
  const { p, d } = mk('neonkrater', 'normal');
  const r = d.run!;
  const { p: peer } = mk('neonkrater', 'normal');
  peer.dungeon!.dungeon.players.delete(peer);
  peer.dungeon!.dungeon = d;
  d.players.add(peer);
  p.partyId = peer.partyId = 'expedition-test';
  G.parties.set(p.partyId, { id: p.partyId, leader: p.id, members: [p.id, peer.id], expMode: 'even' });
  assert.equal(acceptQuest(p, 'exp_reactor'), 'Vorquest fehlt');
  for (const member of [p, peer]) {
    member.c.questsDone.push('exp_root');
    assert.equal(acceptQuest(member, 'exp_reactor'), null);
  }
  assert.match(String(H.dungeonNext(p, { route: 'expedition' })), /Besiege zuerst/);
  kill(p, d);
  const door = () => Object.assign(p, { ...DUNGEON_LAYOUT.door, x: r.room * 100 + DUNGEON_LAYOUT.door.x });
  door();
  assert.equal(H.dungeonNext(p, {}), undefined);
  Object.assign(p, { ...DUNGEON_LAYOUT.fixture, x: r.room * 100 + DUNGEON_LAYOUT.fixture.x });
  assert.equal(H.dungeonTrap(p, { mode: 'endure' }), undefined);
  door();
  p.c.level = 29;
  assert.match(String(H.dungeonNext(p, { route: 'expedition' })), /Stufe 30/);
  p.c.level = 100;
  assert.equal(H.dungeonNext(p, { route: 'unknown' }), 'Hier gibt es keinen Expeditionspfad');
  assert.match(String(H.dungeonNext(p, { route: 'expedition' })), /zur Tür/);
  const branch = DUNGEON_LAYOUT.expeditionDoor;
  Object.assign(p, { ...branch, x: r.room * 100 + branch.x });
  assert.equal(H.dungeonNext(p, { route: 'expedition' }), undefined);
  assert.equal(r.route, 'expedition');
  p.x = p.dx;
  assert.equal(runView(d, p).name, 'Kühlkanal');
  assert.equal(runView(d, p).hazard?.el, 'arcane');
  assert.ok(d.mobs.some(m => m.def.id === 'laser'));
  assert.ok(geoObjects(...GEO_ANCHORS.aurelia_plaza).some(marker => marker.id === 'x:d:wurzelhoehle'));
  assert.equal(runView(d, peer).routeName, 'Kühlkanal');
  while (r.room < RUNS[d.id].rooms.length - 1) {
    kill(p, d);
    door();
    assert.equal(H.dungeonNext(p, {}), undefined);
    p.x = p.dx;
  }
  peer.x = p.x;
  p.c.choices['dungeonReward:omega:normal'] = String(Math.floor(Date.now() / 864e5));
  kill(p, d);
  await Promise.all([pendingReward(p), pendingReward(peer)]);
  const material = EXPEDITIONS.neonkrater.material;
  for (const member of [p, peer]) {
    const saved = await G.store.get('chars', member.id);
    assert.equal(invCount(saved, material), 1);
    assert.equal(saved.quests.exp_reactor.state, 'done');
  }
  d.mobs[0].dead = false;
  d.mobs[0].hp = d.mobs[0].maxHp;
  kill(p, d);
  await Promise.all([pendingReward(p), pendingReward(peer)]);
  assert.equal(invCount(p.c, material), 1);
  assert.equal(invCount(peer.c, material), 1);
  assert.equal(turnIn(p, 'exp_reactor'), null);
  await pendingReward(p);
  assert.ok((await G.store.get('chars', p.id)).questsDone.includes('exp_reactor'));

  p.dungeon = undefined;
  p.loc = 'aurelia_plaza';
  assert.equal(H.shopBuy(p, { npc: 'torben', id: EXPEDITIONS.wurzelhoehle.ring }), 'Nicht im Sortiment');
  p.loc = 'aurelia_market';
  assert.equal(H.shopBuy(p, { npc: 'petra', id: 'egg_relay_wisp' }), 'Nicht im Sortiment');
  p.loc = 'kessel';
  p.c.prof.smithing = { lvl: 10, exp: 0 };
  invAdd(p.c, 'i_ingot_0', 4);
  const ring = EXPEDITIONS.neonkrater.ring;
  assert.equal(H.craft(p, { recipe: 'r_' + ring, qty: 1 }), undefined);
  p.c.craftJobs[0].end = 0;
  assert.equal(H.craftClaim(p, {}), undefined);
  assert.equal(invCount(p.c, ring), 1);
  assert.equal(invCount(p.c, material), 0);
  p.loc = 'lindenhain';
  for (const expedition of Object.values(EXPEDITIONS)) invAdd(p.c, expedition.material, 1);
  assert.equal(H.craft(p, { recipe: 'r_egg_relay_wisp', qty: 1 }), undefined);
  p.c.craftJobs[0].end = 0;
  assert.equal(H.craftClaim(p, {}), undefined);
  const egg = p.c.inventory.find(item => item.id === 'egg_relay_wisp');
  assert.ok(egg);
  assert.equal(H.useItem(p, { uid: egg.uid }), undefined);
  assert.ok(p.c.pets.some(pet => pet.species === 'relay_wisp'));
  pass('Gemeinsamer Expeditionspfad, Boss-Abgabe, Tageslimit, Ringfertigung und Begleiter');
}

{
  const { p, d } = mk('wurzelhoehle', 'apex');
  const r = d.run!;
  assert.ok(d.mobs.every(mob => mob.lvl >= 90));
  while (r.room < RUNS[d.id].rooms.length - 1) {
    if (p.x < r.room * 100) p.x = r.room * 100 + DUNGEON_LAYOUT.entry.x;
    if (RUNS[d.id].rooms[r.room].kind === 'trap') {
      Object.assign(p, { ...DUNGEON_LAYOUT.fixture, x: r.room * 100 + DUNGEON_LAYOUT.fixture.x });
      assert.equal(H.dungeonTrap(p, { mode: 'endure' }), undefined);
    } else kill(p, d);
    Object.assign(p, { ...DUNGEON_LAYOUT.door, x: r.room * 100 + DUNGEON_LAYOUT.door.x });
    assert.equal(H.dungeonNext(p, {}), undefined);
    p.x = p.dx;
  }
  assert.equal(d.mobs[0].lvl, 100);
  assert.equal(d.mobs[0].def.name, 'Thorn, Herr der Sporen');
  assert.equal(d.mobs[0].def.phases?.at(-1)?.hp, .2);
  kill(p, d);
  await pendingReward(p);
  const saved = await G.store.get('chars', p.id);
  assert.ok(saved);
  assert.equal(invCount(saved, 'apex_seal'), 1);
  pass('Aufstieg skaliert frühe Kammern und speichert das Siegel des neuen Bosskampfs');
}

{
  const { p } = mk('neonkrater', 'normal');
  assert.equal(acceptQuest(p, 'field_100'), null);
  questEvent(p, 'kill', 'rat', 100, 'beast', 2);
  assert.equal(p.c.quests.field_100.prog[0], 0);
  questEvent(p, 'kill', 'void_titan', 100, 'demon', 100);
  assert.equal(p.c.quests.field_100.state, 'done');
  assert.ok(fieldReward(100).exp > 0);
  const penalty = combatLevelFactor(100, 10);
  assert.ok(combatGoldFactor(penalty) < 1 && companionCombatXP(400, penalty) < companionCombatXP(400, 1));
  assert.equal(craftDuration(100, 1, 25, false), 90);

  for (const [faction, track] of Object.entries(FACTION_TRACKS)) {
    const intro = `faction_${faction}_0`;
    assert.equal(acceptQuest(p, intro), null);
    questEvent(p, 'kill', track.targets[0], 4);
    assert.equal(turnIn(p, intro), null);
    await pendingReward(p);
    assert.equal(p.c.rep[faction], 50);
    assert.equal(invCount(p.c, intro + '_badge'), 1);
    assert.equal(acceptQuest(p, `faction_${faction}_1`), null);
    assert.match(String(acceptQuest(p, `faction_${faction}_2`)), /Ruf 160/);
  }
  for (const cls of CLASS_IDS) {
    const c = newChar('test', cls, cls, look);
    c.level = 80;
    c.choices.specialization = 'assault';
    const hero = { ...p, c };
    for (const path of ['a', 'b']) assert.ok(QUESTS[`mastery_${cls}_${path}`]);
    assert.equal(CLASSES[cls].skills.filter(s => s.mastery).length, 2);
    const skillId = `${cls}_master_assault`;
    assert.ok(SKILLS[skillId]?.mastery);
    assert.equal(H.hotbar(hero, { slot: 2, id: skillId }), 'Nicht verfügbar');
    c.questsDone.push(`mastery_${cls}_a`);
    assert.equal(H.hotbar(hero, { slot: 2, id: skillId }), undefined);
  }
  for (const set of EXPEDITION_SETS) {
    const equipment = Object.fromEntries(EXPEDITION_SET_SLOTS.map(({ slot }) => {
      const id = `watch_${set.id}_${slot}`;
      assert.ok(RECIPES['r_' + id]);
      return [slot, mkItem(id)];
    }));
    assert.ok(setBonusOf(equipment, id => ITEMS[id]).lines.some(line => line.includes(set.name)));
    delete equipment.head;
    assert.ok(setBonusOf(equipment, id => ITEMS[id]).lines.every(line => !line.includes(set.name)));
  }
  pass('Feldstufen, Fraktionsränge, alle acht Klassen und drei Ausrüstungssets');
}
console.log(`Dungeon-Läufe und Kampagnenfortschritt OK (${ok})`);
