import { boundaries, classIn, fill, flatten, land, line, places, poi, roads, type Ctx, type StyleDef } from './kit';
import { iconSprites, strokeGlyph } from './sprites';

/** Metro (ID metro-noir) – helle, klare Navigationskarte: weiße Straßen, sanfte Flächen, frisches Wasser, runde Piktogramme. */
const P = {
  bg: '#eceff3', residential: '#e6e9ee', commercial: '#dfe3e9', industrial: '#dcdfe4', civic: '#e4e8ed', park: '#cfe8c6', cemetery: '#c8e0c1',
  wood: '#bcdcb3', grass: '#d4ecca', farmland: '#e9ecd6', sand: '#f1ebd0', rock: '#d9dadc', wetland: '#c6e0d5', ice: '#f4f8fb'
};

export const metroNoir: StyleDef = {
  id: 'metro-noir',
  background: P.bg,
  sprites: iconSprites({
    prefix: 'mn', size: 24, frame: (g, s, cat) => {
      g.fillStyle = 'rgba(30,40,60,0.22)'; g.beginPath(); g.arc(s / 2 + 0.5, s / 2 + 1.2, s / 2 - 2, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 1.5, 0, 7); g.fill();
      g.strokeStyle = '#b4bcc8'; g.lineWidth = 1; g.stroke();
      strokeGlyph(g, cat, s * 0.24, s * 0.24, s * 0.52, '#3a4352', 1.7);
    }
  }),
  extrusion: ctx => ({
    color: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, ctx.c('#e2e6ec'), 30, ctx.c('#cfd5de'), 80, ctx.c('#b4bdca'), 200, ctx.c('#8c98aa')], opacity: 0.94, vertical: true
  }),
  layers: (ctx: Ctx) => flatten(
    !ctx.overlay && land(ctx, { ...P, base: P.bg }),
    !ctx.overlay && [
      fill('theme-water', 'water', 0, { 'fill-color': ctx.c('#a9d2f0') }),
      line('theme-water-shore', 'water', 8, { 'line-color': ctx.c('#86b8e0'), 'line-width': 1 }),
      line('theme-waterway', 'waterway', 10, { 'line-color': ctx.c('#8cc0e8'), 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 18, 3] })
    ],
    boundaries(ctx, { color: '#8a93a2', w: 0.9, dash: [6, 3] }),
    // reduzierte Gebäude: nur Blockumriss, keine Füllung bis Straßenzoom
    !ctx.overlay && !ctx.extruded && fill('theme-building', 'building', 14, { 'fill-color': ctx.c('#d5dae2'), 'fill-outline-color': ctx.c('#bcc4d0'), 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14.4, 0, 15.2, 1] }),
    !ctx.overlay && [
      line('theme-rail', 'transportation', 11, { 'line-color': ctx.c('#8f98a6'), 'line-width': 0.9, 'line-dasharray': [5, 3] }, {}, classIn('rail', 'transit')),
      line('theme-path', 'transportation', 16, { 'line-color': ctx.c('#b0b8c4'), 'line-width': 0.8 }, {}, classIn('path'))
    ],
    roads(ctx, {
      cap: 'butt', join: 'round', overlayOpacity: 0.8,
      tiers: {
        service: { color: '#ffffff', w: 0.3, z: 15.5, casing: '#d5dae2', cw: 0.4 },
        minor: { color: '#ffffff', w: 0.55, z: 13, casing: '#ccd2dc', cw: 0.45 },
        tertiary: { color: '#ffffff', w: 0.8, z: 11.5, casing: '#c3cad6', cw: 0.5 },
        secondary: { color: '#fff0bf', w: 1.15, z: 9, casing: '#c8b98a', cw: 0.5 },
        primary: { color: '#ffdd88', w: 1.9, z: 6, casing: '#c4a35c', cw: 0.55 },
        trunk: { color: '#ffc65f', w: 2.3, z: 5, casing: '#bf8f3f', cw: 0.55 },
        motorway: { color: '#ffa940', w: 2.7, z: 4, casing: '#b36f22', cw: 0.55 }
      }
    }),
    places(ctx, { font: 'Noto Sans Regular', strong: 'Noto Sans Bold', color: '#2b3342', sub: '#6a7486', halo: '#ffffff', haloW: 1.6, upper: true, spacing: 0.18, k: 0.85 }),
    poi(ctx, { prefix: 'mn', font: 'Noto Sans Regular', color: '#4a5466', halo: '#ffffff', haloW: 1.4, size: 0.9, textFrom: 17 })
  )
};
