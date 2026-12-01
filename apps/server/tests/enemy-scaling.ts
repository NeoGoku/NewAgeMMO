import { haversine } from '@nam/shared';
import { MOBS } from '@nam/game-data';
import { geoObjects } from '../src/geo-world';
import { scaledMobDef } from '../src/game';
let bad = 0; const ok = (c: boolean, m: string) => { if (!c) { bad++; console.log('✗', m); } };
const spots = [[52.2625, 10.4975], [52.2689, 10.5268], [48.1, 11.5], [0.5, 20], [64.1, -21.9]];
for (const level of [1, 3, 50, 100]) for (const [lat, lon] of spots) {
  const objs = geoObjects(lat, lon, undefined, undefined, level);
  const near = objs.filter(o => o.k === 'mob' && o.role === 'normal' && haversine(lat, lon, o.lat, o.lon) <= 150);
  ok(near.length >= 5, `≥5 normale Gegner in 150 m (${lat},${lon}, Lv${level}): ${near.length}`);
  for (const o of objs.filter(o => o.k === 'mob' && o.role === 'normal')) ok(o.lvl! >= Math.max(1, level - 2) && o.lvl! <= Math.min(100, level + 2), `Normal Lv ${o.lvl} bei Spieler Lv${level}`);
  const weak = objs.filter(o => o.role === 'weak');
  ok(weak.length > 0 && weak.every(o => o.lvl! >= Math.max(1, level - 3) && o.lvl! <= Math.max(1, level - 1)), 'Schwache Gegner im Stufenband');
  for (const o of objs.filter(o => o.k === 'mob' && o.role === 'elite')) ok(o.lvl! >= Math.min(100, level + 3) && o.lvl! <= 100, `Elite Lv ${o.lvl}`);
  ok(objs.every(o => o.k !== 'city' && o.k !== 'dungeon' || o.lvl === undefined), 'keine Stufenangaben an Orten');
}
const a = geoObjects(52.2625, 10.4975, undefined, undefined, 3), b = geoObjects(52.2625, 10.4975, undefined, undefined, 3);
ok(JSON.stringify(a.map(o => [o.id, o.lvl])) === JSON.stringify(b.map(o => [o.id, o.lvl])), 'Skalierung stabil');
const spot = a.find(o => o.role === 'normal')!;
const restored = JSON.parse(JSON.stringify({ [spot.id]: Date.now() + 60000 }));
ok(!geoObjects(52.2625, 10.4975, undefined, undefined, 3, restored).some(o => o.id === spot.id), 'Gespeicherte Sperre überlebt Neustart der Welt');
// Altspielstand: gespeicherte Begegnungen mit hohen Stufen (Lv20–40) dürfen einen Lv3-Spieler nicht erreichen.
{
  const legacyLevels = [20, 30, 40];
  const legacyCooldowns: Record<string, number> = {};
  for (const l of legacyLevels) for (const o of geoObjects(52.2625, 10.4975, undefined, undefined, l)) if (o.role !== 'boss') legacyCooldowns[o.id] = Date.now() + 60000;
  const low = geoObjects(52.2625, 10.4975, undefined, undefined, 3, legacyCooldowns);
  ok(low.every(o => o.k !== 'mob' || o.role === 'boss' || (o.lvl ?? 1) <= 13), 'Altspielstand: keine Gegner über Lv13 bei Lv3');
  ok(low.filter(o => o.role === 'normal').every(o => (o.lvl ?? 1) <= 5), 'Altspielstand: normale Gegner bleiben bei Lv3 ≤ 5');
}
const base = MOBS.wolf, hi = MOBS.spider;
const low = scaledMobDef(hi, 3);
ok(low.lvl === 3 && low.hp < hi.hp && low.atk < hi.atk && low.exp < hi.exp && low.gold[1] < hi.gold[1] && low.name === hi.name && low.skills === hi.skills, 'Kampfwerte/EXP/Gold skalieren herunter');
const big = Object.values(MOBS).find(m => m.lvl >= 40 && m.role === 'normal')!;
const s3 = scaledMobDef(big, 3); ok(s3.hp < big.hp / 10 && s3.drops.every(d => !/_[4-9]$/.test(d.id) && !/:[4-9]$/.test(d.id)), 'Lv40-Art auf Lv3: Werte und Beutestufe passen');
console.log(bad ? 'FEHLER ' + bad : 'Gegnerskalierung OK'); process.exit(bad ? 1 : 0);
