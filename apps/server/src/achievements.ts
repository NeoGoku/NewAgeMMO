import { ACHIEVEMENTS, ACH_BY_ID, MOBS, type AchDef } from '@nam/game-data';
import type { Character } from '@nam/shared';
import { sys, type Player } from './state';
import { FACTION_INFLUENCE } from '@nam/game-data';
import { factionContribute, topFaction } from './factions-core';
import { H } from './handlers';
const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');

export function metric(c: Character, m: AchDef['metric']): number {
  switch (m) {
    case 'kills': return Object.values(c.kills).reduce((s, n) => s + n, 0);
    case 'elites': case 'bosses': { const role = m === 'elites' ? 'elite' : 'boss'; return Object.entries(c.kills).reduce((s, [id, n]) => s + (MOBS[id]?.role === role ? n : 0), 0); }
    case 'quests': return c.questsDone.length;
    case 'level': return c.level;
    case 'prestige': return c.prestige || 0;
    case 'places': return c.discovered.length;
    case 'pets': return c.pets.length;
    case 'gold': return c.gold;
    case 'prof': return Math.max(0, ...Object.values(c.prof).map(v => v.lvl));
    case 'streak': return c.loginStreak || 0;
    case 'species': return Object.keys(c.kills).filter(id => MOBS[id]).length;
    case 'legend': case 'rare': { const tag = m === 'legend' ? 'legendary' : 'rare'; return Object.entries(c.kills).reduce((s, [id, n]) => s + (MOBS[id]?.tag === tag ? n : 0), 0); }
    case 'regional': return Object.keys(c.kills).filter(id => MOBS[id]?.tag === 'regional').length;
    case 'wave': return c.endless?.best || 0;
    case 'rush': return c.endless?.rush || 0;
    case 'bonus': return c.bonusPoints || 0;
    case 'enh': return Math.max(0, ...[...c.inventory, ...Object.values(c.equipment)].map(i => i?.plus || 0));
    case 'shiny': return c.pets.filter(x => x.variant === 'shiny').length;
    case 'petspecies': return new Set(c.pets.map(x => x.species)).size;
  }
}
export function achView(c: Character) {
  const done = new Set(c.achClaimed || []);
  return { title: c.title || '', list: ACHIEVEMENTS.map(a => ({ id: a.id, name: a.name, desc: a.desc, target: a.target, cur: Math.min(a.target, metric(c, a.metric)), gold: a.gold, title: a.title || '', claimed: done.has(a.id) })) };
}
H.achList = p => achView(p.c);
H.achClaim = (p, m) => {
  const a = ACH_BY_ID[S(m.id)]; if (!a) return 'Unbekannter Erfolg'; const c = p.c; c.achClaimed ||= [];
  if (c.achClaimed.includes(a.id)) return 'Bereits abgeholt'; if (metric(c, a.metric) < a.target) return 'Noch nicht erreicht';
  c.achClaimed.push(a.id); c.gold += a.gold; factionContribute(p, topFaction(p), FACTION_INFLUENCE.pts.achievement, { rep: 2 }); if (a.title && !c.title) c.title = a.title; p.dirty = true;
  sys(p, `Erfolg „${a.name}“: +${a.gold} Gold${a.title ? `, Titel „${a.title}“` : ''}.`, 'loot'); return achView(c);
};
H.achTitle = (p, m) => {
  const t = S(m.title); if (!t) { p.c.title = ''; p.dirty = true; return achView(p.c); }
  const ok = ACHIEVEMENTS.some(a => a.title === t && (p.c.achClaimed || []).includes(a.id)); if (!ok) return 'Titel nicht freigeschaltet';
  p.c.title = t; p.dirty = true; return achView(p.c);
};
