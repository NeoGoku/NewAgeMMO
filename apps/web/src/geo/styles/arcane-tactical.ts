import { boundaries, classIn, fill, flatten, land, line, places, poi, roads, SOURCE, type Ctx, type L, type StyleDef } from './kit';
import { iconSprites, strokeGlyph } from './sprites';

/**
 * Arcane Tactical – Urban Fantasy 2030: taktische Nachtkarte in Marine/Schiefer mit violetten Ley-Linien (Hauptachsen, Schienen, Wasserwege
 * leuchten als Energiebahnen) und pulsierenden Anomalien an Wahrzeichen und Gotteshäusern. Reine Kartenebenen auf OpenFreeMap-Vektorkacheln,
 * keine zusätzlichen Assets; die Animation (`ANOMALY_LAYERS`) läuft nur bei hoher Grafikstufe.
 */
const P = {
  bg: '#070b16', residential: '#0e1424', commercial: '#121a30', industrial: '#0b101c', civic: '#10172b', park: '#0a2230', cemetery: '#0a1c2a',
  wood: '#08202c', grass: '#0a2430', farmland: '#0d1520', sand: '#151b2a', rock: '#0f1522', wetland: '#0a2433', ice: '#18202f'
};
const tac: Record<string, string> = { food: '#ffb25c', shop: '#9fd0ff', health: '#ff6a8a', edu: '#7fe3ff', green: '#6dffb0', transit: '#9b8cff', car: '#c4a8ff', money: '#6dffe0', culture: '#ff7fe6', lodging: '#d8a6ff', sport: '#ffc27a', civic: '#cfe6ff', dot: '#9aa8ff' };
const LEY = '#b266ff', LEY_CORE = '#e9d2ff', ANOMALY = '#42f5ff';
export const ANOMALY_LAYERS = ['theme-anomaly-halo', 'theme-anomaly-core'] as const;

