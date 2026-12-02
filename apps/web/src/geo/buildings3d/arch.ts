import { parseColour, pick, PALETTES, ROOF_PALETTES, hash32, rng, varyColour } from './colors';
import { orientedBox } from './shape';
import type { Arch, Kind, OsmTags, RawBuilding, RoofMat, RoofShape } from './types';

const num = (v: string | undefined) => { if (!v) return undefined; const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) ? n : undefined; };
const KIND_TAGS: Record<string, Kind> = {
  house: 'house', detached: 'house', semidetached_house: 'house', terrace: 'house', bungalow: 'house', farm: 'house', residential: 'apartments', apartments: 'apartments', dormitory: 'apartments',
  commercial: 'commercial', retail: 'commercial', office: 'commercial', supermarket: 'commercial', hotel: 'commercial', school: 'commercial', university: 'commercial', hospital: 'commercial', civic: 'commercial', public: 'commercial', kindergarten: 'commercial',
  industrial: 'industrial', warehouse: 'industrial', factory: 'industrial', manufacture: 'industrial', church: 'church', cathedral: 'church', chapel: 'church', garage: 'garage', garages: 'garage', carport: 'garage', parking: 'garage',
  shed: 'shed', hut: 'shed', cabin: 'shed', greenhouse: 'shed', roof: 'shed',
};
const ROOF_TAGS: Record<string, RoofShape> = { flat: 'flat', gabled: 'gabled', gambrel: 'gabled', hipped: 'hipped', 'half-hipped': 'hipped', pyramidal: 'hipped', mansard: 'hipped', skillion: 'skillion', 'lean_to': 'skillion', round: 'flat', dome: 'flat' };
const MATERIAL_TAGS: Record<string, number> = { plaster: 0, stucco: 0, render: 0, stone: 0, sandstone: 0, brick: 1, bricks: 1, concrete: 2, cement_block: 2, glass: 3, wood: 4, timber_framing: 4, metal: 5, steel: 5, aluminium: 5, tin: 5 };

/** Deterministische Seed aus der Position (stabil auch bei Kachelstücken). */
export const buildingSeed = (b: Pick<RawBuilding, 'lat' | 'lon' | 'areaM2'>) => hash32(`${Math.round(b.lon * 1e5)}:${Math.round(b.lat * 1e5)}:${Math.round(b.areaM2 / 4)}`);

function chooseKind(b: RawBuilding, h: number, aspect: number, r: () => number): Kind {
  const t = b.tags?.building; if (t && KIND_TAGS[t]) return KIND_TAGS[t];
  const a = b.areaM2;
  if (h >= 45) return 'highrise';
  if (a < 28) return 'shed';
  if (a < 50 && h <= 4.5) return 'garage';
  if (a >= 1200 && h <= 16) return aspect >= 1.7 ? 'industrial' : 'commercial';
  if (a <= 230 && h <= 11.5) return 'house';
  if (a >= 300 && h <= 15 && r() < 0.3) return 'commercial';
  return 'apartments';
}
/** Baujahr aus OSM `start_date` (Jahreszahl), sonst undefined. */
export const buildYear = (tags: OsmTags | undefined) => { const m = /(\d{4})/.exec(tags?.start_date ?? ''); return m ? parseInt(m[1], 10) : undefined; };
function chooseMaterial(kind: Kind, tags: OsmTags | undefined, r: () => number, lat = 50): number {
  const t = tags?.['building:material'] ?? tags?.['building:facade:material']; if (t && MATERIAL_TAGS[t] !== undefined) return MATERIAL_TAGS[t];
  let x = r(); const year = buildYear(tags);
  // Regionale Bauweise: im Norden (Küste, Tiefland) überwiegt Klinker, im Süden Putz
  if (kind === 'house' || kind === 'apartments') { if (lat > 52 && x < .25) return 1; if (lat < 49.5 && x > .8) x = .1; }
  if (year !== undefined && kind !== 'industrial' && kind !== 'church') {
    if (year < 1920) return kind === 'house' ? (x < 0.45 ? 1 : 0) : (x < 0.6 ? 0 : 1); // Gründerzeit: Putz/Klinker
    if (year >= 1950 && year < 1990 && kind !== 'house') return x < 0.5 ? 2 : 0; // Nachkriegsmoderne
    if (year >= 2000 && (kind === 'commercial' || kind === 'highrise')) return x < 0.7 ? 3 : 2;
  }
  switch (kind) {
    case 'house': return x < 0.5 ? 0 : x < 0.9 ? 1 : 4;
    case 'apartments': return x < 0.45 ? 0 : x < 0.75 ? 1 : 2;
    case 'commercial': return x < 0.35 ? 3 : x < 0.7 ? 2 : 0;
    case 'industrial': return x < 0.6 ? 5 : x < 0.9 ? 2 : 1;
    case 'highrise': return x < 0.65 ? 3 : 2;
    case 'church': return x < 0.55 ? 1 : 0;
    case 'shed': return x < 0.5 ? 4 : 5;
    case 'garage': return x < 0.6 ? 2 : 0;
  }
}

