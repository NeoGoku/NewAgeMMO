import { masteryUnlocked } from '@nam/game-data';
import { ITEMS, RECIPES, PROFS } from '@nam/game-data';
import { ENH_MAX, enhMult, type ItemInst } from '@nam/shared';
import { H, stationOk } from './handlers';
import { sys } from './state';
import { invCount, invRemove, recalc, isEquip } from './chars';
import { profGain } from './game';
const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');
/** Experimentieren: zwei Materialien kombinieren, um verborgene Meisterrezepte zu entdecken. */
H.craftExperiment = (p, m) => {
  const prof = S(m.prof, 20), a = S(m.a, 40), b = S(m.b, 40);
  if (!PROFS.some(x => x.id === prof && x.kind === 'craft')) return 'Unbekannter Beruf';
  if (!stationOk(p, prof)) return 'Du brauchst eine Werkstatt für diesen Beruf';
  if (!ITEMS[a] || !ITEMS[b] || a === b) return 'Wähle zwei verschiedene Materialien';
  if (invCount(p.c, a) < 1 || invCount(p.c, b) < 1) return 'Material fehlt';
  const lvl = p.c.prof[prof]?.lvl ?? 1;
  const hit = Object.values(RECIPES).find(r => r.hidden && r.prof === prof && !p.c.known?.includes(r.id) && r.lvl <= lvl + 2 && r.hint && r.hint.includes(a) && r.hint.includes(b));
  invRemove(p.c, a, 1); invRemove(p.c, b, 1); p.dirty = true;
  if (!hit) { profGain(p, prof, 3); sys(p, 'Die Mischung zerfällt zu nutzlosem Staub. Kein neues Rezept.', 'sys'); return { found: null }; }
  if (Math.random() > .6) { sys(p, 'Fast! Die Reaktion war vielversprechend, aber instabil. Versuche es erneut.', 'sys'); return { found: null }; }
  (p.c.known ||= []).push(hit.id); profGain(p, prof, 20 + hit.tier * 10);
  sys(p, `Neues Rezept entdeckt: ${hit.name}!`, 'quest'); return { found: hit.id };
};
const slotOf = (p: any, uid: string): ItemInst | undefined => p.c.inventory.find((i: ItemInst) => i.uid === uid) ?? Object.values(p.c.equipment as Record<string, ItemInst>).find((i: ItemInst) => i?.uid === uid);
export const enhanceCost = (it: ItemInst) => {
  const d = ITEMS[it.id], plus = it.plus ?? 0, cloth = d.style === 'cloth';
  return { prof: cloth ? 'tailoring' : 'smithing', mat: `${cloth ? 'enhc' : 'enh'}_${d.tier}`, n: plus + 1, gold: Math.round(d.price * .12 * Math.pow(plus + 1, 1.35)) + 50, chance: plus < 4 ? 1 : [.8, .65, .5, .4, .3, .22][plus - 4] ?? .2 };
};
/** Ausrüstung verbessern (+1 bis +10): Verstärkungsstein/-garn, Gold, Werkstatt. Ab +5 droht Stufenverlust. */
H.enhance = (p, m) => {
  const it = slotOf(p, S(m.uid, 40)); if (!it || !isEquip(it.id) || !['weapon', 'armor', 'accessory'].includes(ITEMS[it.id].type)) return 'Nicht verbesserbar';
  if ((it.plus ?? 0) >= ENH_MAX) return 'Bereits auf Höchststufe';
  const c = enhanceCost(it); if (!stationOk(p, c.prof)) return `Benötigt eine Werkstatt für ${PROFS.find(x => x.id === c.prof)!.name}`;
  if (invCount(p.c, c.mat) < c.n) return `Material fehlt: ${ITEMS[c.mat].name} x${c.n}`; if (p.c.gold < c.gold) return `Benötigt ${c.gold} Gold`;
  invRemove(p.c, c.mat, c.n); p.c.gold -= c.gold; p.dirty = true;
  const ok = Math.random() < c.chance; const was = it.plus ?? 0;
  if (ok) { it.plus = was + 1; sys(p, `Verbesserung gelungen: ${ITEMS[it.id].name} +${it.plus} (×${enhMult(it.plus).toFixed(2)})`, 'loot'); }
  else { if (was >= 5) it.plus = was - 1; sys(p, `Verbesserung fehlgeschlagen${was >= 5 ? ` – Stufe sinkt auf +${it.plus}` : ' – nur Material verloren'}.`, 'err'); }
  profGain(p, c.prof, 8 + was * 6); recalc(p); return { ok, plus: it.plus ?? 0 };
};
// ---- Fertigkeiten aufwerten (Rang 1..5) ----
import { SKILLS } from '@nam/game-data';
import { SKILL_RANK_MAX, skillUpgradeCost } from '@nam/shared';
H.skillUpgrade = (p, m) => {
  const s = SKILLS[S(m.id, 40)]; if (!s || s.cls !== p.c.cls) return 'Unbekannte Fertigkeit'; if (!masteryUnlocked(s, p.c.questsDone) || p.c.level < s.lvl) return 'Noch nicht freigeschaltet';
  const rank = p.c.skillRank?.[s.id] ?? 1; if (rank >= SKILL_RANK_MAX) return 'Höchster Rang erreicht';
  const k = skillUpgradeCost(rank, s.lvl); if (p.c.level < k.level) return `Benötigt Level ${k.level}`; if (p.c.gold < k.gold) return `Benötigt ${k.gold} Gold`; if (p.c.trainExp < k.train) return `Benötigt ${k.train} Trainings-EXP`;
  p.c.gold -= k.gold; p.c.trainExp -= k.train; (p.c.skillRank ||= {})[s.id] = rank + 1; p.dirty = true; sys(p, `${s.name} ist jetzt Rang ${rank + 1}.`, 'quest'); return { rank: rank + 1 };
};
