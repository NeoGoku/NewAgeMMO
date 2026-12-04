import { RUNS } from '@nam/game-data';
import { EXPLORE_KINDS, EXPLORE_NAMES } from './exploration';
import { territoryObjects } from './guild-territories';
import { ASPECTS, BAL, GEO, skyAt, scaledMobLevel, cellId, hash32, haversine, rad, rng, roamPos, roamRadius, type GeoObj } from '@nam/shared';
import { GEO_ANCHORS, GEO_REGIONAL_NPCS, LOCS, MOBS, NODES, NPCS, placeNear, type MobDef } from '@nam/game-data';
import { G, now } from './state';
import { osmObjects } from './geo-osm';
import { propertyMarker, propertyObjects } from './geo-property-regions';
import { npcsNear, pickMob, populateCell, tileFeaturesNear } from './geo-spawn';
import { regionAt, T, terrainAt } from './geo-terrain';
import { worldEventObjects } from './world-events';
import { wanderers } from './geo-wanderers';
const WANDERER_VIEW_M = 700;

export const anchorList = Object.entries(GEO_ANCHORS);
const nearestAnchor = (lat: number, lon: number) => {
  let best = anchorList[0];
  let distance = Infinity;
  for (const entry of anchorList) {
    const d = haversine(lat, lon, entry[1][0], entry[1][1]);
    if (d < distance) { best = entry; distance = d; }
  }
  return { id: best[0], distance, radius: best[1][2] };
};

const npcObject = (id: string, lat: number, lon: number, marker: string): GeoObj => {
  const npc = NPCS[id];
  return { id: marker, k: 'npc', def: id, lat, lon, name: `${npc.name} · ${npc.title}`, r: 40, extra: { loc: npc.loc, services: npc.services } };
};
const mobObject = (mob: MobDef, lat: number, lon: number, id: string): GeoObj => ({
  id, k: 'mob', def: mob.id, lat, lon, name: mob.name, lvl: mob.lvl, fam: mob.fam, role: mob.role,
});
const STATIC: GeoObj[] = Object.values(NPCS).map(npc => {
  const [lat, lon] = placeNear(npc.loc, 'npc:' + npc.id);
  return npcObject(npc.id, lat, lon, 'x:npc:' + npc.id);
});
for (const npc of Object.values(NPCS).filter(npc => npc.services.includes('teleport'))) {
  const [lat, lon] = GEO_ANCHORS[npc.loc];
  STATIC.push({ id: 'x:tp:' + npc.loc, k: 'teleporter', def: npc.loc, lat, lon, name: 'Teleportportal · ' + LOCS[npc.loc].name });
}
for (const loc of Object.values(LOCS)) {
  for (const h of loc.hotspots) if (h.kind === 'station') {
    const [lat, lon] = placeNear(loc.id, 'st:' + h.id);
    STATIC.push({ id: 'x:st:' + h.id, k: 'station', def: h.prof!, lat, lon, name: h.label, r: 40, extra: { loc: loc.id } });
  }
  for (const spawn of loc.spawns) if (MOBS[spawn.mob].role === 'boss') {
    const [lat, lon] = placeNear(loc.id, 'boss:' + spawn.mob);
    STATIC.push(mobObject(MOBS[spawn.mob], lat, lon, 'x:boss:' + spawn.mob));
  }
  if (RUNS[loc.id] || loc.kind === 'boss' || loc.theme === 'dungeon') {
    const [lat, lon] = placeNear(loc.id, 'dungeon:' + loc.id);
    STATIC.push({ id: 'x:d:' + loc.id, k: 'dungeon', def: loc.id, lat, lon, name: 'Dungeoneingang: ' + loc.name, r: 60 });
  }
}

