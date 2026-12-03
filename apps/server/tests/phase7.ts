import assert from 'node:assert/strict';
import { BAL, FIELD_SET_MODS, setBonusOf } from '@nam/shared';
import { BENCH_PROFS, FURN, ITEMS, PROF_SPECS, RECIPES, RESONANCE_GRADES, RESONANCE_SLOTS, EVENT_THEME_IDS, EVENT_THEMES, resonanceFocus, resonanceGearId, validateData } from '@nam/game-data';
import { MOBS } from '@nam/game-data';
import { verifySession } from './session-fixture';
import { createCore, type SockLike } from '../src/core';
import { claimCrafts, H } from '../src/handlers';
import { groupFactor, locOf, rescaleGroup, spawnMob, supportCredit, SUPPORT } from '../src/game';
import { invAdd, invCount, mkItem } from '../src/chars';
import { MARKET } from '../src/market';
import { partyProgress, rollWinner, shareKillCredit } from '../src/party-play';
import { G, type DungeonState, type Mob, type Party } from '../src/state';
import { MemoryStore } from '../src/store';

class Client implements SockLike {
  readyState = 1; msgs: any[] = [];
  private receive?: (data: string) => void; private sequence = 0; private replies = new Map<number, (reply: any) => void>();
  on(event: 'message' | 'close', listener: (data?: any) => void) { if (event === 'message') this.receive = listener; }
  close() { this.readyState = 3; }
  send(data: string) { const reply = JSON.parse(data); this.msgs.push(reply); this.replies.get(reply.rid)?.(reply); }
  request(t: string, fields = {}): Promise<any> {
    const rid = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error(t + ' timed out')), 3000);
      this.replies.set(rid, result => { clearTimeout(timeout); this.replies.delete(rid); resolve(result); });
      this.receive?.(JSON.stringify({ t, rid, ...fields }));
    });
  }
}
const MOB_ID = Object.values(MOBS).find(m => m.tag !== 'event' && m.role === 'normal')!.id;
const ok = (name: string) => console.log('✓ ' + name);

// ---- Datenintegrität der Veredelungsketten ----
{
  assert.deepEqual(validateData(), []);
  const chest = (t: number) => ITEMS[`a_chest_plate_${t}`];
  let n = 0;
  for (const theme of EVENT_THEME_IDS) {
    assert(Object.hasOwn(FIELD_SET_MODS, `res_${theme}`), 'Satzbonus vorhanden');
    assert(RECIPES[`r_${resonanceFocus(theme)}`].in.some(i => i.id === EVENT_THEMES[theme].core), 'Fokus braucht den Ereigniskern');
    for (const g of RESONANCE_GRADES) for (const slot of RESONANCE_SLOTS) for (const style of ['plate', 'cloth']) {
      const id = resonanceGearId(theme, g.grade, slot, style), item = ITEMS[id], base = ITEMS[`a_${slot}_${style}_${g.tier}`], r = RECIPES['r_' + id];
      assert(item && r && item.set === `res_${theme}` && item.lvl === base.lvl, id);
      assert((item.def ?? 0) >= (base.def ?? 0) && (item.hp ?? 0) > (base.hp ?? 0), 'Resonanzrüstung übertrifft die Basisstufe: ' + id);
      assert.equal(r.out.id, id);
      assert(r.in.some(i => i.id === EVENT_THEMES[theme].core), 'braucht Kern');
      assert.equal(r.prof, style === 'plate' ? 'smithing' : 'tailoring');
      n++;
    }
  }
  assert.equal(n, 90);
  // Konkurrenzfähig zu Dungeon-Beute: Güte III übertrifft die gleiche Stufe um ≥ 15 %, und auch die Stufe darüber (Streunerwacht-Sets) wird erreicht
  const top = ITEMS[resonanceGearId('ancient', 3, 'chest', 'plate')];
  assert((top.def ?? 0) >= chest(8).def! * 1.15 && (top.hp ?? 0) >= chest(8).hp! * 1.15, 'Güte III ≥ +15 %');
  assert((top.def ?? 0) > (ITEMS.watch_storm_chest.def ?? 0), 'Güte III schlägt das Expeditionsset der Stufe 7');
  // Drei Teile eines Themas aktivieren den Satzbonus
  const eq: any = {}; for (const slot of ['head', 'chest', 'gloves']) eq[slot] = { id: resonanceGearId('nature', 2, slot, 'plate') };
  const bonus = setBonusOf(eq, id => ITEMS[id]);
  assert(bonus.lines.some(l => l.startsWith('Hainresonanz')) && bonus.namedMods.hpPct > 0, 'Satzbonus aktiv');
  // Wohnen und Pets: Werkstatt, Schrein, Futter
  assert(BENCH_PROFS.furn_res_altar.length === 7 && FURN.furn_res_altar.kind === 'bench' && FURN.furn_res_perch.kind === 'petbed' && FURN.furn_res_grove.kind === 'garden');
  for (const theme of EVENT_THEME_IDS) assert.equal(ITEMS[`petfood_res_${theme}`].use?.petFood, 520);
  for (const prof of ['smithing', 'tailoring', 'alchemy', 'engineering', 'husbandry']) assert(PROF_SPECS[prof].some(s => s.id === 'res'), prof);
  ok('Veredelungsketten: Daten, Sätze, Möbel, Pet-Futter, Spezialisierung');
}

