import { ITEMS } from './items';
import { RECIPES, type Recipe } from './professions';
import { EVENT_THEMES, EVENT_THEME_IDS, type EventTheme } from './world-events';

/**
 * Phase 7: Veredelungsketten aus Ereigniskernen.
 * Kern + Ätherstaub -> Resonanzfokus (je Thema) -> Resonanzprisma (alle drei Themen) -> Resonanzrüstung (3 Güten),
 * außerdem Möbel (Werkstatt, Schrein, Ruheplatz) und Resonanzfutter für Pets.
 */
export const RESONANCE_PROF: Record<EventTheme, string> = { nature: 'alchemy', urban: 'engineering', ancient: 'smithing' };
export const RESONANCE_SET_NAME: Record<EventTheme, string> = { nature: 'Hainresonanz', urban: 'Neonresonanz', ancient: 'Wächterresonanz' };
/** Güten der Resonanzrüstung: Materialstufe, Berufsstufe, Wertzuschlag gegenüber der Basisstufe. */
export interface ResonanceGrade { grade: number; tier: number; prof: number; boost: number; core: number; focus: number; prism: number; dust: number; mats: number; name: string }
export const RESONANCE_GRADES: ResonanceGrade[] = [
  { grade: 1, tier: 4, prof: 25, boost: 1.10, core: 3, focus: 0, prism: 0, dust: 4, mats: 3, name: 'I' },
  { grade: 2, tier: 6, prof: 50, boost: 1.14, core: 4, focus: 1, prism: 0, dust: 6, mats: 3, name: 'II' },
  { grade: 3, tier: 8, prof: 75, boost: 1.18, core: 6, focus: 2, prism: 1, dust: 8, mats: 4, name: 'III' },
];
export const RESONANCE_SLOTS = ['head', 'chest', 'legs', 'boots', 'gloves'] as const;
export const RESONANCE_STYLES = [{ style: 'plate', prof: 'smithing', mat: 'i_ingot_', tag: 'Platte' }, { style: 'cloth', prof: 'tailoring', mat: 'i_cloth_', tag: 'Stoff' }] as const;

export const resonanceFocus = (theme: EventTheme) => `ev_focus_${theme}`;
export const RESONANCE_PRISM = 'ev_prism';
export const resonanceFood = (theme: EventTheme) => `petfood_res_${theme}`;
export const resonanceGearId = (theme: EventTheme, grade: number, slot: string, style: string) => `res_${theme}_${grade}_${slot}_${style}`;
export const isResonanceGear = (id: string) => id.startsWith('res_');

const rec = (r: Omit<Recipe, 'hidden' | 'hint'>) => { RECIPES[r.id] = r; };

for (const theme of EVENT_THEME_IDS) {
  const def = EVENT_THEMES[theme];
  const focus = resonanceFocus(theme);
  ITEMS[focus] = { id: focus, name: `Resonanzfokus (${def.name})`, type: 'material', tier: 6, lvl: 30, stack: 999, price: 900, tradable: true,
    desc: `Veredelter Kern des Themas „${def.name}“. Wird für Resonanzrüstung höherer Güte, Prisma und Möbel gebraucht.`, icon: { shape: 'essence', color: def.color } };
  const aux = theme === 'nature' ? { id: 'm_ess_5', n: 2 } : theme === 'urban' ? { id: 'i_ingot_5', n: 2 } : { id: 'm_gem_5', n: 2 };
  rec({ id: `r_${focus}`, prof: RESONANCE_PROF[theme], lvl: 20, name: ITEMS[focus].name, tier: 5, sec: 30, exp: 70,
    in: [{ id: def.core, n: 2 }, { id: 'ev_dust', n: 4 }, aux], out: { id: focus, n: 1 } });

  // Pet-Futter: Pet-Pflege und Ereignisse hängen zusammen.
  const food = resonanceFood(theme);
  ITEMS[food] = { id: food, name: `Resonanzfutter (${def.name})`, type: 'consumable', tier: 6, lvl: 20, stack: 99, price: 260, tradable: true,
    desc: 'Gibt dem aktiven Pet sehr viel EXP und Energie.', icon: { shape: 'food', color: def.color }, use: { petFood: 520 } } as any;
  rec({ id: `r_${food}`, prof: 'husbandry', lvl: 30, name: ITEMS[food].name, tier: 5, sec: 22, exp: 60,
    in: [{ id: def.core, n: 1 }, { id: 'ev_dust', n: 2 }, { id: 'm_meat', n: 3 }, { id: 'm_herb_5', n: 2 }], out: { id: food, n: 4 } });

  for (const g of RESONANCE_GRADES) for (const slot of RESONANCE_SLOTS) for (const st of RESONANCE_STYLES) {
    const base = ITEMS[`a_${slot}_${st.style}_${g.tier}`];
    const id = resonanceGearId(theme, g.grade, slot, st.style);
    const up = (v?: number) => v === undefined ? undefined : Math.round(v * g.boost);
    ITEMS[id] = { ...base, id, name: `${RESONANCE_SET_NAME[theme]} ${g.name}: ${base.name.split('-').slice(1).join('-') || base.name}`, set: `res_${theme}`,
      def: up(base.def), mdef: up(base.mdef), hp: up(base.hp), res: up(base.res), atk: up(base.atk), price: 0, npcStock: false, tradable: true,
      desc: `${RESONANCE_SET_NAME[theme]} (${st.tag}). Drei Teile aktivieren den Bonus des Satzes.`, icon: { ...base.icon, color: def.color } };
    const inn = [{ id: def.core, n: g.core }, { id: 'ev_dust', n: g.dust }, { id: `${st.mat}${g.tier}`, n: g.mats }];
    if (g.focus) inn.push({ id: focus, n: g.focus });
    if (g.prism) inn.push({ id: RESONANCE_PRISM, n: g.prism });
    rec({ id: `r_${id}`, prof: st.prof, lvl: g.prof, name: ITEMS[id].name, tier: g.tier, in: inn, out: { id, n: 1 }, sec: 30 + g.grade * 20, exp: 40 + g.grade * 40 });
  }
}
ITEMS[RESONANCE_PRISM] = { id: RESONANCE_PRISM, name: 'Resonanzprisma', type: 'material', tier: 8, lvl: 60, stack: 99, price: 4200, tradable: true,
  desc: 'Bündelt Natur, Neon und Relikt. Gebraucht für Resonanzrüstung Güte III und Meistermöbel.', icon: { shape: 'gem', color: '#fff2c8' } };
