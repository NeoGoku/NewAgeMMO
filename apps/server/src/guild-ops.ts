import { BANNER_COLORS, CHALLENGE, FACTION_IDS, FACTION_INFLUENCE, GUILD_OBJECTIVES, GUILD_PATRON_COOLDOWN_MS, GUILD_PERMS, GUILD_UPGRADES, guildObjectiveReward, guildObjectiveTarget, guildUpgradeCost, weekOf, type FactionId } from '@nam/game-data';
import { guildLevel } from './game';
import { addInfluence } from './factions-core';
import { beaconBonus, currentObjective, ledgerAdd, permOk, rankIn, upgradeLevel } from './guild-core';
export { permOk, ledgerAdd, beaconBonus, bankBonus, currentObjective, upgradeLevel, rankIn } from './guild-core';
import { H } from './handlers';
import { progress } from './progress-hooks';
import { G, now, sys, type Guild, type Player } from './state';

const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');
const persist = (g: Guild) => { void G.store.put('guilds', g.id, g); };
const notify = (g: Guild, text: string) => { for (const id of Object.keys(g.members)) sys(G.players.get(id), text, 'guild'); };
export function guildObjectiveAdd(p: Player, kind: string, n = 1) {
  const g = p.c.guildId ? G.guilds.get(p.c.guildId) : undefined; if (!g) return;
  const o = currentObjective(g); if (!o || o.done) return;
  const def = GUILD_OBJECTIVES.find(x => x.id === o.id); if (!def || def.kind !== kind) return;
  o.prog = Math.min(o.target, o.prog + Math.max(1, n)); progress(p, 'guild', kind, n);
  const m = g.members[p.id]; if (m) m.contrib += Math.max(1, n);
  if (o.prog >= o.target) {
    o.done = true;
    const r = guildObjectiveReward(g.level, upgradeLevel(g, 'archive'));
    g.gold += r.gold; g.exp += r.exp; guildLevel(g);
    ledgerAdd(g, 'Wochenziel', 'objective', r.gold, def.name);
    notify(g, `Wochenziel „${def.name}“ erfüllt! +${r.gold} Gold in der Kasse, +${r.exp} Gilden-EXP.`);
    if (g.patron && (FACTION_IDS as string[]).includes(g.patron)) {
      const at = guildAnchor(g); if (at) addInfluence(at[0], at[1], g.patron as FactionId, FACTION_INFLUENCE.pts.guildObjective * beaconBonus(g));
    }
  }
  persist(g);
}
function guildAnchor(g: Guild): [number, number] | undefined {
  const leader = G.players.get(g.leader);
  const geo = leader?.geo;
  return geo?.has ? [geo.lat, geo.lon] : undefined;
}

export function guildOpsView(g: Guild) {
  const o = currentObjective(g);
  const def = o && GUILD_OBJECTIVES.find(x => x.id === o.id);
  return {
    perms: GUILD_PERMS.map(x => ({ id: x.id, name: x.name, min: g.perms?.[x.id] ?? x.min })),
    ledger: (g.ledger ?? []).slice(-20).reverse(),
    objective: o && def && { id: o.id, name: def.name, desc: def.desc, prog: o.prog, target: o.target, done: !!o.done, reward: guildObjectiveReward(g.level, upgradeLevel(g, 'archive')) },
    objectives: GUILD_OBJECTIVES.map(x => ({ id: x.id, name: x.name, desc: x.desc, target: guildObjectiveTarget(x.id, Object.keys(g.members).length) })),
    upgrades: GUILD_UPGRADES.map(u => ({ ...u, lvl: upgradeLevel(g, u.id), cost: upgradeLevel(g, u.id) < u.max ? guildUpgradeCost(u, upgradeLevel(g, u.id)) : 0 })),
    patron: g.patron ?? '', banner: g.banner?.color ?? '', bannerColors: BANNER_COLORS, challenge: g.challenge && g.challenge.until > now() ? g.challenge : undefined, challengeCost: CHALLENGE.costGold,
  };
}

export function registerGuildOps() {
  const guildOf = (p: Player) => (p.c.guildId ? G.guilds.get(p.c.guildId) : undefined);
  const sync = async (g: Guild) => { persist(g); (await import('./social')).guildSend(g); };
  H.guildPerm = (p, m) => {
    const g = guildOf(p); if (!g || rankIn(g, p) < 3) return 'Nur der Anführer';
    const perm = GUILD_PERMS.find(x => x.id === S(m.perm, 20)); if (!perm) return 'Unbekanntes Recht';
    const rank = Math.floor(Number(m.rank)); if (!(rank >= 1 && rank <= 3)) return 'Ungültiger Rang';
    (g.perms ??= {})[perm.id] = rank; void sync(g);
  };
  H.guildObjective = (p, m) => {
    const g = guildOf(p); if (!permOk(g, p, 'objective') || !g) return 'Keine Berechtigung';
    if (currentObjective(g)) return 'Diese Woche läuft bereits ein Wochenziel';
    const def = GUILD_OBJECTIVES.find(x => x.id === S(m.id, 20)); if (!def) return 'Unbekanntes Wochenziel';
    g.objective = { week: weekOf(now()), id: def.id, prog: 0, target: guildObjectiveTarget(def.id, Object.keys(g.members).length) };
    notify(g, `Neues Wochenziel: ${def.name}.`); void sync(g);
  };
  H.guildUpgrade = (p, m) => {
    const g = guildOf(p); if (!permOk(g, p, 'upgrade') || !g) return 'Keine Berechtigung';
    const def = GUILD_UPGRADES.find(x => x.id === S(m.id, 20)); if (!def) return 'Unbekannte Verbesserung';
    const lvl = upgradeLevel(g, def.id);
    if (lvl >= def.max) return 'Bereits auf Höchststufe';
    if (g.level < def.level + lvl) return `Gildenstufe ${def.level + lvl} nötig`;
    const cost = guildUpgradeCost(def, lvl); if (g.gold < cost) return `Gildenkasse braucht ${cost} Gold`;
    g.gold -= cost; (g.upg ??= {})[def.id] = lvl + 1; ledgerAdd(g, p.c.name, 'upgrade', -cost, `${def.name} ${lvl + 1}`);
    notify(g, `${def.name} auf Stufe ${lvl + 1} ausgebaut.`); void sync(g);
  };
  H.guildBanner = (p, m) => {
    const g = guildOf(p); if (!permOk(g, p, 'upgrade') || !g) return 'Keine Berechtigung';
    if (!upgradeLevel(g, 'banner')) return 'Banner-Verbesserung fehlt';
    const color = S(m.color, 9); if (!(BANNER_COLORS as readonly string[]).includes(color)) return 'Unbekannte Farbe';
    g.banner = { color }; void sync(g);
  };
  H.guildPatron = (p, m) => {
    const g = guildOf(p); if (!permOk(g, p, 'patron') || !g) return 'Keine Berechtigung';
    const f = S(m.faction, 12) as FactionId; if (!FACTION_IDS.includes(f)) return 'Unbekannte Fraktion';
    if (g.patron === f) return 'Bereits Schirmherr';
    if (g.patronAt && g.patronAt + GUILD_PATRON_COOLDOWN_MS > now()) return 'Der Schirmherr kann nur einmal pro Woche gewechselt werden';
    g.patron = f; g.patronAt = now(); notify(g, `Neuer Schirmherr der Gilde: ${f}.`); void sync(g);
  };
}
