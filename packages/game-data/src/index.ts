import { FACTION_TRACKS, FACTION_RANKS } from './progression';
export * from './items'; export * from './furniture'; export * from './classes'; export * from './monsters'; export * from './professions'; export * from './world'; export * from './quests'; export * from './campaign'; export * from './mastery'; export * from './endgame'; export * from './pets'; export * from './achievements'; export * from './dungeons'; export * from './guild';
import { EXPEDITIONS, RUNS } from './dungeons';
import { ITEMS } from './items'; import { MOBS } from './monsters'; import { LOCS, NPCS } from './world'; import { QUESTS } from './quests'; import { SPECIES } from './pets';
import { NODES, RECIPES } from './professions'; import { SKILLS } from './classes';
import { COLLECTIONS, MASTERY_MAX, masteryNeed } from './mastery'; import { CHAPTERS, CAMPAIGN_QUEST_IDS } from './campaign'; import { MARK_SHOP, CONTRACT_KINDS, AFFIXES } from './endgame';
import { CLASS_IDS } from '@nam/shared';
import { GEO_ANCHORS, GEO_REGIONAL_NPCS, GEO_TERRITORIES } from './geo';
for (const sp of Object.values(SPECIES)) ITEMS['egg_' + sp.id] = { id: 'egg_' + sp.id, name: sp.name + '-Ei', type: 'egg', tier: 0, lvl: 1, stack: 20, price: 400, desc: 'Brüte das Ei aus – ein neues Pet schlüpft.', icon: { shape: 'egg', color: sp.color }, tradable: true, use: { hatch: sp.id } };
ITEMS.egg_relay_wisp.npcStock = false;
for (const [faction, track] of Object.entries(FACTION_TRACKS)) {
  for (const [index, rank] of FACTION_RANKS.entries()) {
    const id = `faction_${faction}_${index}_badge`;
    ITEMS[id] = { id, name: `${track.name}: Abzeichen · ${rank.name}`, type: 'accessory', slot: 'amulet',
      tier: Math.floor(rank.level / 10), lvl: rank.level, stack: 1, price: 0, npcStock: false, tradable: false,
      hp: 15 + rank.level * 4, attrs: faction === 'rat' ? { wil: 2 + index * 6 } :
        faction === 'syndikat' ? { agi: 2 + index * 6 } : { vit: 2 + index * 6 },
      icon: { shape: 'amulet', color: track.color }, desc: 'Persönliche Auszeichnung für Dienste an der Fraktion.' };
  }
}
/** Validiert Referenzen der Spieldaten (stabile IDs). Gibt Fehlerliste zurück. */
export function validateData(): string[] {
  const e: string[] = [];
  for (const [id, territory] of Object.entries(GEO_TERRITORIES)) {
    if (!GEO_ANCHORS[territory.loc] || !LOCS[territory.loc]?.pvp) e.push(`territory ${id}: ${territory.loc}`);
  }
  for (const id of GEO_REGIONAL_NPCS) if (!NPCS[id]) e.push(`regional npc: ${id}`);
  for (const [loc, expedition] of Object.entries(EXPEDITIONS)) {
    if (!LOCS[loc] || !RUNS[loc] || !ITEMS[expedition.material] || !RECIPES['r_' + expedition.ring]) e.push(`expedition ${loc}: missing content`);
    for (const spawn of expedition.room.mobs) if (!MOBS[spawn.mob]) e.push(`expedition ${loc}: mob ${spawn.mob}`);
  }
  for (const m of Object.values(MOBS)) for (const d of m.drops) if (!d.id.startsWith('@') && !ITEMS[d.id]) e.push(`mob ${m.id}: item ${d.id}`);
  for (const l of Object.values(LOCS)) { for (const s of l.spawns) if (!MOBS[s.mob]) e.push(`loc ${l.id}: mob ${s.mob}`); for (const n of l.nodes) if (!NODES[n.def]) e.push(`loc ${l.id}: node ${n.def}`); for (const k of l.links) if (!LOCS[k.to]) e.push(`loc ${l.id}: link ${k.to}`); for (const h of l.hotspots) if (h.npc && !NPCS[h.npc]) e.push(`hs ${h.id}`); }
  for (const q of Object.values(QUESTS)) { if (q.giver && !NPCS[q.giver]) e.push(`quest ${q.id}: giver ${q.giver}`); if (!NPCS[q.turnin]) e.push(`quest ${q.id}: turnin ${q.turnin}`); for (const g of q.goals) { if (g.k === 'kill' && g.t !== '*' && !MOBS[g.t]) e.push(`quest ${q.id}: mob ${g.t}`); if (g.k === 'expedition' && !Object.hasOwn(EXPEDITIONS, g.t)) e.push(`quest ${q.id}: expedition ${g.t}`); if (g.k === 'collect' && !ITEMS[g.t]) e.push(`quest ${q.id}: item ${g.t}`); } for (const r of q.reward.items || []) if (!ITEMS[r.id]) e.push(`quest ${q.id}: reward ${r.id}`); }
  for (const r of Object.values(RECIPES)) { if (!ITEMS[r.out.id]) e.push(`recipe ${r.id}: out ${r.out.id}`); for (const i of r.in) if (!ITEMS[i.id]) e.push(`recipe ${r.id}: in ${i.id}`); }
  for (const s of Object.values(SKILLS)) if (!s.name) e.push('skill ' + s.id);
  if (CHAPTERS.length !== 10 || CAMPAIGN_QUEST_IDS.length !== 40) e.push('campaign: 10 Kapitel × 4 Aufträge erwartet');
  for (const id of CAMPAIGN_QUEST_IDS) { const q = QUESTS[id]; if (!q) { e.push(`campaign ${id}: fehlt`); continue; } for (const c of CLASS_IDS) if (!q.classText?.[c]) e.push(`campaign ${id}: Klassentext ${c}`); if (q.prereq && !QUESTS[q.prereq]) e.push(`campaign ${id}: prereq ${q.prereq}`); for (const g of q.goals) if (g.k === 'boss' && !MOBS[g.t]) e.push(`campaign ${id}: boss ${g.t}`); if (q.lvl < 1 || q.lvl > 100) e.push(`campaign ${id}: Stufe`); }
  for (const c of COLLECTIONS) { for (const id of c.ids) { const [a] = id.split(':'); if (c.kind === 'kills' && !MOBS[id]) e.push(`collection ${c.id}: mob ${id}`); if (c.kind === 'species' && !SPECIES[id]) e.push(`collection ${c.id}: species ${id}`); if (c.kind === 'clears' && !RUNS[a]) e.push(`collection ${c.id}: run ${id}`); if (c.kind === 'quests' && !QUESTS[id]) e.push(`collection ${c.id}: quest ${id}`); } if (!c.ids.length) e.push(`collection ${c.id}: leer`); }
  for (const s of MARK_SHOP) if (s.item && !ITEMS[s.item.id]) e.push(`markshop ${s.id}: ${s.item.id}`);
  if (new Set(CONTRACT_KINDS.map(k => k.id)).size !== CONTRACT_KINDS.length || AFFIXES.length < 4 || masteryNeed(MASTERY_MAX) <= masteryNeed(1)) e.push('endgame: Daten');
  return e;
}
export * from './geo';
export * from './progression';
export * from './world-events';
export * from './crafting-chains';
export * from './factions';
export * from './guild-ops';
export * from './housing';

export * from './tutorial';
