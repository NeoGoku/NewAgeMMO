import Pbf from 'pbf';
import { VectorTile } from '@mapbox/vector-tile';
import { bboxOf, centroidOf, signedArea, normalizeRings } from './shape';
import type { GreenPoly, Pt, RawBuilding, RoadLine } from './types';

/** Gebäude-, Vegetations- und Straßendaten aus den öffentlichen OpenFreeMap-Vektorkacheln (OSM/ODbL, Zoom 14), clientseitig gecacht. */
export const Z = 14;
const TILEJSON = 'https://tiles.openfreemap.org/planet';
const MAX_TILES = 16, TIMEOUT_MS = 15_000, RETRY_MS = 60_000;
export interface RawFeature { rings: Pt[][]; blank: boolean[][]; clipped: boolean; props: Record<string, any> }
export interface TileGeo { key: string; x: number; y: number; buildings: RawFeature[]; greens: { cls: string; rings: Pt[][] }[]; roads: { cls: string; pts: Pt[] }[]; at: number; failed?: boolean }

/** AbortSignal.timeout ist erst ab iOS Safari 16 verfügbar. */
export function timeoutSignal(ms: number): AbortSignal { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }
const R = 6378137, DEG = Math.PI / 180;
export const tileOf = (lat: number, lon: number): [number, number] => {
  const n = 2 ** Z, x = Math.floor(((lon + 180) / 360) * n), s = Math.sin(lat * DEG);
  return [x, Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n)];
};
const lonOf = (x: number, px: number, ext: number) => ((x + px / ext) / 2 ** Z) * 360 - 180;
const latOf = (y: number, py: number, ext: number) => Math.atan(Math.sinh(Math.PI - (2 * Math.PI * (y + py / ext)) / 2 ** Z)) / DEG;

/** Anker für lokale Meterkoordinaten (x Ost, y Nord). */
export interface Anchor { lat: number; lon: number; kx: number; ky: number }
export const makeAnchor = (lat: number, lon: number): Anchor => ({ lat, lon, kx: R * Math.cos(lat * DEG) * DEG, ky: R * DEG });
export const toLocal = (a: Anchor, lon: number, lat: number): Pt => [(lon - a.lon) * a.kx, (lat - a.lat) * a.ky];

/** Sutherland–Hodgman gegen die Kachelgrenzen [0, ext]; liefert Punkte und Kantenflags (Kante auf der Grenze). */
function clipRing(ring: Pt[], ext: number): { pts: Pt[]; blank: boolean[]; clipped: boolean } {
  let pts = ring.slice();
  const clip = (inside: (p: Pt) => boolean, cut: (p: Pt, q: Pt) => Pt) => {
    const out: Pt[] = [];
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], ip = inside(p), iq = inside(q); if (ip) out.push(p); if (ip !== iq) out.push(cut(p, q)); }
    pts = out;
  };
  const before = pts.length;
  const ix = (p: Pt, q: Pt, x: number): Pt => [x, p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0])];
  const iy = (p: Pt, q: Pt, y: number): Pt => [p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]), y];
  let touched = pts.some(p => p[0] < 0 || p[0] > ext || p[1] < 0 || p[1] > ext);
  if (touched) { clip(p => p[0] >= 0, (p, q) => ix(p, q, 0)); if (pts.length) clip(p => p[0] <= ext, (p, q) => ix(p, q, ext)); if (pts.length) clip(p => p[1] >= 0, (p, q) => iy(p, q, 0)); if (pts.length) clip(p => p[1] <= ext, (p, q) => iy(p, q, ext)); }
  const onB = (p: Pt, q: Pt) => (p[0] === 0 && q[0] === 0) || (p[0] === ext && q[0] === ext) || (p[1] === 0 && q[1] === 0) || (p[1] === ext && q[1] === ext);
  const blank = pts.map((p, i) => onB(p, pts[(i + 1) % pts.length]));
  return { pts, blank, clipped: touched || before !== pts.length || blank.some(Boolean) };
}
function classify(rings: Pt[][]): Pt[][][] {
  const polys: Pt[][][] = []; let sign = 0;
  for (const ring of rings) {
    const a = signedArea(ring); if (a === 0) continue;
    if (sign === 0) sign = Math.sign(a);
    if (Math.sign(a) === sign) polys.push([ring]); else if (polys.length) polys[polys.length - 1].push(ring);
  }
  return polys;
}

let templateP: Promise<string> | undefined;
const template = () => (templateP ??= fetch(TILEJSON, { signal: timeoutSignal(TIMEOUT_MS) }).then(r => { if (!r.ok) throw new Error('TileJSON ' + r.status); return r.json(); }).then(j => j.tiles[0] as string).catch(e => { templateP = undefined; throw e; }));
const cache = new Map<string, TileGeo>(), pending = new Map<string, Promise<TileGeo>>();
const GREEN_LANDCOVER = new Set(['wood', 'grass', 'scrub']);
const GREEN_LANDUSE = new Set(['park', 'garden', 'cemetery', 'recreation_ground', 'village_green', 'allotments', 'playground', 'residential', 'suburb']);
const ROAD_CLASSES = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'living_street', 'residential', 'street']);