rec({ id: `r_${RESONANCE_PRISM}`, prof: 'alchemy', lvl: 45, name: 'Resonanzprisma', tier: 7, sec: 60, exp: 160,
  in: [...EVENT_THEME_IDS.map(t => ({ id: resonanceFocus(t), n: 1 })), { id: 'ev_dust', n: 10 }], out: { id: RESONANCE_PRISM, n: 1 } });

// Möbel: Werkstatt (alle Handwerksberufe zuhause), Schrein (Kräuter + Ätherstaub), Beacon, Relief, Pet-Ruheplatz.
const furn = (id: string, prof: string, lvl: number, inn: [string, number][], tier: number) =>
  rec({ id: `r_${id}`, prof, lvl, name: ITEMS[id].name, tier, in: inn.map(([i, n]) => ({ id: i, n })), out: { id, n: 1 }, sec: 90, exp: 140 });
const cores = (n: number): [string, number][] => EVENT_THEME_IDS.map(t => [EVENT_THEMES[t].core, n]);
furn('furn_res_altar', 'building', 60, [...cores(4), ...EVENT_THEME_IDS.map(t => [resonanceFocus(t), 1] as [string, number]), ['i_plank_6', 8], ['i_cloth_5', 4]], 7);
furn('furn_res_grove', 'building', 40, [[EVENT_THEMES.nature.core, 6], [resonanceFocus('nature'), 2], ['i_plank_5', 6], ['m_herb_5', 6]], 5);
furn('furn_res_beacon', 'engineering', 40, [[EVENT_THEMES.urban.core, 4], [resonanceFocus('urban'), 1], ['i_ingot_5', 4]], 5);
furn('furn_res_relic', 'smithing', 40, [[EVENT_THEMES.ancient.core, 4], [resonanceFocus('ancient'), 1], ['i_ingot_5', 4], ['m_gem_5', 2]], 5);
furn('furn_res_perch', 'husbandry', 35, [[EVENT_THEMES.nature.core, 3], ['i_leather_4', 4], ['i_plank_4', 3]], 5);

/** Berufsstufe, ab der ein Resonanzrezept sichtbar wird (für UI-Gruppierung). */
export const resonanceRecipes = () => Object.values(RECIPES).filter(r => r.id.startsWith('r_res_') || r.id.startsWith('r_ev_') || r.id.startsWith('r_petfood_res_') || r.id.startsWith('r_furn_res_'));

/** Dritte Spezialisierung: Resonanzmeister. Wirkt auf Resonanz-Rezepte wie auf alle Rezepte des Berufs, bleibt aber schwächer als die Fachpfade. */
import { PROF_SPECS } from './professions';
for (const prof of ['smithing', 'tailoring']) PROF_SPECS[prof].push({ id: 'res', name: 'Resonanzmeister', desc: 'Bessere Seltenheitschancen und 10 % Chance, Material zu sparen.', rar: 1, save: .1 });
for (const prof of ['alchemy', 'engineering', 'husbandry']) PROF_SPECS[prof].push({ id: 'res', name: 'Resonanzmeister', desc: '12 % Chance auf doppelte Ausbeute, 8 % Chance, Material zu sparen.', dbl: .12, save: .08 });
