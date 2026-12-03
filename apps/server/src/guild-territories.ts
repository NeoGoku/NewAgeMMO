import { CHALLENGE, FACTION_IDS, FACTION_INFLUENCE, GEO_ANCHORS, GEO_TERRITORIES, RIVAL_WINDOW_MS, validGeoTerritoryId, type FactionId, type GeoTerritoryId } from '@nam/game-data';
import { GUILD_TERRITORY, hash32, haversine, type GeoObj } from '@nam/shared';
import { H, NO_CHAR } from './handlers';
import { G, now, sys, type Guild, type Player } from './state';
import { WriteOrder } from './write-order';
import { addInfluence } from './factions-core';
import { beaconBonus, currentObjective, ledgerAdd, permOk } from './guild-core';
import { guildQuestAdd } from './guild-quest';

interface Claim { id: GeoTerritoryId; guildId: string; capturedAt: number }
interface Capture { playerId: string; guildId: string; heldSince: number; contested: boolean }
const COLLECTION = 'territories';
const territoryIds = Object.keys(GEO_TERRITORIES) as GeoTerritoryId[];
const claims = new Map<GeoTerritoryId, Claim>();
const captures = new Map<GeoTerritoryId, Capture>();
const committing = new Set<GeoTerritoryId>();
const writes = new WriteOrder();

export async function restoreTerritories() {
  claims.clear();
  captures.clear();
  committing.clear();
  for (const claim of await G.store.all<Claim>(COLLECTION)) {
    if (validGeoTerritoryId(claim?.id) && typeof claim.guildId === 'string' && Number.isSafeInteger(claim.capturedAt) &&
        claim.capturedAt > 0) claims.set(claim.id, claim);
  }
}

export const territoriesHeldBy = (guildId: string) => [...claims.values()].filter(c => c.guildId === guildId).length;
export const saveTerritoryChanges = () => writes.drain();
export const heldTerritories = (guildId: string) => [...claims.values()].filter(c => c.guildId === guildId).map(c => ({ id: c.id, ...coordinates(c.id) }));

/** Fraktionsfenster: wöchentliches 2-Stunden-Fenster je Gebiet. Rivalisierende Schirmherren dürfen dann ohne erklärten Krieg kämpfen. */
export function rivalWindowOpen(id: GeoTerritoryId, t: number) {
  const week = 7 * 864e5, offset = hash32('window:' + id) % (week - RIVAL_WINDOW_MS);
  return (t + 3 * 864e5) % week >= offset && (t + 3 * 864e5) % week < offset + RIVAL_WINDOW_MS;
}
export const rivalPatrons = (a: Guild | undefined, b: Guild | undefined) => !!a?.patron && !!b?.patron && a.patron !== b.patron;
/** Herausforderung (zielorientiert): erfüllt eine Gilde ihr Wochenziel, darf sie gegen Kasse ein 2-Stunden-Fenster gegen ein Gebiet öffnen. */
const challengeOpen = (g: Guild | undefined, id: GeoTerritoryId, t: number) => !!g?.challenge && g.challenge.id === id && g.challenge.until > t;
export const conflictAllowed = (g: Guild | undefined, owner: Guild | undefined, id: GeoTerritoryId, t: number) =>
  !!owner && (challengeOpen(g, id, t) || (rivalPatrons(g, owner) && rivalWindowOpen(id, t)));

function ownerAt(id: GeoTerritoryId) {
  const claim = claims.get(id);
  return claim && G.guilds.get(claim.guildId);
}

const holdTime = (owner: Guild | undefined) => GUILD_TERRITORY.holdMs + (owner?.hq ?? 0) * 5000;

function coordinates(id: GeoTerritoryId) {
  const territory = GEO_TERRITORIES[id];
  const [lat, lon] = GEO_ANCHORS[territory.loc];
  return { lat: lat + ('offsetLat' in territory ? territory.offsetLat : 0), lon: lon + ('offsetLon' in territory ? territory.offsetLon : 0) };
}

function playerDistance(p: Player, { lat, lon }: { lat: number; lon: number }, time: number) {
  const geo = p.geo;
  if (!p.online || p.dead || p.houseId || p.inScene || p.travel || !geo?.on || !geo.has || geo.lockUntil > time) return;
  if (geo.gps && (!geo.fix || time - geo.fix.at > GUILD_TERRITORY.gpsFreshMs)) return;
  return haversine(lat, lon, geo.lat, geo.lon);
}

