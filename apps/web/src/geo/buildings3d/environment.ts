import { pointInPolygon } from './shape';
import { hash32 } from './colors';
import type { GreenPoly, Pt, RoadLine } from './types';

/** Deterministische Platzierung von Bäumen, Hecken und Straßenlaternen aus echten Kartendaten (Landbedeckung, Landnutzung, Straßennetz). */
export type BBox = [number, number, number, number];
const h01 = (a: number, b: number, salt: number) => (hash32(`${a}:${b}:${salt}`) % 100000) / 100000;
const overlap = (a: BBox, b: BBox) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
export interface TreeAt { x: number; y: number; s: number; conifer: boolean; tone: number }
export interface LampAt { x: number; y: number; ang: number }
export interface HedgeAt { x: number; y: number; len: number; ang: number }

const SPACING: Record<string, number> = { 'lc:wood': 8.5, park: 13, garden: 12, cemetery: 14, recreation_ground: 22, village_green: 18, allotments: 18, playground: 26, residential: 30, suburb: 28, 'lc:grass': 46, 'lc:scrub': 14 };

export function placeTrees(greens: GreenPoly[], box: BBox, density: number, blocked: (x: number, y: number) => boolean, cap = 320): TreeAt[] {
  const out: TreeAt[] = []; if (density <= 0) return out;
  for (const g of greens) {
    const sp = SPACING[g.cls]; if (!sp || !overlap(g.bbox, box)) continue;
    const step = sp / Math.sqrt(density), x0 = Math.max(box[0], g.bbox[0]), y0 = Math.max(box[1], g.bbox[1]), x1 = Math.min(box[2], g.bbox[2]), y1 = Math.min(box[3], g.bbox[3]);
    for (let gx = Math.floor(x0 / step); gx <= Math.floor(x1 / step); gx++) for (let gy = Math.floor(y0 / step); gy <= Math.floor(y1 / step); gy++) {
      const x = (gx + 0.15 + 0.7 * h01(gx, gy, 1)) * step, y = (gy + 0.15 + 0.7 * h01(gx, gy, 2)) * step;
      if (x < box[0] || x >= box[2] || y < box[1] || y >= box[3] || h01(gx, gy, 3) > (g.cls === 'lc:grass' ? 0.35 : 0.9)) continue;
      if (!pointInPolygon(x, y, g.rings) || blocked(x, y)) continue;
      out.push({ x, y, s: 0.75 + h01(gx, gy, 4) * 0.7, conifer: g.cls === 'lc:wood' && h01(gx, gy, 5) < 0.3, tone: h01(gx, gy, 6) });
      if (out.length >= cap) return out;
    }
  }
  return out;
}

/** Punkte entlang von Linien in festem Abstand; `side` wechselt je Punkt (Straßenbäume/Laternen). */
function alongRoads(roads: RoadLine[], box: BBox, spacing: number, offset: number, classes: Set<string>, salt: number, cb: (x: number, y: number, ang: number, nx: number, ny: number, k: number) => void) {
  for (const r of roads) {
    if (!classes.has(r.cls) || !overlap(r.bbox, box) || r.len < spacing * 0.8) continue;
    let walked = 0, next = spacing * h01(Math.round(r.pts[0][0]), Math.round(r.pts[0][1]), salt), k = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const p = r.pts[i - 1], q = r.pts[i], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); if (l < 0.01) continue;
      while (next <= walked + l) {
        const t = (next - walked) / l, x = p[0] + dx * t, y = p[1] + dy * t, side = k++ % 2 === 0 ? 1 : -1;
        const nx = (dy / l) * side, ny = (-dx / l) * side;
        if (x >= box[0] && x < box[2] && y >= box[1] && y < box[3]) cb(x + nx * offset, y + ny * offset, Math.atan2(dy, dx), nx, ny, k);
        next += spacing;
      }
      walked += l;
    }
  }
}
const LIGHT_CLASSES = new Set(['primary', 'secondary', 'tertiary', 'minor', 'residential', 'living_street', 'street', 'trunk']);
const TREE_CLASSES = new Set(['secondary', 'tertiary', 'minor', 'residential', 'living_street', 'street']);
export function placeLamps(roads: RoadLine[], box: BBox, spacing: number, blocked: (x: number, y: number) => boolean, cap = 160): LampAt[] {
  const out: LampAt[] = [];
  alongRoads(roads, box, spacing, 4.4, LIGHT_CLASSES, 11, (x, y, ang, nx, ny) => { if (out.length < cap && !blocked(x, y)) out.push({ x, y, ang: Math.atan2(ny, nx) + Math.PI }); });
  return out;
}
export function placeStreetTrees(roads: RoadLine[], box: BBox, spacing: number, blocked: (x: number, y: number) => boolean, cap = 160): TreeAt[] {
  const out: TreeAt[] = [];
  alongRoads(roads, box, spacing, -5.6, TREE_CLASSES, 23, (x, y, _a, _nx, _ny, k) => { if (out.length < cap && !blocked(x, y)) out.push({ x, y, s: 0.6 + h01(Math.round(x), Math.round(y), 7) * 0.45, conifer: false, tone: h01(Math.round(x), Math.round(y), 8) }); void k; });
  return out;
}
const HEDGE = new Set(['garden', 'allotments', 'cemetery', 'playground', 'park']);
export function placeHedges(greens: GreenPoly[], box: BBox, blocked: (x: number, y: number) => boolean, cap = 120): HedgeAt[] {
  const out: HedgeAt[] = [];
  for (const g of greens) {
    if (!HEDGE.has(g.cls) || !overlap(g.bbox, box) || h01(Math.round(g.bbox[0]), Math.round(g.bbox[1]), 31) < 0.4) continue;
    const ring: Pt[] = g.rings[0];
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), n = Math.floor(l / 6);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = p[0] + dx * t, y = p[1] + dy * t;
        if (x < box[0] || x >= box[2] || y < box[1] || y >= box[3] || blocked(x, y)) continue;
        out.push({ x, y, len: l / n, ang: Math.atan2(dy, dx) }); if (out.length >= cap) return out;
      }
    }
  }
  return out;
}
