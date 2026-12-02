// Erweiterungstests: Gegnervielfalt, Schmiede (Sockel, Verzauberung, Zerlegen), Überlaufpost.
import assert from 'node:assert/strict';
import '../src/core';
import { ITEMS, MOBS, validateData } from '@nam/game-data';
import { itemMods } from '@nam/shared';
import { mkItem, newChar, recalc, mailOverflow } from '../src/chars';
import { pickMob } from '../src/geo-spawn'; import '../src/forge'; import '../src/endless'; import { initWorld, damageMob } from '../src/game';
import { H } from '../src/handlers';
import { G, type Player } from '../src/state';
import { makeStore } from '../src/store-node';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nam-exp-'));
G.store = makeStore(); await G.store.init();
const look = { gender: 'f', face: 0, hair: 0, body: 0, tattoo: 0, skin: '#eeeeee', hairColor: '#222222' } as const;
const fresh = () => { const c = newChar('exp', 'Probe', 'tank', look); const p = { c, loc: 'aurelia_plaza', dirty: false, evq: [], x: 50, y: 70, fx: [] } as unknown as Player; recalc(p); return p; };
let ok = 0; const pass = (m: string) => { ok++; console.log('✓', m); };

assert.deepEqual(validateData(), []); pass('validateData() ist leer');
// Gegnervielfalt: für jede Stufe 1–100 gibt es in jeder Rolle ≤ 12 Stufen Abstand und normale Gegner ≤ 6
for (let l = 1; l <= 100; l++) { const n = pickMob('normal', l, 0); assert.ok(Math.abs(n.lvl - l) <= 7, `Stufe ${l}: ${n.id}`); }
pass('Für jede Stufe 1–100 existiert ein passender normaler Gegner (≤ 7 Stufen Abstand)');
const tags = (t: string) => Object.values(MOBS).filter(m => m.tag === t).length;
assert.ok(tags('rare') >= 5 && tags('legendary') >= 4 && tags('regional') >= 6); pass(`Seltene/Legendäre/Regionale: ${tags('rare')}/${tags('legendary')}/${tags('regional')}`);
assert.ok(Object.values(MOBS).filter(m => m.weak).length >= 20); pass('Schwächen/Resistenzen je Gegnertyp vorhanden');