const store = new MemoryStore();
const core = await createCore(store, { verifySession });
const make = async (name: string, level = 30, gold = 1e6) => {
  const client = new Client();
  core.onConnection(client);
  assert.equal((await client.request('resume', { token: name })).t, 'ok');
  const { id } = await client.request('createChar', { name, cls: 'archer', look: { gender: 'm', face: 1, body: 1, hair: 2, hairColor: '#aa3311', tattoo: 0, skin: '#e0b090' } });
  assert.equal((await client.request('enter', { id })).t, 'ok');
  const p = G.players.get(id)!;
  p.c.level = level; p.c.gold = gold; p.c.tut = { step: 0, done: true };
  return { client, p };
};
const a = await make('Anka'), b = await make('Bruno'), c = await make('Cleo');
const totalGold = () => [...G.chars.values()].reduce((s, ch) => s + ch.gold + ch.mail.reduce((m, x) => m + (x.gold || 0), 0), 0) + [...G.market.values()].reduce((s, l) => s + (l.kind === 'order' ? l.price * l.want!.qty : 0) + (l.deposit ?? 0), 0);

// ---- Herstellung: Kern → Fokus → Prisma → Rüstung, mit echten Handlern ----
{
  const { p } = a;
  for (const prof of ['alchemy', 'engineering', 'smithing', 'tailoring', 'husbandry', 'building']) p.c.prof[prof] = { lvl: 80, exp: 0 };
  p.c.inventory = [];
  const give = (id: string, n: number) => assert.equal(invAdd(p.c, id, n), 0, id);
  for (const t of EVENT_THEME_IDS) give(EVENT_THEMES[t].core, 60);
  give('ev_dust', 300); give('m_ess_5', 20); give('i_ingot_5', 20); give('m_gem_5', 20); give('i_ingot_8', 30); give('m_meat', 20); give('m_herb_5', 20);
  const run = (recipe: string, qty = 1) => { p.c.craftJobs = []; const e = H.craft(p, { recipe, qty }); assert.equal(e, undefined, recipe + ': ' + e); for (const j of p.c.craftJobs) j.end = 0; assert(claimCrafts(p), recipe + ' fertig'); };
  // Ohne Werkstatt: abgelehnt. Mit Resonanzaltar zuhause: alle Handwerksberufe.
  assert.match(String(H.craft(p, { recipe: 'r_ev_focus_nature', qty: 1 })), /Werkstatt/);
  const house = { id: 'h_phase7', kind: 'player', ownerId: p.id, ownerName: p.c.name, slot: 1, style: 'modern', floors: 1, furniture: [{ id: 'f1', furn: 'furn_res_altar', x: 1, y: 1, rot: 0, floor: 0 }], stash: [], garden: null, created: Date.now() } as any;
  G.houses.set(house.id, house); p.c.houseId = house.id; p.houseId = house.id; p.houseFloor = 0;
  for (const t of EVENT_THEME_IDS) run(`r_ev_focus_${t}`, 4);
  for (const t of EVENT_THEME_IDS) assert(invCount(p.c, resonanceFocus(t)) >= 2, 'Fokus ' + t);
  run('r_ev_prism');
  assert(invCount(p.c, 'ev_prism') >= 1, 'Prisma');
  const cores0 = invCount(p.c, EVENT_THEMES.ancient.core);
  run(`r_${resonanceGearId('ancient', 3, 'chest', 'plate')}`);
  const piece = p.c.inventory.find(i => i.id === resonanceGearId('ancient', 3, 'chest', 'plate'));
  assert(piece, 'Resonanzrüstung Güte III hergestellt');
  assert(invCount(p.c, EVENT_THEMES.ancient.core) < cores0, 'Kerne verbraucht');
  const food0 = invCount(p.c, 'petfood_res_nature'); run('r_petfood_res_nature'); assert(invCount(p.c, 'petfood_res_nature') >= food0 + 4, 'Resonanzfutter ×4');
  // Anforderungen: Berufsstufe
  p.c.prof.smithing.lvl = 10; p.c.craftJobs = [];
  assert.match(String(H.craft(p, { recipe: `r_${resonanceGearId('nature', 2, 'head', 'plate')}`, qty: 1 })), /Level 50/);
  // Möbel für Haus: Wächterrelief aus Kernen
  p.c.prof.smithing.lvl = 80; run('r_furn_res_relic');
  assert(invCount(p.c, 'furn_res_relic') >= 1, 'Relief');
  ok('Herstellung: Kern → Fokus → Prisma → Rüstung/Futter/Möbel (Heim-Werkstatt, Anforderungen)');
  p.houseId = null; p.c.houseId = null;
  G.houses.delete(house.id);
}

