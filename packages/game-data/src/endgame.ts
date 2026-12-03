import { hash32 } from '@nam/shared';
import { ITEMS } from './items';
import { HAZARDS, type Hazard } from './dungeons';
/**
 * Endgame auf Stufe 100: wiederholbare Verträge, Tiefenstufen mit wöchentlichen Affixen und der Marken-Ladentisch.
 * Alles verdient man ausschließlich durch Spielen. Keine Premiumwährung, keine Saison, kein Zurücksetzen von Fortschritt:
 * die Vertragsliste wechselt täglich, bereits erreichte Werte bleiben für immer.
 */
export const MARK_ID = 'zw_mark';
ITEMS[MARK_ID] = { id: MARK_ID, name: 'Zwielichtmarke', type: 'material', tier: 9, lvl: 1, stack: 999, price: 0, tradable: false, npcStock: false,
  desc: 'Beleg erfüllter Weltenverträge. Nicht handelbar, nur im Spiel verdient. Im Marken-Ladentisch gegen Wissen, Edelsteine, Titel und Siegel tauschbar.', icon: { shape: 'gem', color: '#ffd37a' } };

export interface ContractKind { id: string; name: string; desc: string; src: 'craft' | 'house' | 'guild' | 'event' | 'trade' | 'dungeon' | 'kill' | 'pet'; n: number; marks: number; gold: number }
export const CONTRACT_KINDS: ContractKind[] = [
  { id: 'craft', name: 'Meisterauftrag', desc: 'Stelle {n} Gegenstände in einer Werkstatt her.', src: 'craft', n: 12, marks: 3, gold: 12000 },
  { id: 'house', name: 'Hauswerkstatt', desc: 'Stelle {n} Gegenstände an Werkbänken deines Hauses her.', src: 'house', n: 8, marks: 3, gold: 12000 },
  { id: 'guild', name: 'Gildendienst', desc: 'Trage {n} Fortschritt zu Gildenzielen bei.', src: 'guild', n: 15, marks: 3, gold: 10000 },
  { id: 'event', name: 'Weltenwächter', desc: 'Beteilige dich an {n} Weltereignissen.', src: 'event', n: 3, marks: 4, gold: 15000 },
  { id: 'trade', name: 'Handelsroute', desc: 'Schließe {n} Geschäfte am Markt ab.', src: 'trade', n: 4, marks: 3, gold: 8000 },
  { id: 'dungeon', name: 'Tiefenwacht', desc: 'Bezwinge {n} Dungeon-Bosse.', src: 'dungeon', n: 2, marks: 5, gold: 20000 },
  { id: 'hunt', name: 'Jagdauftrag', desc: 'Besiege {n} Gegner ab Stufe 90.', src: 'kill', n: 80, marks: 3, gold: 10000 },
  { id: 'pet', name: 'Gefährtenpflege', desc: 'Lasse {n} Pets in deinem Haus rasten.', src: 'pet', n: 4, marks: 2, gold: 6000 },
];
export const CONTRACTS_PER_DAY = 5;
export const dayOf = (t: number) => Math.floor(t / 864e5);
/** Heutige Vertragsliste: deterministisch aus dem Tag, daher für alle gleich und ohne Serverzustand. */
export function contractsFor(day: number): ContractKind[] {
  return [...CONTRACT_KINDS].sort((a, b) => hash32(`ct:${day}:${a.id}`) - hash32(`ct:${day}:${b.id}`)).slice(0, CONTRACTS_PER_DAY);
}
export const CONTRACT_KILL_MIN_LEVEL = 90;

export interface ShopEntry { id: string; name: string; cost: number; item?: { id: string; qty: number; rar?: number }; title?: string }
export const MARK_SHOP: ShopEntry[] = [
  { id: 'tome', name: 'Wissensband ×2', cost: 8, item: { id: 'tome_9', qty: 2 } },
  { id: 'prism', name: 'Resonanzprisma', cost: 12, item: { id: 'ev_prism', qty: 1 } },
  { id: 'gem', name: 'Diamant (Güte 3)', cost: 10, item: { id: 'gem_diamond_3', qty: 1 } },
  { id: 'seal', name: 'Aufstiegssiegel', cost: 10, item: { id: 'apex_seal', qty: 1 } },
  { id: 't1', name: 'Titel: Zwielichtwächter', cost: 60, title: 'Zwielichtwächter' },
  { id: 't2', name: 'Titel: Herz der Stadt', cost: 150, title: 'Herz der Stadt' },
  { id: 't3', name: 'Titel: Netzknüpfer', cost: 300, title: 'Netzknüpfer' },
];

/** Tiefenstufen: nur auf Schwierigkeit „Aufstieg“ und Stufe 100. Jede Stufe ist freiwillig; Belohnungen wachsen, nichts verfällt. */
export const DEPTH = { max: 20, hp: .1, atk: .045, marks: 4, minLevel: 100 } as const;
export const depthMult = (depth: number) => ({ hp: 1 + depth * DEPTH.hp, atk: 1 + depth * DEPTH.atk });
export interface Affix { id: string; name: string; desc: string; hazard?: Hazard; skills?: { k: 'heavy' | 'aoe' | 'stun' | 'summon' | 'enrage'; every: number; pow: number }[] }
export const AFFIXES: Affix[] = [
  { id: 'glut', name: 'Glutboden', desc: 'Kampfkammern brennen: alle zwei Sekunden Feuerschaden.', hazard: HAZARDS.burn },
  { id: 'frost', name: 'Eisatem', desc: 'Kampfkammern frieren: Kälteschaden und Verlangsamung.', hazard: HAZARDS.frost },
  { id: 'sturm', name: 'Sturmgeladen', desc: 'Elite und Bosse holen mit schweren Schlägen aus (unterbrechbar).', skills: [{ k: 'heavy', every: 7, pow: 1.5 }] },
  { id: 'splitter', name: 'Splitterbrut', desc: 'Elite und Bosse rufen regelmäßig Verstärkung.', skills: [{ k: 'summon', every: 15, pow: 1 }] },
  { id: 'eisen', name: 'Eisenwille', desc: 'Elite und Bosse betäuben regelmäßig und werden wütender.', skills: [{ k: 'stun', every: 14, pow: 1 }, { k: 'enrage', every: 18, pow: .08 }] },
  { id: 'welle', name: 'Druckwelle', desc: 'Elite und Bosse lösen Flächenschläge aus (ausweichbar).', skills: [{ k: 'aoe', every: 9, pow: 1.3 }] },
];
export const AFFIX_BY_ID: Record<string, Affix> = Object.assign(Object.create(null), Object.fromEntries(AFFIXES.map(a => [a.id, a])));
export const weekIndex = (t: number) => Math.floor((t / 864e5 + 3) / 7);
/** Zwei Affixe pro Woche, deterministisch. */
export const affixesFor = (week: number): Affix[] => [...AFFIXES].sort((a, b) => hash32(`afx:${week}:${a.id}`) - hash32(`afx:${week}:${b.id}`)).slice(0, 2);
