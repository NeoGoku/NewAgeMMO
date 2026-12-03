import { FACTION_IDS, FACTION_INFLUENCE, type FactionId, GUILD_QUESTS, GUILD_HQ_MAX, guildHqCost, guildHqPerks, guildQuestReward, guildQuestTarget, TERRITORY_HOURLY_GOLD } from '@nam/game-data';
import { G, now, sys, type Guild, type Player } from './state';
import { guildLevel } from './game';
import { heldTerritories, territoriesHeldBy } from './guild-territories';
import { addInfluence } from './factions-core';
import { guildObjectiveAdd } from './guild-ops';
import { beaconBonus, ledgerAdd } from './guild-core';
const today = () => Math.floor(Date.now() / 864e5);
const persist = (g: Guild) => { void G.store.put('guilds', g.id, g); };
const notify = (g: Guild, text: string) => { for (const id of Object.keys(g.members)) sys(G.players.get(id), text, 'guild'); };
/** Wählt den heutigen Gildenauftrag (rotiert täglich). */
export function rollGuildQuest(g: Guild) {
  const d = today(); if (g.quest.day === d && GUILD_QUESTS.some(q => q.id === g.quest.id)) return;
  g.quest = { id: GUILD_QUESTS[d % GUILD_QUESTS.length].id, prog: 0, day: d, done: false };
}
export function guildQuestAdd(p: Player, kind: string, n = 1) {
  const g = p.c.guildId ? G.guilds.get(p.c.guildId) : undefined; if (!g) return; rollGuildQuest(g);
  guildObjectiveAdd(p, kind, n);
  if (g.quest.id !== kind || g.quest.done) return;
  const target = guildQuestTarget(kind, Object.keys(g.members).length); g.quest.prog = Math.min(target, g.quest.prog + n);
  const m = g.members[p.id]; if (m) m.contrib += n;
  if (g.quest.prog >= target) { g.quest.done = true; const r = guildQuestReward(g.level); g.gold += r.gold; g.exp += r.exp; ledgerAdd(g, 'Gildenauftrag', 'quest', r.gold, GUILD_QUESTS.find(q => q.id === kind)!.name); guildLevel(g); notify(g, `Gildenauftrag „${GUILD_QUESTS.find(q => q.id === kind)!.name}“ erfüllt! +${r.gold} Gildengold, +${r.exp} Gilden-EXP`); }
  persist(g);
}
/** Stündliches Einkommen aus Hauptquartier und gehaltenen Gebieten (läuft auch offline weiter). */
export function guildEconomyTick() {
  const t = now();
  for (const g of G.guilds.values()) {
    const last = g.incomeAt ?? t; g.incomeAt ??= t; const hours = Math.floor((t - last) / 36e5); if (hours < 1) continue;
    const per = Math.round(territoriesHeldBy(g.id) * TERRITORY_HOURLY_GOLD * beaconBonus(g)) + guildHqPerks(g.hq ?? 0).income; g.incomeAt = last + hours * 36e5;
    if (per > 0) { const gain = per * Math.min(hours, 24); g.gold += gain; ledgerAdd(g, 'Einkommen', 'income', gain, 'Gebiete und Hauptquartier'); notify(g, `Gildeneinkommen: +${gain} Gold (Gebiete und Hauptquartier).`); }
    if (g.patron && FACTION_IDS.includes(g.patron as FactionId)) for (const at of heldTerritories(g.id)) addInfluence(at.lat, at.lon, g.patron as FactionId, FACTION_INFLUENCE.pts.guildHour * beaconBonus(g) * Math.min(hours, 24));
    persist(g);
  }
}
export function upgradeHq(p: Player): string | { hq: number } {
  const g = p.c.guildId ? G.guilds.get(p.c.guildId) : undefined; if (!g || (g.members[p.id]?.rank ?? -1) < 3) return 'Nur der Anführer';
  const hq = g.hq ?? 0; if (hq >= GUILD_HQ_MAX) return 'Hauptquartier auf Höchststufe'; if (g.level < (hq + 1) * 3) return `Gildenstufe ${(hq + 1) * 3} nötig`;
  const cost = guildHqCost(hq); if (g.gold < cost) return `Gildenkasse braucht ${cost} Gold`;
  g.gold -= cost; ledgerAdd(g, p.c.name, 'upgrade', -cost, `Hauptquartier ${hq + 1}`); g.hq = hq + 1; notify(g, `Gildenhauptquartier auf Stufe ${g.hq} ausgebaut!`); persist(g); return { hq: g.hq };
}
