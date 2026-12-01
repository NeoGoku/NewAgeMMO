import assert from 'node:assert/strict';
import { MAP_STYLES } from '../src/geo/map-style';
import { describeBuilding, buildingSeed } from '../src/geo/buildings3d/arch';
import { buildBuilding, newBuf, newShadow, makeRoof } from '../src/geo/buildings3d/geometry';
import { orientedBox, normalizeRings, signedArea, pointInPolygon } from '../src/geo/buildings3d/shape';
import { parseColour } from '../src/geo/buildings3d/colors';
import { placeHedges, placeLamps, placeStreetTrees, placeTrees } from '../src/geo/buildings3d/environment';
import { applyTags, overpassQuery, parseOverpass } from '../src/geo/buildings3d/osm-enrich';
import { AutoQuality, TIERS, detectTier } from '../src/geo/buildings3d/quality';
import { LOOKS, lookFor } from '../src/geo/buildings3d/looks';
import { dayPhaseAt, sunAt } from '../src/geo/buildings3d/sun';
import { localBuildings, makeAnchor, tileOf, toLocal, type TileGeo } from '../src/geo/buildings3d/tiles';
import type { Pt, RawBuilding, RoadLine } from '../src/geo/buildings3d/types';

const rect = (w: number, d: number, x = 0, y = 0): Pt[] => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
const mk = (rings: Pt[][], o: Partial<RawBuilding> = {}): RawBuilding => {
  const n = normalizeRings(rings); const area = Math.abs(signedArea(n.rings[0]));
  return { id: 't', lat: 52.26, lon: 10.52, areaM2: area, rings: n.rings, blank: n.blank, clipped: false, props: {}, ...o };
};
const surfTris = (b: ReturnType<typeof newBuf>, surf: number) => { const out: number[][] = []; for (let i = 0; i < b.pos.length / 9; i++) if (b.mat[i * 12] === surf) out.push(b.pos.slice(i * 9, i * 9 + 9)); return out; };

// Architektur: deterministisch, Tags und Kachelattribute werden berücksichtigt
const house = mk([rect(10, 8)], { props: { h: 9 } }); assert.deepEqual(describeBuilding(house), describeBuilding(house)); assert.equal(buildingSeed(house), buildingSeed({ ...house }));
const brick = describeBuilding(mk([rect(14, 9)], { props: { h: 15 }, tags: { building: 'apartments', 'building:levels': '5', 'roof:shape': 'hipped', 'building:material': 'brick', 'building:colour': '#aa8866' } }));
assert.equal(brick.kind, 'apartments'); assert.equal(brick.floors, 5); assert.equal(brick.roofShape, 'hipped'); assert.equal(brick.material, 1); assert.deepEqual(brick.color.map(c => Math.round(c * 255)), [170, 136, 102]);
assert.ok(brick.roofH > 0 && Math.abs(brick.minH + brick.wallH + brick.roofH - 15) < 0.01, 'Gesamthöhe bleibt erhalten');
const tower = describeBuilding(mk([rect(30, 30)], { props: { h: 90 } })); assert.equal(tower.kind, 'highrise'); assert.equal(tower.roofShape, 'flat'); assert.ok(tower.floors >= 20);
const hall = describeBuilding(mk([rect(80, 30)], { props: { h: 9 } })); assert.ok(['industrial', 'commercial'].includes(hall.kind));
const shed = describeBuilding(mk([rect(4, 4)], { props: { h: 3 } })); assert.ok(['shed', 'garage'].includes(shed.kind));
const clipped = describeBuilding(mk([rect(14, 9)], { props: { h: 12 }, clipped: true })); assert.equal(clipped.roofShape, 'flat', 'an Kachelgrenzen abgeschnittene Gebäude erhalten ein Flachdach');
assert.deepEqual(parseColour('white')?.map(v => Math.round(v * 100)), [95, 94, 90]); assert.equal(parseColour('kein-name'), null); assert.deepEqual(parseColour('#fff'), [1, 1, 1]);

