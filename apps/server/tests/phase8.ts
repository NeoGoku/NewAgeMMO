import assert from 'node:assert/strict';
import { CHALLENGE, FACTION_COSMETICS, FACTION_GEAR, FACTION_IDS, FACTION_INFLUENCE, FACTION_RANKS, GEO_ANCHORS, GEO_TERRITORIES, GUILD_OBJECTIVES, GUILD_UPGRADES, HOUSING, ITEMS, factionMark, guildUpgradeCost, housingClassOf, validateData, weekOf } from '@nam/game-data';
import { FIELD_SET_MODS } from '@nam/shared';
import { registerGuildTerritories, restoreTerritories, rivalWindowOpen, saveTerritoryChanges, tickTerritories } from '../src/guild-territories';
import { invCount, newChar } from '../src/chars';
import { H } from '../src/handlers';
import '../src/social';
import { registerFactions } from '../src/factions';
import { registerGuildOps, guildObjectiveAdd } from '../src/guild-ops';
import { addInfluence, factionContribute, regionPerk, resetInfluenceForTest, standingAt } from '../src/factions-core';
import { guildQuestAdd, guildEconomyTick } from '../src/guild-quest';
import { gainExp } from '../src/chars';
import { housingOf, petCapacity } from '../src/pethouse';
import { G, type GeoState, type Guild, type House, type Player } from '../src/state';
import { MemoryStore } from '../src/store';

G.store = new MemoryStore();
registerGuildTerritories(); registerFactions(); registerGuildOps();
await restoreTerritories();
const ok = (name: string) => console.log('✓ ' + name);
let time = 1_800_000_000_000;
const realNow = Date.now; Date.now = () => time;

const geoAt = (lat: number, lon: number): GeoState => ({ on: true, gps: false, visible: true, lat, lon, has: true, regionLabel: '', steer: null, motionAt: 0, tripProgress: 0, strikes: [], lockUntil: 0, flags: [], lastPush: 0, visited: new Set() });
let seq = 0;
function person(name: string, at = GEO_ANCHORS.arena, guild?: Guild, rank = 0) {
  const id = name + (++seq);
  const c = newChar('a' + id, id, 'archer', { gender: 'f', face: 0, body: 0, hair: 0, hairColor: '#553311', tattoo: 0, skin: '#ddbb99' });
  c.name = name; c.level = 40; c.gold = 1_000_000;
  const sent: any[] = [];
  const ws = { readyState: 1, send(d: string) { sent.push(JSON.parse(d)); }, close() {}, on() {} };
  const p = { id, c, geo: geoAt(at[0], at[1]), loc: 'aurelia_plaza', online: true, ws, combatUntil: 0, evq: [], fx: [], dirty: false, dead: false, x: 50, y: 50, st: { maxHp: 100, maxRes: 100 }, tokens: 9, tokAt: 0 } as unknown as Player;
  G.players.set(id, p); G.chars.set(c.id, c);
  if (guild) { guild.members[id] = { name, rank, joined: 0, contrib: 0 }; c.guildId = guild.id; }
  return p;
}
const mkGuild = (name: string, leader: Player, level = 10): Guild => {
  const g: Guild = { id: name, name, tag: name.slice(0, 3).toUpperCase(), leader: leader.id, created: 0, level, exp: 0, gold: 200_000, members: { [leader.id]: { name: leader.c.name, rank: 3, joined: 0, contrib: 0 } }, bank: [], skills: {}, war: null, houseId: null, motd: '', quest: { id: 'kills', prog: 0, day: 0 } };
  G.guilds.set(g.id, g); leader.c.guildId = g.id; return g;
};

