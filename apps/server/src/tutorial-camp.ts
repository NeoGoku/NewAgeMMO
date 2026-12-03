// Einführung: persistentes Starterlager in der Nähe der Spielerin/des Spielers (GPS und virtuell gleich), auch in ländlichen Gebieten.
import { CLASS_ARMOR, LOCS, NODES, NPCS, TUTORIAL_QUESTS } from '@nam/game-data';
import { GEO, haversine, rad, type GeoObj } from '@nam/shared';
import { sys, type Player } from './state';
import { invAdd, mkItem } from './chars';
import { T, terrainAt } from './geo-terrain';

type Camp = { lat: number; lon: number };
const TUT_STEPS = 10;
/** Weiter entfernt als das → Lager wandert zur aktuellen Position (z. B. nach Teleport oder langer Reise). */
const RELOCATE_M = 1500;
const CAMP_TTL = 90_000;
const STATION_LOC = Object.values(LOCS).find(l => l.hotspots.some(h => h.kind === 'station' && h.prof === 'alchemy'))?.id ?? 'aurelia_plaza';

export const tutActive = (p: Player) => !!p.c.tut && !p.c.tut.done;
const offset = (lat: number, lon: number, bearing: number, m: number): Camp => ({
  lat: lat + m * Math.cos(rad(bearing)) / 111320,
  lon: lon + m * Math.sin(rad(bearing)) / (111320 * Math.max(.05, Math.cos(rad(lat)))),
});
const land = (c: Camp) => terrainAt(c.lat, c.lon) !== T.water;
/** Erster Punkt auf Land (Wasser/Unbekanntes wird vermieden); sonst die Ausgangsposition. */
function landNear(lat: number, lon: number, bearings: number[], distances: number[]): Camp {
  for (const d of distances) for (const b of bearings) { const c = offset(lat, lon, b, d); if (land(c)) return c; }
  return { lat, lon };
}

/** Legt das Lager an oder verlegt es, wenn die Figur weit davon entfernt ist. */
export function ensureCamp(p: Player, lat: number, lon: number): Camp | undefined {
  const t = p.c.tut; if (!t || t.done) return undefined;
  if (!t.camp || haversine(lat, lon, t.camp.lat, t.camp.lon) > RELOCATE_M) {
    t.camp = landNear(lat, lon, [20, 110, 200, 290, 65, 155, 245, 335], [70, 100, 150, 220]);
    p.dirty = true;
  }
  return t.camp;
}

const mobAt = (id: string, lat: number, lon: number, lvl: number): GeoObj => ({ id, k: 'mob', def: 'rat', lat, lon, name: 'Ratte', lvl, fam: 'beast', role: 'normal', extra: { ttl: CAMP_TTL, tutorial: true } });
/** Persönliche Lagerobjekte: Mentorin, Ratten, Rohstoffe, Feldwerkbank. IDs enthalten die Figur → kein Konflikt zwischen Spielern. */
export function campObjects(p: Player, lat?: number, lon?: number): GeoObj[] {
  const t = p.c.tut; if (!t || t.done) return [];
  const camp = lat !== undefined && lon !== undefined ? ensureCamp(p, lat, lon) : t.camp;
  if (!camp) return [];
  const id = (s: string) => `tc:${p.c.id}:${s}`;
  const near = (b: number, d: number) => landNear(camp.lat, camp.lon, [b, b + 60, b + 120, b + 180, b + 240, b + 300], [d, d + 15, d + 30]);
  const npc = NPCS.mentor;
  const out: GeoObj[] = [{ id: id('npc'), k: 'npc', def: 'mentor', lat: camp.lat, lon: camp.lon, name: `${npc.name} · ${npc.title}`, r: 40, extra: { loc: npc.loc, services: npc.services, tutorial: true } }];
  [[45, 28], [135, 32], [225, 30], [315, 36], [90, 42]].forEach(([b, d], i) => { const c = near(b, d); out.push(mobAt(id('m' + i), c.lat, c.lon, p.c.level)); });
  (['herb', 'ore', 'wood'] as const).forEach((kind, i) => [0, 1].forEach(j => {
    const def = `n_${kind}_0`; const c = near(i * 120 + j * 55 + 20, 20 + j * 12);
    out.push({ id: id(`n:${kind}${j}`), k: 'node', def, lat: c.lat, lon: c.lon, name: NODES[def].name, extra: { ttl: CAMP_TTL, tutorial: true } });
  }));
  const st = near(180, 14);
  out.push({ id: id('st'), k: 'station', def: 'alchemy', lat: st.lat, lon: st.lon, name: 'Feldwerkbank (Alchemie)', r: 40, extra: { loc: STATION_LOC, tutorial: true } });
  return out;
}

/** Erreichbarkeit der Mentorin für Dialog/Quests (nur während der Einführung). */
export function mentorNearby(p: Player, id: string) {
  const t = p.c.tut, g = p.geo;
  if (id !== 'mentor' || !t || t.done || !t.camp || !g?.has) return false;
  return haversine(g.lat, g.lon, t.camp.lat, t.camp.lon) <= GEO.interactM + 40;
}

export const TUT_STEP_COUNT = TUT_STEPS;
export const finishTutorial = (p: Player, skipped: boolean) => {
  const t = p.c.tut; if (!t) return;
  t.done = true; t.step = TUT_STEPS; delete t.camp; p.dirty = true;
  if (!skipped) sys(p, 'Einführung abgeschlossen – viel Erfolg auf deinen Wegen!', 'quest');
};
/** Aufruf nach Quest-Abgabe: Starterrüstung (klassenpassend) und Abschluss. */
export function tutorialQuestDone(p: Player, id: string) {
  if (!p.c.tut) return;
  if (id === 't1' && !p.c.tut.done) {
    const style = CLASS_ARMOR[p.c.cls];
    if (invAdd(p.c, `a_chest_${style}_0`, 1)) p.c.mail.push({ id: 'ml_tut_' + p.c.id, from: 'Lia Wegweiser', subject: 'Starterrüstung', gold: 0, items: [mkItem(`a_chest_${style}_0`, 1)], t: Date.now() });
  }
  if (id === TUTORIAL_QUESTS[TUTORIAL_QUESTS.length - 1]) p.c.tut.step = Math.max(p.c.tut.step, TUT_STEPS - 1);
}

