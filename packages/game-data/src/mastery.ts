import type { ClassId } from '@nam/shared';
import { CLASS_IDS } from '@nam/shared';
import { MOBS } from './monsters';
import { SPECIES } from './pets';
import { RUNS, DIFF_IDS } from './dungeons';
import { CHAPTERS, campaignQuestId } from './campaign';
/**
 * Klassenmeisterschaft (alle 8 Klassen) und Sammlungen.
 * Meisterschaft wächst durch Spielen (Kämpfe, Bosse, Dungeons, Verträge). Belohnungen sind Titel, Trainings-EXP und Zusatzpunkte –
 * keine Kampfwerte, die andere Klassen oder Spielweisen abwerten. Sammlungen zählen Fortschritt, den das Spiel ohnehin erfasst.
 */
export const MASTERY_MAX = 10;
export const MASTERY_XP = { kill: 1, elite: 4, boss: 30, dungeon: 80, contract: 60, chapter: 120 } as const;
export const masteryNeed = (rank: number) => Math.round(300 * Math.pow(rank, 1.7));
export const MASTERY_RANK_NAMES = ['Novize', 'Lehrling', 'Adept', 'Geselle', 'Veteran', 'Experte', 'Meister', 'Großmeister', 'Erzmeister', 'Legende'] as const;
export const CLASS_NOUN: Record<ClassId, string> = { dark_mage: 'der Schatten', light_mage: 'des Lichts', archer: 'der Bögen', shield_sword: 'von Schild und Schwert', dual_sword: 'der Doppelklingen', healer: 'der Heilkunst', summoner: 'der Rufe', tank: 'der Wacht' };
export const masteryTitle = (cls: ClassId, rank: number) => `${MASTERY_RANK_NAMES[rank - 1]} ${CLASS_NOUN[cls]}`;
export interface MasteryReward { gold: number; train: number; stat: number; title: boolean }
export const masteryReward = (rank: number): MasteryReward => ({ gold: rank * 2500, train: rank * 40, stat: rank % 2 === 0 ? 1 : 0, title: rank >= 3 });
/** Rang zu gegebenen EP (0..MASTERY_MAX). */
export function masteryRank(xp: number) { let r = 0; while (r < MASTERY_MAX && xp >= masteryNeed(r + 1)) r++; return r; }
export const MASTERY_TITLES: Record<ClassId, string[]> = Object.fromEntries(CLASS_IDS.map(c => [c, Array.from({ length: MASTERY_MAX }, (_, i) => masteryTitle(c, i + 1))])) as Record<ClassId, string[]>;

export interface CollectionDef { id: string; cat: 'bestiary' | 'boss' | 'pets' | 'dungeon' | 'campaign'; name: string; desc: string; kind: 'kills' | 'species' | 'clears' | 'quests'; ids: string[]; reward: { gold: number; train: number; stat: number; title?: string } }
export const COLLECTIONS: CollectionDef[] = [];
const col = (c: CollectionDef) => { COLLECTIONS.push(c); };
const normals = Object.values(MOBS).filter(m => m.role !== 'boss' && !m.tag);
for (let d = 0; d < 10; d++) {
  const ids = normals.filter(m => m.lvl >= d * 10 + (d ? 0 : 1) && m.lvl < (d + 1) * 10 + (d === 9 ? 1 : 0)).map(m => m.id);
  if (ids.length) col({ id: `bestiary_${d + 1}`, cat: 'bestiary', name: `Bestiarium Stufe ${d * 10 || 1}–${(d + 1) * 10}`, desc: 'Besiege jede Kreatur dieser Stufenspanne mindestens einmal.', kind: 'kills', ids,
    reward: { gold: 3000 * (d + 1), train: 60 * (d + 1), stat: d >= 4 ? 1 : 0 } });
}
const bosses = Object.values(MOBS).filter(m => m.role === 'boss' || m.tag === 'legendary').map(m => m.id);
col({ id: 'bosses', cat: 'boss', name: 'Bossjäger', desc: 'Besiege jeden Boss und jeden legendären Gegner.', kind: 'kills', ids: bosses, reward: { gold: 80000, train: 900, stat: 3, title: 'Bossjäger' } });
col({ id: 'pets', cat: 'pets', name: 'Menagerie', desc: 'Besitze mindestens ein Pet jeder Art. Einmal erfasste Arten bleiben gezählt.', kind: 'species', ids: Object.keys(SPECIES), reward: { gold: 30000, train: 400, stat: 2, title: 'Menageriemeister' } });
col({ id: 'dungeons', cat: 'dungeon', name: 'Tiefenläufer', desc: 'Schließe jeden Dungeon mindestens einmal auf Normal ab.', kind: 'clears', ids: Object.keys(RUNS).map(l => `${l}:normal`), reward: { gold: 25000, train: 300, stat: 1, title: 'Tiefenläufer' } });
col({ id: 'dungeons_apex', cat: 'dungeon', name: 'Aufstiegsmeister', desc: 'Schließe jeden Dungeon auf der Schwierigkeit Aufstieg ab.', kind: 'clears', ids: Object.keys(RUNS).map(l => `${l}:apex`), reward: { gold: 120000, train: 1500, stat: 3, title: 'Aufstiegsmeister' } });
col({ id: 'campaign', cat: 'campaign', name: 'Chronist der Zwielichtjahre', desc: 'Schließe alle zehn Kapitel der Kampagne ab.', kind: 'quests', ids: CHAPTERS.map(c => campaignQuestId(c.n, 3)), reward: { gold: 150000, train: 2000, stat: 5, title: 'Chronist der Zwielichtjahre' } });
export const COLLECTION_BY_ID: Record<string, CollectionDef> = Object.assign(Object.create(null), Object.fromEntries(COLLECTIONS.map(c => [c.id, c])));
export { DIFF_IDS };
