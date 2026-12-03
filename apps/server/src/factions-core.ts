import { FACTION_IDS, FACTION_INFLUENCE, FACTION_PERK_RANK, FACTION_TITLES, GEO_ANCHORS, factionMark, factionRankIndex, type FactionId } from '@nam/game-data';
import { BAL } from '@nam/shared';
import { G, now, sys, type Player } from './state';

/**
 * Regionaler Einfluss der drei Fraktionen. Rasterzellen von etwa 5 km; Werte klingen langsam ab (kein Saisonende, kein Reset).
 * Leichtgewichtig gehalten (nur State), damit EXP-/Quest-Code ihn ohne Importzyklen nutzen kann.
 */
export interface Region { v: Record<FactionId, number>; t: number }
const COLLECTION = 'finfluence';
const regions = new Map<string, Region>();
const dirty = new Set<string>();
let savedAt = 0;
const zero = (): Record<FactionId, number> => ({ rat: 0, syndikat: 0, union: 0 });
export const regionKey = (lat: number, lon: number) => `${Math.floor(lat / FACTION_INFLUENCE.cellDeg)}:${Math.floor(lon / FACTION_INFLUENCE.cellDeg)}`;
const decayed = (r: Region, t: number): Record<FactionId, number> => {
  const f = Math.exp(-FACTION_INFLUENCE.decayPerDay * Math.max(0, t - r.t) / 864e5);
  return { rat: r.v.rat * f, syndikat: r.v.syndikat * f, union: r.v.union * f };
};
export async function restoreInfluence() {
  regions.clear();
  for (const doc of await G.store.all<Region & { id?: string }>(COLLECTION)) {
    const key = (doc as any)?.id;
    if (typeof key === 'string' && doc.v && Number.isFinite(doc.t)) regions.set(key, { v: { rat: +doc.v.rat || 0, syndikat: +doc.v.syndikat || 0, union: +doc.v.union || 0 }, t: doc.t });
  }
}
export function saveInfluence(force = false) {
  const t = Date.now();
  if (!dirty.size || (!force && t - savedAt < 5000)) return;
  savedAt = t;
  for (const key of [...dirty]) { dirty.delete(key); const r = regions.get(key); if (r) void G.store.put(COLLECTION, key, { id: key, ...r }).catch(() => dirty.add(key)); }
}
export const resetInfluenceForTest = () => { regions.clear(); dirty.clear(); };

/** Standing einer Rasterzelle: Werte, Anteile und die herrschende Fraktion (Anteil ≥ 40 %, Vorsprung ≥ 10 %). */
export function standingAt(lat: number, lon: number, t = now()) {
  const key = regionKey(lat, lon), r = regions.get(key);
  const values = r ? decayed(r, t) : zero();
  const total = FACTION_IDS.reduce((s, f) => s + values[f], 0);
  const shares = Object.fromEntries(FACTION_IDS.map(f => [f, total > 0 ? values[f] / total : 0])) as Record<FactionId, number>;
  const ranked = [...FACTION_IDS].sort((a, b) => values[b] - values[a]);
  const [first, second] = ranked;
  const ruler = values[first] >= FACTION_INFLUENCE.minPoints && shares[first] >= FACTION_INFLUENCE.minShare && shares[first] - shares[second] >= FACTION_INFLUENCE.lead ? first : undefined;
  return { key, values, shares, total, ruler };
}
/** Einfluss hinzufügen. Dominanz wird gedämpft (weiche Grenze), die Gesamtmenge je Zelle ist begrenzt. */
export function addInfluence(lat: number, lon: number, faction: FactionId, pts: number, t = now()) {
  if (!FACTION_IDS.includes(faction) || !(pts > 0) || !Number.isFinite(lat) || !Number.isFinite(lon)) return 0;
  const key = regionKey(lat, lon), cur = regions.get(key), values = cur ? decayed(cur, t) : zero();
  const total = FACTION_IDS.reduce((s, f) => s + values[f], 0);
  let gain = pts;
  if (total > 120 && values[faction] / total > FACTION_INFLUENCE.softCapShare) gain *= .5;
  values[faction] += gain;
  const sum = FACTION_IDS.reduce((s, f) => s + values[f], 0);
  if (sum > FACTION_INFLUENCE.regionCap) for (const f of FACTION_IDS) values[f] *= FACTION_INFLUENCE.regionCap / sum;
  regions.set(key, { v: values, t }); dirty.add(key);
  return gain;
}
export function positionOf(p: Player): [number, number] | undefined {
  const g = p.geo;
  if (g?.has && Number.isFinite(g.lat)) return [g.lat, g.lon];
  const a = GEO_ANCHORS[p.loc];
  return a ? [a[0], a[1]] : undefined;
}
export const repOf = (p: Player, f: FactionId) => p.c.rep[f] ?? 0;
export const rankOfFaction = (p: Player, f: FactionId) => factionRankIndex(repOf(p, f));

