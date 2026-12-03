import { ITEMS } from '@nam/game-data';
import { expToNext, haversine } from '@nam/shared';
import { publishProgress } from './character-save';
import { gainExp, invAdd, mailOverflow } from './chars';
import { H } from './handlers';
import { questEvent } from './quests';
/** Von core.ts gesetzt: vermeidet einen Importzyklus über social → pethouse → geo. */
let partySend: (party: Party) => void = () => {};
export const bindPartySend = (fn: (party: Party) => void) => { partySend = fn; };
import { G, now, sys, type Mob, type Party, type PartyGoal, type Player } from './state';

/** Gruppenspiel: Anführerwechsel, Beutemodus mit Würfeln, gemeinsames Gruppenziel und geteilter Questfortschritt. */
const partyOf = (p: Player): Party | undefined => (p.partyId ? G.parties.get(p.partyId) : undefined);
export const GOAL = { durationMs: 30 * 60e3, shareM: 500 };
const TEMPLATES = {
  kills: { label: 'Gegner besiegen', per: 8 },
  gather: { label: 'Ressourcen sammeln', per: 8 },
  events: { label: 'Ereignisbeiträge leisten', per: 2 },
} as const;

export function registerPartyPlay() {
  H.partyLead = (p, m) => {
    const party = partyOf(p);
    if (!party || party.leader !== p.id) return 'Nur der Anführer';
    const q = G.players.get(String(m.id ?? '').slice(0, 64));
    if (!q || q === p || q.partyId !== party.id || !q.online) return 'Ungültiges Gruppenmitglied';
    party.leader = q.id;
    for (const id of party.members) sys(G.players.get(id), `${q.c.name} führt jetzt die Gruppe.`, 'party');
    partySend(party);
  };
  H.partyLoot = (p, m) => {
    const party = partyOf(p);
    if (!party || party.leader !== p.id) return 'Nur der Anführer';
    party.lootMode = m.mode === 'roll' ? 'roll' : 'personal';
    for (const id of party.members) sys(G.players.get(id), party.lootMode === 'roll' ? 'Beutemodus: seltene Ausrüstung wird fair unter allen Beteiligten ausgewürfelt.' : 'Beutemodus: persönliche Beute.', 'party');
    partySend(party);
  };
  H.partyGoal = (p, m) => {
    const party = partyOf(p);
    if (!party || party.leader !== p.id) return 'Nur der Anführer';
    if (party.goal && party.goal.endsAt > now()) return 'Ein Gruppenziel läuft bereits';
    const kind = String(m.kind) as PartyGoal['kind'];
    if (!Object.hasOwn(TEMPLATES, kind)) return 'Unbekanntes Gruppenziel';
    const members = party.members.map(id => G.players.get(id)).filter((q): q is Player => !!q?.online);
    if (members.length < 2) return 'Ein Gruppenziel braucht mindestens zwei Mitglieder online';
    const lvl = Math.round(members.reduce((s, q) => s + q.c.level, 0) / members.length);
    const target = TEMPLATES[kind].per * members.length;
    party.goal = { kind, target, prog: 0, endsAt: now() + GOAL.durationMs, gold: Math.round((20 + lvl * 8) * (kind === 'events' ? 3 : 1.5)), exp: Math.round(expToNext(lvl) * (kind === 'events' ? .04 : .025)), dust: kind === 'events' ? 3 : 2 };
    for (const q of members) sys(q, `Gruppenziel: ${TEMPLATES[kind].label} (${target}) in 30 Minuten.`, 'party');
    partySend(party);
  };
  H.partyGoalCancel = p => {
    const party = partyOf(p);
    if (!party || party.leader !== p.id) return 'Nur der Anführer';
    delete party.goal;
    partySend(party);
  };
}

/** Fortschritt eines Gruppenziels (jedes Mitglied trägt bei). */
export function partyProgress(p: Player, kind: PartyGoal['kind'], n = 1) {
  const party = partyOf(p), goal = party?.goal;
  if (!party || !goal || goal.kind !== kind) return;
  if (goal.endsAt <= now()) { delete party.goal; partySend(party); return; }
  goal.prog = Math.min(goal.target, goal.prog + n);
  if (goal.prog < goal.target) { partySend(party); return; }
  delete party.goal;
  for (const id of party.members) {
    const q = G.players.get(id);
    if (!q?.online) continue;
    publishProgress(q, () => {
      q.c.gold += goal.gold;
      gainExp(q, goal.exp);
      const left = invAdd(q.c, 'ev_dust', goal.dust);
      if (left > 0) mailOverflow(q.c, 'ev_dust', left);
      sys(q, `Gruppenziel erreicht! +${goal.gold} Gold, +${goal.exp} EXP, Ätherstaub ×${goal.dust}`, 'party');
    });
  }
  partySend(party);
}

/** Geteilter Questfortschritt: nahe Gruppenmitglieder (Kartenabstand ≤ 500 m oder gleiche Szene) erhalten Kampfziele mit. */
export function shareKillCredit(killer: Player, mobId: string, fam: string, lvl: number) {
  const party = partyOf(killer);
  if (!party) return;
  for (const id of party.members) {
    const q = G.players.get(id);
    if (!q || q === killer || !q.online || q.dead) continue;
    const g = q.geo, k = killer.geo;
    const near = (g?.has && k?.has && haversine(g.lat, g.lon, k.lat, k.lon) <= GOAL.shareM) || (q.loc === killer.loc && !!q.inScene && q.mapEncounter === killer.mapEncounter);
    if (!near) continue;
    questEvent(q, 'kill', mobId, 1, fam, lvl);
    q.dirty = true;
  }
}

/** Fairer Wurf: gewichtet nach Pech-Serie, genau ein Gewinner je Beutestück und Gegner. */
const pity = new Map<string, number>();
export function rollWinner(m: Mob, key: string, pool: Player[]): Player {
  const known = m.lootRolls?.[key];
  const existing = known && pool.find(q => q.id === known);
  if (existing) return existing;
  const weights = pool.map(q => 1 + .5 * (pity.get(q.id) ?? 0));
  let at = Math.random() * weights.reduce((a, b) => a + b, 0), winner = pool[pool.length - 1];
  for (let i = 0; i < pool.length; i++) { if ((at -= weights[i]) < 0) { winner = pool[i]; break; } }
  for (const q of pool) pity.set(q.id, q === winner ? 0 : Math.min(8, (pity.get(q.id) ?? 0) + 1));
  (m.lootRolls ??= {})[key] = winner.id;
  return winner;
}
export const lootMode = (p: Player) => partyOf(p)?.lootMode ?? 'personal';
export const consolation = (id: string) => Math.max(1, Math.round((ITEMS[id]?.price ?? 0) * .15));
export const resetPity = () => pity.clear();
