import assert from 'node:assert/strict';
import { GEO, VEHICLES, geoTravelSpeed, haversine, roamPos, roamRadius } from '@nam/shared';
import { GEO_REGIONAL_NPCS, ITEMS, MOUNTS, NPCS, validateData } from '@nam/game-data';
import { geoObjects } from '../src/geo-world';

assert.deepEqual(validateData(), []);
// Streifbewegung: Radius 30–80 m, deterministisch, bleibt innerhalb des Radius und bewegt sich tatsächlich
const lat = 52.265, lon = 10.5267; let travelled = 0, last = roamPos('m:test', lat, lon, 60, 0);
for (let t = 0; t <= 600_000; t += 5_000) {
  const at = roamPos('m:test', lat, lon, 60, t);
  assert.ok(haversine(lat, lon, at.lat, at.lon) <= 60 + 0.5, 'bleibt im Laufradius');
  travelled += haversine(last.lat, last.lon, at.lat, at.lon); last = at;
}
assert.ok(travelled > 150, 'Monster bewegt sich merklich');
assert.deepEqual(roamPos('m:x', lat, lon, 50, 123456), roamPos('m:x', lat, lon, 50, 123456));
for (const id of ['a', 'b', 'c', 'm:1:2:3']) assert.ok(roamRadius(id) >= GEO.roamMinM && roamRadius(id) <= GEO.roamMaxM);
// Serverobjekte: normale Monster tragen Heimatpunkt und streifen um ihn
const t0 = Math.floor(Date.now() / GEO.spawnBucketMs) * GEO.spawnBucketMs + 1000; // innerhalb eines Spawn-Zeitfensters, damit IDs gleich bleiben
 const a = geoObjects(lat, lon, 900, t0).filter(o => o.k === 'mob' && o.extra?.roam);
assert.ok(a.length > 0, 'streifende Monster vorhanden');
const b = new Map(geoObjects(lat, lon, 900, t0 + 90_000).map(o => [o.id, o]));
let moved = 0; for (const o of a) { const n = b.get(o.id); if (n && haversine(o.lat, o.lon, n.lat, n.lon) > 3) moved++; assert.ok(haversine(o.extra.roam.lat, o.extra.roam.lon, o.lat, o.lon) <= o.extra.roam.r + 0.5); }
assert.ok(moved > 0, 'Positionen ändern sich über die Zeit');
// Fahrzeuge: jedes Reit-/Fahrzeug hat Kategorie und Reisegeschwindigkeit; Händler sind vorhanden
const services = { bike: 'bikes', moto: 'motos', car: 'cars', creature: 'creatures', hover: 'hover' } as const;
for (const m of MOUNTS) { assert.ok(m.use?.vehicle, m.id + ' Kategorie'); assert.ok(VEHICLES[m.id], m.id + ' Geschwindigkeit'); assert.equal(geoTravelSpeed(VEHICLES[m.id].mode, m.id), VEHICLES[m.id].mps); assert.ok(Object.values(NPCS).some(n => n.services.includes(services[m.use!.vehicle!])), m.id + ' Händler'); }
for (const id of Object.keys(VEHICLES)) assert.equal(ITEMS[id]?.type, 'mount', id);
for (const id of ['radler', 'biker', 'autohaus', 'stallmeister']) { assert.ok(NPCS[id]); assert.ok(GEO_REGIONAL_NPCS.includes(id)); }
assert.ok(geoTravelSpeed('car', 'veh_car_sport') > geoTravelSpeed('car'), 'gekauftes Auto ist schneller als das Leihfahrzeug');
console.log('roaming-vehicles ok');