const wrap = (n: number, size: number) => ((n % size) + size) % size;
const longitudeColumns = (row: number) => Math.round(360 * Math.cos(rad((row + .5) * GEO.cellDeg)) / GEO.cellDeg);
type Cell = { row: number; column: number; width: number };
function* nearbyCells(lat: number, lon: number, radius: number): Generator<Cell> {
  const row = Math.floor(lat / GEO.cellDeg);
  const rows = Math.ceil(radius / 110000 / GEO.cellDeg) + 1;
  const minRow = Math.floor(-85 / GEO.cellDeg);
  const maxRow = Math.ceil(85 / GEO.cellDeg) - 1;
  for (let y = Math.max(minRow, row - rows); y <= Math.min(maxRow, row + rows); y++) {
    const count = longitudeColumns(y);
    const width = 360 / count;
    const col = Math.floor((lon + 180) / width);
    const cols = Math.ceil(radius / (110000 * Math.cos(rad((y + .5) * GEO.cellDeg))) / width) + 1;
    for (let x = col - cols; x <= col + cols; x++) yield { row: y, column: wrap(x, count), width };
  }
}
const cellPoint = (c: Cell, uy: number, ux: number) => [(c.row + uy) * GEO.cellDeg, (c.column + ux) * c.width - 180] as const;
const nearAnchor = (lat: number, lon: number) => anchorList.some(([, a]) => haversine(lat, lon, a[0], a[1]) <= a[2] + 300);
function fallbackNpc(cell: Cell) {
  if (wrap(cell.row, 3) !== 0 || cell.column % 3 !== 0) return;
  const id = cellId(cell.row, cell.column);
  const [lat, lon] = cellPoint(cell, .32, .68);
  if (nearAnchor(lat, lon) || terrainAt(lat, lon) !== undefined) return;
  return npcObject(GEO_REGIONAL_NPCS[hash32('npc:' + id) % GEO_REGIONAL_NPCS.length], lat, lon, 'r:npc:' + id);
}

export function regionalNpcNearby(id: string, lat: number, lon: number, radius: number) {
  if (!GEO_REGIONAL_NPCS.includes(id)) return false;
  if (npcsNear(lat, lon, radius).some(npc => npc.def === id)) return true;
  for (const cell of nearbyCells(lat, lon, radius)) {
    const npc = fallbackNpc(cell);
    if (npc?.def === id && haversine(lat, lon, npc.lat, npc.lon) <= radius) return true;
  }
  return false;
}
/** Selbst geschriebene Zonen (Städte) behalten ihre Levelvorgabe */
function authoredLevel(lat: number, lon: number) {
  const anchor = nearestAnchor(lat, lon);
  return anchor.distance <= anchor.radius + 1800 ? LOCS[anchor.id].lvl[0] : undefined;
}

// Keep the established procedural world usable while terrain is unavailable. Never fill a known water tile.
function offlineCell(cell: Cell, id: string, seed: number, level: number, bucket: number, keep: (object: GeoObj) => void) {
  const roll = rng(hash32(id + ':' + bucket));
  for (let slot = 0; slot < 4; slot++) {
    const y = .25 + Math.floor(slot / 2) * .5 + (roll() - .5) * .09;
    const x = .25 + (slot % 2) * .5 + (roll() - .5) * .09;
    const [lat, lon] = cellPoint(cell, y, x);
    const mob = pickMob('normal', Math.max(1, level + Math.floor(roll() * 3) - 1), seed + slot);
    if (terrainAt(lat, lon) === undefined) keep(mobObject(mob, lat, lon, `m:${id}:${slot}:${bucket}`));
  }
  if (seed % 4 === 0) {
    const kinds = ['ore', 'herb', 'wood'];
    const def = 'n_' + kinds[hash32('node:' + id) % kinds.length] + '_' + Math.min(9, Math.floor(level / 10));
    const [lat, lon] = cellPoint(cell, .24, .22);
    if (terrainAt(lat, lon) === undefined) keep({ id: `n:${id}:${bucket}`, k: 'node', def, lat, lon, name: NODES[def].name });
  }
  if (seed % 13 === 0) {
    const [lat, lon] = cellPoint(cell, .73, .74);
    if (terrainAt(lat, lon) === undefined) keep(mobObject(pickMob('elite', level + 4, seed), lat, lon, `e:${id}:${bucket}`));
  }
}

