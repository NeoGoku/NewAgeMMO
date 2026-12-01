import earcut from 'earcut';
import { orientedBox, pointInRing, signedArea, type OBox } from './shape';
import { rng } from './colors';
import type { Arch, Pt, RawBuilding } from './types';

/** Wachsende Vertexpuffer (Float32 beim Hochladen). Attribute je Vertex:
 *  pos(3) nrm(3) wall(4: u, v, Wandlänge, Türposition | Dach: x, y, 0, 0) info(4: Geschosse, Geschosshöhe, Achsbreite, Seed 0..1) mat(4: Fläche 0 Wand/1 Dach/2 Detail, Material, Fensterstil, Flags) col(3) */
export interface MeshBuf { pos: number[]; nrm: number[]; wall: number[]; info: number[]; mat: number[]; col: number[] }
export interface ShadowBuf { pos: number[]; h: number[] }
export const newBuf = (): MeshBuf => ({ pos: [], nrm: [], wall: [], info: [], mat: [], col: [] });
export const newShadow = (): ShadowBuf => ({ pos: [], h: [] });
export const vertexCount = (b: MeshBuf) => b.pos.length / 3;

export const FLAG_SHOP = 1, FLAG_BALCONY = 2, FLAG_BLANK = 4;
type V3 = [number, number, number];
const EPS = 1e-6;

interface Ctx { b: MeshBuf; a: Arch; flags: number }
function vert(c: Ctx, p: V3, n: V3, w: [number, number, number, number], surf: number, matId: number, col: readonly number[], flags = c.flags) {
  const b = c.b, a = c.a;
  b.pos.push(p[0], p[1], p[2]); b.nrm.push(n[0], n[1], n[2]); b.wall.push(w[0], w[1], w[2], w[3]);
  b.info.push(a.floors, a.floorH, a.bayW, (a.seed & 1023) / 1023); b.mat.push(surf, matId, a.winStyle, flags); b.col.push(col[0], col[1], col[2]);
}
const norm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/* ---------- Dachfunktionen ---------- */
interface RoofFn { z(x: number, y: number): number; lines: [number, number, number][] }
export function makeRoof(shape: Arch['roofShape'], box: OBox, roofH: number): RoofFn {
  if (shape === 'flat' || roofH <= 0) return { z: () => 0, lines: [] };
  const { cx, cy, ux, uy, hl, hw } = box;
  const s = (x: number, y: number) => (x - cx) * -uy + (y - cy) * ux; // quer zur langen Achse
  const t = (x: number, y: number) => (x - cx) * ux + (y - cy) * uy; // entlang
  const lineS: [number, number, number] = [-uy, ux, -(cx * -uy + cy * ux)];
  const lineT: [number, number, number] = [ux, uy, -(cx * ux + cy * uy)];
  if (shape === 'gabled') return { z: (x, y) => Math.max(0, roofH * (1 - Math.abs(s(x, y)) / hw)), lines: [lineS] };
  if (shape === 'skillion') return { z: (x, y) => Math.min(roofH, Math.max(0, (roofH * (s(x, y) + hw)) / (2 * hw))), lines: [] };
  const k = roofH / hw, c = hw - hl; // hipped: Diagonalgrate |s| - |t| = c
  const diag = (sa: number, ta: number, d: number): [number, number, number] => [sa * -uy + ta * ux, sa * ux + ta * uy, -(cx * (sa * -uy + ta * ux) + cy * (sa * ux + ta * uy)) - d];
  return {
    z: (x, y) => Math.max(0, Math.min(k * (hw - Math.abs(s(x, y))), k * (hl - Math.abs(t(x, y))))),
    lines: [lineS, lineT, diag(1, -1, -c), diag(1, 1, -c), diag(1, 1, c), diag(1, -1, c)],
  };
}

