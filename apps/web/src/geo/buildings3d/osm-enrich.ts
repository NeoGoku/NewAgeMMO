import { centroidOf, pointInRing, bboxOf } from './shape';
import type { OsmTags, Pt, RawBuilding } from './types';
import type { Anchor } from './tiles';
import { timeoutSignal, toLocal } from './tiles';

/**
 * Optionale Anreicherung mit OSM-Tags (Stockwerke, Material, Dachform, Farbe) über Overpass (freier, öffentlicher Dienst).
 * Die Grundrisse selbst kommen aus den Vektorkacheln; Tags werden über den Schwerpunkt zugeordnet. Fehlt die Antwort, bleibt
 * die deterministische Ableitung aus Höhe und Grundriss bestehen.
 */
const ENDPOINT = 'https://overpass-api.de/api/interpreter';
const KEEP = ['building', 'building:levels', 'building:material', 'building:colour', 'roof:shape', 'roof:height', 'roof:colour', 'roof:material', 'height', 'min_height', 'building:height', 'start_date', 'building:facade:colour', 'building:architecture', 'roof:levels', 'shop', 'amenity'];
export interface OsmWay { ring: Pt[]; bbox: [number, number, number, number]; tags: OsmTags }

/** Wandelt eine Overpass-Antwort (`out tags geom`) in Grundrisse mit Tags um. */
export function parseOverpass(json: any, a: Anchor): OsmWay[] {
  const out: OsmWay[] = [];
  for (const el of json?.elements ?? []) {
    if (el.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 4 || !el.tags?.building) continue;
    const tags: OsmTags = {}; for (const k of KEEP) if (typeof el.tags[k] === 'string') tags[k] = el.tags[k];
    const ring = el.geometry.map((g: { lat: number; lon: number }) => toLocal(a, g.lon, g.lat));
    out.push({ ring, bbox: bboxOf(ring), tags });
  }
  return out;
}
/** Ordnet Tags zu: Schwerpunkt des Kachelgebäudes liegt im OSM-Grundriss. */
export function applyTags(buildings: RawBuilding[], ways: OsmWay[]): RawBuilding[] {
  const n: RawBuilding[] = [];
  for (const b of buildings) {
    if (b.tags) continue; const c = centroidOf(b.rings[0]);
    const w = ways.find(w => c[0] >= w.bbox[0] && c[0] <= w.bbox[2] && c[1] >= w.bbox[1] && c[1] <= w.bbox[3] && pointInRing(c[0], c[1], w.ring));
    if (w) { b.tags = w.tags; n.push(b); }
  }
  return n;
}
export const overpassQuery = (s: number, w: number, n: number, e: number) => `[out:json][timeout:20];way["building"](${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)});out tags geom;`;

const CELL = 0.004; // ≈ 450 m
const done = new Map<string, OsmWay[] | null>();
/** Beim Wechsel des Ankers verfallen die lokalen Koordinaten der Zwischenspeicher. */
export const resetEnrichment = () => { done.clear(); queue.length = 0; };
let busy = false; const queue: string[] = [];
export const cellKey = (lat: number, lon: number) => `${Math.floor(lat / CELL)}:${Math.floor(lon / CELL)}`;
/** Fordert (gedrosselt, seriell) Tags für den Bereich an; ruft `onReady` mit den Wegen der Zelle auf. */
export function requestEnrichment(lat: number, lon: number, anchor: Anchor, onReady: (ways: OsmWay[]) => void, endpoint = ENDPOINT) {
  const key = cellKey(lat, lon); if (done.has(key)) { const hit = done.get(key); if (hit) onReady(hit); return; }
  if (queue.includes(key)) return; queue.push(key);
  const run = async () => {
    if (busy) return; busy = true;
    while (queue.length) {
      const k = queue.shift()!; const [ri, ci] = k.split(':').map(Number);
      try {
        const s = ri * CELL, w = ci * CELL;
        const r = await fetch(endpoint, { method: 'POST', body: 'data=' + encodeURIComponent(overpassQuery(s, w, s + CELL, w + CELL)), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: timeoutSignal(20_000) });
        if (!r.ok) throw new Error('Overpass ' + r.status);
        const ways = parseOverpass(await r.json(), anchor); done.set(k, ways); onReady(ways);
      } catch { done.set(k, null); setTimeout(() => done.delete(k), 5 * 60_000); }
      await new Promise(res => setTimeout(res, 1500));
    }
    busy = false;
  };
  void run();
}