/** Dichte Füll-Gegner: feste ≈ 78-m-Raster, aus denen bei Bedarf immer mindestens GEO.minNearbyNormals normale Gegner im Umkreis von 150 m entstehen. */
const FILL = .0007;
const fillLon = (row: number) => FILL / Math.max(.05, Math.cos(rad(row * FILL)));
const NEAR_M = 150, MIN_NEAR = 5, RURAL_NODE_M = 220;
function fillerCandidates(lat: number, lon: number, reach = NEAR_M): { id: string; lat: number; lon: number }[] {
  const out: { id: string; lat: number; lon: number }[] = [];
  const r0 = Math.floor((lat - reach / 111000) / FILL), r1 = Math.floor((lat + reach / 111000) / FILL);
  for (let row = r0; row <= r1; row++) {
    const step = fillLon(row), c0 = Math.floor((lon - reach / (111000 * Math.cos(rad(lat)))) / step), c1 = Math.floor((lon + reach / (111000 * Math.cos(rad(lat)))) / step);
    for (let col = c0; col <= c1; col++) {
      const id = `f:${row}:${col}`, h = hash32(id);
      out.push({ id, lat: (row + .15 + .7 * ((h % 997) / 997)) * FILL, lon: (col + .15 + .7 * (((h >>> 10) % 991) / 991)) * step });
    }
  }
  return out.sort((a, b) => haversine(lat, lon, a.lat, a.lon) - haversine(lat, lon, b.lat, b.lon));
}

