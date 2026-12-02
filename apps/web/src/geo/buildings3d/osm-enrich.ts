import { OPEN_OVERPASS, OverpassPool, readOverpassJson } from '@nam/shared';
import { centroidOf, pointInRing, bboxOf } from './shape';
import type { OsmTags, Pt, RawBuilding } from './types';
import type { Anchor } from './tiles';
import { toLocal } from './tiles';

/**
 * Optionale Anreicherung mit OSM-Tags (Stockwerke, Material, Dachform, Farbe) über Overpass (freier, öffentlicher Dienst).
 * Die Grundrisse selbst kommen aus den Vektorkacheln; Tags werden über den Schwerpunkt zugeordnet. Fehlt die Antwort, bleibt
 * die deterministische Ableitung aus Höhe und Grundriss bestehen.
 */
const providers = new OverpassPool(OPEN_OVERPASS);
const KEEP = ['building', 'building:levels', 'building:material', 'building:colour', 'roof:shape', 'roof:height', 'roof:colour', 'roof:material', 'height', 'min_height', 'building:height', 'start_date', 'building:facade:colour', 'building:architecture', 'roof:levels', 'shop', 'amenity'];
export interface OsmWay { ring: Pt[]; bbox: [number, number, number, number]; tags: OsmTags }

/** Wandelt eine Overpass-Antwort (`out tags geom`) in Grundrisse mit Tags um. */
export function parseOverpass(json: any, a: Anchor): OsmWay[] {
  const out: OsmWay[] = [];
  for (const el of json?.elements ?? []) {
    if (el?.type !== 'way' || !Array.isArray(el.geometry) || el.geometry.length < 4 || !el.tags?.building) continue;
    if (!el.geometry.every((g: { lat?: number; lon?: number } | null) => Number.isFinite(g?.lat) && Number.isFinite(g?.lon))) continue;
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
export const overpassQuery = (s: number, w: number, n: number, e: number) => `[out:json][timeout:6][maxsize:2097152];way["building"](${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)});out tags geom 250;`;

const CELL = 0.004; // ≈ 450 m
const done = new Map<string, { data?: { elements: unknown[] }; until: number }>();
const queue = new Map<string, { anchor: Anchor; ready: (ways: OsmWay[]) => void }>();
let running = false;
let generation = 0;

// Cached responses use geographic coordinates so they survive a change of map anchor.
export const resetEnrichment = () => { generation++; queue.clear(); };
export const cellKey = (lat: number, lon: number) => `${Math.floor(lat / CELL)}:${Math.floor(lon / CELL)}`;

export function requestEnrichment(lat: number, lon: number, anchor: Anchor, ready: (ways: OsmWay[]) => void) {
  const key = cellKey(lat, lon);
  const cached = done.get(key);
  if (cached && cached.until > Date.now()) {
    if (cached.data) ready(parseOverpass(cached.data, anchor));
    return;
  }
  if (queue.has(key)) return;
  if (queue.size >= 24) return;
  queue.set(key, { anchor, ready });
  if (running) return;
  running = true;
  void (async () => {
    try {
      for (const [k, listeners] of queue) {
        const current = generation;
        const [row, column] = k.split(':').map(Number);
        const s = row * CELL, w = column * CELL;
        const data = await providers.query(overpassQuery(s, w, s + CELL, w + CELL), 7500, async response => {
          const value = await readOverpassJson(response, 256 * 1024);
          if (!value?.remark && Array.isArray(value?.elements) && value.elements.length <= 250) return { elements: value.elements };
        }, [s, w, s + CELL, w + CELL]);
        done.delete(k);
        if (done.size >= 48) done.delete(done.keys().next().value!);
        done.set(k, { data, until: Date.now() + (data ? 24 * 3600_000 : 5 * 60_000) });
        if (queue.get(k) === listeners) queue.delete(k);
        if (data && current === generation) {
          listeners.ready(parseOverpass(data, listeners.anchor));
        }
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    } finally { running = false; }
  })().catch(error => console.warn('OSM building enrichment:', error));
}