try {
  // ---- Daten ----
  assert.deepEqual(validateData(), []);
  assert.equal(FACTION_GEAR.length, 45);
  for (const f of FACTION_IDS) assert(Object.hasOwn(FIELD_SET_MODS, `fac_${f}`), 'Satzbonus ' + f);
  for (const g of FACTION_GEAR) assert(ITEMS[g.id].set === `fac_${g.faction}` && !ITEMS[g.id].tradable, g.id);
  ok('Daten: Fraktionsausrüstung, Kosmetik, Sätze');

  // ---- Regionaler Einfluss ----
  const here: [number, number] = [50.1, 9.1];
  resetInfluenceForTest();
  assert.equal(standingAt(...here).ruler, undefined, 'ohne Einfluss herrscht niemand');
  for (let i = 0; i < 4; i++) addInfluence(here[0], here[1], 'rat', 22);
  assert.equal(standingAt(...here).ruler, 'rat', 'Magierrat herrscht');
  for (let i = 0; i < 4; i++) addInfluence(here[0], here[1], 'union', 22);
  assert.equal(standingAt(...here).ruler, undefined, 'Gleichstand: keine Herrschaft');
  addInfluence(here[0], here[1], 'union', 60);
  assert.equal(standingAt(...here).ruler, 'union');
  const before = standingAt(...here).values.union;
  time += 30 * 864e5;
  const after = standingAt(...here).values.union;
  assert(after < before * .4 && after > 0, 'Einfluss klingt ab, wird aber nie zurückgesetzt');
  resetInfluenceForTest(); time += 1;
  for (let i = 0; i < 30; i++) addInfluence(here[0], here[1], 'rat', 20);
  const rat1 = standingAt(...here).values.rat; addInfluence(here[0], here[1], 'rat', 100);
  assert(standingAt(...here).values.rat - rat1 <= 55, 'weiche Grenze dämpft Dominanz');
  for (let i = 0; i < 80; i++) addInfluence(here[0], here[1], 'syndikat', 500);
  assert(standingAt(...here).total <= FACTION_INFLUENCE.regionCap + 1, 'Gesamtmenge je Region begrenzt');
  ok('Einfluss: Herrschaft, Abklingen, Dämpfung, Obergrenze');

  // ---- Beiträge, Ruf, Perk, Käufe ----
  resetInfluenceForTest();
  const hero = person('Hero', here as any); hero.loc = 'aurelia_plaza';
  assert.equal(regionPerk(hero), undefined);
  for (let i = 0; i < 4; i++) factionContribute(hero, 'rat', 30, { rep: 20 });
  assert.equal(hero.c.rep.rat, 80); assert.equal(standingAt(...here).ruler, 'rat');
  const perk = regionPerk(hero)!; assert.equal(perk.faction, 'rat'); assert(perk.exp === .05);
  const other = person('Other', here as any); assert.equal(regionPerk(other), undefined, 'ohne Rang keine Wirkung');
  hero.c.exp = 0; other.c.exp = 0; hero.c.level = other.c.level = 5; hero.c.hp = other.c.hp = 100; (hero as any).st = (other as any).st = { maxHp: 100, maxRes: 100 };
  const expNeed = 1_000_000; gainExp(hero, 1000); gainExp(other, 1000);
  assert(hero.c.exp > other.c.exp, 'Perk erhöht EXP'); void expNeed;
  assert(hero.c.titles.includes('Siegelhüter'), 'Rangtitel freigeschaltet');
  // Marken täglich begrenzt
  const marks = () => invCount(hero.c, factionMark('rat'));
  for (let i = 0; i < 20; i++) factionContribute(hero, 'rat', 60);
  assert(marks() <= FACTION_INFLUENCE.marksPerDay, 'Marken je Tag begrenzt: ' + marks());
  time += 864e5; const m0 = marks(); factionContribute(hero, 'rat', 60); assert(marks() > m0, 'neuer Tag, neue Marken');
  // Kauf: Rang und Marken nötig
  hero.c.inventory = []; hero.c.rep.rat = 400;
  const gear = FACTION_GEAR.find(g => g.faction === 'rat' && g.rank === 1 && g.slot === 'head')!;
  assert.match(String(H.factionBuy(hero, { id: gear.id })), /Marken/);
  hero.c.inventory.push({ uid: 'm1', id: factionMark('rat'), rar: 0, qty: 200 });
  assert.equal((H.factionBuy(hero, { id: gear.id }) as any).ok, true);
  assert(invCount(hero.c, gear.id) === 1 && invCount(hero.c, factionMark('rat')) === 200 - gear.marks);
  const high = FACTION_GEAR.find(g => g.faction === 'syndikat' && g.rank === 3)!;
  assert.match(String(H.factionBuy(hero, { id: high.id })), /Rang/);
  // Kein dauerhafter Ausschluss: Ruf anderer Fraktionen ist unabhängig; negativer Ruf (Questentscheidung) lässt sich wieder aufbauen
  hero.c.rep.syndikat = -50;
  for (let i = 0; i < 60 && (hero.c.rep.syndikat ?? 0) < FACTION_RANKS[3].rep; i++) factionContribute(hero, 'syndikat', 20, { rep: 10 });
  assert(hero.c.rep.syndikat >= FACTION_RANKS[3].rep, 'Höchster Rang trotz früherer Entscheidung erreichbar');
  assert.equal(hero.c.rep.rat, 400, 'Rat bleibt unverändert');
  hero.c.inventory.push({ uid: 'm2', id: factionMark('syndikat'), rar: 0, qty: 500 }); hero.c.gold = 1e6;
  assert.equal((H.factionBuy(hero, { id: high.id }) as any).ok, true, 'Ausrüstung der anderen Fraktion kaufbar');
  const cos = FACTION_COSMETICS.find(c => c.faction === 'syndikat' && c.rank === 1)!;
  assert.equal((H.factionCosmetic(hero, { id: cos.id }) as any).ok, true); assert.equal(hero.c.cosmetic, cos.id);
  assert.equal((H.factionTitle(hero, { title: 'Pate der Gassen' }) as any).ok, true); assert.equal(hero.c.title, 'Pate der Gassen');
  assert.equal(H.factionTitle(hero, { title: 'Erfundener Titel' }), 'Titel nicht freigeschaltet');
  const info: any = H.factionInfo(hero, {}); assert(info.factions.length === 3 && info.gear.length === 45 && info.region);
  ok('Fraktionen: Beiträge, Ruf, Perk, Marken, Käufe, kein Ausschluss, Kosmetik/Titel');

  // ---- Gilde: Rechte, Kasse, Wochenziel, Verbesserungen ----
  const lead = person('Lena'), officer = person('Olaf'), recruit = person('Rik');
  const guild = mkGuild('Falken', lead, 20);
  guild.members[officer.id] = { name: 'Olaf', rank: 2, joined: 0, contrib: 0 }; officer.c.guildId = guild.id;
  guild.members[recruit.id] = { name: 'Rik', rank: 0, joined: 0, contrib: 0 }; recruit.c.guildId = guild.id;
  assert.equal(H.guildMotd(recruit, { text: 'x' }), 'Keine Berechtigung');
  assert.equal(H.guildMotd(officer, { text: 'Willkommen' }), undefined);
  assert.equal(H.guildPerm(officer, { perm: 'treasury', rank: 3 }), 'Nur der Anführer');
  assert.equal(H.guildPerm(lead, { perm: 'treasury', rank: 3 }), undefined);
  H.guildDeposit(officer, { gold: 1000 }); assert.equal(guild.gold, 201_000);
  assert.equal(H.guildWithdraw(officer, { gold: 500 }), 'Keine Berechtigung', 'Kassenzugriff nur für den Anführer');
  assert.equal(H.guildWithdraw(lead, { gold: 500 }), undefined);
  assert.deepEqual(guild.ledger!.map(e => e.kind), ['deposit', 'withdraw']);
  assert.equal(guild.ledger![1].gold, -500);
  assert.equal(H.guildPerm(lead, { perm: 'treasury', rank: 2 }), undefined);
  assert.equal(H.guildWithdraw(officer, { gold: 500 }), undefined, 'Recht lässt sich verteilen');
  // Wochenziel
  assert.equal(H.guildObjective(recruit, { id: 'hunt' }), 'Keine Berechtigung');
  assert.equal(H.guildObjective(officer, { id: 'nonsense' }), 'Unbekanntes Wochenziel');
  assert.equal(H.guildObjective(officer, { id: 'hunt' }), undefined);
  assert.equal(H.guildObjective(officer, { id: 'muster' }), 'Diese Woche läuft bereits ein Wochenziel');
  const target = guild.objective!.target; assert.equal(target, Math.ceil(400 * Math.ceil(3 / 3)));
  const gold0 = guild.gold;
  guildObjectiveAdd(lead, 'gather', 50); assert.equal(guild.objective!.prog, 0, 'falsche Art zählt nicht');
  guildQuestAdd(lead, 'kills', target - 5); assert.equal(guild.objective!.prog, target - 5);
  guildObjectiveAdd(officer, 'kills', 99);
  assert.equal(guild.objective!.done, true); assert(guild.gold > gold0, 'Belohnung in der Kasse');
  assert(guild.ledger!.some(e => e.kind === 'objective'), 'Kassenbuch: Wochenziel');
  guildObjectiveAdd(officer, 'kills', 99); assert.equal(guild.objective!.prog, target, 'Belohnung nur einmal');
  // Wochenwechsel: kein Saisonende, nur ein neues Ziel
  time += 7 * 864e5;
  assert.equal(H.guildObjective(officer, { id: 'muster' }), undefined); assert.equal(guild.objective!.id, 'muster');
  // Verbesserungen
  assert.equal(H.guildUpgrade(recruit, { id: 'vault' }), 'Keine Berechtigung');
  guild.gold = 1e6; const vaultDef = GUILD_UPGRADES.find(u => u.id === 'vault')!;
  assert.equal(H.guildUpgrade(officer, { id: 'vault' }), 'Keine Berechtigung', 'Standard: nur Anführer');
  assert.equal(H.guildUpgrade(lead, { id: 'vault' }), undefined); assert.equal(guild.upg!.vault, 1);
  assert.equal(guild.gold, 1e6 - guildUpgradeCost(vaultDef, 0));
  assert.equal(H.guildUpgrade(lead, { id: 'beacon' }), undefined);
  assert.equal(H.guildBanner(lead, { color: '#ffd34d' }), 'Banner-Verbesserung fehlt');
  H.guildUpgrade(lead, { id: 'banner' }); assert.equal(H.guildBanner(lead, { color: '#ffd34d' }), undefined); assert.equal(guild.banner!.color, '#ffd34d');
  assert.equal(H.guildBanner(lead, { color: '#123456' }), 'Unbekannte Farbe');
  // Schirmherr
  assert.equal(H.guildPatron(officer, { faction: 'rat' }), 'Keine Berechtigung');
  assert.equal(H.guildPatron(lead, { faction: 'rat' }), undefined);
  assert.equal(H.guildPatron(lead, { faction: 'union' }), 'Der Schirmherr kann nur einmal pro Woche gewechselt werden');
  time += 8 * 864e5; assert.equal(H.guildPatron(lead, { faction: 'union' }), undefined);
  ok('Gilde: Rechte, Kassenbuch, Wochenziel, Verbesserungen, Schirmherr');

  // ---- Gebiete: Einfluss, Herausforderung, Fraktionsfenster ----
  resetInfluenceForTest();
  const [tlat, tlon] = GEO_ANCHORS[GEO_TERRITORIES.colosseum.loc];
  const attLead = person('Atta', GEO_ANCHORS.arena), defLead = person('Dera', GEO_ANCHORS.kessel);
  const att = mkGuild('Angreifer', attLead, 15), def = mkGuild('Verteidiger', defLead, 15);
  att.patron = 'rat'; def.patron = 'syndikat';
  // Verteidiger hält das Colosseum (Besitz direkt über den Speicher setzen)
  await G.store.put('territories', 'colosseum', { id: 'colosseum', guildId: def.id, capturedAt: time - 10 * 3600e3 });
  await restoreTerritories();
  assert.match(String(await H.guildTerritoryCapture(attLead, { id: 'colosseum' })), /Krieg|Herausforderung|Fraktionsfenster/);
  assert.match(String(await H.guildTerritoryChallenge(attLead, { id: 'colosseum' })), /Wochenziel/);
  // Wochenziel erfüllen
  H.guildObjective(attLead, { id: 'trade' }); guildObjectiveAdd(attLead, 'trade', 999);
  assert.equal(att.objective!.done, true);
  const gA = att.gold;
  const ch: any = await H.guildTerritoryChallenge(attLead, { id: 'colosseum' }); assert(ch.until > time);
  assert.equal(att.gold, gA - CHALLENGE.costGold, 'Herausforderung kostet Kassengold');
  assert.equal(await H.guildTerritoryChallenge(attLead, { id: 'colosseum' }), 'Es läuft bereits eine Herausforderung');
  assert.equal(await H.guildTerritoryCapture(attLead, { id: 'colosseum' }), undefined, 'Herausforderung ersetzt den Krieg');
  await H.guildTerritoryCancel(attLead, { id: 'colosseum' });
  time += CHALLENGE.windowMs + 1;
  assert.match(String(await H.guildTerritoryCapture(attLead, { id: 'colosseum' })), /Krieg|Herausforderung|Fraktionsfenster/, 'Fenster geschlossen');
  // Fraktionsfenster: rivalisierende Schirmherren, wöchentlich
  let t = time; while (!rivalWindowOpen('colosseum', t)) t += 15 * 60e3;
  time = t;
  assert.equal(await H.guildTerritoryCapture(attLead, { id: 'colosseum' }), undefined, 'Fraktionsfenster erlaubt Konflikt ohne Krieg');
  await H.guildTerritoryCancel(attLead, { id: 'colosseum' });
  att.patron = 'syndikat'; assert.match(String(await H.guildTerritoryCapture(attLead, { id: 'colosseum' })), /Krieg|Herausforderung|Fraktionsfenster/, 'gleiche Schirmherren: kein Fenster');
  att.patron = 'rat';
  // Eroberung: Besitzwechsel, Einfluss, Wochenzielfortschritt
  att.objective = { week: weekOf(time), id: 'frontier', prog: 0, target: 3 };
  assert.equal(await H.guildTerritoryCapture(attLead, { id: 'colosseum' }), undefined);
  time += 40_000; tickTerritories(); await saveTerritoryChanges();
  assert(att.objective!.prog >= 1, 'Eroberung zählt für das Wochenziel');
  assert(standingAt(tlat, tlon).values.rat > 0, 'Eroberung erhöht regionalen Einfluss des Schirmherrn');
  // Stündliches Einkommen + Einfluss
  att.incomeAt = time - 3 * 3600e3; const infl0 = standingAt(tlat, tlon).values.rat, g0 = att.gold; guildEconomyTick();
  assert(att.gold > g0 && standingAt(tlat, tlon).values.rat > infl0, 'Gebietseinkommen und Einfluss je Stunde');
  ok('Gebiete: Herausforderung (zielorientiert), Fraktionsfenster (geplant), Einfluss, kein Saisonreset');

  // ---- Wohnen ----
  assert.equal(housingClassOf('apartments', 'player'), 'apartment'); assert.equal(housingClassOf('detached', 'player'), 'house'); assert.equal(housingClassOf('virtual_plot', 'player'), 'land'); assert.equal(housingClassOf(undefined, 'guild'), 'guild');
  assert(HOUSING.land.petFacilities > HOUSING.house.petFacilities && HOUSING.house.petFacilities > HOUSING.apartment.petFacilities);
  assert(!HOUSING.apartment.garden && HOUSING.land.gardenMult > HOUSING.house.gardenMult);
  const owner = person('Hausherr'); const furn = (f: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `f${f}${i}`, furn: f, x: i, y: 0, rot: 0, floor: 0 }));
  const house: House = { id: 'h_p8', kind: 'player', ownerId: owner.c.id, ownerName: 'Hausherr', slot: 1, style: 'modern', floors: 1, furniture: [], visit: 'friends', stash: [], garden: null, created: 0 };
  G.houses.set(house.id, house); owner.c.houseId = house.id; owner.houseId = house.id; owner.houseFloor = 0;
  assert.equal(housingOf(house).id, 'house');
  const apartment: House = { ...house, id: 'h_ap', propertyId: 'property:osm:way:1' };
  owner.c.geoProperty = { id: 'property:osm:way:1', building: { id: 'property:osm:way:1', building: 'apartments', lat: 0, lon: 0 } } as any;
  G.houses.set(apartment.id, apartment); assert.equal(housingOf(apartment).id, 'apartment');
  owner.c.geoProperty = { id: 'property:osm:way:1', building: { id: 'property:osm:way:1', building: 'virtual_plot', lat: 0, lon: 0 } } as any;
  assert.equal(housingOf(apartment).id, 'land');
  // Grenzen im Haus
  house.furniture = furn('furn_anvil', HOUSING.house.benchCap);
  owner.c.inventory.push({ uid: 'b1', id: 'furn_anvil', rar: 0, qty: 1 }, { uid: 'p1', id: 'furn_res_perch', rar: 0, qty: 1 });
  assert.match(String(H.housePlace(owner, { uid: 'b1', x: 3, y: 5, rot: 0, floor: 0 })), /höchstens \d+ Werkbänke/);
  house.furniture = furn('furn_pen', 2);
  assert.equal(petCapacity(house), HOUSING.house.petFacilities, 'Pet-Kapazität begrenzt');
  assert.match(String(H.housePlace(owner, { uid: 'p1', x: 3, y: 5, rot: 0, floor: 0 })), /Pet-Plätze/);
  // Pet-Plätze: Ruheraum erholt nur so viele Pets wie Kapazität
  owner.c.pets = Array.from({ length: 6 }, (_, i) => ({ uid: 'pt' + i, energy: 10 } as any));
  H.houseRest(owner, {}); assert.equal(owner.c.pets.filter(pt => pt.energy === 100).length, petCapacity(house));
  owner.c.pets = [{ uid: 'a', energy: 0 } as any, { uid: 'b', energy: 0 } as any];
  const { offlinePets } = await import('../src/pethouse'); offlinePets(owner, 10 * 60e3);
  assert(owner.c.pets[0].energy > 60 * 1.2 - 1, 'Pet-Einrichtungen beschleunigen die Erholung offline');
  ok('Wohnen: Wohnklassen, Möbel-/Werkbank-/Pet-Grenzen, Pet-Einrichtungen');
} finally { Date.now = realNow; }
process.exit(0);
