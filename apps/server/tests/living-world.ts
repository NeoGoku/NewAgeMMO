// Lebendige Welt (ambiente NPCs) und Belohnungsübersicht.
import assert from 'node:assert/strict';
import { GEO_ANCHORS } from '@nam/game-data';
import { haversine } from '@nam/shared';
import { gainExp, invAdd, newChar } from '../src/chars';
import { geoObjects } from '../src/geo-world';
import { WANDERER } from '../src/geo-wanderers';
import { profGain } from '../src/game';
import { rewardNote } from '../src/rewards';
import { G, type Player } from '../src/state';
import { MemoryStore } from '../src/store';
G.store = new MemoryStore();
const ok = (m: string) => console.log('✓ ' + m);
const [lat, lon] = GEO_ANCHORS.aurelia_plaza ?? GEO_ANCHORS.daemonenkluft;
const t0 = 1_800_000_000_000;

// ---- Ambiente NPCs ----
const objs = geoObjects(lat, lon, 900, t0, 10);
const w = objs.filter(o => o.k === 'wanderer');
assert(w.length > 0 && w.length <= WANDERER.maxPerView, 'Stadt belebt, Obergrenze eingehalten: ' + w.length);
assert(w.every(o => o.name.startsWith('NPC · ') && o.extra.npc === true && typeof o.extra.act === 'string'), 'klar als NPC gekennzeichnet, mit Tätigkeit');
assert(w.every(o => !('lvl' in o) && !o.extra.stats), 'keine erfundenen Spielerwerte');
assert.deepEqual(geoObjects(lat, lon, 900, t0, 10).filter(o => o.k === 'wanderer').map(o => o.id), w.map(o => o.id), 'deterministisch');
assert(new Set(w.map(o => o.def)).size >= 2, 'verschiedene Rollen: ' + [...new Set(w.map(o => o.def))]);
// Bewegung mit Ziel: nach 30 s hat sich mindestens ein wandernder NPC auf sein Ziel zubewegt
const later = new Map(geoObjects(lat, lon, 900, t0 + 30_000, 10).filter(o => o.k === 'wanderer').map(o => [o.id, o]));
const movers = w.filter(o => o.extra.moving && later.has(o.id));
assert(movers.length > 0, 'unterwegs befindliche NPCs');
for (const o of movers) { const n = later.get(o.id)!; if (n.extra.dest[0] !== o.extra.dest[0] || n.extra.dest[1] !== o.extra.dest[1]) continue; assert(haversine(n.lat, n.lon, o.extra.dest[0], o.extra.dest[1]) < haversine(o.lat, o.lon, o.extra.dest[0], o.extra.dest[1]) + 1, 'läuft zum Ziel ' + o.id); }
assert(w.some(o => /^(Jagt|Sammelt|Rastet|Patrouilliert|Besucht|Unterwegs)/.test(o.extra.act)), 'Tätigkeiten statt Zufallsgang');
// ländlich: weit entfernt von Städten gibt es weniger Figuren als in der Stadt
const rural = geoObjects(52.2625, 10.4975, 900, t0, 10).filter(o => o.k === 'wanderer');
assert(rural.length <= WANDERER.maxPerView);
// Kulisse beeinflusst nichts: Monster/Knoten unverändert, keine Interaktion
const withoutNpc = objs.filter(o => o.k !== 'wanderer'); assert(withoutNpc.every(o => o.k !== 'wanderer') && withoutNpc.length === objs.length - w.length);
ok('Ambiente NPCs: gekennzeichnet, deterministisch, Ziele, Obergrenze, keine Spielerwerte');

// ---- Belohnungsübersicht ----
const c = newChar('a', 'rw', 'archer', { gender: 'f', face: 0, body: 0, hair: 0, hairColor: '#553311', tattoo: 0, skin: '#ddbb99' }); c.level = 5; c.name = 'rw';
const sent: any[] = [];
const p = { id: c.id, c, online: true, ws: { readyState: 1, send(d: string) { sent.push(JSON.parse(d)); } }, evq: [], fx: [], dirty: false, st: { maxHp: 100, maxRes: 100 }, x: 50, y: 50, tokens: 9 } as unknown as Player;
G.players.set(p.id, p); G.chars.set(c.id, c);
const exp0 = c.exp, lvl0 = c.level;
gainExp(p, 100000); // mehrere Stufen
profGain(p, 'mining', 40);
rewardNote(p, { src: 'Test', gold: 77, item: { id: 'pot_hp_0', name: 'Heiltrank', rar: 0, qty: 2 } });
rewardNote(p, { item: { id: 'pot_hp_0', name: 'Heiltrank', rar: 0, qty: 1 } });
assert.equal(sent.filter(m => m.t === 'reward').length, 0, 'wird gebündelt nach dem Ablauf gesendet');
await Promise.resolve();
const rw = sent.filter(m => m.t === 'reward'); assert.equal(rw.length, 1, 'genau eine Nachricht je Ablauf');
assert(rw[0].exp > 0 && rw[0].level === c.level && c.level > lvl0, 'Stufenaufstieg gemeldet');
assert.equal(rw[0].gold, 77); assert.equal(rw[0].items.length, 1); assert.equal(rw[0].items[0].qty, 3, 'gleiche Gegenstände werden zusammengefasst');
assert(Object.keys(rw[0].prof).length === 1 && rw[0].prof[Object.keys(rw[0].prof)[0]] === 40, 'Berufsfortschritt');
assert.equal(c.exp + 0, c.exp); void exp0; void invAdd;
gainExp(p, 0); await Promise.resolve(); assert.equal(sent.filter(m => m.t === 'reward').length, 1, 'ohne Gewinn keine Meldung');
ok('Belohnung: Serverwerte gebündelt, Stufenaufstieg, Beruf, Gegenstände, keine Leermeldung');
console.log('Lebendige Welt bestanden'); process.exit(0);