/** Leitet aus Grundriss, Kachelattributen (Höhe, Farbe) und optionalen OSM-Tags eine plausible Architektur ab. */
export function describeBuilding(b: RawBuilding): Arch {
  const seed = buildingSeed(b), r = rng(seed ^ 0x9e3779b9), tags = b.tags;
  const box = orientedBox(b.rings[0]); const narrow = box.hw * 2, aspect = box.hl / Math.max(box.hw, 0.5);
  const tagH = num(tags?.height) ?? num(tags?.['building:height']);
  const levels = num(tags?.['building:levels']);
  let total = tagH ?? b.props.h ?? (levels ? levels * 3 + 1.5 : 8); total = Math.min(Math.max(total, 2.5), 330);
  const minH = Math.max(0, num(tags?.min_height) ?? b.props.minH ?? 0);
  const kind = chooseKind(b, total, aspect, r);
  const floorH = kind === 'industrial' ? 4.6 : kind === 'commercial' ? 3.7 : kind === 'highrise' ? 3.5 : kind === 'garage' || kind === 'shed' ? 2.6 : kind === 'church' ? 5 : 3;
  // Dachform
  let shape: RoofShape | undefined = ROOF_TAGS[tags?.['roof:shape'] ?? ''];
  if (!shape) {
    const x = r();
    shape = b.clipped || b.rings[0].length > 60 ? 'flat'
      : kind === 'house' ? (x < 0.6 ? 'gabled' : x < 0.92 ? 'hipped' : 'flat')
      : kind === 'apartments' ? (total > 21 ? 'flat' : x < 0.5 ? 'flat' : x < 0.82 ? 'gabled' : 'hipped')
      : kind === 'church' ? 'hipped' : kind === 'industrial' ? (x < 0.4 ? 'gabled' : 'flat')
      : kind === 'shed' || kind === 'garage' ? (x < 0.4 ? 'skillion' : x < 0.7 ? 'gabled' : 'flat') : 'flat';
  }
  if (aspect < 1.02 && shape === 'gabled') shape = 'hipped';
  if (narrow < 3.5 || (b.clipped && shape !== 'flat')) shape = 'flat';
  let roofH = 0;
  if (shape !== 'flat') {
    const pitch = kind === 'industrial' ? 0.27 : shape === 'skillion' ? 0.22 : kind === 'church' ? 1.25 : 0.7; // tan der Dachneigung
    roofH = num(tags?.['roof:height']) ?? Math.min(kind === 'church' ? 14 : 6.5, (shape === 'skillion' ? narrow : narrow / 2) * pitch);
    if (roofH > total - 2.4 || roofH < 0.6) { shape = 'flat'; roofH = 0; }
  }
  const wallH = Math.max(2, total - roofH - minH);
  const floors = Math.max(1, Math.round(levels ?? wallH / floorH));
  const material = chooseMaterial(kind, tags, r, b.lat);
  const tagCol = parseColour(tags?.['building:colour']) ?? parseColour(b.props.colour);
  const base = pick(PALETTES[['plaster', 'brick', 'concrete', 'glass', 'wood', 'metal'][material]], seed >>> 5);
  const facadeCol = parseColour(tags?.['building:facade:colour']);
  const color = (tagCol ?? facadeCol ?? varyColour(base, r)) as [number, number, number];
  let roofMat: RoofMat = shape === 'flat' ? 3 : kind === 'industrial' || kind === 'shed' ? 2 : r() < 0.7 ? 0 : 1;
  if (tags?.['roof:material'] === 'metal' || tags?.['roof:material'] === 'roof_tiles') roofMat = tags['roof:material'] === 'metal' ? 2 : 0;
  const rc = parseColour(tags?.['roof:colour']);
  const roofColor = (rc ?? varyColour(pick(ROOF_PALETTES[roofMat === 0 ? 'tile' : roofMat === 1 ? 'slate' : roofMat === 2 ? 'metal' : 'flat'], seed >>> 9), r, 0.05)) as [number, number, number];
  const bayW = kind === 'industrial' ? 6 : kind === 'highrise' ? 2.7 : kind === 'commercial' ? 3.6 : kind === 'church' ? 4.2 : kind === 'apartments' ? 3.2 : 3;
  const winStyle = material === 3 ? 2 : kind === 'industrial' ? 3 : kind === 'commercial' ? (r() < 0.5 ? 2 : 0) : kind === 'apartments' ? (r() < 0.45 ? 1 : 0) : kind === 'church' ? 4 : 0;
  const flat = shape === 'flat';
  return {
    kind, floors, floorH: wallH / floors, wallH, minH, roofShape: shape, roofH, roofMat, material, color, roofColor, seed, bayW, winStyle,
    shopFront: (kind === 'commercial' || (kind === 'apartments' && floors <= 6 && r() < 0.2)) && material !== 3,
    balconies: kind === 'apartments' && floors >= 3 && r() < 0.65,
    chimney: (kind === 'house' || kind === 'church') && !flat && r() < 0.6,
    rooftop: !flat ? 'none' : kind === 'highrise' ? (r() < 0.6 ? 'antenna' : 'stair') : kind === 'commercial' || kind === 'industrial' ? (r() < 0.8 ? 'hvac' : 'stair') : kind === 'apartments' ? (r() < 0.4 ? 'hvac' : r() < 0.6 ? 'tank' : 'stair') : 'none',
    door: kind !== 'garage' && kind !== 'shed' || r() < 0.5,
  };
}
