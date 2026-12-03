import { ITEMS } from './items';
import { FACTION_TRACKS, FACTION_RANKS } from './progression';
import type { EventTheme } from './world-events';

/** Phase 8: regionaler Fraktionseinfluss, Fraktionsausrüstung und Kosmetik. Kein Ruf sperrt einen anderen: jede Fraktion lässt sich vollständig erreichen. */
export type FactionId = keyof typeof FACTION_TRACKS;
export const FACTION_IDS = Object.keys(FACTION_TRACKS) as FactionId[];
export const EVENT_FACTION: Record<EventTheme, FactionId> = { nature: 'rat', urban: 'union', ancient: 'syndikat' };
export const FACTION_INFLUENCE = {
  cellDeg: .05, decayPerDay: .04, minShare: .4, lead: .1, minPoints: 60, softCapShare: .7, regionCap: 6000,
  perk: { exp: .05, gold: .05, discount: .1 },
  /** Einfluss je Beitrag; Ruf (Quest) zählt ×. */
  pts: { quest: 2, event: 22, achievement: 8, guildHour: 14, guildObjective: 60, territory: 40 },
  marksPerDay: 14,
};
export const FACTION_PERK_RANK = 1;

export interface FactionGearDef { id: string; faction: FactionId; rank: number; slot: string; marks: number; gold: number }
const SLOTS: [string, number][] = [['head', 1], ['chest', 2], ['gloves', 1], ['legs', 2], ['boots', 1]];
export const factionMark = (f: FactionId) => `fac_mark_${f}`;
export const FACTION_GEAR: FactionGearDef[] = [];
const STYLE: Record<FactionId, 'plate' | 'cloth'> = { rat: 'cloth', syndikat: 'cloth', union: 'plate' };
for (const f of FACTION_IDS) {
  const track = FACTION_TRACKS[f];
  ITEMS[factionMark(f)] = { id: factionMark(f), name: `Marke: ${track.name}`, type: 'material', tier: 3, lvl: 1, stack: 999, price: 0, tradable: false, npcStock: false,
    desc: `Wird für Beiträge zum Einfluss des ${track.name} verliehen. Tauscht beim Gesandten gegen Ausrüstung und Kosmetik.`, icon: { shape: 'gem', color: track.color } };
  for (let r = 1; r < FACTION_RANKS.length; r++) {
    const tier = Math.min(9, Math.floor(FACTION_RANKS[r].level / 10));
    for (const [slot, w] of SLOTS) {
      const base = ITEMS[`a_${slot}_${STYLE[f]}_${tier}`];
      const id = `fac_${f}_${r}_${slot}`;
      const up = (v?: number) => (v === undefined ? undefined : Math.round(v * (1.06 + r * .02)));
      ITEMS[id] = { ...base, id, name: `${track.name}: ${FACTION_RANKS[r].name} · ${base.name.split('-').slice(1).join('-') || base.name}`, set: `fac_${f}`, tradable: false, npcStock: false, price: 0,
        def: up(base.def), mdef: up(base.mdef), hp: up(base.hp), res: up(base.res), atk: up(base.atk), desc: `Ausrüstung der Fraktion ${track.name}. Drei Teile aktivieren den Fraktionsbonus.`, icon: { ...base.icon, color: track.color } };
      FACTION_GEAR.push({ id, faction: f, rank: r, slot, marks: 6 * r * w, gold: Math.round(base.price * 4) });
    }
  }
}
export interface FactionCosmetic { id: string; faction: FactionId; rank: number; name: string; color: string; marks: number }
export const FACTION_COSMETICS: FactionCosmetic[] = FACTION_IDS.flatMap(f => [
  { id: `${f}_sigil`, faction: f, rank: 1, name: `Siegel · ${FACTION_TRACKS[f].name}`, color: FACTION_TRACKS[f].color, marks: 20 },
  { id: `${f}_aura`, faction: f, rank: 2, name: `Aura · ${FACTION_TRACKS[f].name}`, color: FACTION_TRACKS[f].color, marks: 60 },
  { id: `${f}_crest`, faction: f, rank: 3, name: `Wappen · ${FACTION_TRACKS[f].name}`, color: FACTION_TRACKS[f].color, marks: 150 },
]);
export const FACTION_TITLES: Record<FactionId, string[]> = {
  rat: ['', 'Siegelhüter', 'Archivar des Rates', 'Ehrenmagier'],
  syndikat: ['', 'Schattenläufer', 'Routenmeister', 'Pate der Gassen'],
  union: ['', 'Schraubenmeister', 'Netzwerkwart', 'Ehrentechniker'],
};
export const factionRankIndex = (rep: number) => { let r = 0; for (let i = 0; i < FACTION_RANKS.length; i++) if (rep >= FACTION_RANKS[i].rep) r = i; return r; };