/** Zerlegt ein Polygon an der Geraden a·x + b·y + c = 0 (beide Seiten, als Dreiecksfächer). */
function splitByLine(tri: Pt[], [a, b, c]: [number, number, number]): Pt[][] {
  const d = tri.map(p => a * p[0] + b * p[1] + c);
  if (d.every(v => v >= -EPS) || d.every(v => v <= EPS)) return [tri];
  const side = (keepPos: boolean) => {
    const out: Pt[] = [];
    for (let i = 0; i < tri.length; i++) {
      const p = tri[i], q = tri[(i + 1) % tri.length], dp = d[i], dq = d[(i + 1) % tri.length];
      const inP = keepPos ? dp >= -EPS : dp <= EPS, inQ = keepPos ? dq >= -EPS : dq <= EPS;
      if (inP) out.push(p);
      if ((dp > EPS && dq < -EPS) || (dp < -EPS && dq > EPS)) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  };
  const res: Pt[][] = [];
  for (const poly of [side(true), side(false)]) {
    if (poly.length < 3) continue;
    for (let i = 1; i < poly.length - 1; i++) { const t3 = [poly[0], poly[i], poly[i + 1]]; if (Math.abs(signedArea(t3)) > 1e-5) res.push(t3); }
  }
  return res.length ? res : [tri];
}

/* ---------- Quader / Prismen für Details ---------- */
export function addBox(c: Ctx, cx: number, cy: number, z0: number, sx: number, sy: number, sz: number, ang: number, col: readonly number[], matId = 0) {
  const ca = Math.cos(ang), sa = Math.sin(ang), hx = sx / 2, hy = sy / 2;
  const P = (lx: number, ly: number, z: number): V3 => [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca, z];
  const faces: [V3, V3, V3, V3, V3][] = [
    [P(-hx, -hy, z0), P(hx, -hy, z0), P(hx, -hy, z0 + sz), P(-hx, -hy, z0 + sz), [sa, -ca, 0]],
    [P(hx, -hy, z0), P(hx, hy, z0), P(hx, hy, z0 + sz), P(hx, -hy, z0 + sz), [ca, sa, 0]],
    [P(hx, hy, z0), P(-hx, hy, z0), P(-hx, hy, z0 + sz), P(hx, hy, z0 + sz), [-sa, ca, 0]],
    [P(-hx, hy, z0), P(-hx, -hy, z0), P(-hx, -hy, z0 + sz), P(-hx, hy, z0 + sz), [-ca, -sa, 0]],
    [P(-hx, -hy, z0 + sz), P(hx, -hy, z0 + sz), P(hx, hy, z0 + sz), P(-hx, hy, z0 + sz), [0, 0, 1]],
  ];
  for (const [p0, p1, p2, p3, n] of faces) for (const p of [p0, p1, p2, p0, p2, p3]) vert(c, p, n, [p[0], p[1], 0, 0], 2, matId, col, 0);
}
function addPrism(c: Ctx, cx: number, cy: number, z0: number, r: number, h: number, sides: number, col: readonly number[]) {
  const ring = Array.from({ length: sides }, (_, i) => [Math.cos((i / sides) * Math.PI * 2) * r, Math.sin((i / sides) * Math.PI * 2) * r]);
  for (let i = 0; i < sides; i++) {
    const p = ring[i], q = ring[(i + 1) % sides], m = (i + 0.5) / sides * Math.PI * 2, n: V3 = [Math.cos(m), Math.sin(m), 0];
    const a: V3 = [cx + p[0], cy + p[1], z0], bq: V3 = [cx + q[0], cy + q[1], z0], cq: V3 = [bq[0], bq[1], z0 + h], d: V3 = [a[0], a[1], z0 + h];
    for (const v of [a, bq, cq, a, cq, d]) vert(c, v, n, [v[0], v[1], 0, 0], 2, 5, col, 0);
    const top: V3 = [cx, cy, z0 + h];
    for (const v of [d, cq, top]) vert(c, v, [0, 0, 1], [v[0], v[1], 0, 0], 2, 5, col, 0);
  }
}

export interface BuildOptions { lod: 0 | 1 | 2; details: boolean }

/** Erzeugt Wände, Dach und (LOD 0) Details eines Gebäudes. Gibt die Gesamthöhe über Grund zurück. */
export function buildBuilding(buf: MeshBuf, sh: ShadowBuf | null, bld: RawBuilding, a: Arch, opts: BuildOptions): number {
  const c: Ctx = { b: buf, a, flags: (a.shopFront ? FLAG_SHOP : 0) | (a.balconies ? FLAG_BALCONY : 0) };
  const outer = bld.rings[0], box = orientedBox(outer), r = rng(a.seed ^ 0x51ed270b);
  const lod = opts.lod, shape = lod === 2 ? 'flat' : a.roofShape, roofH = lod === 2 ? 0 : a.roofH;
  const roof = lod === 2 ? makeRoof('flat', box, 0) : makeRoof(shape, box, roofH);
  const z0 = a.minH + a.wallH, lines = roof.lines;
  // Vorderseite: längste, nicht blanke Außenkante
  let front = -1, frontLen = 0;
  outer.forEach((p, i) => { const q = outer[(i + 1) % outer.length]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!bld.blank[0]?.[i] && l > frontLen && l >= 3.2) { frontLen = l; front = i; } });
  const doorU = front >= 0 && a.door && a.minH === 0 ? frontLen * (0.3 + 0.4 * r()) : -1;

  // Wände aller Ringe
  bld.rings.forEach((ring, k) => {
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const p = ring[i], q = ring[(i + 1) % n]; const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy); if (len < 0.15) continue;
      const nrm: V3 = [dy / len, -dx / len, 0], blank = !!bld.blank[k]?.[i];
      // Haltepunkte entlang der Kante an Dachgraten
      const ts = [0, 1];
      for (const [la, lb, lc] of lines) { const d0 = la * p[0] + lb * p[1] + lc, d1 = la * q[0] + lb * q[1] + lc; if ((d0 > EPS && d1 < -EPS) || (d0 < -EPS && d1 > EPS)) ts.push(d0 / (d0 - d1)); }
      ts.sort((x, y) => x - y); const pts = ts.filter((t, j) => j === 0 || t - ts[j - 1] > 1e-4);
      const du = k === 0 && i === front ? doorU : -1, fl = c.flags | (blank ? FLAG_BLANK : 0);
      for (let j = 0; j < pts.length - 1; j++) {
        const ta = pts[j], tb = pts[j + 1];
        const ax = p[0] + dx * ta, ay = p[1] + dy * ta, bx = p[0] + dx * tb, by = p[1] + dy * tb;
        const za = z0 + roof.z(ax, ay), zb = z0 + roof.z(bx, by), base = a.minH;
        const bl: V3 = [ax, ay, base], br: V3 = [bx, by, base], tr: V3 = [bx, by, zb], tl: V3 = [ax, ay, za];
        const W = (pt: V3, u: number) => [u, pt[2] - base, len, du] as [number, number, number, number];
        for (const [pt, u] of [[bl, ta * len], [br, tb * len], [tr, tb * len], [bl, ta * len], [tr, tb * len], [tl, ta * len]] as [V3, number][]) vert(c, pt, nrm, W(pt, u), 0, a.material, a.color, fl);
      }
    }
  });

  // Dachfläche: Dreiecke des Grundrisses, an Graten zerlegt
  const flat: number[] = []; const holes: number[] = [];
  bld.rings.forEach((ring, k) => { if (k > 0) holes.push(flat.length / 2); for (const p of ring) flat.push(p[0], p[1]); });
  const idx = earcut(flat, holes.length ? holes : undefined, 2);
  const roofCol = a.roofShape === 'flat' || lod === 2 ? a.roofColor : a.roofColor;
  for (let i = 0; i < idx.length; i += 3) {
    let tris: Pt[][] = [[0, 1, 2].map(j => [flat[idx[i + j] * 2], flat[idx[i + j] * 2 + 1]] as Pt)];
    for (const L of lines) tris = tris.flatMap(t => splitByLine(t, L));
    for (const t of tris) {
      const v: V3[] = t.map(p => [p[0], p[1], z0 + roof.z(p[0], p[1])] as V3);
      let n = norm(cross(sub(v[1], v[0]), sub(v[2], v[0]))); if (n[2] < 0) { v.reverse(); n = [-n[0], -n[1], -n[2]]; }
      for (const p of v) vert(c, p, n, [p[0], p[1], 0, 0], 1, a.roofMat, roofCol, 0);
    }
  }

  // Details nur für LOD 0
  if (lod === 0 && opts.details) addDetails(c, bld, a, box, roof, z0, front, frontLen, doorU, r);

  if (sh) addShadow(sh, bld, z0 + roofH * 0.6);
  return z0 + roofH;
}

