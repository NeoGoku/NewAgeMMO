// Phase 9: Kampagne „Zwielichtjahre 2030“, Klassenmeisterschaft, Sammlungen, Verträge, Tiefenstufen, Gefährtenhaltung.
import assert from 'node:assert/strict';
import { AFFIX_BY_ID, AFFIXES, CAMPAIGN_QUEST_IDS, CHAPTERS, COLLECTIONS, CONTRACT_KINDS, DEPTH, HAZARDS, ITEMS, LOCS, MARK_ID, MARK_SHOP, MASTERY_MAX, PET_STANCES, QUESTS, RUNS, SPECIES,
  affixesFor, campaignProgress, campaignQuestId, contractsFor, dayOf, depthMult, masteryNeed, masteryRank, masteryTitle, validateData, weekIndex } from '@nam/game-data';
import { BAL, CLASS_IDS, type Rarity } from '@nam/shared';
import { invCount, newChar, recalc } from '../src/chars';
import { H } from '../src/handlers';
import '../src/social'; import '../src/dungeons'; import '../src/pethouse';
import { registerProgress9 } from '../src/progress9';
import { progress } from '../src/progress-hooks';
import { questEvent } from '../src/quests';
import { newDungeon } from '../src/game';
import { enterRoom, hazardOf, runBossLoot, setRunDiff } from '../src/dungeon-run';
import { G, type GeoState, type Player } from '../src/state';
import { MemoryStore } from '../src/store';

G.store = new MemoryStore(); registerProgress9();
const ok = (name: string) => console.log('✓ ' + name);
const look = { gender: 'f', face: 0, body: 0, hair: 0, hairColor: '#553311', tattoo: 0, skin: '#ddbb99' } as const;
const geoAt = (lat: number, lon: number): GeoState => ({ on: true, gps: false, visible: true, lat, lon, has: true, regionLabel: '', steer: null, motionAt: 0, tripProgress: 0, strikes: [], lockUntil: 0, flags: [], lastPush: 0, visited: new Set(), ...{} } as unknown as GeoState);
let seq = 0;
function person(cls: (typeof CLASS_IDS)[number], level: number, at: [number, number] = [35.68, 139.69]) {
  const id = 'p9_' + cls + (++seq);
  const c = newChar('a' + id, id, cls, look); c.name = id; c.level = level; c.gold = 100_000;
  const sent: any[] = [];
  const p = { id, c, geo: geoAt(at[0], at[1]), loc: 'aurelia_plaza', online: true, ws: { readyState: 1, send(d: string) { sent.push(JSON.parse(d)); }, close() {}, on() {} }, combatUntil: 0, evq: [], fx: [], dirty: false, dead: false, x: 50, y: 50, st: { maxHp: 100, maxRes: 100 }, tokens: 99, tokAt: 0, summons: [], rid: 0, acc: { id: 'a' } } as unknown as Player;
  G.players.set(id, p); G.chars.set(c.id, c); recalc(p); (p as any).sent = sent;
  return p;
}
const finish = async () => { for (let i = 0; i < 4; i++) await new Promise(r => setImmediate(r)); };

