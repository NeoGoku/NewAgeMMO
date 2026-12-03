/** Gildenaufträge (täglich rotierend), Hauptquartier-Ausbau und Gebietseinkommen. */
export interface GuildQuestDef { id: string; name: string; desc: string; base: number }
export const GUILD_QUESTS: GuildQuestDef[] = [
  { id: 'kills', name: 'Große Jagd', desc: 'Besiegt gemeinsam Gegner.', base: 250 },
  { id: 'gather', name: 'Gemeinschaftsernte', desc: 'Sammelt gemeinsam Ressourcen.', base: 120 },
  { id: 'craft', name: 'Gildenmanufaktur', desc: 'Stellt gemeinsam Gegenstände her.', base: 40 },
  { id: 'expedition', name: 'Routen der Vorhut', desc: 'Schließt Expeditionspfade in den Dungeons ab.', base: 2 },
  { id: 'boss', name: 'Bossjäger', desc: 'Besiegt gemeinsam Bosse.', base: 3 },
];
export const guildQuestTarget = (id: string, members: number) => Math.ceil((GUILD_QUESTS.find(q => q.id === id)?.base ?? 100) * Math.max(1, Math.ceil(members / 3)));
export const guildQuestReward = (level: number) => ({ gold: 1500 + level * 400, exp: 300 + level * 120 });
export const GUILD_HQ_MAX = 8;
export const guildHqCost = (hq: number) => hq >= 5 ? 375_000 + (hq - 4) * 45_000 : 15_000 * (hq + 1) ** 2;
export const guildHqPerks = (hq: number) => ({ bank: 100 + 25 * hq, skillCap: hq, income: hq * 150 });
/** Stündliches Gildeneinkommen je gehaltenem Gebiet. */
export const TERRITORY_HOURLY_GOLD = 400;

export const GUILD_ROOMS = [
  { floor: 0, level: 0, label: 'Gildenkasse', service: 'bank', profs: [] },
  { floor: 0, level: 1, label: 'Gildenschmiede', service: 'craft', profs: ['smithing', 'engineering'] },
  { floor: 1, level: 3, label: 'Werkatelier', service: 'craft', profs: ['tailoring', 'building'] },
  { floor: 2, level: 5, label: 'Versorgungsküche', service: 'craft', profs: ['cooking', 'alchemy', 'husbandry'] },
  { floor: 3, level: 6, label: 'Relaiswerkstatt', service: 'craft', profs: ['engineering', 'alchemy', 'husbandry'] },
  { floor: 4, level: 8, label: 'Halle der Meister', service: 'craft', profs: ['smithing', 'building', 'tailoring'] },
];
export const guildRoomsOnFloor = (level: number, floor: number) => GUILD_ROOMS.filter(room => room.level <= level && room.floor === floor);
export const guildFloorCount = (level: number) => 1 + new Set(GUILD_ROOMS.filter(room => room.level <= level && room.floor > 0).map(room => room.floor)).size;

/** Gebietsbonus: jedes gehaltene Gebiet gibt allen Gildenmitgliedern +3 % EXP (höchstens +15 %). */
export const territoryExpBonus = (held: number) => Math.min(.15, held * .03);
