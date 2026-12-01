import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, Matrix4, PlaneGeometry } from 'three';

/** Gemeinsame, kleine Low-Poly-Geometrien für Instancing (Bäume, Hecken, Laternen). Alle Maße in Metern, z nach oben. */
interface Part { g: BufferGeometry; col: [number, number, number]; emit?: number }
const rotZUp = new Matrix4().makeRotationX(Math.PI / 2); // three-Primitive stehen auf y → nach z kippen

function merge(parts: Part[]): BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], col: number[] = [], emit: number[] = [];
  for (const { g, col: c, emit: e = 0 } of parts) {
    const ng = g.index ? g.toNonIndexed() : g; ng.computeVertexNormals();
    const p = ng.getAttribute('position'), n = ng.getAttribute('normal');
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nrm.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c[0], c[1], c[2]); emit.push(e); }
    g.dispose(); if (ng !== g) ng.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); out.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
  out.setAttribute('aColor', new BufferAttribute(new Float32Array(col), 3)); out.setAttribute('aEmit', new BufferAttribute(new Float32Array(emit), 1));
  return out;
}
const at = (g: BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => { g.applyMatrix4(new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeScale(sx, sy, sz))); return g; };
const upright = (g: BufferGeometry) => { g.applyMatrix4(rotZUp); return g; };

export const broadleafGeo = () => merge([
  { g: at(upright(new CylinderGeometry(0.16, 0.26, 2.4, 5)), 0, 0, 1.2), col: [0.34, 0.24, 0.15] },
  { g: at(new IcosahedronGeometry(1.9, 0), 0, 0, 3.6, 1, 1, 1.05), col: [0.3, 0.5, 0.2] },
  { g: at(new IcosahedronGeometry(1.2, 0), 0.9, 0.4, 4.5), col: [0.36, 0.56, 0.24] },
]);
export const coniferGeo = () => merge([
  { g: at(upright(new CylinderGeometry(0.14, 0.22, 1.4, 5)), 0, 0, 0.7), col: [0.3, 0.2, 0.12] },
  { g: at(upright(new ConeGeometry(1.7, 3.4, 6)), 0, 0, 2.8), col: [0.14, 0.34, 0.18] },
  { g: at(upright(new ConeGeometry(1.25, 2.8, 6)), 0, 0, 4.6), col: [0.17, 0.38, 0.2] },
  { g: at(upright(new ConeGeometry(0.8, 2.2, 6)), 0, 0, 6.2), col: [0.2, 0.42, 0.22] },
]);
export const hedgeGeo = () => merge([{ g: at(new BoxGeometry(1, 0.9, 1.0), 0, 0, 0.5), col: [0.2, 0.42, 0.18] }]);
export const lampGeo = () => merge([
  { g: at(upright(new CylinderGeometry(0.07, 0.1, 6.2, 5)), 0, 0, 3.1), col: [0.22, 0.23, 0.25] },
  { g: at(new BoxGeometry(1.5, 0.08, 0.08), 0.75, 0, 6.15), col: [0.22, 0.23, 0.25] },
  { g: at(new BoxGeometry(0.55, 0.3, 0.12), 1.4, 0, 6.05), col: [1, 0.92, 0.7], emit: 1 },
]);
export const glowGeo = () => { const g = new PlaneGeometry(1, 1); g.applyMatrix4(new Matrix4().makeTranslation(0, 0, 0)); return g; };