export const arcaneTactical: StyleDef = {
  id: 'arcane-tactical',
  background: P.bg,
  sprites: iconSprites({
    prefix: 'at', size: 32, frame: (g, s, cat) => {
      g.save();
      g.shadowColor = tac[cat]; g.shadowBlur = 5;
      g.strokeStyle = tac[cat]; g.lineWidth = 1.5; g.beginPath();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6, x = s / 2 + Math.cos(a) * (s / 2 - 3), y = s / 2 + Math.sin(a) * (s / 2 - 3); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.closePath(); g.stroke();
      strokeGlyph(g, cat, s * 0.3, s * 0.3, s * 0.4, '#ffffff', 1.4);
      g.restore();
    }
  }),
  extrusion: ctx => ({
    color: ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, ctx.c('#141c34'), 25, ctx.c('#1f2b52'), 70, ctx.c('#3a4a8c'), 180, ctx.c('#8f7bff')], opacity: 0.92, vertical: true
  }),
  layers: (ctx: Ctx) => flatten(
    !ctx.overlay && land(ctx, { ...P, base: P.bg }),
    !ctx.overlay && [
      line('theme-settlement-edge', 'landuse', 8, { 'line-color': ctx.c('#5a6cc8'), 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.5, 16, 1.3], 'line-opacity': 0.35 }, {}, classIn('residential', 'commercial', 'retail', 'suburb', 'neighbourhood')),
      fill('theme-water', 'water', 0, { 'fill-color': ctx.c('#06263a') }),
      line('theme-water-shore-glow', 'water', 6, { 'line-color': ctx.c(ANOMALY), 'line-width': 4, 'line-blur': 4, 'line-opacity': 0.35 }),
      line('theme-water-shore', 'water', 4, { 'line-color': ctx.c('#4fe0ff'), 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.5, 16, 1.4], 'line-opacity': 0.85 }),
      line('theme-waterway', 'waterway', 9, { 'line-color': ctx.c('#2bb6d8'), 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.6, 18, 3] }),
      fill('theme-aeroway', 'aeroway', 10, { 'fill-color': ctx.c('#121a30') })
    ],
    boundaries(ctx, { color: '#7f8cff', w: 1.1, glow: '#5a4cff' }, { color: '#4a58a8', w: 0.8, dash: [3, 3] }),
    !ctx.overlay && !ctx.extruded && [
      fill('theme-building', 'building', 14, { 'fill-color': ctx.c('#16203c'), 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, 1] }),
      line('theme-building-edge', 'building', 15, { 'line-color': ctx.c('#6f7fe6'), 'line-width': 0.7, 'line-opacity': 0.55 })
    ],
    // Ley-Linien: breite weiche Bahn + heller Kern entlang der Hauptachsen, Schienen und größeren Wasserwege
    !ctx.overlay && [
      line('theme-ley-aura', 'transportation', 6, { 'line-color': ctx.c(LEY), 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 3, 12, 9, 17, 22], 'line-blur': ['interpolate', ['linear'], ['zoom'], 6, 3, 17, 12], 'line-opacity': 0.28 }, { 'line-cap': 'round', 'line-join': 'round' }, classIn('motorway', 'trunk', 'primary', 'rail')),
      line('theme-ley-core', 'transportation', 6, { 'line-color': ctx.c(LEY_CORE), 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.5, 12, 1, 17, 2.2], 'line-opacity': 0.7 }, { 'line-cap': 'round' }, classIn('motorway', 'trunk', 'rail')),
      line('theme-rail-glow', 'transportation', 10, { 'line-color': ctx.c('#6f7fff'), 'line-width': 3, 'line-blur': 3, 'line-opacity': 0.3 }, {}, classIn('rail', 'transit')),
      line('theme-rail', 'transportation', 10, { 'line-color': ctx.c('#a6b2ff'), 'line-width': 1, 'line-dasharray': [4, 3] }, {}, classIn('rail', 'transit')),
      line('theme-path', 'transportation', 15, { 'line-color': ctx.c('#4a5aa8'), 'line-width': 0.8, 'line-dasharray': [1, 2] }, {}, classIn('path'))
    ],
    roads(ctx, {
      cap: 'round', join: 'round', overlayOpacity: 0.85,
      tiers: {
        service: { color: '#1f2a4c', w: 0.28, z: 15.5 },
        minor: { color: '#2c3a6c', w: 0.45, z: 13 },
        tertiary: { color: '#4152a0', w: 0.65, z: 11.5 },
        secondary: { color: '#5b6ec8', w: 0.9, z: 9 },
        primary: { color: '#8d9cff', w: 1.15, z: 6, glow: '#6a5cff' },
        trunk: { color: '#b6c0ff', w: 1.4, z: 5, glow: '#8a6cff' },
        motorway: { color: '#e6e9ff', w: 1.6, z: 4, glow: LEY }
      }
    }),
    // Anomalien: pulsierende Energieknoten an Wahrzeichen, Gotteshäusern und Denkmälern
    !ctx.overlay && [
      { id: 'theme-anomaly-halo', type: 'circle', source: SOURCE, 'source-layer': 'poi', minzoom: 11, filter: ['in', ['get', 'class'], ['literal', ['place_of_worship', 'monument', 'castle', 'attraction', 'museum', 'theatre', 'library', 'town_hall']]],
        paint: { 'circle-color': ctx.c(ANOMALY), 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 8, 17, 30], 'circle-blur': 1, 'circle-opacity': 0.28, 'circle-pitch-alignment': 'map' } } as L,
      { id: 'theme-anomaly-core', type: 'circle', source: SOURCE, 'source-layer': 'poi', minzoom: 11, filter: ['in', ['get', 'class'], ['literal', ['place_of_worship', 'monument', 'castle', 'attraction', 'museum', 'theatre', 'library', 'town_hall']]],
        paint: { 'circle-color': ctx.c('#ffffff'), 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 1.5, 17, 4], 'circle-stroke-color': ctx.c(ANOMALY), 'circle-stroke-width': 1.4, 'circle-opacity': 0.9, 'circle-pitch-alignment': 'map' } } as L
    ],
    places(ctx, { font: 'NAM Condensed Bold', color: '#cfd8ff', sub: '#8a98e0', halo: '#050814', haloW: 1.8, upper: true, spacing: 0.1, k: 0.8, glow: '#6a5cff' }),
    poi(ctx, { prefix: 'at', font: 'NAM Condensed Bold', color: '#cfd8ff', halo: '#050814', haloW: 1.6, size: 1, textFrom: 16.6, upper: true })
  )
};