function captureError(p: Player, id: GeoTerritoryId, g: Guild | undefined, time: number) {
  if (!g || !permOk(g, p, 'territory')) return 'Nur Offiziere oder der Gildenanführer können ein Gebiet erobern';
  const distance = playerDistance(p, coordinates(id), time);
  if (distance === undefined || distance > GEO_TERRITORIES[id].radius) return 'Begib dich mit aktivem Standort in den markierten Gebietsradius';
  if (p.duel || p.combatUntil > time || p.geo?.steer || p.c.geo?.trip?.startedAt != null || p.geo?.routePlanning) {
    return 'Beende zuerst Kampf und Bewegung';
  }
  const owner = ownerAt(id);
  if (owner?.id === g.id) return 'Deine Gilde kontrolliert dieses Gebiet bereits';
  const warOn = !!owner && g.war?.vs === owner.id && g.war.until > time && owner.war?.vs === g.id && owner.war.until > time;
  if (owner && !warOn && !conflictAllowed(g, owner, id, time)) {
    return 'Für die Übernahme ist ein aktiver Krieg, eine Herausforderung oder ein Fraktionsfenster gegen die kontrollierende Gilde erforderlich';
  }
  if (owner && claims.get(id)!.capturedAt + GUILD_TERRITORY.recaptureMs > time) return 'Das Gebiet steht noch unter Eroberungsschutz';
}

function defending(id: GeoTerritoryId, time: number) {
  const owner = ownerAt(id);
  if (!owner) return false;
  const point = coordinates(id);
  const radius = GEO_TERRITORIES[id].radius;
  return Object.keys(owner.members).some(playerId => {
    const player = G.players.get(playerId);
    return player && (playerDistance(player, point, time) ?? Infinity) <= radius;
  });
}

function notifyGuild(guild: Guild | undefined, message: string) {
  if (!guild) return;
  for (const member of Object.keys(guild.members)) sys(G.players.get(member), message, 'guild');
}

export function territoryObjects(): GeoObj[] {
  return territoryIds.map(id => {
    const territory = GEO_TERRITORIES[id];
    const owner = ownerAt(id);
    return {
      id: 'x:territory:' + id, k: 'territory', def: id, name: territory.name, ...coordinates(id),
      r: territory.radius, extra: { ownerName: owner?.name, ownerTag: owner?.tag },
    };
  });
}

