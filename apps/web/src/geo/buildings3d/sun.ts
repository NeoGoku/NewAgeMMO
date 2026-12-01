import { BAL } from '@nam/shared';

/** Sonnenstand aus dem Spiel-Tageszyklus (Server: Nacht bei Phase < 0,22 oder > 0,78; Mittag bei 0,5). */
export interface SunState {
  /** Richtung zur Sonne in lokalen ENU-Koordinaten (x Ost, y Nord, z oben) */
  dir: [number, number, number];
  elevation: number; night: number; color: [number, number, number];
  sky: [number, number, number]; ground: [number, number, number]; strength: number;
}
export const dayPhaseAt = (serverNow: number) => ((serverNow % BAL.dayLengthMs) + BAL.dayLengthMs) % BAL.dayLengthMs / BAL.dayLengthMs;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t) as [number, number, number];

export function sunAt(phase: number): SunState {
  const maxElev = (58 * Math.PI) / 180;
  const sinE = Math.sin(2 * Math.PI * (phase - 0.25));
  const e = Math.asin(sinE) * (maxElev / (Math.PI / 2));
  const az = Math.PI / 2 + (phase - 0.25) * 2 * Math.PI; // Ost → Süd → West
  const dir: [number, number, number] = [Math.sin(az) * Math.cos(e), Math.cos(az) * Math.cos(e), Math.sin(e)];
  const day = smooth(-0.04, 0.35, sinE), night = 1 - smooth(-0.22, 0.06, sinE);
  const dusk = Math.max(0, 1 - Math.abs(sinE) / 0.35) * (1 - night * 0.4);
  const sunBase = mix([1.0, 0.58, 0.32], [1.0, 0.96, 0.86], smooth(0, 0.5, sinE));
  const sky = mix(mix([0.2, 0.25, 0.4], [0.62, 0.7, 0.84], day), [0.78, 0.55, 0.5], dusk * 0.55);
  const ground = mix([0.1, 0.1, 0.15], [0.4, 0.37, 0.33], day);
  return { dir, elevation: e, night, color: sunBase, sky, ground, strength: day * 0.95 };
}
