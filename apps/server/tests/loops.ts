// Integrationstest der Kernschleifen: Herstellung, Händler und Quest-Abgabe über die echten Handler.
import assert from 'node:assert/strict';
import { BAL } from '@nam/shared';
import { CLASSES, ITEMS, LOCS, NPCS, QUESTS, RECIPES } from '@nam/game-data';
import { invCount, mkItem, newChar } from '../src/chars';
import { canAccept, questEvent, recordRegionalVisit } from '../src/quests';
import { initWorld, useSkill } from '../src/game';
import { recalc } from '../src/chars';
import { H } from '../src/handlers';
import { G, now, type Player } from '../src/state';
import { makeStore } from './store-fixture';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nam-loops-'));
G.store = makeStore(); await G.store.init();

const look = { gender: 'f', face: 0, hair: 0, body: 0, tattoo: 0, skin: '#eeeeee', hairColor: '#222222' } as const;
const fresh = (loc: string) => { const c = newChar('loop', 'Probe', 'tank', look); return { c, loc, dirty: false, evq: [], x: 50, y: 70 } as unknown as Player; };
let ok = 0; const pass = (m: string) => { ok++; console.log('✓', m); };

// ---- Herstellung ----
{
  const recipe = Object.values(RECIPES).filter(r => r.lvl <= 1 && !/^(equip|weapon|armor)/.test(ITEMS[r.out.id]?.type ?? '')).find(r => Object.values(LOCS).some(l => l.hotspots.some(h => h.kind === 'station' && h.prof === r.prof)))!;
  const loc = Object.values(LOCS).find(l => l.hotspots.some(h => h.kind === 'station' && h.prof === recipe.prof))!.id;
  const p = fresh(loc);
  assert.match(String(H.craft(p, { recipe: recipe.id, qty: 1 })), /Material fehlt/); pass('Herstellung ohne Material wird abgelehnt');
  for (const i of recipe.in) for (let k = 0; k < i.n * 2; k++) p.c.inventory.push(mkItem(i.id));
  const before = Object.fromEntries(recipe.in.map(i => [i.id, invCount(p.c, i.id)]));
  assert.equal(H.craft(p, { recipe: recipe.id, qty: 1 }), undefined);
  for (const i of recipe.in) assert.equal(invCount(p.c, i.id), before[i.id] - i.n);
  assert.equal(p.c.craftJobs.length, 1); pass('Material wird beim Start genau einmal abgezogen');
  assert.ok(H.craftClaim(p, {})); pass('Unfertige Herstellung kann nicht abgeholt werden');
  p.c.craftJobs[0].end = now() - 1;
  const outBefore = invCount(p.c, recipe.out.id);
  assert.equal(H.craftClaim(p, {}), undefined);
  assert.ok(invCount(p.c, recipe.out.id) >= outBefore + recipe.out.n);
  const after = invCount(p.c, recipe.out.id);
  assert.ok(H.craftClaim(p, {})); assert.equal(invCount(p.c, recipe.out.id), after); assert.equal(p.c.craftJobs.length, 0);
  pass('Abholen liefert das Ergebnis einmal, Doppelabholung ändert nichts');
  p.c.craftJobs = Array.from({ length: 5 }, (_, k) => ({ id: 'j' + k, recipe: recipe.id, qty: 1, start: now(), end: now() + 1000 }));
  assert.match(String(H.craft(p, { recipe: recipe.id, qty: 1 })), /Warteschlange/); pass('Warteschlange ist auf 5 begrenzt');
  assert.match(String(H.craft(fresh('lindenhain'), { recipe: 'gibt-es-nicht', qty: 1 })), /Unbekannt/); pass('Unbekanntes Rezept wird abgelehnt');
}