try {
  // ---- Daten ----
  assert.deepEqual(validateData(), []);
  assert.equal(CHAPTERS.length, 10); assert.equal(CAMPAIGN_QUEST_IDS.length, 40);
  const lvls = CAMPAIGN_QUEST_IDS.map(id => QUESTS[id].lvl);
  assert.equal(Math.min(...lvls), 1); assert.equal(Math.max(...lvls), 100);
  assert.deepEqual([...lvls].sort((a, b) => a - b), lvls, 'Stufen steigen entlang der Kampagne');
  for (const id of CAMPAIGN_QUEST_IDS) {
    const q = QUESTS[id]; assert.equal(q.giver, 'mira'); assert.equal(q.turnin, 'mira');
    for (const cls of CLASS_IDS) assert(q.classText?.[cls] && !q.classText[cls]!.includes('{ort}'), `Klassentext ${id} ${cls}`);
    assert.equal(new Set(CLASS_IDS.map(c => q.classText![c])).size, 8, 'Klassentexte unterscheiden sich: ' + id);
  }
  assert(CAMPAIGN_QUEST_IDS.some(id => QUESTS[id].goals.some(g => g.k === 'event')) && CAMPAIGN_QUEST_IDS.some(id => QUESTS[id].goals.some(g => g.k === 'trade')));
  assert.equal(new Set(CLASS_IDS.map(c => masteryTitle(c, 3))).size, 8);
  assert(masteryNeed(MASTERY_MAX) > masteryNeed(MASTERY_MAX - 1));
  ok('Daten: 10 Kapitel, 40 Aufträge, Stufen 1–100, Klassentexte ×8, Titel');

  // ---- Kampagne weltweit (Tokio, virtuell) ----
  const hero = person('summoner', 8);
  assert.equal(String(H.questAccept(hero, { id: 'z1_2' })), 'Vorquest fehlt');
  assert.equal(H.questAccept(hero, { id: 'z1_1' }) ?? undefined, undefined, 'Mira nimmt weltweit Aufträge per Feldfunk an');
  for (let i = 0; i < 8; i++) questEvent(hero, 'kill', 'rat', 1, 'beast', 1);
  assert.equal(hero.c.quests.z1_1.state, 'done');
  const gold0 = hero.c.gold; assert.equal(H.questTurnin(hero, { id: 'z1_1' }) ?? undefined, undefined); await finish();
  assert(hero.c.questsDone.includes('z1_1') && hero.c.gold > gold0, 'Belohnung nach Skalierung');
  assert.equal(H.questAccept(hero, { id: 'z1_2' }) ?? undefined, undefined);
  assert.equal(H.questAccept(hero, { id: 'z1_3' }), 'Vorquest fehlt');
  const camp: any = H.campaignInfo(hero, {}); assert.equal(camp.chapters.length, 10); assert.equal(camp.total, 40); assert(camp.radio);
  assert.equal(campaignProgress(['z1_1']).done, 1);
  // Ereignis- und Handelsziele laufen über den zentralen Fortschrittsverteiler
  hero.c.level = 10; hero.c.quests.z1_2.state = 'done'; hero.c.questsDone.push('z1_2'); delete hero.c.quests.z1_2;
  assert.equal(H.questAccept(hero, { id: 'z1_3' }) ?? undefined, undefined);
  progress(hero, 'event', 'nature'); progress(hero, 'trade', 'm_herb_0');
  assert.equal(hero.c.quests.z1_3.state, 'done', 'Weltereignis + Handel schließen den Auftrag ab');
  const far = person('tank', 20, [-33.87, 151.21]); assert.equal(H.questAccept(far, { id: 'z1_1' }) ?? undefined, undefined, 'auch in Sydney verfügbar');
  const home = person('tank', 20); home.houseId = 'x'; assert.equal(String(H.questAccept(home, { id: 'z1_1' })), 'Falscher Ort', 'im Haus kein Feldfunk');
  ok('Kampagne: weltweit über Mira, Ketten, Ereignis-/Handelsziele');

  // ---- Klassenmeisterschaft ----
  const mage = person('dark_mage', 50);
  assert.equal((H.masteryInfo(mage, {}) as any).rank, 0);
  assert.equal(H.masteryClaim(mage, {}), 'Keine neue Belohnung');
  for (let i = 0; i < 400; i++) progress(mage, 'kill', 'normal:50');
  progress(mage, 'kill', 'boss:50'); progress(mage, 'dungeon', 'wurzelhoehle');
  const mv: any = H.masteryInfo(mage, {}); assert(mv.rank >= 1 && mv.xp === 400 + 30 + 80, JSON.stringify(mv.xp));
  assert.equal(mv.rank, masteryRank(mage.c.mastery!.xp));
  const sp = mage.c.statPoints, g1 = mage.c.gold;
  assert.equal((H.masteryClaim(mage, {}) as any).ok, true);
  assert(mage.c.gold > g1 && mage.c.statPoints >= sp, 'Gold und ggf. Punkt');
  assert.equal(H.masteryClaim(mage, {}), 'Keine neue Belohnung', 'keine Doppelauszahlung');
  for (let i = 0; i < 6000; i++) progress(mage, 'kill', 'normal:50');
  assert((H.masteryClaim(mage, {}) as any).ok); assert(mage.c.titles.some(t => t.startsWith('Adept')), 'Titel ab Rang 3');
  ok('Meisterschaft: Rang, Abholung, Titel, keine Doppelzahlung');

  // ---- Sammlungen ----
  const col = person('archer', 100);
  const bosses = COLLECTIONS.find(c => c.id === 'bosses')!;
  assert.equal(H.collectionClaim(col, { id: 'bosses' }), 'Sammlung ist noch nicht vollständig');
  for (const id of bosses.ids) col.c.kills[id] = 1;
  const before = col.c.gold; assert.equal((H.collectionClaim(col, { id: 'bosses' }) as any).ok, true);
  assert.equal(col.c.gold - before, bosses.reward.gold); assert(col.c.titles.includes('Bossjäger'));
  assert.equal(H.collectionClaim(col, { id: 'bosses' }), 'Bereits abgeholt');
  assert.equal(H.collectionClaim(col, { id: 'nix' }), 'Unbekannte Sammlung');
  const info: any = H.collectionInfo(col, {}); assert.equal(info.collections.length, COLLECTIONS.length);
  assert.equal(info.collections.find((c: any) => c.id === 'bosses').claimed, true);
  ok('Sammlungen: Fortschritt, Abholung, Einmaligkeit');

  // ---- Endgame-Verträge ----
  const vet = person('healer', 100); const lowbie = person('healer', 60);
  const today = contractsFor(dayOf(Date.now())); assert.equal(today.length, 5);
  assert.deepEqual(today.map(k => k.id), contractsFor(dayOf(Date.now())).map(k => k.id), 'deterministisch');
  assert(CONTRACT_KINDS.length > today.length, 'mehr Arten als pro Tag');
  for (const k of today) progress(lowbie, k.src as any, 'x', k.n);
  assert.equal((H.contractInfo(lowbie, {}) as any).contracts.every((c: any) => c.prog === 0), true, 'unter Stufe 100 kein Vertragsfortschritt');
  assert.equal(H.contractClaim(lowbie, { id: today[0].id }), `Nur auf Stufe ${BAL.maxLevel}`);
  assert.equal(H.contractClaim(vet, { id: today[0].id }), 'Noch nicht erfüllt');
  let marks = 0;
  for (const k of today) {
    if (k.src === 'kill') { progress(vet, 'kill', 'normal:60', k.n); assert.equal((H.contractInfo(vet, {}) as any).contracts.find((c: any) => c.id === k.id).prog, 0, 'Gegner unter Stufe 90 zählen nicht'); for (let i = 0; i < k.n; i++) progress(vet, 'kill', 'normal:95'); }
    else progress(vet, k.src as any, 'x', k.n);
    assert.equal((H.contractClaim(vet, { id: k.id }) as any).ok, true, k.id); marks += k.marks;
    assert.equal(H.contractClaim(vet, { id: k.id }), 'Bereits abgeholt');
  }
  assert.equal(invCount(vet.c, MARK_ID), marks);
  const shop = MARK_SHOP.find(e => e.title && e.cost <= marks) ?? MARK_SHOP.find(e => e.item && e.cost <= marks)!;
  assert.equal((H.contractBuy(vet, { id: shop.id }) as any).ok, true); assert.equal(invCount(vet.c, MARK_ID), marks - shop.cost);
  assert.match(String(H.contractBuy(vet, { id: 't3' })), /Marken/);
  assert(!ITEMS[MARK_ID].tradable, 'Marken nicht handelbar – kein Handel mit Fortschritt');
  // Tageswechsel: neue Liste, Fortschritt zurück, aber Marken, Titel und Meisterschaft bleiben
  const realNow = Date.now; Date.now = () => realNow() + 864e5; try { assert.equal((H.contractInfo(vet, {}) as any).contracts.every((c: any) => c.prog === 0 && !c.claimed), true); assert.equal(invCount(vet.c, MARK_ID), marks - shop.cost); } finally { Date.now = realNow; }
  ok('Verträge: Stufe 100, Fortschrittsquellen, Abholung, Ladentisch, Tageswechsel ohne Verlust');

  // ---- Dungeon: Tiefenstufen, Wochenaffixe, Hazards ----
  assert.equal(String(H.dungeonDepth(lowbie, { depth: 3 })), `Tiefenstufen gibt es ab Stufe ${DEPTH.minLevel}`);
  assert.equal(H.dungeonDepth(vet, { depth: 99 }), 'Unbekannte Tiefenstufe');
  assert.equal((H.dungeonDepth(vet, { depth: 5 }) as any).depth, 5);
  const wk = affixesFor(weekIndex(Date.now())); assert.equal(wk.length, 2); assert.notEqual(wk[0].id, wk[1].id);
  assert.deepEqual(affixesFor(weekIndex(Date.now())).map(a => a.id), wk.map(a => a.id), 'Affixe sind pro Woche stabil');
  assert(depthMult(10).hp > depthMult(1).hp && depthMult(0).hp === 1);
  const mkRun = (depth: number, diff = 'apex') => { const d = newDungeon('t9:' + depth + diff + Math.random(), LOCS.daemonenkluft); setRunDiff(d, diff, depth); return d; };
  const flat = mkRun(0), deep = mkRun(8);
  assert.equal(flat.run!.depth, undefined); assert.equal(deep.run!.depth, 8); assert.deepEqual(deep.run!.affixes, wk.map(a => a.id));
  assert(deep.mobs[0].maxHp > flat.mobs[0].maxHp * 1.5, 'Tiefenstufe 8 macht Gegner deutlich härter');
  assert.equal(mkRun(8, 'normal').run!.depth, undefined, 'Tiefenstufen nur auf Aufstieg');
  // Affix-Hazard und -Fähigkeiten
  deep.run!.affixes = ['glut']; assert.equal(hazardOf(deep, 0), HAZARDS.burn, 'Glutboden brennt in Kampfkammern');
  assert.equal(hazardOf(deep, 1), undefined, 'Fallenraum bleibt ohne Gefahr');
  deep.run!.affixes = ['sturm', 'welle']; deep.run!.room = RUNS.daemonenkluft.rooms.length - 1; enterRoom(deep);
  const boss = deep.mobs.find(m => m.def.role === 'boss')!;
  assert(boss.def.skills.some(s => s.k === 'heavy' && s.every === 7) && boss.def.skills.some(s => s.k === 'aoe' && s.every === 9), 'Sturm/Druckwelle: telegrafierte Boss-Angriffe');
  assert(AFFIXES.every(a => a.hazard || a.skills?.length) && AFFIX_BY_ID.glut.hazard);
  // Beute: Marken nur mit Tiefenstufe, Bestwert gespeichert
  deep.run!.done = true; vet.dungeon = { dungeon: deep, origin: 'aurelia_plaza', x: 50, y: 70 } as any; deep.players.add(vet);
  const m0 = invCount(vet.c, MARK_ID); runBossLoot(deep, vet);
  assert(invCount(vet.c, MARK_ID) >= m0 + DEPTH.marks, 'Tiefenstufe zahlt Marken'); assert.equal(vet.c.choices['depthBest:' + deep.id], '8');
  const m1 = invCount(vet.c, MARK_ID); flat.run!.done = true; flat.players.add(vet); vet.dungeon = { dungeon: flat, origin: 'aurelia_plaza', x: 50, y: 70 } as any; runBossLoot(flat, vet);
  assert.equal(invCount(vet.c, MARK_ID), m1, 'ohne Tiefenstufe keine Marken');
  ok('Dungeon: Tiefenstufen, Wochenaffixe, Hazards, telegrafierte Bossfähigkeiten, Marken');

  // ---- Gefährten ----
  const owner = person('summoner', 30);
  owner.c.pets.push({ uid: 'pet1', species: Object.keys(SPECIES)[0], name: 'Fenja', level: 5, exp: 0, rar: 0 as Rarity, stage: 0, gen: 1, energy: 100, stats: { atk: 5, hp: 50, spd: 1 } } as any);
  assert.equal((H.petStance(owner, { uid: 'pet1', stance: 'bold' }) as any).ok, true); assert.equal(owner.c.pets[0].stance, 'bold');
  assert.equal(H.petStance(owner, { uid: 'pet1', stance: 'wild' }), 'Unbekannte Haltung');
  assert.equal(H.petStance(owner, { uid: 'nope', stance: 'bold' }), 'Nicht möglich');
  assert(PET_STANCES.bold.pow > PET_STANCES.balanced.pow && PET_STANCES.thrifty.drain < PET_STANCES.balanced.drain && PET_STANCES.guard.guard > 0);
  ok('Gefährten: Haltung validiert, Werte der Haltungen');
} finally { /* Tests laufen im Speicher, kein Aufräumen nötig */ }
console.log('Phase 9 bestanden');
process.exit(0);
