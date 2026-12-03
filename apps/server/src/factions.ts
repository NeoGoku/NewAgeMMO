import { FACTION_COSMETICS, FACTION_GEAR, FACTION_IDS, FACTION_INFLUENCE, FACTION_RANKS, FACTION_TITLES, FACTION_TRACKS, ITEMS, factionMark, type FactionId } from '@nam/game-data';
import { H, NO_CHAR } from './handlers';
import { invAdd, invCount, invRemove, mailOverflow } from './chars';
import { publishProgress } from './character-save';
import { positionOf, rankOfFaction, regionPerk, repOf, standingAt, syncFactionTitles } from './factions-core';
import { sys } from './state';

const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');

/** Fraktionsfenster: Stand, regionaler Einfluss, Ausrüstung und Kosmetik. Jede Fraktion lässt sich unabhängig erreichen – nichts sperrt etwas anderes. */
export function registerFactions() {
  H.factionInfo = p => {
    const at = positionOf(p), st = at ? standingAt(at[0], at[1]) : undefined, perk = regionPerk(p);
    return {
      factions: FACTION_IDS.map(f => {
        const rep = repOf(p, f), rank = rankOfFaction(p, f), next = FACTION_RANKS[rank + 1];
        return { id: f, name: FACTION_TRACKS[f].name, color: FACTION_TRACKS[f].color, deed: FACTION_TRACKS[f].deed, rep, rank, rankName: FACTION_RANKS[rank].name, next: next ? { name: next.name, rep: next.rep } : null,
          title: FACTION_TITLES[f][rank] || '', marks: invCount(p.c, factionMark(f)) };
      }),
      region: st && { key: st.key, shares: st.shares, values: Object.fromEntries(FACTION_IDS.map(f => [f, Math.round(st.values[f])])), ruler: st.ruler, total: Math.round(st.total) },
      perk: perk && { faction: perk.faction, exp: perk.exp, gold: perk.gold, discount: perk.discount },
      gear: FACTION_GEAR.map(g => ({ id: g.id, faction: g.faction, rank: g.rank, slot: g.slot, marks: g.marks, gold: g.gold, owned: invCount(p.c, g.id) > 0 || Object.values(p.c.equipment).some(i => i?.id === g.id) })),
      cosmetics: FACTION_COSMETICS.map(c => ({ ...c, owned: !!p.c.cosmetics?.includes(c.id) })), active: p.c.cosmetic ?? '', title: p.c.title ?? '', influence: FACTION_INFLUENCE,
    };
  };
  H.factionBuy = (p, m) => {
    const gear = FACTION_GEAR.find(g => g.id === S(m.id, 40)); if (!gear) return 'Unbekannte Ausrüstung';
    if (rankOfFaction(p, gear.faction) < gear.rank) return `Benötigt Rang „${FACTION_RANKS[gear.rank].name}“ bei ${FACTION_TRACKS[gear.faction].name}`;
    const perk = regionPerk(p), gold = Math.round(gear.gold * (perk && perk.faction === gear.faction ? 1 - perk.discount : 1)), marks = invCount(p.c, factionMark(gear.faction));
    if (marks < gear.marks) return `Es fehlen Marken (${marks}/${gear.marks})`;
    if (p.c.gold < gold) return `Nicht genug Gold (${gold})`;
    publishProgress(p, () => {
      invRemove(p.c, factionMark(gear.faction), gear.marks); p.c.gold -= gold;
      const left = invAdd(p.c, gear.id, 1); if (left > 0) mailOverflow(p.c, gear.id, left);
      sys(p, `${ITEMS[gear.id].name} erworben.`, 'loot');
    });
    return { ok: true, gold };
  };
  H.factionCosmetic = (p, m) => {
    const cos = FACTION_COSMETICS.find(c => c.id === S(m.id, 40)); if (!cos) { if (m.id === '') { p.c.cosmetic = ''; p.dirty = true; return { ok: true }; } return 'Unbekannte Kosmetik'; }
    p.c.cosmetics ||= [];
    if (!p.c.cosmetics.includes(cos.id)) {
      if (rankOfFaction(p, cos.faction) < cos.rank) return `Benötigt Rang „${FACTION_RANKS[cos.rank].name}“`;
      if (invCount(p.c, factionMark(cos.faction)) < cos.marks) return `Es fehlen Marken (${cos.marks})`;
      publishProgress(p, () => { invRemove(p.c, factionMark(cos.faction), cos.marks); p.c.cosmetics!.push(cos.id); p.c.cosmetic = cos.id; });
    } else { p.c.cosmetic = cos.id; p.dirty = true; }
    return { ok: true };
  };
  H.factionTitle = (p, m) => {
    const title = S(m.title, 40); syncFactionTitles(p);
    if (!title) { p.c.title = ''; p.dirty = true; return { ok: true }; }
    if (!FACTION_IDS.some(f => FACTION_TITLES[f].some((t, i) => t === title && rankOfFaction(p, f) >= i))) return 'Titel nicht freigeschaltet';
    p.c.title = title; p.dirty = true; return { ok: true };
  };
  for (const t of ['factionInfo']) NO_CHAR.add(t);
}