/** Regionale Wirkung für diesen Spieler: nur wenn seine Ruf-Stufe in der herrschenden Fraktion mindestens „Vertrauensperson“ ist. */
export function regionPerk(p: Player, t = now()): { faction: FactionId; exp: number; gold: number; discount: number } | undefined {
  const at = positionOf(p); if (!at) return;
  const { ruler } = standingAt(at[0], at[1], t);
  if (!ruler || rankOfFaction(p, ruler) < FACTION_PERK_RANK) return;
  return { faction: ruler, ...FACTION_INFLUENCE.perk };
}
/** Marken (täglich begrenzt) für einen Beitrag. */
export function awardMarks(p: Player, faction: FactionId, n: number) {
  const day = Math.floor(now() / 864e5), c = p.c;
  if (c.facDay?.day !== day) c.facDay = { day, n: 0 };
  const give = Math.max(0, Math.min(n, FACTION_INFLUENCE.marksPerDay - c.facDay.n));
  if (!give) return 0;
  c.facDay.n += give;
  const have = c.inventory.find(i => i.id === factionMark(faction));
  const fresh = { uid: `fm_${faction}_${now()}_${Math.floor(Math.random() * 1e9)}`, id: factionMark(faction), rar: 0 as const, qty: give };
  if (have) have.qty += give;
  else if (c.inventory.length < BAL.invSize) c.inventory.push(fresh);
  else c.mail.push({ id: `ml_${fresh.uid}`, from: 'Fraktion', subject: 'Fraktionsmarken', gold: 0, items: [fresh], t: now() });
  return give;
}
/** Titel der erreichten Ränge freischalten. */
export function syncFactionTitles(p: Player) {
  for (const f of FACTION_IDS) {
    const r = rankOfFaction(p, f);
    for (let i = 1; i <= r; i++) { const title = FACTION_TITLES[f][i]; if (title && !p.c.titles.includes(title)) { p.c.titles.push(title); sys(p, `Neuer Titel: ${title}`, 'quest'); } }
  }
}
/** Beitrag eines Spielers: erhöht regionalen Einfluss, Ruf (optional) und Marken. */
export function factionContribute(p: Player, faction: FactionId, pts: number, opts: { rep?: number; at?: [number, number]; marks?: number } = {}) {
  const at = opts.at ?? positionOf(p); if (!at) return 0;
  const gain = addInfluence(at[0], at[1], faction, pts);
  if (opts.rep) p.c.rep[faction] = (p.c.rep[faction] || 0) + opts.rep;
  awardMarks(p, faction, opts.marks ?? Math.max(1, Math.round(pts / 6)));
  syncFactionTitles(p);
  p.dirty = true;
  return gain;
}
/** Die Fraktion mit dem höchsten Ruf (für Erfolge); ohne Ruf die Fraktion der aktuellen Herrschaft. */
export function topFaction(p: Player): FactionId {
  return [...FACTION_IDS].sort((a, b) => repOf(p, b) - repOf(p, a))[0];
}