export function geoObjects(lat: number, lon: number, radius = GEO.viewM, t = now(), level?: number, cooldowns?: Record<string, number>, extra: readonly GeoObj[] = []): GeoObj[] {
  const out: GeoObj[] = [];
  const normals: GeoObj[] = [];
  const keep = (object: GeoObj, distance = radius) => {
    if ((G.geoTaken.get(object.id) || 0) > t || (cooldowns?.[object.id] ?? 0) > t) return;
    // Normale und Elite-Monster streifen deterministisch um ihren Heimatpunkt (Bosse und Ereignisgegner bleiben stehen).
    if (object.k === 'mob' && object.role !== 'boss' && !object.extra?.regionalEvent && !object.extra?.roam && !object.id.startsWith('f:')) {
      const r = roamRadius(object.id), at = roamPos(object.id, object.lat, object.lon, r, t);
      object = { ...object, lat: at.lat, lon: at.lon, extra: { ...object.extra, roam: { lat: object.lat, lon: object.lon, r } } };
    }
    if (level !== undefined && object.k === 'mob' && object.role !== 'boss' && !object.extra?.fixedLvl) {
      const h = hash32('mt:' + object.id);
      const role = object.role === 'normal' && !object.id.startsWith('f:') && h % 5 === 0 ? 'weak' : object.role;
      object = { ...object, role, lvl: scaledMobLevel(level, role ?? 'normal', !!object.extra?.rare, (h % 1000) / 1000, (hash32('ml:' + object.id) % 1000) / 1000) };
    }
    if (object.extra?.regionalEvent) {
      const active = G.dungeons.get('challenge:' + object.id + ':' + object.extra.endsAt)?.challenge;
      if (active?.level !== undefined) object = { ...object, lvl: active.level };
    }
    if (haversine(lat, lon, object.lat, object.lon) > distance) return;
    if (object.role === 'boss') object = { ...object, extra: { ...object.extra, endsAt: (Math.floor(t / 36e5) + 1) * 36e5 } };
    ((object.role === 'normal' || object.role === 'weak') ? normals : out).push(object);
  };
  const byDistance = (a: GeoObj, b: GeoObj) => haversine(lat, lon, a.lat, a.lon) - haversine(lat, lon, b.lat, b.lon);
  const bucket = Math.floor(t / GEO.spawnBucketMs);
  for (const o of STATIC) keep(o);
  for (const o of extra) keep(o);
  for (const territory of territoryObjects()) keep(territory);
  const sky = skyAt(lat, lon, t);
  for (const event of worldEventObjects(lat, lon, radius, t, level)) keep(event);
  for (const cell of nearbyCells(lat, lon, radius)) {
    const id = cellId(cell.row, cell.column);
    const seed = hash32(id);
    const [clat, clon] = cellPoint(cell, .5, .5);
    if (haversine(lat, lon, clat, clon) > radius + 210) continue;
    populateCell(cell, (uy, ux) => cellPoint(cell, uy, ux), { authoredLevel, keep: object => keep(object) });
    if (terrainAt(clat, clon) === undefined) offlineCell(cell, id, seed, authoredLevel(clat, clon) ?? 1 + seed % 4, bucket, keep);
    const offlineNpc = fallbackNpc(cell);
    if (offlineNpc) keep(offlineNpc);
    if (sky.night && seed % 3 === 0) {
      const [nightLat, nightLon] = cellPoint(cell, .62, .38);
      const terrain = terrainAt(nightLat, nightLon);
      if (terrain !== T.water && terrain !== T.industrial) {
        const fam = terrain === T.forest || terrain === T.wetland || terrain === undefined ? (seed % 2 ? 'magic' : 'beast') : 'demon';
        const level = authoredLevel(nightLat, nightLon) ?? regionAt(nightLat, nightLon)?.lvl[0] ?? 1 + seed % 4;
        const night = pickMob('normal', Math.max(1, level), seed + 11, fam);
        keep({ ...mobObject(night, nightLat, nightLon, `nm:${id}:${Math.floor(t / BAL.dayLengthMs)}`), name: 'Nachtwesen · ' + night.name, extra: { ttl: 8 * 60e3, night: true } });
      }
    }
    const minute = Math.floor(t / 60000);
    const stormOffset = minute + seed % 60;
    const stormMinute = stormOffset % 60;
    if (wrap(cell.row, 4) === 0 && cell.column % 4 === 0 && stormMinute < 20) {
      const [eventLat, eventLon] = cellPoint(cell, .44, .58);
      const terrain = terrainAt(eventLat, eventLon);
      if (terrain !== T.water) {
        const invader = pickMob('elite', (authoredLevel(eventLat, eventLon) ?? regionAt(eventLat, eventLon)?.lvl[0] ?? 1) + 2, hash32('storm:' + id));
        keep({ ...mobObject(invader, eventLat, eventLon, `storm:${id}:${Math.floor(stormOffset / 60)}`),
          name: 'Äthersturm · ' + invader.name, extra: { regionalEvent: 'aetherstorm', endsAt: (minute + 20 - stormMinute) * 60000 } });
      }
    }
    const raidMinute = (minute + seed % 60 + 17) % 60;
    if (wrap(cell.row, 4) === 2 && cell.column % 4 === 2 && raidMinute < 30) {
      const [raidLat, raidLon] = cellPoint(cell, .36, .62);
      if (terrainAt(raidLat, raidLon) !== T.water) {
        const chief = pickMob('elite', (authoredLevel(raidLat, raidLon) ?? regionAt(raidLat, raidLon)?.lvl[0] ?? 1) + 4, hash32('raid:' + id));
        keep({ ...mobObject(chief, raidLat, raidLon, `raid:${id}:${Math.floor((minute + seed % 60 + 17) / 60)}`),
          name: 'Plünderlager · ' + chief.name, extra: { regionalEvent: 'raid', endsAt: (minute + 30 - raidMinute) * 60000 } });
      }
    }
    const riftOffset = minute + seed % 120;
    const riftMinute = riftOffset % 120;
    if (wrap(cell.row, 5) === 1 && wrap(cell.column, 5) === 3 && riftMinute < 15) {
      const [riftLat, riftLon] = cellPoint(cell, .61, .47);
      if (terrainAt(riftLat, riftLon) !== T.water) {
        const window = Math.floor(riftOffset / 120);
        const guardian = pickMob('elite', 1, hash32('rift:' + id));
        keep({ ...mobObject(guardian, riftLat, riftLon, `rift:${id}:${window}`),
          name: 'Resonanzriss · ' + guardian.name,
          extra: { regionalEvent: 'rift', rare: true, endsAt: (minute + 15 - riftMinute) * 60000 } });
      }
    }
    if (seed % 71 === 0) {
      const [cacheLat, cacheLon] = cellPoint(cell, .24, .81);
      if (terrainAt(cacheLat, cacheLon) !== T.water) {
        keep({ id: 'hidden:' + id, k: 'poi', def: 'treasure', lat: cacheLat, lon: cacheLon,
          name: 'Verborgene Werkstoffkiste', extra: { kind: 'workshopCache' } }, Math.min(radius, 120));
      }
    }
    if (seed % 37 === 0) {
      const [plat, plon] = cellPoint(cell, .71, .26);
      if (terrainAt(plat, plon) !== 1) { const kind = EXPLORE_KINDS[(seed >>> 3) % EXPLORE_KINDS.length]; keep({ id: 'p:' + id, k: 'poi', def: 'treasure', lat: plat, lon: plon, name: EXPLORE_NAMES[kind], extra: { kind } }); }
    }
  }
  for (const npc of npcsNear(lat, lon, radius)) keep(npc);
  for (const feature of tileFeaturesNear(lat, lon, radius)) keep(feature);
  for (const [id, a] of anchorList) {
    keep({ id: 'c:' + id, k: 'city', def: id, lat: a[0], lon: a[1], name: LOCS[id].name, r: a[2], extra: { kind: LOCS[id].kind } }, radius + a[2]);
  }
  const properties = new Map(propertyObjects(lat, lon, radius).map(item => [item.id, item]));
  for (const house of G.houses.values()) {
    const owned = house.propertyId && !house.rentalInterior && G.chars.get(house.ownerId)?.geoProperty;
    if (owned && owned.id === house.propertyId) {
      properties.set(owned.id, propertyMarker(owned.building));
    }
    const position = house.geo;
    if (position) keep({ id: 'h:' + house.id, k: 'house', def: house.kind, ...position, name: `${house.kind === 'guild' ? 'Gildenhaus' : 'Haus'} ${house.ownerName}` });
  }
  for (const property of properties.values()) keep(property);
  for (const poi of osmObjects(lat, lon, radius)) keep(poi);
  if (level !== undefined) {
    const nearCount = () => normals.filter(o => o.role === 'normal' && !o.extra?.tutorial && haversine(lat, lon, o.lat, o.lon) <= NEAR_M).length;
    for (const f of fillerCandidates(lat, lon)) {
      if (nearCount() >= MIN_NEAR) break;
      if (terrainAt(f.lat, f.lon) === T.water) continue;
      keep(mobObject(pickMob('normal', level, hash32(f.id), ASPECTS[sky.aspect].fam), f.lat, f.lon, f.id), Math.min(radius, NEAR_M));
    }
    // Ländliche Gebiete: mindestens zwei Ressourcenpunkte im Umkreis von 220 m, passend zum Gelände.
    const nodeCount = () => out.filter(o => o.k === 'node' && haversine(lat, lon, o.lat, o.lon) <= RURAL_NODE_M).length;
    let added = 0;
    for (const f of fillerCandidates(lat, lon, RURAL_NODE_M)) {
      if (nodeCount() >= 2 || added >= 2) break;
      const terrain = terrainAt(f.lat, f.lon);
      if (terrain === T.water || hash32('fn:' + f.id) % 3 !== 0) continue;
      const kind = terrain === T.forest ? 'wood' : terrain === T.rock ? 'ore' : terrain === T.wetland ? 'herb' : terrain === T.industrial || terrain === T.commercial ? 'scrap' : 'herb';
      const def = `n_${kind}_${Math.min(9, Math.floor((authoredLevel(f.lat, f.lon) ?? level) / 10))}`;
      if (!NODES[def]) continue;
      keep({ id: `fn:${f.id}`, k: 'node', def, lat: f.lat, lon: f.lon, name: NODES[def].name, extra: { ttl: 15 * 60e3, filler: true } }, Math.min(radius, RURAL_NODE_M));
      added++;
    }
  }
  out.push(...normals.sort(byDistance).slice(0, GEO.maxNormalMobsVisible));
  out.push(...wanderers(lat, lon, Math.min(radius, WANDERER_VIEW_M), t, out.concat(normals)));
  return out.sort(byDistance);
}
