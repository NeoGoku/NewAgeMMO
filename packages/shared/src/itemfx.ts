import type { ItemInst } from './types';
/** Zusätzliche Gegenstandseffekte: zufällige Affixe, Sockel/Edelsteine, Verzauberungen, Unikat-Effekte. Alles Prozent-Modifikatoren (Bruchteile). */
export type ModKey = 'atkPct' | 'defPct' | 'hpPct' | 'critAdd' | 'dodgeAdd' | 'speedPct' | 'lifesteal' | 'thorns' | 'pen' | 'res_fire' | 'res_ice' | 'res_shadow' | 'res_nature' | 'res_arcane' | 'res_holy';
export type Mods = Partial<Record<ModKey, number>>;
export const MOD_NAMES: Record<ModKey, string> = { atkPct: 'Schaden', defPct: 'Rüstung', hpPct: 'Leben', critAdd: 'Krit. Chance', dodgeAdd: 'Ausweichen', speedPct: 'Angriffstempo', lifesteal: 'Lebensraub', thorns: 'Dornen', pen: 'Durchdringung',
  res_fire: 'Feuerresistenz', res_ice: 'Eisresistenz', res_shadow: 'Schattenresistenz', res_nature: 'Naturresistenz', res_arcane: 'Arkanresistenz', res_holy: 'Lichtresistenz' };
