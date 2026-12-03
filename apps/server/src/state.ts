import type { SockLike } from './core';
import type { Character, ItemInst, EvtView, GeoCoord, GeoRoutePreview, GeoSteerMode } from '@nam/shared';
import type { Derived } from '@nam/shared';
import type { MobDef, LocDef } from '@nam/game-data';
import type { Store } from './store';
export interface Fx { k: string; until: number; v: number; src?: string; next?: number }
export interface Account { id: string; name: string; email?: string; created: number; admin?: boolean; banned?: boolean }
export interface Player {
  id: string; c: Character; ws: SockLike; acc: Account; loc: string; x: number; y: number; dx: number; dy: number;
  target: string | null; auto: boolean; autoFarm: { until: number; hx: number; hy: number } | null; atkAt: number; cd: Record<string, number>; fx: Fx[];
  partyId: string | null; combatUntil: number; travel: { to: string; until: number; from: string } | null; gather: { uid: string; until: number } | null; pending: { kind: 'gather' | 'crate'; uid: string } | null;
  emote?: { k: string; until: number }; rid: number; tokens: number; tokAt: number; summons: { kind: string; until: number; next: number; pow: number }[]; dead: boolean; deadUntil: number;
  st: Derived; pvpSt: Derived | null; mods: any; manualAt?: number; hazardAt?: number; duel: { opp: string; until: number } | null; trade: Trade | null; lastChat: number; evq: EvtView[]; petAt: number; hits: number; resAcc: number;
  skillChainUntil?: number; houseId: string | null; houseFloor: number; online: boolean; shield: number; lastMsgSec: number; stunnedUntil: number; invites: { kind: string; from: string; until: number; data?: any }[]; dirty: boolean; lastAct: number; geo?: GeoState; inScene?: boolean; mapEncounter?: MapEncounter; dungeon?: DungeonVisit;
}
export interface GeoState {
  on: boolean; gps: boolean; visible: boolean; lat: number; lon: number; has: boolean; regionLabel: string;
  steer: { north: number; east: number; until: number; mode: GeoSteerMode } | null; motionAt: number;
  tripProgress: number; routePlanning?: boolean; routeLimit?: { tokens: number; at: number };
  preview?: { from: GeoCoord; expires: number; route: GeoRoutePreview };
  fix?: { lat: number; lon: number; at: number; rounded?: boolean; acc?: number }; strikes: number[]; lockUntil: number;
  flags: string[]; lastPush: number; visited: Set<string>;
}
export interface Trade { id: string; a: string; b: string; offers: Record<string, { gold: number; uids: string[] }>; ready: Record<string, boolean> }
export interface MapEncounter { origin: string; target: string; mobPosition: GeoCoord; finish: () => void }
export interface Mob { support?: Record<string, number>; lootRolls?: Record<string, string>; we?: { key: string; slot: number }; baseMax?: number; guard?: number; chamberGuard?: true; windup?: { s: MobDef['skills'][0]; until: number; tgt: string }; uid: string; def: MobDef; hp: number; maxHp: number; x: number; y: number; hx: number; hy: number; threat: Record<string, number>; dmg: Record<string, number>; target: string | null; atkAt: number; tick: number; fx: Fx[]; phase: number; dead: boolean; respawnAt: number; add: boolean; enrage: number; lastHit: number; skills: MobDef['skills']; lvl: number; flashT: number; mapEncounter?: MapEncounter; dungeon?: DungeonState }
export interface NodeS { uid: string; def: string; x: number; y: number; ready: boolean; respawnAt: number; hp: number }
export interface LocState { id: string; def: LocDef; players: Set<Player>; mobs: Mob[]; nodes: NodeS[]; weather: string; weatherUntil: number; evts: EvtView[]; bossText: string[] }
export interface GeoChallenge {
  markerId: string; level?: number; weId?: string; target: string; title: string; kind: 'event' | 'boss'; endsAt: number; point: GeoCoord; completed?: true;
}
export interface DungeonRun { route?: 'expedition'; depth?: number; affixes?: string[]; puzzle?: { code: number[]; hist: { g: number[]; exact: number; near: number }[] }; secret?: 'fighting' | 'done'; checkpoint: number; diff: string; room: number; cleared: boolean; trapDone: boolean; trapText?: string; looted: string[]; rested: boolean; done: boolean; startedAt: number }
export interface DungeonState extends LocState { groupN?: number; key: string; challenge?: GeoChallenge; run?: DungeonRun }
export interface DungeonVisit { explored?: Set<number>; dungeon: DungeonState; origin: string; x: number; y: number }
export interface PartyGoal { kind: 'kills' | 'gather' | 'events'; target: number; prog: number; endsAt: number; gold: number; exp: number; dust: number }
export interface Party { id: string; leader: string; members: string[]; expMode: 'even' | 'level'; lootMode?: 'personal' | 'roll'; goal?: PartyGoal }
export interface Guild { id: string; name: string; tag: string; leader: string; created: number; level: number; exp: number; gold: number; members: Record<string, { name: string; rank: number; joined: number; contrib: number }>; bank: ItemInst[]; skills: Record<string, number>; war: { vs: string; vsName: string; until: number; score: number; theirScore: number } | null; houseId: string | null; motd: string; quest: { id: string; prog: number; day: number; done?: boolean }; hq?: number; incomeAt?: number; perms?: Record<string, number>; ledger?: LedgerEntry[]; objective?: { week: number; id: string; prog: number; target: number; done?: boolean }; upg?: Record<string, number>; patron?: string; patronAt?: number; banner?: { color: string }; influence?: number; challenge?: { id: string; until: number }; challengeAt?: number }
export interface LedgerEntry { t: number; who: string; kind: string; gold: number; note: string }
export interface House { additions?: number; upgrade?: number; id: string; kind: 'player' | 'guild'; ownerId: string; ownerName: string; slot: number; style: string; floors: number; furniture: { id: string; furn: string; x: number; y: number; rot: number; floor: number }[]; visit: 'all' | 'friends' | 'private'; stash: ItemInst[]; garden: { plantedAt: number } | null; rent?: { tenant: string; tenantName: string; price: number; until: number } | null; created: number; geo?: { lat: number; lon: number }; propertyId?: string; rentalInterior?: true }
export interface Listing { deposit?: number; remote?: boolean; minRar?: number; note?: string; id: string; kind: 'ah' | 'stall' | 'order'; seller: string; sellerName: string; item?: ItemInst; price: number; expires: number; want?: { id: string; qty: number }; created: number }
export const G = {
  store: null as unknown as Store, players: new Map<string, Player>(), byName: new Map<string, Player>(), locs: new Map<string, LocState>(), dungeons: new Map<string, DungeonState>(), parties: new Map<string, Party>(), guilds: new Map<string, Guild>(),
  houses: new Map<string, House>(), geoTaken: new Map<string, number>(), houseOcc: new Map<string, Set<Player>>(), market: new Map<string, Listing>(), chars: new Map<string, Character>(), tradeSeq: 0, startedAt: Date.now(), stats: { msgs: 0, ticks: 0, tickMs: 0, saves: 0 },
};
export const now = () => Date.now();
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const rint = (a: number, b: number) => Math.floor(rnd(a, b + 1));
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
let useq = 0; export const uid = (p = 'u') => `${p}${Date.now().toString(36)}${(useq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.6);
const deferred = new WeakMap<Player, string[]>();
export function deferMessages(p: Player, update: () => void): () => void {
  const messages: string[] = [];
  deferred.set(p, messages);
  try { update(); } finally { deferred.delete(p); }
  return () => { for (const message of messages) sendRaw(p, message); };
}
function sendRaw(p: Player, message: string) {
  if (p.online && p.ws.readyState === 1) {
    try { p.ws.send(message); } catch { /* Verbindung getrennt */ }
  }
}
export function send(p: Player | undefined, m: any) {
  if (!p?.online) return;
  const messages = deferred.get(p);
  const message = JSON.stringify(m.t === 'char' && m.c ? { ...m, c: characterForClient(m.c) } : m);
  if (messages) messages.push(message);
  else sendRaw(p, message);
}
export function characterForClient(c: Character): Character {
  if (!c.geo?.trip) return c;
  const geo = { ...c.geo };
  delete geo.trip;
  return { ...c, geo };
}
export const sys = (p: Player | undefined, text: string, kind = 'sys') => send(p, { t: 'chat', ch: kind, from: '', text, at: now() });
export function toLoc(l: LocState, m: any) { const s = JSON.stringify(m); for (const p of l.players) if (p.online && p.ws.readyState === 1) p.ws.send(s); }