// ---- Händler ----
{
  const npc = Object.values(NPCS).find(n => n.services.includes('shop') && n.shop?.types.includes('consumable') && n.shop.tiers.includes(0))!;
  const p = fresh(npc.loc);
  const candidates = Object.values(ITEMS).filter(d => d.price > 0 && npc.shop!.types.includes(d.type) && npc.shop!.tiers.includes(d.tier) && d.type !== 'weapon');
  p.c.gold = 100000; const goldStart = p.c.gold;
  const row = candidates.find(d => H.shopBuy(p, { npc: npc.id, id: d.id, qty: 1 }) === undefined);
  assert.ok(row, 'Händler verkauft mindestens einen der erwarteten Artikel');
  assert.ok(p.c.gold < goldStart); pass('Kauf bucht Gold ab und legt die Ware ins Inventar');
  const it = p.c.inventory.find(i => i.id === row!.id)!;
  assert.equal(H.shopSell(p, { npc: npc.id, uid: it.uid, qty: 1 }), undefined);
  assert.ok(p.c.gold <= goldStart, `Kauf und Verkauf darf keinen Gewinn bringen (${p.c.gold} > ${goldStart})`);
  pass('Kauf und sofortiger Verkauf erzeugen kein Gold');
  p.c.gold = 0;
  assert.ok(H.shopBuy(p, { npc: npc.id, id: row!.id, qty: 5 })); assert.equal(p.c.gold, 0); pass('Kauf ohne Gold wird abgelehnt, Gold bleibt 0');
  p.c.inventory = Array.from({ length: BAL.invSize }, () => mkItem(Object.values(ITEMS).find(i => i.type === 'weapon')!.id, 1)); p.c.gold = 100000;
  assert.ok(H.shopBuy(p, { npc: npc.id, id: row!.id, qty: 1 })); assert.equal(p.c.gold, 100000); pass('Kauf bei vollem Inventar bucht kein Gold');
  assert.ok(H.shopSell(p, { npc: npc.id, uid: 'unbekannt', qty: 1 })); pass('Verkauf eines unbekannten Gegenstands wird abgelehnt');
}