// Dachgeometrie: Fläche entspricht dem Grundriss, Firsthöhe stimmt, keine NaN
for (const shape of ['flat', 'gabled', 'hipped', 'skillion'] as const) {
  const b = mk([rect(12, 8)], { props: { h: 10 } }); const a = { ...describeBuilding(b), roofShape: shape, roofH: shape === 'flat' ? 0 : 3, wallH: shape === 'flat' ? 10 : 7, minH: 0, floors: 2, floorH: shape === 'flat' ? 5 : 3.5 };
  for (const lod of [0, 1, 2] as const) {
    const buf = newBuf(), sh = newShadow(); const top = buildBuilding(buf, sh, b, a, { lod, details: true });
    assert.ok(buf.pos.length > 0 && buf.pos.every(Number.isFinite) && buf.nrm.every(Number.isFinite), `${shape}/${lod} endliche Werte`);
    const roofArea = surfTris(buf, 1).reduce((s, t) => s + Math.abs(signedArea([[t[0], t[1]], [t[3], t[4]], [t[6], t[7]]])), 0);
    assert.ok(Math.abs(roofArea - 96) < 0.5, `${shape}/${lod}: projizierte Dachfläche ${roofArea} ≈ 96`);
    const zmax = Math.max(...buf.pos.filter((_, i) => i % 3 === 2));
    if (lod === 0 && shape !== 'flat') assert.ok(zmax >= 7 + 2.9, `${shape}: Gebäude erreicht Firsthöhe`); assert.ok(top >= (lod === 2 ? 7 : 7) - 0.01);
    assert.ok(buf.pos.filter((_, i) => i % 3 === 0).every(x => x >= -0.01 && x <= 12.01), 'bleibt im Grundriss (x)');
    assert.equal(buf.wall.length / 4, buf.pos.length / 3); assert.equal(buf.col.length / 3, buf.pos.length / 3); assert.ok(sh.pos.length > 0 && sh.h.length === sh.pos.length / 3);
  }
}
// Walm- und Satteldach: Firsthöhe in der Mitte = roofH
for (const shape of ['gabled', 'hipped'] as const) { const box = orientedBox(rect(12, 8)); const f = makeRoof(shape, box, 3); assert.ok(Math.abs(f.z(6, 4) - 3) < 1e-9, shape + ' First'); assert.ok(f.z(0, 0) < 0.01, shape + ' Traufe'); }
// Wohnblock mit Innenhof (Loch): Wände für beide Ringe, Dachfläche = Fläche minus Hof
const court = mk([rect(30, 30), rect(10, 10, 10, 10)], { props: { h: 14 } }); assert.equal(court.rings.length, 2); assert.ok(signedArea(court.rings[0]) > 0 && signedArea(court.rings[1]) < 0);
{ const a = { ...describeBuilding(court), roofShape: 'flat' as const, roofH: 0 }; const buf = newBuf(); buildBuilding(buf, null, court, a, { lod: 1, details: false });
  const area = surfTris(buf, 1).reduce((s, t) => s + Math.abs(signedArea([[t[0], t[1]], [t[3], t[4]], [t[6], t[7]]])), 0); assert.ok(Math.abs(area - 800) < 0.5, 'Hof bleibt offen: ' + area); assert.ok(pointInPolygon(5, 5, court.rings) && !pointInPolygon(15, 15, court.rings)); }

