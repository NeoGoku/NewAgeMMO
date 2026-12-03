import { GEO, cellId, haversine, type GeoObj } from '@nam/shared';
import { now, type Player } from './state';

/**
 * Magische Spuren: sichtbare Nachwirkungen kürzlicher Spielaktivität. Es werden nur Zellmittelpunkte (≈ 280 m Raster) gezeigt, nie Spielerpositionen.
 * Eine Spur erscheint erst nach einer Verzögerung oder wenn mehrere Spieler beteiligt waren, und nur wenigen Spielern pro Ansicht.
 */
export type TraceKind = 'combat' | 'gather' | 'event';
const KIND_NAME: Record<TraceKind, string> = { combat: 'Kampfspuren', gather: 'Sammlerspuren', event: 'Ereignisspuren' };
export const TRACE = { lifeMs: 45 * 60e3, delayMs: 6 * 60e3, maxCells: 3000, maxShown: 5, minActs: 3, collectCooldownMs: 30 * 60e3 };
interface Cell { kind: TraceKind; acts: number; by: string[]; first: number; last: number; lat: number; lon: number }
const cells = new Map<string, Cell>();
const key = (kind: TraceKind, row: number, col: number) => `${kind}:${cellId(row, col)}`;

export function recordTrace(kind: TraceKind, lat: number, lon: number, playerId: string, weight = 1, t = now()) {
  const row = Math.floor(lat / GEO.cellDeg), col = Math.floor(lon / GEO.cellDeg), k = key(kind, row, col);
  let cell = cells.get(k);
  if (!cell || t - cell.last > TRACE.lifeMs) {
    if (cells.size >= TRACE.maxCells) pruneTraces(t);
    if (cells.size >= TRACE.maxCells) return;
    cell = { kind, acts: 0, by: [], first: t, last: t, lat: (row + .5) * GEO.cellDeg, lon: (col + .5) * GEO.cellDeg };
    cells.set(k, cell);
  }
  cell.acts += weight;
  cell.last = t;
  if (!cell.by.includes(playerId) && cell.by.length < 4) cell.by.push(playerId);
}
export function pruneTraces(t = now()) { for (const [k, c] of cells) if (t - c.last > TRACE.lifeMs) cells.delete(k); }
export const traceCount = () => cells.size;
export const clearTraces = () => cells.clear();

/** Spuren, die ein bestimmter Spieler sehen darf (nicht seine eigenen allein, erst nach Verzögerung bzw. mit mehreren Beteiligten). */
export function traceObjects(p: Player | undefined, lat: number, lon: number, radius: number = GEO.viewM, t = now()): GeoObj[] {
  const out: (GeoObj & { d: number })[] = [];
  for (const [k, c] of cells) {
    const age = t - c.last;
    if (age > TRACE.lifeMs || c.acts < TRACE.minActs) continue;
    if (p && c.by.length === 1 && c.by[0] === p.id) continue;
    if (c.by.length < 2 && t - c.first < TRACE.delayMs) continue;
    const d = haversine(lat, lon, c.lat, c.lon);
    if (d > radius) continue;
    const strength = Math.max(.1, 1 - age / TRACE.lifeMs);
    out.push({ id: 'tr:' + k, k: 'trace', def: c.kind, lat: c.lat, lon: c.lon, name: `Magische Spur · ${KIND_NAME[c.kind]}`, r: 70, d,
      extra: { kind: c.kind, strength: +strength.toFixed(2), endsAt: c.last + TRACE.lifeMs, ttl: TRACE.collectCooldownMs } });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, TRACE.maxShown).map(({ d: _d, ...o }) => o);
}

/** Regionale Erschöpfung: wiederholtes Ernten in derselben Zelle verlängert die Nachwachszeit (bis ×2), sie erholt sich mit der Zeit. Ländliche Zellen bleiben praktisch unberührt. */
const depletion = new Map<string, { n: number; at: number }>();
export function harvestRegen(lat: number, lon: number, baseMs: number, t = now()): number {
  const k = cellId(Math.floor(lat / GEO.cellDeg), Math.floor(lon / GEO.cellDeg));
  const entry = depletion.get(k) ?? { n: 0, at: t };
  entry.n = Math.max(0, entry.n - (t - entry.at) / (3 * 60e3)) + 1;
  entry.at = t;
  depletion.delete(k);
  if (depletion.size >= 4000) depletion.delete(depletion.keys().next().value!);
  depletion.set(k, entry);
  return Math.round(baseMs * (1 + Math.min(1, entry.n / 8)));
}
export const clearDepletion = () => depletion.clear();