export function registerGuildTerritories() {
  H.guildTerritories = p => {
    const time = now();
    const guild = p.c.guildId ? G.guilds.get(p.c.guildId) : undefined;
    return { virtual: p.geo?.on === true && !p.geo.gps, territories: territoryIds.map(id => {
      const claim = claims.get(id);
      const owner = ownerAt(id);
      const active = captures.get(id);
      const distance = playerDistance(p, coordinates(id), time);
      return {
        id, ...GEO_TERRITORIES[id], ...coordinates(id), distanceM: distance === undefined ? undefined : Math.round(distance),
        rivalWindow: !!owner && rivalPatrons(guild, owner) && rivalWindowOpen(id, time), challenge: !!guild?.challenge && guild.challenge.id === id && guild.challenge.until > time,
        canCapture: !active && !committing.has(id) && !captureError(p, id, guild, time),
        ownerId: owner?.id, ownerName: owner?.name, ownerTag: owner?.tag,
        protectionSeconds: owner && claim ? Math.max(0, Math.ceil((claim.capturedAt + GUILD_TERRITORY.recaptureMs - time) / 1000)) : 0,
        holdSeconds: holdTime(owner) / 1000,
        captureGuild: active ? G.guilds.get(active.guildId)?.name : undefined,
        ownCapture: active?.playerId === p.id,
        contested: active?.contested ?? false,
        saving: committing.has(id),
        remainingSeconds: active ? Math.max(0, Math.ceil((holdTime(owner) - (time - active.heldSince)) / 1000)) : 0,
      };
    }) };
  };

  H.guildTerritoryCapture = (p, message) => {
    const id = message.id;
    if (!validGeoTerritoryId(id)) return 'Unbekanntes Gildengebiet';
    if (committing.has(id) || captures.has(id)) return 'Hier läuft bereits eine Eroberung';
    if ([...captures.values()].some(capture => capture.playerId === p.id)) return 'Du eroberst bereits ein anderes Gebiet';
    const guild = p.c.guildId ? G.guilds.get(p.c.guildId) : undefined;
    const time = now();
    const error = captureError(p, id, guild, time);
    if (error || !guild) return error;
    captures.set(id, { playerId: p.id, guildId: guild.id, heldSince: time, contested: defending(id, time) });
    notifyGuild(ownerAt(id), `${guild.name} greift ${GEO_TERRITORIES[id].name} an.`);
  };

  H.guildTerritoryChallenge = (p, message) => {
    const id = message.id;
    if (!validGeoTerritoryId(id)) return 'Unbekanntes Gildengebiet';
    const guild = p.c.guildId ? G.guilds.get(p.c.guildId) : undefined, time = now();
    if (!guild || !permOk(guild, p, 'territory')) return 'Keine Berechtigung';
    const owner = ownerAt(id);
    if (!owner) return 'Das Gebiet ist frei und kann direkt erobert werden';
    if (owner.id === guild.id) return 'Deine Gilde kontrolliert dieses Gebiet bereits';
    const objective = currentObjective(guild, time);
    if (!objective?.done) return 'Erfülle zuerst das Wochenziel deiner Gilde';
    if (guild.challenge && guild.challenge.until > time) return 'Es läuft bereits eine Herausforderung';
    if (guild.challengeAt && guild.challengeAt + CHALLENGE.cooldownMs > time) return 'Herausforderungen sind nur einmal täglich möglich';
    if (guild.gold < CHALLENGE.costGold) return `Gildenkasse braucht ${CHALLENGE.costGold} Gold`;
    guild.gold -= CHALLENGE.costGold; ledgerAdd(guild, p.c.name, 'challenge', -CHALLENGE.costGold, GEO_TERRITORIES[id].name);
    guild.challenge = { id, until: time + CHALLENGE.windowMs }; guild.challengeAt = time;
    void G.store.put('guilds', guild.id, guild);
    notifyGuild(guild, `Herausforderung gegen ${GEO_TERRITORIES[id].name}: 2 Stunden Zeit.`);
    notifyGuild(owner, `${guild.name} fordert ${GEO_TERRITORIES[id].name} heraus.`);
    return { until: guild.challenge.until };
  };

  H.guildTerritoryCancel = (p, message) => {
    const id = message.id;
    if (!validGeoTerritoryId(id) || captures.get(id)?.playerId !== p.id) return 'Du eroberst dieses Gebiet gerade nicht';
    captures.delete(id);
  };

  for (const command of ['guildTerritories', 'guildTerritoryCapture', 'guildTerritoryCancel', 'guildTerritoryChallenge']) NO_CHAR.add(command);
}

export function tickTerritories() {
  const time = now();
  for (const [id, capture] of captures) {
    const player = G.players.get(capture.playerId);
    const guild = G.guilds.get(capture.guildId);
    if (!player || !guild || player.c.guildId !== guild.id || captureError(player, id, guild, time)) {
      captures.delete(id);
      sys(player, 'Gebietseroberung abgebrochen.', 'guild');
      continue;
    }
    const contested = defending(id, time);
    if (contested || capture.contested) capture.heldSince = time;
    capture.contested = contested;
    if (time - capture.heldSince < holdTime(ownerAt(id))) continue;
    captures.delete(id);
    committing.add(id);
    const previous = claims.get(id);
    const previousOwner = ownerAt(id);
    const claim = { id, guildId: guild.id, capturedAt: time };
    const territoryName = GEO_TERRITORIES[id].name;
    void writes.run(id, async () => {
      try {
        await G.store.put(COLLECTION, id, claim);
        await G.store.flush();
        claims.set(id, claim);
        notifyGuild(guild, `${territoryName} erobert.`);
        guildQuestAdd(player, 'territory', 1);
        if (guild.patron && (FACTION_IDS as string[]).includes(guild.patron)) { const at = coordinates(id); addInfluence(at.lat, at.lon, guild.patron as FactionId, FACTION_INFLUENCE.pts.territory * beaconBonus(guild)); }
        notifyGuild(previousOwner, `${territoryName} ging an ${guild.name} verloren.`);
      } catch (error) {
        console.error('guild_territory_save', error);
        try {
          if (previous) await G.store.put(COLLECTION, id, previous);
          else await G.store.del(COLLECTION, id);
          await G.store.flush();
        } catch (rollbackError) { console.error('guild_territory_restore', rollbackError); }
        sys(player, 'Die Eroberung konnte nicht gespeichert werden.', 'guild');
      } finally {
        committing.delete(id);
      }
    });
  }
}