function insideMargin(ring: Pt[], x: number, y: number, m: number) { return [[m, 0], [-m, 0], [0, m], [0, -m]].every(([dx, dy]) => pointInRing(x + dx, y + dy, ring)); }

function addDetails(c: Ctx, bld: RawBuilding, a: Arch, box: OBox, roof: RoofFn, z0: number, front: number, frontLen: number, doorU: number, r: () => number) {
  const outer = bld.rings[0], ang = Math.atan2(box.uy, box.ux), dark = [0.28, 0.27, 0.27], concrete = [0.62, 0.62, 0.6];
  // Eingang mit Vordach
  if (front >= 0 && doorU >= 0) {
    const p = outer[front], q = outer[(front + 1) % outer.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), nx = dy / l, ny = -dx / l;
    const cx = p[0] + (dx / l) * doorU + nx * 0.5, cy = p[1] + (dy / l) * doorU + ny * 0.5;
    addBox(c, cx, cy, a.minH + 2.4, 2.4, 1.0, 0.14, Math.atan2(dy, dx), dark, 2);
    addBox(c, p[0] + (dx / l) * doorU + nx * 0.22, p[1] + (dy / l) * doorU + ny * 0.22, a.minH, 1.7, 0.45, 0.12, Math.atan2(dy, dx), concrete, 2); // Stufe
  }
  // Balkone an langen Außenwänden (nur Wohnblöcke)
  if (a.balconies) {
    let count = 0;
    outer.forEach((p, i) => {
      const q = outer[(i + 1) % outer.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); if (l < 7 || bld.blank[0]?.[i]) return;
      const nb = Math.max(1, Math.round(l / a.bayW)), bw = l / nb, nx = dy / l, ny = -dx / l, wa = Math.atan2(dy, dx);
      for (let f = 1; f < a.floors && count < 18; f++) for (let bi = 1; bi < nb - 1; bi += 2) {
        if (count >= 18) break; const u = (bi + 0.5) * bw, cx = p[0] + (dx / l) * u + nx * 0.62, cy = p[1] + (dy / l) * u + ny * 0.62, z = a.minH + f * a.floorH;
        addBox(c, cx, cy, z, Math.min(2.2, bw * 0.7), 1.2, 0.14, wa, concrete, 2);
        addBox(c, p[0] + (dx / l) * u + nx * 1.18, p[1] + (dy / l) * u + ny * 1.18, z + 0.14, Math.min(2.2, bw * 0.7), 0.05, 0.9, wa, [0.5, 0.52, 0.55], 2); count++;
      }
    });
  }
  // Schornstein
  if (a.chimney) {
    const t = (r() < 0.5 ? -1 : 1) * Math.max(0, box.hl * 0.45);
    const x = box.cx + box.ux * t, y = box.cy + box.uy * t;
    if (insideMargin(outer, x, y, 0.6)) addBox(c, x, y, z0 + roof.z(x, y) - 0.2, 0.7, 0.7, 1.9, ang, [0.55, 0.32, 0.26], 1);
  }
  // Dachaufbauten
  const place = (fx: number, fy: number, w: number, d: number) => { const x = box.cx + box.ux * fx * box.hl - box.uy * fy * box.hw, y = box.cy + box.uy * fx * box.hl + box.ux * fy * box.hw; return insideMargin(outer, x, y, Math.max(w, d) / 2 + 0.3) ? [x, y] as Pt : null; };
  const top = z0;
  if (a.rooftop === 'hvac') for (let i = 0; i < 3; i++) { const p = place(-0.4 + i * 0.4 + (r() - 0.5) * 0.2, (r() - 0.5) * 0.5, 1.9, 1.3); if (p) addBox(c, p[0], p[1], top, 1.9, 1.3, 1.0 + r() * 0.5, ang, [0.68, 0.7, 0.72], 5); }
  if (a.rooftop === 'tank') { const p = place(0.2, 0, 2.4, 2.4); if (p) addPrism(c, p[0], p[1], top, 1.15, 2.5, 8, [0.5, 0.5, 0.52]); }
  if (a.rooftop === 'stair') { const p = place(-0.2, 0, 3.4, 3.4); if (p) addBox(c, p[0], p[1], top, 3.2, 3.0, 2.7, ang, [0.7, 0.7, 0.68], 2); }
  if (a.rooftop === 'antenna') { const p = place(0, 0, 1, 1); if (p) { addBox(c, p[0], p[1], top, 2.4, 2.4, 2.4, ang, [0.66, 0.66, 0.66], 2); addBox(c, p[0], p[1], top + 2.4, 0.22, 0.22, 9, ang, [0.4, 0.4, 0.42], 5); } }
}

/** Planarer Schattenwurf: Wandflächen und Dachumriss, per Shader entlang der Sonnenrichtung versetzt. */
function addShadow(sh: ShadowBuf, bld: RawBuilding, h: number) {
  const outer = bld.rings[0];
  for (let i = 0; i < outer.length; i++) {
    const p = outer[i], q = outer[(i + 1) % outer.length];
    for (const [pt, hh] of [[p, 0], [q, 0], [q, h], [p, 0], [q, h], [p, h]] as [Pt, number][]) { sh.pos.push(pt[0], pt[1], 0); sh.h.push(hh); }
  }
  const flat: number[] = [], holes: number[] = [];
  bld.rings.forEach((ring, k) => { if (k > 0) holes.push(flat.length / 2); for (const p of ring) flat.push(p[0], p[1]); });
  const idx = earcut(flat, holes.length ? holes : undefined, 2);
  for (const i of idx) { sh.pos.push(flat[i * 2], flat[i * 2 + 1], 0); sh.h.push(h); }
}