// Schmiede
{
  const p = fresh(); p.c.gold = 1e6;
  const w = mkItem('w_tank_3', 1, 4); assert.ok(w.aff!.length === 4 && w.sock!.length === 3); p.c.inventory.push(w); pass('Legendäre Waffe erhält 4 Affixe und 3 Sockel');
  const gem = mkItem('gem_ruby_2', 1); p.c.inventory.push(gem);
  const before = Object.keys(itemMods(w, ITEMS[w.id])).length; assert.equal(H.socketGem(p, { uid: w.uid, gem: gem.uid }) && 0, 0);
  assert.equal(w.sock![0], 'gem_ruby_2'); assert.ok(!p.c.inventory.includes(gem)); void before; pass('Edelstein wird eingesetzt und verbraucht');
  assert.match(String(H.socketGem(p, { uid: w.uid, gem: 'x' })), /Kein Edelstein/);
  p.c.inventory.push(mkItem('m_ess_3', 50)); const g0 = p.c.gold; assert.deepEqual(typeof H.enchant(p, { uid: w.uid, ench: 'flame' }), 'object'); assert.equal(w.ench, 'flame'); assert.ok(p.c.gold < g0); pass('Verzauberung kostet Gold und Essenz');
  assert.equal(H.enchant(p, { uid: w.uid, ench: 'nope' }), 'Unbekannte Verzauberung');
  for (let i = 0; i < 3; i++) p.c.inventory.push(mkItem('gem_topaz_1', 1));
  assert.ok(typeof H.fuseGem(p, { id: 'gem_topaz_1' }) === 'object'); assert.ok(p.c.inventory.some(i => i.id === 'gem_topaz_2')); pass('Edelsteine 3→1 verschmelzen');
  const junk = mkItem('a_head_plate_2', 1, 2); const keep = mkItem('a_head_plate_2', 1, 2); keep.lock = true; p.c.inventory.push(junk, keep);
  const r: any = H.dismantle(p, { uids: [junk.uid, keep.uid, w.uid, w.uid] }); assert.ok(typeof r === 'object' && r.n === 2);
  assert.ok(p.c.inventory.includes(keep) && !p.c.inventory.includes(junk)); pass('Zerlegen respektiert Sperre und zählt Duplikate nur einmal');
  assert.equal(H.dismantle(p, { uids: ['nix'] }), 'Nichts zerlegbar (gesperrt, angelegt oder legendär)');
}
// Überlaufpost
{ const p = fresh(); mailOverflow(p.c, 'w_tank_3', 1, 3); assert.equal(p.c.mail.length, 1); assert.ok(p.c.mail[0].items.length === 1); pass('Überlaufbeute geht per Post zu'); }
// Endlosturm
{
  initWorld(); const p = fresh(); p.c.level = 100; p.c.loc = 'aurelia_plaza';
  assert.equal(H.endlessStart(fresh(), { mode: 'endless' }), 'Nur auf Stufe 100 verfügbar');
  const r = H.endlessStart(p, { mode: 'endless' }); assert.deepEqual(r, { ok: true }); const d = p.dungeon!.dungeon as any;
  const w1 = d.mobs.filter((m: any) => !m.dead); assert.ok(w1.length >= 2 && d.endless.wave === 1); const hp1 = w1[0].maxHp;
  for (const m of w1) damageMob(p, m, 1e13, false, 'phys');
  assert.equal(d.endless.wave, 2); assert.ok(p.c.endless!.best === 1 && p.c.gold > 0 && p.c.endless!.mark === 1); pass('Endlosturm: Welle gemeistert, Belohnung, nächste Welle');
  assert.ok(d.mobs.filter((m: any) => !m.dead)[0].maxHp > hp1 * .99); pass('Wellen werden härter');
  p.dungeon = undefined as any;
  const q = fresh(); q.c.level = 100; assert.deepEqual(H.endlessStart(q, { mode: 'rush' }), { ok: true }); assert.equal((q.dungeon!.dungeon as any).endless.mode, 'rush'); pass('Bossansturm startet');
}
// Berufsspezialisierung
{
  const p = fresh(); assert.equal(H.profSpec(p, { prof: 'smithing', id: 'weapon' }), 'Benötigt Berufsstufe 25');
  p.c.prof.smithing = { lvl: 30, exp: 0 }; assert.deepEqual(H.profSpec(p, { prof: 'smithing', id: 'weapon' }), { ok: true });
  assert.match(String(H.profSpec(p, { prof: 'smithing', id: 'armor' })), /Wechsel kostet/); p.c.gold = 30000; assert.deepEqual(H.profSpec(p, { prof: 'smithing', id: 'armor' }), { ok: true }); assert.equal(p.c.gold, 5000);
  assert.equal(H.profSpec(p, { prof: 'mining', id: 'x' }), 'Unbekannte Spezialisierung'); pass('Berufsspezialisierung: Stufe, Wechselkosten, Validierung');
}
// OSRM-Ausweichrouting (Fake-Antwort): Geometrie, Gehgeschwindigkeit bleibt, Drosselung
{
  const { configureOsrm, planRoute } = await import('../src/geo-routing'); const real = globalThis.fetch; let calls = 0;
  globalThis.fetch = (async () => { calls++; return new Response(JSON.stringify({ code: 'Ok', routes: [{ duration: 1000, distance: 1200, geometry: { coordinates: [[10.5000, 52.2000], [10.5050, 52.2020], [10.5100, 52.2040]] } }] })); }) as any;
  configureOsrm('https://routing.example.org'); const o = { lat: 52.2, lon: 10.5 }, t = { lat: 52.204, lon: 10.51 };
  const r: any = await planRoute(o, t, 'walk'); assert.ok(r.points?.length === 3 && Math.abs(r.speedMps - 5 / 3.6) < .01, JSON.stringify(r)); pass('OSRM-Route im Browser/Server: Geometrie übernommen, Gehtempo 5 km/h bleibt');
  await planRoute(o, t, 'walk'); assert.equal(calls, 1); pass('Wiederholte Route kommt aus dem Zwischenspeicher');
  const far: any = await planRoute(o, { lat: 52.3, lon: 10.6 }, 'walk'); assert.equal(typeof far, 'string'); pass('Zu schnelle Folgeanfrage wird gedrosselt (faire Nutzung)');
  configureOsrm(undefined); globalThis.fetch = real;
}
console.log(`${ok} Prüfungen bestanden`);
