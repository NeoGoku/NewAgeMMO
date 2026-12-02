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
  // Putz: mitteleuropäische Pastell- und Gründerzeitfarben (Ocker, Creme, Salbei, Rosé, Hellgrau, Terrakotta)
  plaster: ['#eadfc6', '#f0e6cf', '#dcc596', '#e6cfa3', '#f3ecdc', '#cdd6bf', '#e7c8b6', '#d9d0bd', '#e9d79a', '#d8b98a', '#c9d3d6', '#efdcc8', '#d7a58a', '#bfc7b0', '#f1e3b8', '#e2cdbd', '#d6c19a', '#c9b48a', '#e8d2b0', '#b9c7c4', '#e4b7a0', '#f2d9a8', '#cfd8c8', '#dfc7b0'].map(hx),
  // Backstein: Norddeutscher Klinker rot/braun/gelb/dunkel
  brick: ['#a3523b', '#94483a', '#b5654a', '#8a4a3a', '#9d5a44', '#b8794f', '#c79a6a', '#7d4538', '#a85f45', '#c4a373', '#6f3e34', '#b36b50', '#d0b48a', '#8e5646'].map(hx),
  concrete: ['#bdbdb8', '#a8a9a6', '#c9c8c2', '#b3b4b0', '#d3d1c9', '#9fa09c'].map(hx),
  glass: ['#7a98b0', '#6d8fa8', '#86a3b6', '#6a8aa0', '#8aa7a8'].map(hx),
  wood: ['#a67c52', '#8a6a45', '#b58d5f', '#7c5d3c', '#c09a6b'].map(hx),
  metal: ['#a3acb4', '#939da5', '#b9c1c8', '#868f98', '#a8a49a'].map(hx),
};
export const ROOF_PALETTES: Record<string, RGB[]> = {
  tile: ['#b04e33', '#a24430', '#bd5c3e', '#98402c', '#c06a44', '#8e4a38', '#7a3a2c', '#c97a52', '#6b4a40'].map(hx), slate: ['#5a5d62', '#686b70', '#4d5055', '#74777c', '#3f4247', '#6a6f78'].map(hx),
  metal: ['#a5afb7', '#b4bcc2', '#8f9aa3', '#7f9a8c'].map(hx), flat: ['#8d8a84', '#9b9892', '#807d77', '#a29e96'].map(hx),
};
/** Farbkorrektur: leichte Variation von Helligkeit und Sättigung, damit Straßenzüge nicht uniform wirken. */
export function varyColour(c: RGB, r: () => number, amount = 0.07): RGB {
  const l = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], k = 1 + (r() - 0.5) * 2 * amount, s = 1 + (r() - 0.5) * amount * 2.5;
  return c.map(v => Math.min(1, Math.max(0, (l + (v - l) * s) * k))) as RGB;
}
export const pick = <T,>(list: T[], seed: number) => list[seed % list.length];
export function hash32(s: string) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
