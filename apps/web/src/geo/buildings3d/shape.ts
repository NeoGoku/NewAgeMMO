import type { Pt } from './types';

export const signedArea = (r: Pt[]) => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const bboxOf = (r: Pt[]): [number, number, number, number] => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; };
export function centroidOf(r: Pt[]): Pt {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n], f = p[0] * q[1] - q[0] * p[1]; a += f; cx += (p[0] + q[0]) * f; cy += (p[1] + q[1]) * f; }
  if (Math.abs(a) < 1e-9) { const b = bboxOf(r); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
  return [cx / (3 * a), cy / (3 * a)];
}
export function pointInRing(x: number, y: number, r: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export const pointInPolygon = (x: number, y: number, rings: Pt[][]) => pointInRing(x, y, rings[0]) && !rings.slice(1).some(h => pointInRing(x, y, h));
/** Orientiert Außenring gegen den Uhrzeigersinn und Löcher im Uhrzeigersinn; entfernt doppelte Punkte. */
export function normalizeRings(rings: Pt[][], blank?: boolean[][]): { rings: Pt[][]; blank: boolean[][] } {
  const out: Pt[][] = [], ob: boolean[][] = [];
  rings.forEach((ring, k) => {
    const pts: Pt[] = [], fl: boolean[] = [];
    ring.forEach((p, i) => { const prev = pts[pts.length - 1]; if (!prev || Math.hypot(prev[0] - p[0], prev[1] - p[1]) > 0.05) { pts.push(p); fl.push(!!blank?.[k]?.[i]); } });
    if (pts.length > 1 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) <= 0.05) { pts.pop(); fl.pop(); }
    if (pts.length < 3) { if (k === 0) return; return; }
    const ccw = signedArea(pts) > 0; const want = k === 0;
    if (ccw !== want) { pts.reverse(); const rev = fl.slice().reverse(); fl.length = 0; fl.push(...rev.slice(1), rev[0]); } // Kante i verbindet danach pts[i] -> pts[i+1]
    out.push(pts); ob.push(fl);
  });
  return { rings: out, blank: ob };
}
export interface OBox { cx: number; cy: number; ux: number; uy: number; hl: number; hw: number }
/** Kleinstes umschließendes Rechteck (Kantenrichtungen als Kandidaten); u zeigt entlang der langen Seite. */
export function orientedBox(r: Pt[]): OBox {
  let best: OBox | null = null, bestA = Infinity; const n = r.length;
  for (let i = 0; i < n; i++) {
    const p = r[i], q = r[(i + 1) % n]; const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); if (l < 0.3) continue;
    const ux = dx / l, uy = dy / l; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of r) { const a = x * ux + y * uy, b = -x * uy + y * ux; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; }
    const area = (a1 - a0) * (b1 - b0);
    if (area < bestA) { bestA = area; const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2; best = { cx: ca * ux - cb * uy, cy: ca * uy + cb * ux, ux, uy, hl: (a1 - a0) / 2, hw: (b1 - b0) / 2 }; }
  }
  if (!best) { const b = bboxOf(r); best = { cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, ux: 1, uy: 0, hl: (b[2] - b[0]) / 2, hw: (b[3] - b[1]) / 2 }; }
  if (best.hw > best.hl) { best = { ...best, ux: -best.uy, uy: best.ux, hl: best.hw, hw: best.hl }; }
  return best;
}
