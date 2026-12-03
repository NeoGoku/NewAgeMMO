/** Phase 8: Gildenrechte, Kassenbuch, Wochenziele, Verbesserungen. */
export const GUILD_RANK_NAMES = ['Rekrut', 'Mitglied', 'Offizier', 'Anführer'] as const;
export const GUILD_PERMS: { id: string; name: string; min: number }[] = [
  { id: 'invite', name: 'Einladen', min: 2 }, { id: 'kick', name: 'Ausschließen', min: 2 }, { id: 'motd', name: 'Nachricht des Tages', min: 2 },
  { id: 'bankItems', name: 'Lager entnehmen', min: 2 }, { id: 'treasury', name: 'Kasse entnehmen', min: 2 }, { id: 'objective', name: 'Wochenziel wählen', min: 2 },
  { id: 'upgrade', name: 'Verbesserungen kaufen', min: 3 }, { id: 'territory', name: 'Gebiete erobern/herausfordern', min: 2 }, { id: 'house', name: 'Gildenhaus einrichten', min: 2 },
  { id: 'patron', name: 'Schirmherr wählen', min: 3 },
];
export const guildPermDefault = (id: string) => GUILD_PERMS.find(p => p.id === id)?.min ?? 3;
export const GUILD_LEDGER_MAX = 40;
export const GUILD_PATRON_COOLDOWN_MS = 7 * 864e5;

export interface GuildObjectiveDef { id: string; name: string; desc: string; kind: string; base: number }
export const GUILD_OBJECTIVES: GuildObjectiveDef[] = [
  { id: 'hunt', name: 'Wochenjagd', desc: 'Besiegt gemeinsam Gegner.', kind: 'kills', base: 400 },
  { id: 'muster', name: 'Aufgebot', desc: 'Leistet gemeinsam Beiträge zu Weltereignissen.', kind: 'events', base: 36 },
  { id: 'works', name: 'Gildenwerke', desc: 'Stellt gemeinsam Gegenstände her.', kind: 'craft', base: 80 },
  { id: 'frontier', name: 'Grenzdienst', desc: 'Erobert oder verteidigt Gebiete.', kind: 'territory', base: 3 },
  { id: 'trade', name: 'Handelsroute', desc: 'Schließt Marktgeschäfte ab.', kind: 'trade', base: 30 },
  { id: 'harvest', name: 'Großernte', desc: 'Sammelt gemeinsam Ressourcen.', kind: 'gather', base: 300 },
];
export const guildObjectiveTarget = (id: string, members: number) => Math.ceil((GUILD_OBJECTIVES.find(o => o.id === id)?.base ?? 100) * Math.max(1, Math.ceil(members / 3)));
export const guildObjectiveReward = (level: number, archive: number) => ({ gold: Math.round((2500 + level * 450) * (1 + .1 * archive)), exp: Math.round((600 + level * 180) * (1 + .1 * archive)) });
export const weekOf = (t: number) => Math.floor((t - 3 * 864e5) / (7 * 864e5)); // Wochen beginnen am Montag (UTC)

export interface GuildUpgradeDef { id: string; name: string; desc: string; max: number; base: number; level: number }
export const GUILD_UPGRADES: GuildUpgradeDef[] = [
  { id: 'vault', name: 'Gewölbe', desc: '+25 Lagerplätze je Stufe', max: 4, base: 20000, level: 3 },
  { id: 'beacon', name: 'Leuchtfeuer', desc: '+15 % Gebietseinkommen und Gebietseinfluss je Stufe', max: 3, base: 40000, level: 5 },
  { id: 'archive', name: 'Archiv', desc: '+10 % Belohnung der Wochenziele je Stufe', max: 3, base: 30000, level: 4 },
  { id: 'banner', name: 'Banner', desc: 'Eigene Wappenfarbe auf der Karte', max: 1, base: 10000, level: 2 },
];
export const guildUpgradeCost = (def: GuildUpgradeDef, lvl: number) => def.base * (lvl + 1) ** 2;
export const BANNER_COLORS = ['#b7aaff', '#f48f9d', '#80e9e2', '#ffd34d', '#7be06a', '#ff8a3d', '#ffffff'] as const;
export const CHALLENGE = { costGold: 5000, windowMs: 2 * 3600e3, cooldownMs: 24 * 3600e3 };
/** Fraktionsfenster: deterministisches Wochenfenster je Gebiet, in dem rivalisierende Schirmherren ohne Krieg kämpfen dürfen. */
export const RIVAL_WINDOW_MS = 2 * 3600e3;
