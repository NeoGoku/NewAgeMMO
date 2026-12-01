/** Gildenaufträge (täglich rotierend), Hauptquartier-Ausbau und Gebietseinkommen. */
export interface GuildQuestDef { id: string; name: string; desc: string; base: number }
export const GUILD_QUESTS: GuildQuestDef[] = [
  { id: 'kills', name: 'Große Jagd', desc: 'Besiegt gemeinsam Gegner.', base: 250 },
  { id: 'gather', name: 'Gemeinschaftsernte', desc: 'Sammelt gemeinsam Ressourcen.', base: 120 },
  { id: 'craft', name: 'Gildenmanufaktur', desc: 'Stellt gemeinsam Gegenstände her.', base: 40 },
  { id: 'boss', name: 'Bossjäger', desc: 'Besiegt gemeinsam Bosse.', base: 3 },
];
export const guildQuestTarget = (id: string, members: number) => Math.ceil((GUILD_QUESTS.find(q => q.id === id)?.base ?? 100) * Math.max(1, Math.ceil(members / 3)));
export const guildQuestReward = (level: number) => ({ gold: 1500 + level * 400, exp: 300 + level * 120 });
export const GUILD_HQ_MAX = 5;
export const guildHqCost = (hq: number) => 15000 * (hq + 1) * (hq + 1);
export const guildHqPerks = (hq: number) => ({ bank: 100 + 25 * hq, skillCap: hq, income: hq * 150 });
/** Stündliches Gildeneinkommen je gehaltenem Gebiet. */
export const TERRITORY_HOURLY_GOLD = 400;
