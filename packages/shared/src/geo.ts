import type { GeoTravelMode } from './balance';

/** Geo-Protokoll & Hilfsfunktionen (Client + Server). Koordinaten: WGS84 Grad. */
export const GEO = {
  cellDeg: 0.0025, // ≈ 280 m Rasterzelle für dynamische Spawns
  interactM: 120, // Interaktionsradius in Metern
  encounterGraceMs: 1500, // Anlaufzeit einer Kartenbegegnung: kein Schaden, bis die Kampfansicht sichtbar ist
  maxNormalMobsVisible: 96,
  viewM: 1200, // Sichtradius für Objekte
  playerQuantDeg: 0.001, // andere Spieler nur auf ≈100 m gerundet sichtbar (Datenschutz)
  maxSpeed: { gps: 45, virtual: 30 } as Record<string, number>, // m/s Obergrenzen (Manipulationsschutz)
  spawnBucketMs: 20 * 60e3, // Spawns rotieren alle 20 Minuten
  minPosIntervalMs: 900,
  directTravelMaxM: 25_000,
  steerTickMs: 100,
  steerTimeoutMs: 500,
  roamMinM: 30, roamMaxM: 80, // Laufradius normaler Monster um ihren Heimatpunkt
};
export type GeoKind = 'mob' | 'node' | 'dungeon' | 'city' | 'house' | 'npc' | 'station' | 'poi' | 'teleporter' | 'territory' | 'event' | 'trace' | 'wanderer';
export interface GeoObj { id: string; k: GeoKind; def: string; lat: number; lon: number; name: string; lvl?: number; fam?: string; role?: string; r?: number; extra?: any }
export interface GeoPlayer { id: string; name: string; cls: string; lvl: number; lat: number; lon: number }
export interface GeoCoord { lat: number; lon: number }
export interface GeoRoute { id: string; points: GeoCoord[]; direct?: true }
export interface GeoRoutePreview extends GeoRoute {
  target: GeoCoord; mode: GeoTravelMode; totalM: number; etaSeconds: number; speedMps: number; label?: string;
}
export interface GeoTravelView {
  id: string; mode: GeoTravelMode; status: 'moving' | 'paused' | 'arrived';
  target: GeoCoord; direct?: true; remainingM: number; totalM: number; etaSeconds: number;
}
export interface SavedGeoTrip extends GeoRoute {
  target: GeoCoord; mode: GeoTravelMode; speedMps: number; progressM: number; startedAt: number | null;
}
export interface GeoPosition {
  lat: number; lon: number; mode: 'gps' | 'virtual'; dest: { lat: number; lon: number } | null;
  speed: number; etaSeconds: number; flags: string[]; gpsM: number; dayM: number; regionLabel: string;
  travel?: GeoTravelView | null; travelModes?: GeoTravelMode[];
}
/** Server→Client: geo{me,objs,players,rev}, geoMotion{position}, geoRoute{route}.
 * Client→Server: geoRoutePreview{lat,lon,mode,direct?,refresh?}, geoRouteStart{lat,lon,mode,direct?,previewId?}, geoRoutePause{}, geoRouteResume{}, geoRouteCancel{}.
 * Other map controls: geoConsent{on,gps}, geoPos{lat,lon,acc,mode}, geoSteer{north,east,mode?}, geoInteract{id}, geoWipe{}. */
export const R_EARTH = 6371008.8;
export const rad = (d: number) => d * Math.PI / 180;
export const wrapLon = (longitude: number) => ((longitude + 180) % 360 + 360) % 360 - 180;
export function haversine(aLat: number, aLon: number, bLat: number, bLon: number) {
  const dLat = rad(bLat - aLat), dLon = rad(bLon - aLon); const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2; return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(s)));
}
export const cellOf = (lat: number, lon: number) => [Math.floor(lat / GEO.cellDeg), Math.floor(lon / GEO.cellDeg)] as const;
export const cellId = (cy: number, cx: number) => `${cy}:${cx}`;
export function moveToward(lat: number, lon: number, tLat: number, tLon: number, meters: number) { const d = haversine(lat, lon, tLat, tLon); if (d <= meters) return { lat: tLat, lon: tLon, arrived: true }; const f = meters / d; return { lat: lat + (tLat - lat) * f, lon: wrapLon(lon + wrapLon(tLon - lon) * f), arrived: false }; }
export const quant = (v: number, q: number) => Math.round(v / q) * q;
export function hash32(s: string) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Laufradius eines Monsters (30–80 m), stabil pro Objekt-ID. */
export const roamRadius = (id: string) => GEO.roamMinM + hash32('roam:' + id) % (GEO.roamMaxM - GEO.roamMinM + 1);
/**
 * Deterministische Streifbewegung um den Heimatpunkt: zwei überlagerte Sinusbahnen (Perioden 2–4 Minuten, ≈ 1–3 m/s).
 * Server (Interaktion/Sichtfilter) und Client (Animation) berechnen dieselbe Position aus der Serverzeit.
 */
export function roamPos(id: string, homeLat: number, homeLon: number, radius: number, t: number): { lat: number; lon: number } {
  const h = hash32('roamp:' + id);
  const p1 = 120_000 + (h % 60_000), p2 = 140_000 + ((h >>> 8) % 100_000), a = ((h >>> 3) % 628) / 100, b = ((h >>> 13) % 628) / 100;
  const k = radius * 0.7;
  const east = k * Math.sin((2 * Math.PI * t) / p1 + a), north = k * Math.sin((2 * Math.PI * t) / p2 + b);
  return { lat: homeLat + north / 111320, lon: homeLon + east / (111320 * Math.cos((homeLat * Math.PI) / 180)) };
}
