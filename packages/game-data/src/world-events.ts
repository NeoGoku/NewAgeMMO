import type { Family } from '@nam/shared';
import { ITEMS } from './items';
import { M, type MobSkill } from './monsters';
import { NODES } from './professions';

/** Dreiphasige Weltereignisse (Phase 6). Thema richtet sich nach dem Gelände bzw. nach historischen OSM-Orten. */
export type EventTheme = 'nature' | 'urban' | 'ancient';
export interface EventThemeDef {
  id: EventTheme; name: string; color: string; fams: Family[]; prof: string; core: string; boss: string;
  titles: string[]; stages: [string, string, string]; nodeName: string; blurb: string; nodeYield: string;
}
export const EVENT_THEMES: Record<EventTheme, EventThemeDef> = {
  nature: { id: 'nature', name: 'Naturerwachen', color: '#5ee06a', fams: ['beast', 'magic'], prof: 'herbalism', core: 'ev_core_nature', boss: 'ev_boss_nature', nodeYield: 'm_herb_',
    titles: ['Erwachender Hain', 'Wilde Blüte', 'Dornenflut', 'Pilzgeflecht'], stages: ['Brut eindämmen', 'Wurzelknoten lösen', 'Hainwächter bezwingen'], nodeName: 'Wurzelknoten',
    blurb: 'Überschüssiger Äther lässt die Pflanzenwelt außer Kontrolle wachsen. Kreaturen des Waldes und botanische Ressourcen sammeln sich hier.' },
  urban: { id: 'urban', name: 'Neon-Anomalie', color: '#35e0ff', fams: ['robot', 'human', 'magic'], prof: 'engineering', core: 'ev_core_urban', boss: 'ev_boss_urban', nodeYield: 'm_ore_',
    titles: ['Funkenriss', 'Netzwerk-Resonanz', 'Datenwirbel', 'Strom-Poltergeist'], stages: ['Störwesen zerschlagen', 'Relais abschalten', 'Überlast-Kern bezwingen'], nodeName: 'Instabiles Relais',
    blurb: 'Magie und Technik schaukeln sich in den Leitungen der Stadt auf. Störwesen und technische Ressourcen entstehen.' },
  ancient: { id: 'ancient', name: 'Erwachte Wächter', color: '#f2b84a', fams: ['demon', 'magic'], prof: 'mining', core: 'ev_core_ancient', boss: 'ev_boss_ancient', nodeYield: 'm_gem_',
    titles: ['Siegel der Ahnen', 'Vergessenes Grab', 'Wächter-Erwachen', 'Stein der Schwüre'], stages: ['Wächterbrut vertreiben', 'Siegelsteine bergen', 'Ewigen Wächter bezwingen'], nodeName: 'Siegelstein',
    blurb: 'An historischen Orten erwachen uralte Wächter. Wer sie bezwingt, birgt magische Entdeckungen.' },
};
export const EVENT_THEME_IDS = Object.keys(EVENT_THEMES) as EventTheme[];

/** Zeitplan und Umfang (Server und Client verwenden dieselben Werte). */
export const WORLD_EVENT = {
  windowMs: 90 * 60e3, activeMs: 70 * 60e3, claimMs: 45 * 60e3, radiusM: 160, notifyM: 1800, listM: 3500, cellDeg: .012, density: 12,
  goals: [6, 4, 1] as const, minPoints: 20, pts: { kill: 10, harvest: 14, boss: 40 }, maxContrib: 120, groupHp: .6,
};

const tierOf = (lvl: number) => Math.min(9, Math.floor(lvl / 10));
for (const theme of Object.values(EVENT_THEMES)) {
  ITEMS[theme.core] = { id: theme.core, name: { nature: 'Hainherz', urban: 'Neonkern', ancient: 'Reliktsplitter' }[theme.id], type: 'material', tier: 5, lvl: 20, stack: 999, price: 220, tradable: true,
    desc: `Magischer Kern aus dem Ereignis „${theme.name}“. Wird für Resonanzrüstung, Veredelung und Haus-Werkstätten gebraucht.`, icon: { shape: 'essence', color: theme.color } };
  for (let t = 0; t < 10; t++) {
    const id = `n_we_${theme.id}_${t}`;
    NODES[id] = { id, prof: theme.prof, tier: t, name: theme.nodeName, yield: `${theme.nodeYield}${t}`, kind: theme.id === 'nature' ? 'herb' : 'vein', color: theme.color, ev: true };
  }
}
ITEMS.ev_dust = { id: 'ev_dust', name: 'Ätherstaub', type: 'material', tier: 3, lvl: 10, stack: 999, price: 45, tradable: true,
  desc: 'Glitzernder Rückstand magischer Spuren, die andere Spieler hinterlassen haben.', icon: { shape: 'essence', color: '#d8c8ff' } };

const H = (k: MobSkill['k'], every: number, pow: number): MobSkill => ({ k, every, pow });
M('ev_boss_nature', 'Hainwächter Verdan', 'magic', 30, 'elite', 'golem', '#58d36a', { scale: 2.1, hpMul: 1.8, tag: 'event', skills: [H('poison', 6, 1.2), H('heavy', 7, 2), H('summon', 14, 1)],
  phases: [{ hp: .6, text: 'Der Hain regeneriert sich – Wurzeln brechen aus dem Boden!', skills: [H('poison', 5, 1.4), H('heal', 12, .08), H('aoe', 9, 1.2)] },
    { hp: .25, text: 'Verdan verfällt in Raserei!', skills: [H('heavy', 4, 2.4), H('aoe', 6, 1.4), H('enrage', 16, 1)] }] });
M('ev_boss_urban', 'Überlast-Kern X-7', 'robot', 30, 'elite', 'mech', '#35e0ff', { scale: 2.1, hpMul: 1.8, tag: 'event', skills: [H('stun', 9, .8), H('aoe', 7, 1.2)],
  phases: [{ hp: .65, text: 'Der Kern schaltet auf Notstrom – Schildfelder bauen sich auf!', skills: [H('aoe', 5, 1.4), H('chill', 8, 1), H('heavy', 6, 2.2)] },
    { hp: .3, text: 'Überlast! Der Kern strahlt tödliche Energie ab!', skills: [H('aoe', 4, 1.7), H('stun', 8, .9), H('burn', 7, 1.2)] }] });
M('ev_boss_ancient', 'Ewiger Wächter Khemet', 'demon', 30, 'elite', 'titan', '#f2b84a', { scale: 2.2, hpMul: 1.8, tag: 'event', skills: [H('heavy', 6, 2.2), H('weaken', 9, 1)],
  phases: [{ hp: .7, text: 'Die Siegel zerbrechen – uralte Magie erwacht!', skills: [H('heavy', 5, 2.4), H('drain', 8, 1), H('burn', 8, 1.2)] },
    { hp: .3, text: 'Khemet beschwört die Wächter der Ahnen!', skills: [H('summon', 12, 1), H('aoe', 6, 1.5), H('heavy', 4, 2.6)] }] });

/** Rangstufen nach Beitrag (Anteil an der Gesamtleistung). */
export const EVENT_RANKS = [
  { id: 'bronze', name: 'Helfer', min: 0, mult: 1 },
  { id: 'silver', name: 'Verteidiger', min: .12, mult: 1.3 },
  { id: 'gold', name: 'Held des Ereignisses', min: .3, mult: 1.7 },
] as const;
export const eventRank = (share: number) => [...EVENT_RANKS].reverse().find(rank => share >= rank.min) ?? EVENT_RANKS[0];
export const eventNodeFor = (theme: EventTheme, level: number) => `n_we_${theme}_${tierOf(level)}`;