// ---- Quests ----
{
  const q = Object.values(QUESTS).find(x => x.lvl <= 1 && x.giver && x.goals.every(g => g.k === 'talk') && !x.choice)!;
  const p = fresh(NPCS[q.giver!].loc);
  assert.equal(H.questAccept(p, { id: q.id }), null);
  assert.equal(p.c.quests[q.id]?.state, 'active'); pass('Quest annehmen: Zustand aktiv');
  assert.ok(H.questAccept(p, { id: q.id })); assert.equal(Object.keys(p.c.quests).filter(k => k === q.id).length, 1); pass('Zweites Annehmen derselben Quest wird abgelehnt');
  assert.match(String(H.questTurnin(fresh(NPCS[q.turnin].loc), { id: q.id })), /./); pass('Abgabe ohne aktive Quest wird abgelehnt');
  p.c.quests[q.id].state = 'done'; p.loc = NPCS[q.turnin].loc;
  const gold0 = p.c.gold, doneN = p.c.questsDone.length;
  assert.equal(H.questTurnin(p, { id: q.id }), null);
  assert.equal(p.c.questsDone.length, doneN + 1);
  const gold1 = p.c.gold; assert.ok(gold1 >= gold0);
  const second = H.questTurnin(p, { id: q.id }); assert.ok(second); assert.equal(p.c.gold, gold1); assert.equal(p.c.questsDone.filter(x => x === q.id).length, 1);
  pass('Quest-Belohnung wird genau einmal vergeben');
  // Überlaufbelohnungen: eindeutige Kennungen
  const q2 = Object.values(QUESTS).find(x => (x.reward.items?.length ?? 0) >= 2 && x.giver && !x.choice && x.goals.every(g => g.k !== 'collect'))!;
  const p2 = fresh(NPCS[q2.turnin].loc); p2.c.inventory = Array.from({ length: BAL.invSize }, () => mkItem(Object.values(ITEMS).find(i => i.type === 'weapon')!.id));
  p2.c.quests[q2.id] = { state: 'done', prog: q2.goals.map(() => 0), started: now() };
  const r = H.questTurnin(p2, { id: q2.id });
  assert.equal(r, null); assert.ok(p2.c.mail.length >= 1, 'Überlaufbelohnung kommt per Post');
  { const uids = p2.c.mail.flatMap(m => m.items.map(i => i.uid)); assert.equal(new Set(uids).size, uids.length); const ids = p2.c.mail.map(m => m.id); assert.equal(new Set(ids).size, ids.length); }
  pass('Überlaufbelohnungen der Quest erhalten eindeutige Brief- und Item-Kennungen');
}
// ---- Fortschritt: Attributspunkte und Trainingspunkte ----
{
  const p = fresh('lindenhain'); p.c.statPoints = 3; const str0 = p.c.attrs.str;
  assert.equal(H.stat(p, { attr: 'str', n: -5 }), undefined); assert.equal(p.c.statPoints, 2); assert.equal(p.c.attrs.str, str0 + 1);
  assert.equal(H.stat(p, { attr: 'str', n: 'abc' }), undefined); assert.equal(p.c.statPoints, 1);
  assert.ok(H.stat(p, { attr: 'str', n: 1e99 })); assert.equal(p.c.statPoints, 1); assert.ok(p.c.statPoints >= 0);
  assert.ok(H.stat(p, { attr: '__proto__', n: 1 })); assert.equal(p.c.statPoints, 1);
  pass('Attributspunkte: negative, ungültige und zu große Eingaben ändern nichts Unzulässiges');
  p.c.trainExp = 0; p.c.bonusPoints = 0; const a0 = p.c.attrs.str;
  assert.match(String(H.buyBonus(p, { attr: 'str' })), /Benötigt/); assert.equal(p.c.attrs.str, a0); assert.equal(p.c.bonusPoints, 0);
  p.c.trainExp = 400; assert.equal(H.buyBonus(p, { attr: 'str' }), undefined);
  assert.equal(p.c.bonusPoints, 1); assert.equal(p.c.trainExp, 0); assert.equal(p.c.attrs.str, a0 + 1);
  assert.ok(H.buyBonus(p, { attr: 'str' })); assert.equal(p.c.bonusPoints, 1);
  pass('Trainingspunkte kosten steigend; ohne genug EXP bleibt alles unverändert');
}
{
  const p = fresh('aurelia_plaza');
  assert(Object.values(CLASSES).every(cls => cls.skills.filter(skill => !skill.mastery).length === 12 && cls.skills.filter(skill => skill.specialization && !skill.mastery).length === 2));
  assert.match(String(H.specialize(p, { path: 'assault' })), /Level 20/);
  p.c.level = 40;
  assert.equal(H.specialize(p, { path: 'assault' }), undefined);
  assert.equal(H.hotbar(p, { slot: 0, id: 'tank_assault' }), undefined);
  assert.equal(H.specialize(p, { path: 'ward' }), undefined);
  assert.equal(p.c.hotbar[0], null);
  assert.match(String(H.hotbar(p, { slot: 0, id: 'tank_assault' })), /verfügbar/);
  p.inScene = true;
  assert.match(String(H.specialize(p, { path: 'assault' })), /Kampf/);
  pass('Klassenzweige prüfen Stufe und Kampfstatus, ein Pfadwechsel räumt gesperrte Fertigkeiten aus');
}
{
  const p = fresh('aurelia_plaza');
  p.c.questsDone.push('signals_report');
  p.c.choices.signals_report = 'protect';
  assert.match(canAccept(p, QUESTS.signals_restore) ?? '', /Handlungszweig/);
  assert.match(canAccept(p, QUESTS.signals_protect) ?? '', /Kartenposition/);
  p.c.level = 10;
  assert.match(canAccept(p, QUESTS.c_archer) ?? '', /Klasse/);
  pass('Questwahl und Klassenprüfung gelten serverseitig');
}
{
  const p = fresh('aurelia_plaza');
  initWorld();
  p.c.level = 55;
  p.c.choices.specialization = 'ward';
  assert.match(String(H.learnPathTalent(p, { id: 'impact' })), /Pfad/);
  assert.equal(H.learnPathTalent(p, { id: 'reserve' }), undefined);
  assert.ok(H.learnPathTalent(p, { id: 'resolve' }));
  assert.equal(H.hotbar(p, { slot: 2, id: 'tank_ward' }), undefined);
  assert.equal(H.skillPreset(p, { action: 'save', slot: 1 }), undefined);
  const preset = [...p.c.hotbar];
  H.hotbar(p, { slot: 2, id: null });
  assert.equal(H.skillPreset(p, { action: 'load', slot: 1 }), undefined);
  assert.deepEqual(p.c.hotbar, preset);
  p.fx = []; p.cd = {}; p.c.res = 100;
  recalc(p);
  assert.equal(useSkill(p, 'tank_ward'), null);
  assert.equal(p.c.res, 83, 'Kraftreserve reduziert den tatsächlichen Ressourcenverbrauch');
  assert.match(String(H.resetPathTalent(p, {})), /Kampf/);
  p.loc = 'arena'; p.cd = {}; p.c.res = 100; p.c.skillRank = { tank_ward: 5 };
  assert.equal(useSkill(p, 'tank_ward'), null);
  assert.equal(p.c.res, 76, 'PvP benutzt Grundkosten unabhängig von Talent und Rang');
  p.combatUntil = 0;
  assert.equal(H.resetPathTalent(p, {}), undefined);
  assert.equal(p.c.choices.pathTalent, undefined);
  H.specialize(p, { path: 'assault' });
  assert.ok(H.skillPreset(p, { action: 'load', slot: 1 }));
  assert.equal(p.c.hotbar[2], null);
  assert.deepEqual(p.c.skillPresets?.[1], preset, 'Vorlage bleibt bei Pfadwechsel erhalten');
  pass('Talentwahl, Wirkung, PvP-Grundkosten, Rücksetzung und Fertigkeitsvorlagen');
}

