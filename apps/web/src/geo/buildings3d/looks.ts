/** Darstellung der Gebäude je Kartenstil: Materialumbelegung, Farbstimmung, Fensterlicht. Geometrie bleibt identisch (geografisch exakt). */
export interface Look {
  tint: [number, number, number]; sat: number; poster: number; ambient: number; forceLit: number;
  glass: [number, number, number]; litA: [number, number, number]; litB: [number, number, number]; lamp: [number, number, number];
  /** Material 0..5 → Ersatzmaterial (Putz, Backstein, Beton, Glas, Holz, Metall) */
  remap: [number, number, number, number, number, number]; foliage: [number, number, number]; shadow: number;
}
const id: Look['remap'] = [0, 1, 2, 3, 4, 5];
export const DEFAULT_LOOK: Look = { tint: [1, 1, 1], sat: 1, poster: 0, ambient: 1, forceLit: 0, glass: [0.35, 0.5, 0.65], litA: [1, 0.82, 0.5], litB: [1, 0.92, 0.68], lamp: [1, 0.86, 0.55], remap: id, foliage: [1, 1, 1], shadow: 0.32 };
export const LOOKS: Record<string, Look> = {
  underground: { ...DEFAULT_LOOK, tint: [0.88, 0.92, 0.74], sat: 0.7, ambient: 0.92, glass: [0.28, 0.36, 0.3], litA: [0.9, 0.85, 0.4], litB: [0.7, 0.85, 0.45], remap: [2, 1, 2, 2, 1, 5], foliage: [0.8, 0.9, 0.7], shadow: 0.4 },
  'metro-noir': { ...DEFAULT_LOOK, tint: [1.04, 1.06, 1.1], sat: 0.78, ambient: 1.08, glass: [0.45, 0.58, 0.72], litA: [0.9, 0.95, 1], litB: [1, 1, 0.9], lamp: [0.9, 0.95, 1], remap: [2, 2, 2, 3, 0, 5], foliage: [0.95, 1.05, 0.95], shadow: 0.22 },
  'west-coast': { ...DEFAULT_LOOK, tint: [1.08, 1.02, 0.92], sat: 1.3, ambient: 1.1, glass: [0.3, 0.55, 0.7], remap: [0, 0, 0, 3, 0, 2], foliage: [1.05, 1.1, 0.9], shadow: 0.3 },
  frontier: { ...DEFAULT_LOOK, tint: [1.1, 0.95, 0.78], sat: 0.55, ambient: 1.0, glass: [0.3, 0.26, 0.2], litA: [1, 0.62, 0.28], litB: [1, 0.74, 0.4], lamp: [1, 0.62, 0.3], remap: [4, 1, 1, 4, 4, 4], foliage: [1, 0.92, 0.7], shadow: 0.34 },
  'pixel-adventure': { ...DEFAULT_LOOK, tint: [1.02, 1.02, 1], sat: 1.45, poster: 6, ambient: 1.05, foliage: [1, 1.05, 0.95], shadow: 0.35 },
  'neon-district': { ...DEFAULT_LOOK, tint: [0.5, 0.56, 0.92], sat: 1.15, ambient: 0.38, forceLit: 1, glass: [0.1, 0.12, 0.22], litA: [1, 0.2, 0.85], litB: [0.1, 0.9, 1], lamp: [1, 0.35, 0.9], remap: [2, 2, 2, 3, 5, 5], foliage: [0.55, 0.7, 0.9], shadow: 0.45 },
  'arcane-tactical': { ...DEFAULT_LOOK, tint: [0.62, 0.64, 1], sat: 1.1, ambient: 0.42, forceLit: 1, glass: [0.1, 0.12, 0.3], litA: [0.7, 0.45, 1], litB: [0.26, 0.9, 1], lamp: [0.7, 0.5, 1], remap: [2, 2, 2, 3, 5, 5], foliage: [0.5, 0.7, 0.95], shadow: 0.42 },
};
export const lookFor = (style: string | null | undefined): Look => (style && LOOKS[style]) || DEFAULT_LOOK;
