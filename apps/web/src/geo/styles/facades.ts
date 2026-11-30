import type { Map as LibreMap } from 'maplibre-gl';

/**
 * Prozedurale Fassadentexturen für die 3D-Ansicht (keine fremden Assets): Putz, Backstein, Beton, Sandstein und Glas
 * mit Fensterraster, Fensterbänken und einzelnen beleuchteten Fenstern. Die Variante richtet sich nach der Gebäudehöhe.
 */
interface Facade { wall: string; wall2: string; glass: string; sill: string; lit: string }
const FACADES: Facade[] = [
  { wall: '#dcc9a4', wall2: '#cfbb94', glass: '#3a4a60', sill: '#f0e4c8', lit: '#ffd98a' }, // Sandputz
  { wall: '#b8644a', wall2: '#a65a42', glass: '#2c3a4c', sill: '#d9b49c', lit: '#ffcf7a' }, // Backstein
  { wall: '#c4c8cc', wall2: '#b4b9be', glass: '#34465c', sill: '#e2e5e8', lit: '#ffe0a0' }, // Beton
  { wall: '#e8dfc8', wall2: '#dacfb4', glass: '#3c4c62', sill: '#fbf5e6', lit: '#ffd486' }, // Cremeputz
  { wall: '#b49a7c', wall2: '#a38a6c', glass: '#303f52', sill: '#d8c4a8', lit: '#ffc972' }, // Sandstein
  { wall: '#7f9db8', wall2: '#6f8da8', glass: '#27405c', sill: '#a9c3d8', lit: '#bfe6ff' }, // Glas/Stahl (Hochhäuser)
];
export const FACADE_COUNT = FACADES.length;
const SIZE = 64;

function rngOf(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const tone = (hexColor: string, b: number) => { const v = hexColor.slice(1).match(/../g)!.map(c => Math.round(parseInt(c, 16) * b)); return `rgb(${v.join(',')})`; };

export function drawFacade(variant: number, brightness: number) {
  const f = FACADES[variant % FACADES.length], canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d', { willReadFrequently: true })!, rnd = rngOf(variant * 7919 + 13), b = brightness;
  g.fillStyle = tone(f.wall, b); g.fillRect(0, 0, SIZE, SIZE);
  g.fillStyle = tone(f.wall2, b); g.fillRect(0, SIZE - 6, SIZE, 6); // Geschossband
  const glassy = variant === FACADES.length - 1, cols = glassy ? 4 : 3, rows = 2, ww = glassy ? 11 : 9, wh = glassy ? 22 : 17;
  const gx = SIZE / cols, gy = SIZE / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = Math.round(c * gx + (gx - ww) / 2), y = Math.round(r * gy + (gy - wh) / 2 - 2);
    const lit = rnd() < 0.18;
    g.fillStyle = tone(lit ? f.lit : f.glass, lit ? Math.min(1, b + 0.1) : b); g.fillRect(x, y, ww, wh);
    g.fillStyle = tone(f.sill, b); g.fillRect(x - 1, y + wh, ww + 2, 2); // Fensterbank
    if (!glassy) { g.fillStyle = tone(f.wall2, b); g.fillRect(x + Math.floor(ww / 2), y, 1, wh); } // Fensterkreuz
  }
  const d = g.getImageData(0, 0, SIZE, SIZE);
  return { width: SIZE, height: SIZE, data: new Uint8Array(d.data.buffer.slice(0)) };
}

export const facadeName = (variant: number, bucket: number) => `nam-facade-${variant}@${bucket}`;

/** Legt fehlende Fassadenbilder für die aktuelle Helligkeitsstufe an. */
export function ensureFacades(map: LibreMap, brightness: number) {
  if (typeof document === 'undefined') return;
  const bucket = Math.round(brightness * 10);
  for (let v = 0; v < FACADES.length; v++) {
    const id = facadeName(v, bucket);
    if (!map.hasImage(id)) map.addImage(id, drawFacade(v, bucket / 10), { pixelRatio: 1 });
  }
}

/** Variantenwahl nach Höhe: Hochhäuser Glas, sonst Mischung nach Höhenhash (deterministisch pro Gebäude). */
export function facadePattern(bucket: number) {
  const h: unknown[] = ['coalesce', ['get', 'render_height'], 8];
  const pick = ['%', ['floor', ['*', h, 7.31]], 5];
  return ['image', ['case',
    ['>', h, 45], facadeName(FACADES.length - 1, bucket),
    ['match', pick, 0, facadeName(0, bucket), 1, facadeName(1, bucket), 2, facadeName(2, bucket), 3, facadeName(3, bucket), facadeName(4, bucket)]]] as never;
}