// ---- Markt: Suche, Einstellgebühr, Teilkauf, Auftragstafel, Erhaltung des Goldes ----
{
  const sell = a.p, buy = b.p, filler = c.p;
  sell.loc = buy.loc = filler.loc = 'aurelia_market';
  for (const q of [sell, buy, filler]) { q.c.inventory = []; q.c.mail = []; }
  invAdd(sell.c, 'm_ore_1', 40); invAdd(sell.c, 'ev_dust', 30);
  const gold0 = totalGold();
  const stack = sell.c.inventory.find(i => i.id === 'm_ore_1')!;
  assert.match(String(H.marketPost(sell, { kind: 'ah', uid: stack.uid, price: 0 })), /Preis/);
  const posted: any = H.marketPost(sell, { kind: 'ah', uid: stack.uid, qty: 40, price: 400, hours: 24 });
  assert.equal(posted.deposit, Math.floor(400 * MARKET.deposit), 'Einstellgebühr 2 %');
  assert.equal(posted.remote, false, 'Marktviertel: keine Fernaufschlag');
  const res: any = H.marketSearch(buy, { kind: 'ah', q: 'erz' });
  assert.equal(res.total, 1);
  assert.equal(res.list[0].unit, 10);
  assert.equal(res.list[0].qty, 40);
  assert.equal((H.marketSearch(buy, { kind: 'ah', q: 'erz', maxUnit: 5 }) as any).total, 0, 'Preisfilter');
  assert.equal((H.marketSearch(buy, { kind: 'ah', type: 'weapon' }) as any).total, 0, 'Typfilter');
  // Teilkauf: 10 von 40
  const paidBefore = buy.c.gold;
  const part: any = H.marketBuy(buy, { id: res.list[0].id, qty: 10 });
  assert.equal(part.qty, 10); assert.equal(invCount(buy.c, 'm_ore_1'), 10);
  assert.equal(paidBefore - buy.c.gold, part.paid);
  const rest: any = (H.marketSearch(buy, { kind: 'ah', q: 'erz' }) as any).list[0];
  assert.equal(rest.qty, 30, 'Restmenge bleibt im Angebot');
  assert.equal(H.marketBuy(sell, { id: rest.id, qty: 1 }), 'Eigenes Angebot');
  assert.equal((H.marketBuy(buy, { id: rest.id, qty: 99 }) as any).qty, 30, 'Menge wird auf den Bestand begrenzt');
  // Verkaufsinfo wird erfasst
  const info: any = H.marketInfo(buy, { id: 'm_ore_1' });
  assert(info.sales && info.sales.n >= 10 && info.sales.avg >= 1, 'Verkaufsstatistik');
  // Fernaufschlag außerhalb der Handelsplätze
  sell.loc = 'kessel';
  const far: any = H.marketPost(sell, { kind: 'ah', uid: sell.c.inventory.find(i => i.id === 'ev_dust')!.uid, qty: 5, price: 1000 });
  assert.equal(far.remote, true);
  // Auftragstafel: Teilerfüllung, Belohnung hinterlegt
  buy.loc = 'aurelia_market';
  const goldBeforeOrder = buy.c.gold;
  assert.equal(H.marketPost(buy, { kind: 'order', want: 'ev_dust', qty: 10, price: 50, note: 'Für das Fest' }), undefined);
  assert.equal(goldBeforeOrder - buy.c.gold, 500, 'Belohnung wird hinterlegt');
  const order = (H.marketSearch(sell, { kind: 'order' }) as any).list[0];
  assert.equal(order.qty, 10); assert.equal(order.note, 'Für das Fest');
  assert.equal(H.orderFill(buy, { id: order.id }), 'Eigener Auftrag');
  const fill1: any = H.orderFill(sell, { id: order.id, qty: 4 });
  assert.equal(fill1.filled, 4); assert.equal(fill1.paid, 200);
  assert.equal((H.marketSearch(sell, { kind: 'order' }) as any).list[0].qty, 6, 'Restauftrag');
  const fill2: any = H.orderFill(sell, { id: order.id, qty: 99 }); assert.equal(fill2.filled, 6, 'Menge wird auf den Restauftrag begrenzt');
  assert.equal((H.marketSearch(sell, { kind: 'order' }) as any).total, 0);
  assert(buy.c.mail.some(m => m.items.some(i => i.id === 'ev_dust' && i.qty === 4)), 'Lieferung per Post');
  // Ausrüstung mit Mindestseltenheit
  const gear = mkItem('a_head_plate_3', 1, 1); buy.c.inventory.push(gear);
  // Verkäufer storniert → Gegenstand/Gold zurück
  const mine = (H.marketSearch(sell, { kind: 'ah', mine: true }) as any).list;
  for (const l of mine) assert.equal(H.marketCancel(sell, { id: l.id }), undefined);
  assert.equal(H.marketCancel(buy, { id: 'x' }), 'Nicht möglich');
  // Gold-Erhaltung: nichts entsteht; die Senke ist genau die Verkaufsgebühr beider Verkäufe plus die verfallene Einstellgebühr des stornierten Fernangebots.
  const gold1 = totalGold();
  const expectedSink = Math.floor(100 * BAL.auctionFee) + Math.floor(300 * BAL.auctionFee) + Math.max(1, Math.floor(1000 * MARKET.deposit));
  assert.equal(gold0 - gold1, expectedSink, `Goldbilanz: ${gold0} → ${gold1}, erwartete Senke ${expectedSink}`);
  ok('Markt: Suche, Teilkauf, Einstellgebühr, Fernaufschlag, Aufträge, Statistik');
  void gear; void filler;
}

