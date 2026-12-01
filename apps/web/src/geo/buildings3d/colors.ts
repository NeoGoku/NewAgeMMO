/** OSM-Farben (Hex oder englischer Name) und Palettenwahl. Alles deterministisch. */
const NAMES: Record<string, string> = {
  white: '#f2efe6', ivory: '#ece6cf', cream: '#eee4c4', beige: '#d9c7a0', yellow: '#e3c870', orange: '#d98a4a', red: '#a8472e', brown: '#7a5a42',
  tan: '#b89a72', grey: '#a5a6a3', gray: '#a5a6a3', lightgrey: '#c4c4c0', lightgray: '#c4c4c0', darkgrey: '#6f7072', darkgray: '#6f7072', black: '#3a3a3c',
  green: '#7e9a6e', blue: '#7088a8', lightblue: '#9db8d0', pink: '#d8a5a0', salmon: '#d89a86', terracotta: '#b65f40', sand: '#dccaa0', silver: '#b4bcc2',
};
export type RGB = [number, number, number];
export function parseColour(value: string | undefined): RGB | null {
  if (!value) return null;
  let v = value.trim().toLowerCase().replace(/\s+/g, '');
  if (NAMES[v]) v = NAMES[v];
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v); if (!m) return null;
  let h = m[1]; if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
const hx = (s: string): RGB => parseColour(s)!;
export const PALETTES: Record<string, RGB[]> = {
  plaster: ['#e8dfc9', '#efe6d2', '#dcc9a0', '#e3cfa8', '#f1ead9', '#cfd8c4', '#e5c9b8', '#d8cfb8'].map(hx),
  brick: ['#a3523b', '#94483a', '#b5654a', '#8a4a3a', '#9d5a44'].map(hx),
  concrete: ['#bdbdb8', '#a8a9a6', '#c9c8c2', '#b3b4b0'].map(hx),
  glass: ['#6f8da6', '#5d7e9a', '#7a98b0', '#587a92'].map(hx),
  wood: ['#a67c52', '#8a6a45', '#b58d5f', '#7c5d3c'].map(hx),
  metal: ['#9aa4ad', '#8a949c', '#b3bcc3', '#7f8a93'].map(hx),
};
export const ROOF_PALETTES: Record<string, RGB[]> = {
  tile: ['#a8472e', '#9b3f2a', '#b4553a', '#8f3b28'].map(hx), slate: ['#4a4d52', '#585b60', '#3f4247'].map(hx),
  metal: ['#8f9aa3', '#a2abb2', '#7b858d'].map(hx), flat: ['#8d8a84', '#9b9892', '#807d77'].map(hx),
};
export const pick = <T,>(list: T[], seed: number) => list[seed % list.length];
export function hash32(s: string) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
