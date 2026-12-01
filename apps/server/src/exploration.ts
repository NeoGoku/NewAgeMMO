import { expToNext } from '@nam/shared';
import { sys, type Player } from './state';
import { invAdd, gainExp } from './chars';
import { addFx } from './game';
import { guildQuestAdd } from './guild-quest';
export const EXPLORE_KINDS = ['spring', 'cache', 'shrine', 'ruins'] as const;
export const EXPLORE_NAMES: Record<string, string> = { spring: 'Magische Quelle', cache: 'Verlassenes Versteck', shrine: 'Alter Schrein', ruins: 'Vergessene Ruine' };
const EXPLORER_TITLES: [number, string][] = [[25, 'Spurensucher'], [100, 'Kartograf'], [400, 'Weltenwanderer']];
/** Fundorte auf der Karte: Belohnung skaliert mit der Spielerstufe, an jedem Ort der Welt. */
export function explorePoi(p: Player, kind: string): string {
  const lvl = p.c.level, t = Math.min(9, Math.floor(lvl / 10)); let msg: string;
  if (kind === 'workshopCache') {
    invAdd(p.c, `m_wood_${t}`, 3);
    invAdd(p.c, `m_ore_${t}`, 3);
    invAdd(p.c, `m_herb_${t}`, 3);
    msg = 'Verborgene Werkstoffkiste: Rohstoffe für deine Werkstatt';
  }
  else if (kind === 'cache') { const g = 40 * lvl + 100; p.c.gold += g; invAdd(p.c, `pot_hp_${t}`, 3); invAdd(p.c, `m_gem_${t}`, 2); invAdd(p.c, `m_ess_${t}`, 2); invAdd(p.c, `i_ingot_${t}`, 3); msg = `Verlassenes Versteck: +${g} Gold, Tränke, Edelsteine, Essenzen und Barren`; }
  else if (kind === 'shrine') { addFx(p.fx, 'b_atk', 1200, .1); addFx(p.fx, 'b_def', 1200, .1); p.c.trainExp += 40 + lvl * 2; msg = 'Alter Schrein: +10 % Schaden und Rüstung für 20 Min., Trainings-EXP'; }
  else if (kind === 'ruins') { const g = 25 * lvl + 50; p.c.gold += g; invAdd(p.c, `tome_${t}`, 1); gainExp(p, expToNext(lvl) * .06); msg = `Vergessene Ruine: ${g} Gold, ein Wissensband und Erfahrung`; }
  else { p.c.hp = p.st.maxHp; p.c.res = p.st.maxRes; const g = 20 + lvl * 5; p.c.gold += g; msg = `Magische Quelle: voll erholt, +${g} Gold`; }
  const n = +(p.c.choices.explored || 0) + 1; p.c.choices.explored = String(n); sys(p, msg, 'loot'); guildQuestAdd(p, 'gather', 1);
  for (const [need, title] of EXPLORER_TITLES) if (n >= need && !p.c.titles.includes(title)) { p.c.titles.push(title); sys(p, `Neuer Titel: ${title}`, 'quest'); }
  p.dirty = true; return msg;
}
