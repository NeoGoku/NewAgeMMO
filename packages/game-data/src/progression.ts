export const FACTION_TRACKS = {
  rat: { name: 'Magierrat', contact: 'envoy_rat', deed: 'Siegel und Archive sichern', color: '#b7aaff',
    targets: ['spider', 'imp', 'arc_golem', 'void_knight'] },
  syndikat: { name: 'Schattensyndikat', contact: 'envoy_syndikat', deed: 'Schmuggelrouten freihalten', color: '#f48f9d',
    targets: ['stray', 'dock_thug', 'moor_wraith', 'void_spawn'] },
  union: { name: 'Technikerunion', contact: 'envoy_union', deed: 'Störsender und Maschinen bergen', color: '#80e9e2',
    targets: ['rat', 'junk_drone', 'blade_construct', 'void_titan'] },
} as const;

export const FACTION_RANKS = [
  { name: 'Kontakt', rep: 0, level: 1 },
  { name: 'Vertrauensperson', rep: 50, level: 25 },
  { name: 'Abgesandte', rep: 160, level: 55 },
  { name: 'Ehrenmitglied', rep: 320, level: 90 },
] as const;
export const factionRank = (reputation: number) => [...FACTION_RANKS].reverse().find(rank => reputation >= rank.rep);

export const FIELD_LEVELS = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;
