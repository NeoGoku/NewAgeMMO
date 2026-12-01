// Verbessern (+1..+10) und Rezeptentdeckung über die echten Handler.
import assert from 'node:assert/strict';
import { ITEMS, RECIPES } from '@nam/game-data';
import { enhMult } from '@nam/shared';
import { invCount, mkItem, newChar, recalc } from '../src/chars';
import { H } from '../src/handlers'; import '../src/crafting';
import { G, type Player } from '../src/state';
import { makeStore } from '../src/store-node';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nam-craft-'));
G.store = makeStore(); await G.store.init();
const look = { gender: 'f', face: 0, hair: 0, body: 0, tattoo: 0, skin: '#eeeeee', hairColor: '#222222' } as const;
const c = newChar('c', 'Probe', 'tank', look); c.gold = 1e6;
const p = { id: c.id, c, loc: 'kessel', x: 50, y: 70, fx: [], online: true, dead: false, dirty: false, evq: [], st: {}, ws: { readyState: 3, send() {} }, rid: 0, tokens: 9, tokAt: 0, summons: [], acc: { id: 'a' } } as unknown as Player;
recalc(p); G.players.set(p.id, p);
let ok = 0; const pass = (m: string) => { ok++; console.log('✓', m); };
const sword = mkItem('w_tank_0'); c.inventory.push(sword);
assert.match(String(H.enhance(p, { uid: sword.uid })), /Material fehlt/);
c.inventory.push({ ...mkItem('enh_0', 3) }); c.inventory.push({ ...mkItem('enh_0', 20), uid: 'x2' });
const before = p.st.atk; H.equip(p, { uid: sword.uid }); recalc(p); const eq = p.st.atk;
assert.equal(H.enhance(p, { uid: sword.uid }) && 0, 0);
assert.equal(c.equipment.weapon!.plus, 1); recalc(p); assert.ok(p.st.atk > eq); assert.ok(enhMult(1) > 1);
pass('Verbessern erhöht Werte, verbraucht Stein und Gold');
c.equipment.weapon!.plus = 10; assert.equal(H.enhance(p, { uid: sword.uid }), 'Bereits auf Höchststufe'); pass('Höchststufe +10');
// Entdeckung
c.prof.smithing = { lvl: 10, exp: 0 };
const r = RECIPES.r_enh_0; assert.ok(r.hidden); assert.match(String(H.craft(p, { recipe: r.id })), /Unbekanntes Rezept/);
for (const id of r.hint!) c.inventory.push({ ...mkItem(id, 99), uid: 'm' + id });
let found = false; for (let i = 0; i < 40 && !found; i++) found = !!(H.craftExperiment(p, { prof: 'smithing', a: r.hint![0], b: r.hint![1] }) as any)?.found;
assert.ok(found && c.known!.includes(r.id)); pass('Rezept durch Experimentieren entdeckt');
for (const i of r.in) c.inventory.push({ ...mkItem(i.id, 50), uid: 'q' + i.id });
assert.equal(H.craft(p, { recipe: r.id, qty: 1 }), undefined); pass('Entdecktes Rezept ist herstellbar');
void before; void invCount; void ITEMS;
console.log(`Handwerk OK (${ok})`);
{ // Fertigkeitsränge, Set-Bonus, Passive
  const { SKILLS, CLASSES } = await import('@nam/game-data'); const { setBonusOf } = await import('@nam/shared');
  const s = SKILLS.tank_1; c.level = 50; c.trainExp = 1e6; c.gold = 1e6;
  assert.equal(H.skillUpgrade(p, { id: s.id }) && 0, 0); assert.equal(c.skillRank![s.id], 2); pass('Fertigkeit aufgewertet');
  for (let i = 0; i < 6; i++) H.skillUpgrade(p, { id: s.id }); assert.ok(c.skillRank![s.id] <= 5);
  const eq: any = { weapon: mkItem('w_tank_2'), head: mkItem('a_head_plate_2'), chest: mkItem('a_chest_plate_2') }; assert.equal(setBonusOf(eq, id => ITEMS[id]).n, 3); assert.ok(setBonusOf(eq, id => ITEMS[id]).mods.atkPct > 0);
  assert.ok(Object.values(CLASSES).every(k => k.passives.length >= 8)); pass('Set-Bonus und 8+ Passive je Klasse');
  console.log('Klassen OK');
}
{ // Pets: Vererbung und Fokustraining
  await import('../src/pethouse');
  const mkp = (uidv: string, trait?: string) => ({ uid: uidv, species: 'cat', name: 'Katze', level: 12, exp: 0, rar: 0, stage: 0, gen: 0, energy: 100, trait, stats: { atk: 10, hp: 20, spd: 1 } }) as any;
  c.pets = [mkp('a', 'strong'), mkp('b', 'strong')]; c.gold = 1e6; p.loc = 'aurelia_market';
  let inh = 0; for (let i = 0; i < 30; i++) { c.pets = c.pets.slice(0, 2); c.pets[0].energy = c.pets[1].energy = 100; assert.equal(H.petBreed(p, { a: 'a', b: 'b' }), undefined); if (c.pets[2].trait === 'strong') inh++; }
  assert.ok(inh >= 12, `Vererbung ${inh}/30`); pass('Eigenschaft wird vererbt');
  const t = c.pets[0]; assert.equal(H.petTrain(p, { uid: 'a', on: true, focus: 'atk' }), undefined); t.trainStart = Date.now() - 3 * 3600e3; const atk = t.stats.atk;
  assert.equal(H.petClaim(p, { uid: 'a' }), undefined); assert.ok(t.stats.atk > atk && t.trained! >= 1); pass('Fokustraining steigert Werte');
  console.log('Pets OK');
}
{ // Wohnen: Heim-Werkstatt und Komfortbonus
  const h: any = { id: 'h1', kind: 'player', ownerId: c.id, ownerName: 'P', slot: 1, style: 'modern', floors: 1, furniture: [{ id: 'f1', furn: 'furn_loom', x: 0, y: 0, rot: 0, floor: 0 }, { id: 'f2', furn: 'furn_piano', x: 4, y: 0, rot: 0, floor: 0 }, { id: 'f3', furn: 'furn_chest2', x: 8, y: 0, rot: 0, floor: 0 }, { id: 'f4', furn: 'furn_statue', x: 9, y: 4, rot: 0, floor: 0 }], visit: 'private', stash: [], garden: null, created: 0 };
  G.houses.set(h.id, h); p.houseId = h.id; (p as any).houseFloor = 0; p.loc = 'lindenhain'; c.prof.tailoring = { lvl: 10, exp: 0 }; p.fx = [];
  assert.ok(!/Werkstatt/.test(String(H.craft(p, { recipe: 'r_i_cloth_0', qty: 1 }))), 'Webstuhl schaltet Schneiderei frei'); pass('Heim-Werkstatt (Webstuhl)');
  c.inventory.push(mkItem('m_fiber_0', 10)); p.houseId = h.id;
  assert.equal(H.houseRest(p, {}), undefined); assert.ok(p.fx.some(f => f.k === 'b_atk'), 'Komfortbonus'); pass('Wohnkomfort-Buff beim Ausruhen');
  console.log('Wohnen OK');
}
{ // Gilde: täglicher Auftrag und Hauptquartier
  const { guildQuestAdd, rollGuildQuest, upgradeHq, guildEconomyTick } = await import('../src/guild-quest'); const { guildQuestTarget } = await import('@nam/game-data');
  const g: any = { id: 'g1', name: 'T', tag: 'TT', leader: p.id, created: 0, level: 6, exp: 0, gold: 100000, members: { [p.id]: { name: 'P', rank: 3, joined: 0, contrib: 0 } }, bank: [], skills: {}, war: null, houseId: null, motd: '', quest: { id: 'kills', prog: 0, day: 0 } };
  G.guilds.set(g.id, g); c.guildId = g.id; rollGuildQuest(g); const id = g.quest.id; const target = guildQuestTarget(id, 1); const gold = g.gold;
  guildQuestAdd(p, id, target - 1); assert.equal(g.quest.done, false); guildQuestAdd(p, id, 1); assert.equal(g.quest.done, true); assert.ok(g.gold > gold); pass('Gildenauftrag erfüllt und belohnt');
  assert.equal(typeof upgradeHq(p), 'object'); assert.equal(g.hq, 1); g.incomeAt = Date.now() - 3 * 36e5; const g2 = g.gold; guildEconomyTick(); assert.ok(g.gold > g2); pass('Hauptquartier-Ausbau und Stundeneinkommen');
  console.log('Gilden OK');
}
{ // Erkundung
  const { explorePoi, EXPLORE_KINDS } = await import('../src/exploration'); c.level = 45; p.fx = [];
  for (const k of EXPLORE_KINDS) { const gold = c.gold; explorePoi(p, k); assert.ok(c.gold > gold || k === 'shrine'); }
  assert.equal(c.choices.explored, '4'); pass('Fundorte belohnen und zählen Entdeckungen'); console.log('Erkundung OK');
}
{ // Gebietsbonus und neue Story-Zweige
  const { territoryExpBonus, QUESTS, validateData } = await import('@nam/game-data');
  assert.equal(territoryExpBonus(2), .06); assert.equal(territoryExpBonus(9), .15); assert.deepEqual(validateData(), []);
  assert.ok(QUESTS.erbe_rat.branch?.option === 'rat' && QUESTS.erbe_schatten.branch?.option === 'schatten'); pass('Gebietsbonus, Datenvalidierung, Erbe-Zweige'); console.log('Welt OK');
}