{
  const p = fresh('lindenhain');
  const lat = 52.2442, lon = 10.4683;
  p.geo = { on: true, has: true, gps: false, lat, lon } as Player['geo'];
  assert.match(String(H.questAccept(p, { id: 'signals_relay' })), /Vorquest/);
  p.c.questsDone.push('signals_restore');
  assert.equal(H.questAccept(p, { id: 'signals_relay' }), null);
  const marker = p.c.quests.signals_relay.region!;
  Object.assign(p.geo!, { lat: marker.lat, lon: marker.lon });
  assert.equal(recordRegionalVisit(p), true);
  assert.equal(recordRegionalVisit(p), false);
  assert.equal(H.questTurnin(p, { id: 'signals_relay' }), null);
  assert.equal(H.questAccept(p, { id: 'signals_echo' }), null);
  questEvent(p, 'kill', 'rat', 4);
  assert.equal(H.questTurnin(p, { id: 'signals_echo' }), null);
  assert.match(String(H.questAccept(p, { id: 'w_beacon' })), /Level 100/);
  p.c.level = 100;
  assert.equal(H.questAccept(p, { id: 'w_beacon' }), null);
  const beacon = p.c.quests.w_beacon.region!;
  Object.assign(p.geo!, { lat: beacon.lat, lon: beacon.lon });
  assert.equal(recordRegionalVisit(p), true);
  assert.equal(recordRegionalVisit(p), false);
  questEvent(p, 'kill', 'rat', 12);
  assert.equal(H.questTurnin(p, { id: 'w_beacon' }), null);
  assert.match(String(H.questAccept(p, { id: 'w_beacon' })), /abgeschlossen/);
  assert.match(String(H.heal(p, { npc: 'mira' })), /Kein Heiler/);
  pass('Feldfunk verbindet lokale Storyzweige, Wochenauftrag und einmalige Prestige-Belohnung');
}
console.log(`Kernschleifen OK (${ok})`); process.exit(0);