// Tags aus Overpass-Fixture werden über den Schwerpunkt zugeordnet
const anchor = makeAnchor(52.265, 10.5267);
const way = (lat: number, lon: number, tags: Record<string, string>) => ({ type: 'way', tags, geometry: [[0, 0], [0.0001, 0], [0.0001, 0.00007], [0, 0.00007], [0, 0]].map(([dx, dy]) => ({ lat: lat + dy, lon: lon + dx })) });
const ways = parseOverpass({ elements: [way(52.265, 10.5267, { building: 'house', 'building:levels': '2', 'roof:shape': 'gabled', name: 'ignoriert' }), { type: 'node', tags: { building: 'x' } }, way(52.266, 10.527, { highway: 'x' })] }, anchor);
assert.equal(ways.length, 1); assert.equal(ways[0].tags.name, undefined); assert.equal(ways[0].tags['roof:shape'], 'gabled');
const p0 = toLocal(anchor, 10.52675, 52.26503); const target = mk([[[p0[0] - 2, p0[1] - 2], [p0[0] + 2, p0[1] - 2], [p0[0] + 2, p0[1] + 2], [p0[0] - 2, p0[1] + 2]]]);
assert.equal(applyTags([target], ways).length, 1); assert.equal(target.tags?.['building:levels'], '2'); assert.equal(describeBuilding(target).floors, 2);
assert.match(overpassQuery(52.264, 10.52, 52.268, 10.524), /way\["building"\]\(52\.26400,10\.52000,52\.26800,10\.52400\)/);

// Kachelumrechnung
const [tx, ty] = tileOf(52.265, 10.5267); assert.ok(tx > 8000 && ty > 5000);
const geo: TileGeo = { key: '14/1/1', x: tx, y: ty, at: 0, greens: [], roads: [], buildings: [{ rings: [[[10.5267, 52.265], [10.52685, 52.265], [10.52685, 52.26509], [10.5267, 52.26509]]], blank: [[false, true, false, false]], clipped: true, props: { render_height: 12, colour: 'red' } }] };
const lb = localBuildings(geo, anchor); assert.equal(lb.length, 1); assert.ok(lb[0].areaM2 > 80 && lb[0].areaM2 < 140); assert.equal(lb[0].props.h, 12); assert.ok(lb[0].clipped);

// Umgebung: Bäume nur in Grünflächen, nie in Gebäuden; Laternen entlang Straßen
const green = { cls: 'park', rings: [rect(100, 100)], bbox: [0, 0, 100, 100] as [number, number, number, number] };
const trees = placeTrees([green], [0, 0, 100, 100], 1, (x, y) => x > 40 && x < 60 && y > 40 && y < 60);
assert.ok(trees.length > 20 && trees.every(t => t.x >= 0 && t.x < 100 && !(t.x > 40 && t.x < 60 && t.y > 40 && t.y < 60))); assert.deepEqual(trees, placeTrees([green], [0, 0, 100, 100], 1, (x, y) => x > 40 && x < 60 && y > 40 && y < 60));
assert.equal(placeTrees([green], [0, 0, 100, 100], 0, () => false).length, 0);
const road: RoadLine = { cls: 'minor', pts: [[0, 0], [200, 0]], bbox: [0, 0, 200, 0], len: 200 };
const lamps = placeLamps([road], [0, -20, 200, 20], 40, () => false); assert.ok(lamps.length >= 4 && lamps.length <= 6); assert.ok(lamps.every(l => Math.abs(Math.abs(l.y) - 4.4) < 1e-6));
assert.ok(placeStreetTrees([road], [0, -20, 200, 20], 26, () => false).length >= 6); assert.ok(placeHedges([{ ...green, cls: 'garden' }], [0, 0, 100, 100], () => false).length >= 0);

