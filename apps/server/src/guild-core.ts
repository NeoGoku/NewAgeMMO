import { GUILD_LEDGER_MAX, guildPermDefault, weekOf } from '@nam/game-data';
import { now, type Guild, type LedgerEntry, type Player } from './state';

/** Leichtgewichtige Gildenhelfer (nur State): Rechte, Kassenbuch, Verbesserungsstufen. Ohne Importzyklen nutzbar. */
export const rankIn = (g: Guild, p: Player) => g.members[p.id]?.rank ?? -1;
export function permOk(g: Guild | undefined, p: Player, perm: string) {
  if (!g) return false;
  const r = rankIn(g, p); if (r < 0) return false;
  if (r >= 3) return true;
  return r >= (g.perms?.[perm] ?? guildPermDefault(perm));
}
export const upgradeLevel = (g: Guild, id: string) => g.upg?.[id] ?? 0;
export function ledgerAdd(g: Guild, who: string, kind: string, gold: number, note: string) {
  const entry: LedgerEntry = { t: now(), who, kind, gold: Math.round(gold), note };
  (g.ledger ??= []).push(entry);
  if (g.ledger.length > GUILD_LEDGER_MAX) g.ledger.splice(0, g.ledger.length - GUILD_LEDGER_MAX);
}
export const beaconBonus = (g: Guild) => 1 + .15 * upgradeLevel(g, 'beacon');
export const bankBonus = (g: Guild) => 25 * upgradeLevel(g, 'vault');
export function currentObjective(g: Guild, t = now()) {
  const w = weekOf(t);
  if (g.objective && g.objective.week !== w) delete g.objective;
  return g.objective;
}