// ---- Gruppe: Anführer, Beutemodus, Ziel, Gruppenskalierung, Unterstützung ----
{
  const { p: pa } = a, { p: pb } = b, { p: pc } = c;
  const party: Party = { id: 'party_t', leader: pa.id, members: [pa.id, pb.id, pc.id], expMode: 'even' };
  G.parties.set(party.id, party); for (const q of [pa, pb, pc]) { q.partyId = party.id; q.loc = 'kessel'; locOf(q).players.add(q); }
  assert.equal(H.partyLead(pb, { id: pa.id }), 'Nur der Anführer');
  assert.equal(H.partyLead(pa, { id: pb.id }), undefined); assert.equal(party.leader, pb.id);
  assert.equal(H.partyLead(pb, { id: pa.id }), undefined);
  assert.equal(H.partyLoot(pb, { mode: 'roll' }), 'Nur der Anführer'); assert.equal(H.partyLoot(pa, { mode: 'roll' }), undefined);
  assert.equal(party.lootMode, 'roll');
  // Fairer Wurf: ein Gewinner je Schlüssel, Pech-Ausgleich verteilt auf alle
  const dummy = { lootRolls: undefined } as unknown as Mob; const wins = new Map<string, number>();
  for (let i = 0; i < 300; i++) { const m = { } as Mob; const w = rollWinner(m, `0:${i}`, [pa, pb, pc]); assert.equal(rollWinner(m, `0:${i}`, [pa, pb, pc]), w, 'derselbe Wurf bleibt'); wins.set(w.id, (wins.get(w.id) ?? 0) + 1); }
  for (const q of [pa, pb, pc]) assert((wins.get(q.id) ?? 0) >= 70, 'jeder Beteiligte gewinnt regelmäßig');
  void dummy;
  // Gruppenziel
  pa.c.gold = pb.c.gold = pc.c.gold = 1000; pa.c.level = pb.c.level = pc.c.level = 30;
  assert.equal(H.partyGoal(pb, { kind: 'kills' }), 'Nur der Anführer');
  assert.equal(H.partyGoal(pa, { kind: 'kills' }), undefined);
  assert.equal(party.goal?.target, 24);
  assert.equal(H.partyGoal(pa, { kind: 'kills' }), 'Ein Gruppenziel läuft bereits');
  const dust0 = invCount(pa.c, 'ev_dust');
  partyProgress(pa, 'gather', 5); assert.equal(party.goal!.prog, 0, 'nur die passende Art zählt');
  for (let i = 0; i < 24; i++) partyProgress([pa, pb, pc][i % 3], 'kills');
  assert.equal(party.goal, undefined, 'Ziel abgeschlossen');
  for (const q of [pa, pb, pc]) assert(q.c.gold > 1000, 'Belohnung für jedes Mitglied');
  assert(invCount(pa.c, 'ev_dust') > dust0, 'Ätherstaub');
  // Gruppenskalierung
  assert.equal(groupFactor(1), 1); assert(groupFactor(4) > groupFactor(2) && groupFactor(2) === 1.45);
  const dungeon = { key: 'd', id: 'kessel', def: locOf(pa).def, players: new Set([pa, pb]), mobs: [], nodes: [], weather: 'clear', weatherUntil: 0, evts: [], bossText: [] } as unknown as DungeonState;
  const m1 = spawnMob(dungeon as any, MOB_ID, false); const hp1 = m1.maxHp;
  dungeon.groupN = 1;
  rescaleGroup(dungeon); assert.equal(m1.maxHp, Math.round(hp1 * groupFactor(2)), 'Skalierung bei Beitritt');
  dungeon.players.delete(pb); rescaleGroup(dungeon); assert(Math.abs(m1.maxHp - hp1) <= 2, 'Rückskalierung beim Verlassen');
  // Heiler/Tank/Beschwörer: Unterstützung zählt als Beitrag, gedeckelt
  const target = spawnMob(locOf(pa), MOB_ID, false); target.threat[pb.id] = 5;
  supportCredit(pa, 100);
  assert((target.dmg[pa.id] ?? 0) > 0 && target.dmg[pa.id] <= 100 * SUPPORT.share + 1, 'Heilung zählt als Beitrag');
  supportCredit(pa, 1e9); assert(target.support![pa.id] <= target.maxHp * SUPPORT.cap + 1e-6, 'Beitrag ist gedeckelt');
  // Geteilter Questfortschritt
  pa.geo = { has: true, lat: 50, lon: 9 } as any; pb.geo = { has: true, lat: 50.001, lon: 9 } as any; pc.geo = { has: true, lat: 51, lon: 9 } as any;
  assert.doesNotThrow(() => shareKillCredit(pa, 'rat', 'beast', 1));
  for (const q of [pa, pb, pc]) { q.partyId = null; locOf(q).players.delete(q); }
  G.parties.delete(party.id);
  ok('Gruppe: Anführer, Würfel, Ziel, Skalierung, Unterstützung');
}
process.exit(0);