// Qualität: Geräteerkennung und automatische Regelung mit Hysterese
assert.equal(detectTier({ cores: 2, memoryGb: 2 }), 'low'); assert.equal(detectTier({ cores: 8, memoryGb: 8, mobile: true }), 'medium'); assert.equal(detectTier({ cores: 12, memoryGb: 16 }), 'high');
assert.ok(TIERS.low.maxBuildings < TIERS.medium.maxBuildings && TIERS.medium.maxBuildings < TIERS.high.maxBuildings); assert.ok(!TIERS.low.shadows && TIERS.high.shadows);
{ const q = new AutoQuality('high', 'high'); let changed: string | null = null; for (let t = 0; t < 4000 && !changed; t += 50) changed = q.sample(60); assert.equal(changed, 'medium', 'langsam → eine Stufe tiefer');
  let again: string | null = null; for (let t = 0; t < 5000 && !again; t += 50) again = q.sample(60); assert.equal(again, null, 'Abklingzeit nach Wechsel'); let up: string | null = null; for (let t = 0; t < 40000 && !up; t += 16) up = q.sample(10); assert.equal(up, 'high', 'schnell → wieder hoch bis Gerätestufe');
  const low = new AutoQuality('low', 'low'); for (let t = 0; t < 8000; t += 50) assert.equal(low.sample(80), null, 'niedrigste Stufe bleibt'); assert.equal(new AutoQuality('high', 'high').sample(900), null, 'Pausen zählen nicht'); }

// Sonne und Tag-Nacht-Zyklus des Spiels
const noon = sunAt(0.5), midnight = sunAt(0), dawn = sunAt(0.25);
assert.ok(noon.elevation > 0.9 && noon.night < 0.01 && noon.dir[2] > 0.8); assert.ok(midnight.elevation < 0 && midnight.night > 0.95 && midnight.strength === 0); assert.ok(dawn.dir[0] > 0.9, 'Sonne geht im Osten auf'); assert.ok(sunAt(0.75).dir[0] < -0.9, 'und im Westen unter');
assert.ok(Math.abs(Math.hypot(...noon.dir) - 1) < 1e-9); assert.ok(dayPhaseAt(0) === 0 && Math.abs(dayPhaseAt(12 * 60e3) - 0.5) < 1e-9 && dayPhaseAt(-1) < 1);

// Kartenstile: jeder Stil hat eine eigene Darstellung, Standard bleibt Basiswert
for (const s of MAP_STYLES) { const l = LOOKS[s.id]; assert.ok(l, s.id); assert.equal(l.remap.length, 6); assert.ok(l.remap.every(m => m >= 0 && m <= 5)); }
assert.equal(lookFor(null), lookFor(undefined)); assert.equal(new Set(MAP_STYLES.map(s => JSON.stringify(LOOKS[s.id]))).size, MAP_STYLES.length);
assert.equal(lookFor('neon-district').forceLit, 1); assert.ok(lookFor('pixel-adventure').poster > 0);
console.log('✓ 3D-Gebäude: Architektur, Dächer, Umgebung, OSM-Tags, Qualität, Sonne, Stile');

// Fassaden: Palettenvarianz, Baujahr-Logik, Kartenstil beeinflusst Gebäudematerial nicht
{
  const { varyColour, PALETTES } = await import('../src/geo/buildings3d/colors');
  const { buildYear } = await import('../src/geo/buildings3d/arch');
  assert.ok(PALETTES.plaster.length >= 12 && PALETTES.brick.length >= 8, 'vielfältige Fassadenfarben');
  const seen = new Set<string>(); for (let i = 0; i < 40; i++) { const c = describeBuilding(mk([rect(12 + i, 9)], { props: { h: 12 }, lon: 10.5 + i * 1e-4 })).color; seen.add(c.map(v => v.toFixed(2)).join()); assert.ok(c.every(v => v >= 0 && v <= 1)); }
  assert.ok(seen.size > 20, 'Straßenzug wirkt nicht uniform');
  assert.equal(buildYear({ start_date: '1898-05' }), 1898); assert.equal(buildYear(undefined), undefined);
  assert.ok(varyColour([0.5, 0.5, 0.5], () => 0.5).every(v => Math.abs(v - 0.5) < 1e-9));
  const modern = describeBuilding(mk([rect(30, 20)], { props: { h: 30 }, tags: { building: 'commercial', start_date: '2012' } })); assert.ok([2, 3].includes(modern.material));
}
