/** Geografische Verankerung der Spielorte auf der realen Erde: [lat, lon, Radius in m]. Entdeckt wird ein Ort, sobald man in seinen Radius kommt. */
export const GEO_ANCHORS: Record<string, [number, number, number]> = {
  aurelia_plaza: [52.5219, 13.4132, 600], aurelia_market: [52.5236, 13.4015, 400], kessel: [52.4850, 13.4520, 500], lindenhain: [52.5163, 13.3777, 450], gildenviertel: [52.5100, 13.3900, 350],
  arena: [41.8902, 12.4922, 400], stadtpark: [52.5145, 13.3501, 900], glimmerwald: [52.4760, 13.2400, 1500], eisenzahn: [51.7990, 10.6150, 2500], schrottfeld: [52.5000, 13.4900, 700],
  port_nocturne: [53.5440, 9.9690, 1200], valdris: [41.8925, 12.4853, 800], daemonenkluft: [40.8210, 14.4260, 1200], neonkrater: [48.8800, 10.5600, 4000], kristallspitze: [47.3769, 8.5417, 900],
  schattenmoor: [53.2500, 8.9500, 3000], himmelsturm: [47.4210, 10.9850, 800], voidherz: [27.9881, 86.9250, 3000],
};
export const GEO_START: [number, number] = [52.5200, 13.4050];
export const GEO_REGIONAL_NPCS = ['mira', 'torben', 'orwin', 'ranger', 'minenmeister', 'lena', 'schmied', 'schneider', 'alchemist', 'koch', 'baumeister', 'ingenieur', 'makler', 'bankier', 'petra', 'vex', 'gildmeister', 'radler', 'biker', 'autohaus', 'stallmeister'];
const h32 = (s: string) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
/** Deterministische Kartenposition (lat, lon) für Objekte einer Stadt/Zone (NPCs, Werkstätten). */
export function placeNear(loc: string, key: string): [number, number] {
  const a = GEO_ANCHORS[loc] || GEO_ANCHORS.aurelia_plaza; const h = h32(key);
  const ang = ((h % 3600) / 3600) * 2 * Math.PI; const span = Math.max(60, Math.min(260, a[2] * 0.5)); const d = 70 + (((h >>> 12) % 1000) / 1000) * span;
  return [a[0] + (d * Math.cos(ang)) / 111320, a[1] + (d * Math.sin(ang)) / (111320 * Math.cos((a[0] * Math.PI) / 180))];
}

/** Fixed strongholds use existing PvP zones and never change their PvP rules. */
export const GEO_TERRITORIES = {
  colosseum: { loc: 'arena', name: 'Banner am Colosseum', radius: 90 },
  arenahof: { loc: 'arena', name: 'Östlicher Arenahof', radius: 65, offsetLon: .003 },
  nebelbollwerk: { loc: 'schattenmoor', name: 'Nebelbollwerk', radius: 95, offsetLon: -.006 },
  wurzelschanze: { loc: 'schattenmoor', name: 'Wurzelschanze', radius: 90, offsetLon: .006 },
  moorwacht: { loc: 'schattenmoor', name: 'Moorwacht', radius: 110 },
  arenawest: { loc: 'arena', name: 'Westtor der Arena', radius: 70, offsetLon: -.003 },
  arenaaussen: { loc: 'arena', name: 'Außenring des Colosseums', radius: 80, offsetLon: .006 },
  irrlichtfurt: { loc: 'schattenmoor', name: 'Irrlichtfurt', radius: 100, offsetLon: -.012 },
  arena_nordloge: { loc: 'arena', name: 'Nordloge des Colosseums', radius: 65, offsetLon: .0018, offsetLat: .0024 },
  moor_wehr: { loc: 'schattenmoor', name: 'Wehr am Moorkanal', radius: 95, offsetLat: .006 },
  moor_observatorium: { loc: 'schattenmoor', name: 'Moorobservatorium', radius: 80, offsetLon: .004, offsetLat: -.006 },
  rabenhorst: { loc: 'schattenmoor', name: 'Rabenhorst', radius: 85, offsetLon: .012 },
} as const;
export type GeoTerritoryId = keyof typeof GEO_TERRITORIES;
export const validGeoTerritoryId = (value: unknown): value is GeoTerritoryId =>
  typeof value === 'string' && Object.hasOwn(GEO_TERRITORIES, value);