/** Zerlegt eine Kachel (reine Funktion, auch für Tests). */
export function decodeTile(buf: ArrayBuffer | Uint8Array, x: number, y: number): TileGeo {
  const vt = new VectorTile(new Pbf(buf instanceof Uint8Array ? buf : new Uint8Array(buf)));
  const out: TileGeo = { key: `${Z}/${x}/${y}`, x, y, buildings: [], greens: [], roads: [], at: Date.now() };
  const ll = (p: Pt, ext: number): Pt => [lonOf(x, p[0], ext), latOf(y, p[1], ext)];
  const bl = vt.layers.building;
  if (bl) for (let i = 0; i < bl.length; i++) {
    const f = bl.feature(i); if (f.type !== 3 || f.properties.hide_3d) continue;
    const g = f.loadGeometry().map(r => r.map(p => [p.x, p.y] as Pt));
    for (const poly of classify(g)) {
      const clipped = poly.map(r => clipRing(r, bl.extent)); if (clipped[0].pts.length < 3) continue;
      const keep = clipped.filter(c => c.pts.length >= 3);
      out.buildings.push({ rings: keep.map(c => c.pts.map(p => ll(p, bl.extent))), blank: keep.map(c => c.blank), clipped: keep.some(c => c.clipped), props: f.properties });
    }
  }
  for (const [name, set] of [['landcover', GREEN_LANDCOVER], ['landuse', GREEN_LANDUSE]] as const) {
    const l = vt.layers[name]; if (!l) continue;
    for (let i = 0; i < l.length; i++) {
      const f = l.feature(i), cls = String(f.properties.class ?? ''); if (f.type !== 3 || !set.has(cls)) continue;
      for (const poly of classify(f.loadGeometry().map(r => r.map(p => [p.x, p.y] as Pt)))) out.greens.push({ cls: name === 'landcover' ? 'lc:' + cls : cls, rings: poly.map(r => r.map(p => ll(p, l.extent))) });
    }
  }
  const tl = vt.layers.transportation;
  if (tl) for (let i = 0; i < tl.length; i++) {
    const f = tl.feature(i), cls = String(f.properties.class ?? ''); if (f.type !== 2 || !ROAD_CLASSES.has(cls) || f.properties.brunnel === 'tunnel') continue;
    for (const line of f.loadGeometry()) if (line.length >= 2) out.roads.push({ cls, pts: line.map(p => ll([p.x, p.y], tl.extent)) });
  }
  return out;
}

export async function loadTile(x: number, y: number): Promise<TileGeo> {
  const key = `${Z}/${x}/${y}`, hit = cache.get(key);
  if (hit && (!hit.failed || Date.now() - hit.at < RETRY_MS)) { cache.delete(key); cache.set(key, hit); return hit; }
  let p = pending.get(key);
  if (!p) {
    p = (async () => {
      try {
        const url = (await template()).replace('{z}', String(Z)).replace('{x}', String(x)).replace('{y}', String(y));
        const r = await fetch(url, { signal: timeoutSignal(TIMEOUT_MS) }); if (!r.ok) throw new Error('Kachel ' + r.status);
        const buf = await r.arrayBuffer(); if (buf.byteLength > 3_000_000) throw new Error('Kachel zu groß');
        return decodeTile(buf, x, y);
      } catch { return { key, x, y, buildings: [], greens: [], roads: [], at: Date.now(), failed: true } as TileGeo; }
    })().then(t => { cache.set(key, t); while (cache.size > MAX_TILES) cache.delete(cache.keys().next().value as string); pending.delete(key); return t; });
    pending.set(key, p);
  }
  return p;
}

/** Wandelt Kachelfeatures in lokale Meter um (Anker) und liefert Gebäude mit Grundfläche. */
export function localBuildings(t: TileGeo, a: Anchor): RawBuilding[] {
  const out: RawBuilding[] = [];
  t.buildings.forEach((f, i) => {
    const local = f.rings.map(r => r.map(([lon, lat]) => toLocal(a, lon, lat)));
    const n = normalizeRings(local, f.blank); if (!n.rings.length) return;
    const area = Math.abs(signedArea(n.rings[0])) - n.rings.slice(1).reduce((s, r) => s + Math.abs(signedArea(r)), 0); if (area < 6) return;
    const c = centroidOf(n.rings[0]);
    out.push({ id: `${t.key}#${i}`, lat: a.lat + c[1] / a.ky, lon: a.lon + c[0] / a.kx, areaM2: area, rings: n.rings, blank: n.blank, clipped: f.clipped,
      props: { h: typeof f.props.render_height === 'number' ? f.props.render_height : undefined, minH: typeof f.props.render_min_height === 'number' ? f.props.render_min_height : undefined, colour: f.props.colour } });
  });
  return out;
}
export function localGreens(t: TileGeo, a: Anchor): GreenPoly[] {
  return t.greens.map(g => { const rings = g.rings.map(r => r.map(([lon, lat]) => toLocal(a, lon, lat))); return { cls: g.cls, rings, bbox: bboxOf(rings[0]) }; });
}
export function localRoads(t: TileGeo, a: Anchor): RoadLine[] {
  return t.roads.map(r => { const pts = r.pts.map(([lon, lat]) => toLocal(a, lon, lat)); let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { cls: r.cls, pts, bbox: bboxOf(pts), len }; });
}
