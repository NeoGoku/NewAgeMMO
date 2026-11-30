import { boundaries, classIn, fill, flatten, land, line, places, poi, roads, type Ctx, type StyleDef } from './kit';
import { categoryColor, iconSprites, pattern, rng, strokeGlyph } from './sprites';

/** West Coast – heller Stadtatlas im Open-World-Spielkartenstil: flache Farben, helle Straßen, kräftiges Wasser, runde Marker. */
const P = {
  bg: '#f1ecda', residential: '#ece6d2', commercial: '#e7e0c9', industrial: '#e0dccd', civic: '#eee8d4', park: '#b4d49a', cemetery: '#bdd6a4',
  wood: '#9cc486', grass: '#bddb9f', farmland: '#dcdea6', sand: '#f3e7bd', rock: '#cfcbbd', wetland: '#b2d3b2', ice: '#f1f4f1'
};
const retro: Record<string, string> = { food: '#e8702a', shop: '#e9a820', health: '#d94040', edu: '#3f7fd0', green: '#4c9a3c', transit: '#3a5fb8', car: '#7a7f88', money: '#3f9f6c', culture: '#8a5cb8', lodging: '#d46aa4', sport: '#e0892b', civic: '#5a6270', dot: '#7a808a' };

export const westCoast: StyleDef = {
  id: 'west-coast',
  background: P.bg,
  sprites: [
    ...iconSprites({
      prefix: 'wc', size: 28, frame: (g, s, cat) => {
        // rundes Marker-Abzeichen mit weißem Ring und weichem Schatten
        g.fillStyle = 'rgba(40,36,24,0.28)'; g.beginPath(); g.arc(s / 2 + 0.8, s / 2 + 1.6, s / 2 - 2, 0, 7); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 1.5, 0, 7); g.fill();
        g.fillStyle = retro[cat]; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 4, 0, 7); g.fill();
        strokeGlyph(g, cat, s * 0.26, s * 0.26, s * 0.48, '#ffffff', 1.8);
      }
    }),
    pattern('wc-hatch', 8, (g, w) => { g.strokeStyle = 'rgba(40,70,110,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, w); g.lineTo(w, 0); g.stroke(); }),
    pattern('wc-grain', 32, (g, w) => { const r = rng(7); for (let i = 0; i < 46; i++) { g.fillStyle = r() < 0.5 ? 'rgba(60,70,40,0.16)' : 'rgba(255,255,230,0.12)'; g.fillRect(Math.floor(r() * w), Math.floor(r() * w), 1, 1); } })
  ],
  extrusion: ctx => ({
    color: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, ctx.c('#e6dfc4'), 15, ctx.c('#d6ceb0'), 40, ctx.c('#b4bcc0'), 100, ctx.c('#8fb4d2')], opacity: 0.95, vertical: true
  }),
  layers: (ctx: Ctx) => flatten(
    !ctx.overlay && land(ctx, { ...P, base: P.bg }),
    !ctx.overlay && [
      fill('theme-water', 'water', 0, { 'fill-color': ctx.c('#86b9e6') }),
      line('theme-water-shore', 'water', 5, { 'line-color': ctx.c('#5d97cf'), 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.6, 16, 2] }),
      line('theme-waterway', 'waterway', 9, { 'line-color': ctx.c('#6aa6dc'), 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.8, 18, 5] }),
      fill('theme-aeroway', 'aeroway', 10, { 'fill-color': ctx.c('#cfcbbd') })
    ],
    boundaries(ctx, { color: '#8a8470', w: 1.3 }, { color: '#a39d86', w: 1, dash: [6, 2, 1, 2] }),
    !ctx.overlay && !ctx.extruded && fill('theme-building', 'building', 14.5, { 'fill-color': ctx.c('#d8cdae'), 'fill-outline-color': ctx.c('#bdb08e'), 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 16, 1] }),
    !ctx.overlay && [
      // Bahn: schwarz-weiße Schwellenoptik
      line('theme-rail-bed', 'transportation', 10, { 'line-color': ctx.c('#8f8975'), 'line-width': 2.6 }, {}, classIn('rail', 'transit')),
      line('theme-rail', 'transportation', 10, { 'line-color': ctx.c('#ffffff'), 'line-width': 1.4, 'line-dasharray': [2, 2] }, {}, classIn('rail', 'transit')),
      line('theme-path', 'transportation', 15, { 'line-color': ctx.c('#a69a74'), 'line-width': 1.2, 'line-dasharray': [1, 2] }, {}, classIn('path'))
    ],
    roads(ctx, {
      cap: 'round', join: 'round', overlayOpacity: 0.95,
      tiers: {
        service: { color: '#ffffff', casing: '#c3bca3', w: 0.35, cw: 0.5, z: 15 },
        minor: { color: '#ffffff', casing: '#c3bca3', w: 0.6, cw: 0.55, z: 12 },
        tertiary: { color: '#ffffff', casing: '#b8b196', w: 0.9, cw: 0.6, z: 10.5 },
        secondary: { color: '#fff1b8', casing: '#b3a77a', w: 1.2, cw: 0.65, z: 8.5 },
        primary: { color: '#ffe27a', casing: '#a8955a', w: 1.55, cw: 0.7, z: 6 },
        trunk: { color: '#ffc95c', casing: '#a07f3f', w: 1.85, cw: 0.75, z: 5 },
        motorway: { color: '#ffae45', casing: '#9a6a2f', w: 2.2, cw: 0.8, z: 4 }
      }
    }),
    places(ctx, { font: 'Noto Sans Bold', strong: 'NAM Block Regular', color: '#3a3528', sub: '#6a6350', halo: '#ffffff', haloW: 2, upper: false, spacing: 0.02, k: 1 }),
    poi(ctx, { prefix: 'wc', font: 'Noto Sans Bold', color: '#3a3528', halo: '#ffffff', haloW: 1.8, size: 0.95, textFrom: 16.4 })
  )
};
void categoryColor;