/** Anzeige: critAdd/dodgeAdd sind Punkte, alles andere Bruchteile. */
export const fmtMod = (k: ModKey, v: number) => k === 'critAdd' || k === 'dodgeAdd' ? `+${v.toFixed(1)}` : `+${(v * 100).toFixed(1)} %`;
/** Affix-Tabelle: Grundwert bei Stufe 1 und Zuwachs je Itemstufe. Name = deutsches Präfix/Suffix. */
export const AFFIXES: { k: ModKey; base: number; per: number; name: string }[] = [
  { k: 'atkPct', base: .012, per: .0004, name: 'des Zorns' }, { k: 'defPct', base: .015, per: .0005, name: 'der Standhaftigkeit' }, { k: 'hpPct', base: .015, per: .0005, name: 'der Vitalität' },
  { k: 'critAdd', base: 1, per: .04, name: 'der Präzision' }, { k: 'dodgeAdd', base: .8, per: .025, name: 'der Gewandtheit' }, { k: 'speedPct', base: .01, per: .0003, name: 'der Eile' },
  { k: 'lifesteal', base: .005, per: .00015, name: 'des Blutdursts' }, { k: 'thorns', base: .01, per: .0004, name: 'der Dornen' }, { k: 'pen', base: .01, per: .0004, name: 'der Durchschlagskraft' },
  { k: 'res_fire', base: .02, per: .0007, name: 'der Glutwehr' }, { k: 'res_ice', base: .02, per: .0007, name: 'der Frostwehr' }, { k: 'res_shadow', base: .02, per: .0007, name: 'der Schattenwehr' },
  { k: 'res_nature', base: .02, per: .0007, name: 'der Naturwehr' }, { k: 'res_arcane', base: .02, per: .0007, name: 'der Arkanwehr' }, { k: 'res_holy', base: .02, per: .0007, name: 'der Lichtwehr' },
];
export const AFFIX_MAX = 4;
export const affixValue = (k: ModKey, lvl: number, roll: number) => { const a = AFFIXES.find(x => x.k === k)!; return +((a.base + a.per * lvl) * (.7 + .6 * roll)).toFixed(4); };
/** Edelsteine: 6 Arten × 5 Güten. Wert wächst je Güte. */
export const GEM_KINDS: { id: string; name: string; color: string; k: ModKey; base: number }[] = [
  { id: 'ruby', name: 'Rubin', color: '#ff4d5e', k: 'atkPct', base: .015 }, { id: 'sapphire', name: 'Saphir', color: '#4da6ff', k: 'hpPct', base: .02 }, { id: 'topaz', name: 'Topas', color: '#ffe14d', k: 'critAdd', base: 1.2 },
  { id: 'emerald', name: 'Smaragd', color: '#4dff8a', k: 'pen', base: .012 }, { id: 'amethyst', name: 'Amethyst', color: '#b05cff', k: 'lifesteal', base: .006 }, { id: 'diamond', name: 'Diamant', color: '#e8f4ff', k: 'defPct', base: .02 },
];
export const GEM_GRADES = ['Rissig', 'Rein', 'Makellos', 'Strahlend', 'Perfekt'];
export const gemId = (kind: string, grade: number) => `gem_${kind}_${grade}`;
export const gemMod = (kind: string, grade: number): Mods => { const g = GEM_KINDS.find(x => x.id === kind); return g ? { [g.k]: +(g.base * (1 + (grade - 1) * .8)).toFixed(4) } : {}; };
export const parseGem = (id: string): { kind: string; grade: number } | null => { const m = /^gem_([a-z]+)_([1-5])$/.exec(id); return m ? { kind: m[1], grade: +m[2] } : null; };
/** Verzauberungen: ein Zauber je Gegenstand, Stärke wächst mit der Itemstufe. */
export const ENCHANTS: Record<string, { name: string; mods: (lvl: number) => Mods; weapon?: boolean }> = {
  flame: { name: 'Flammen', mods: l => ({ atkPct: .02 + l * .0004, res_fire: .06 + l * .0008 }) }, frost: { name: 'Frost', mods: l => ({ atkPct: .02 + l * .0004, res_ice: .06 + l * .0008 }) },
  shadow: { name: 'Schatten', mods: l => ({ lifesteal: .004 + l * .0001, res_shadow: .06 + l * .0008 }) }, nature: { name: 'Natur', mods: l => ({ hpPct: .02 + l * .0004, res_nature: .06 + l * .0008 }) },
  arcane: { name: 'Arkan', mods: l => ({ pen: .02 + l * .0003, res_arcane: .06 + l * .0008 }) }, holy: { name: 'Licht', mods: l => ({ defPct: .02 + l * .0004, res_holy: .06 + l * .0008 }) },
};
/** Unikat-Effekte legendärer Gegenstände (ItemDef.fx). */
export const UNIQUE_FX: Record<string, { name: string; desc: string; mods: Mods }> = {
  shadowhunt: { name: 'Jagd der Schatten', desc: 'Lebensraub und Durchdringung', mods: { lifesteal: .03, pen: .08, res_shadow: .15 } },
  ashlord: { name: 'Herz der Glut', desc: 'Mehr Schaden und Feuerresistenz', mods: { atkPct: .1, res_fire: .25, thorns: .05 } },
  guardian: { name: 'Urschild', desc: 'Rüstung, Leben und Dornen', mods: { defPct: .12, hpPct: .1, thorns: .08 } },
  voidmother: { name: 'Umarmung der Leere', desc: 'Schaden, Krit. und Lebensraub', mods: { atkPct: .08, critAdd: 6, lifesteal: .03, res_shadow: .2 } },
  dungeon: { name: 'Kerkerbeute', desc: 'Kleiner Allround-Bonus', mods: { atkPct: .04, defPct: .04, hpPct: .04 } },
  voidwalker: { name: 'Leerenwandler', desc: 'Tempo und Ausweichen', mods: { speedPct: .08, dodgeAdd: 4, pen: .05 } },
};
export const SOCKET_MAX = 3;
export const socketsForRarity = (rar: number) => rar >= 4 ? 3 : rar >= 3 ? 2 : rar >= 2 ? 1 : 0;
const add = (t: Mods, m: Mods, mul = 1) => { for (const k in m) t[k as ModKey] = (t[k as ModKey] || 0) + (m as any)[k] * mul; };
/** Summe aller Zusatzmodifikatoren eines Gegenstands (Affixe, Edelsteine, Verzauberung, Unikat). */
export function itemMods(it: ItemInst, def: { lvl: number; fx?: string }): Mods {
  const t: Mods = {};
  for (const [k, v] of it.aff || []) t[k as ModKey] = (t[k as ModKey] || 0) + v;
  for (const g of it.sock || []) { const p = g && parseGem(g); if (p) add(t, gemMod(p.kind, p.grade)); }
  if (it.ench && ENCHANTS[it.ench]) add(t, ENCHANTS[it.ench].mods(def.lvl));
  if (def.fx && UNIQUE_FX[def.fx]) add(t, UNIQUE_FX[def.fx].mods);
  return t;
}
export const addMods = add;
