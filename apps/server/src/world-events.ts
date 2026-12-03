import { EVENT_FACTION, FACTION_INFLUENCE, EVENT_THEMES, EVENT_THEME_IDS, MOBS, NODES, ITEMS, RARE_MATS, WORLD_EVENT, eventNodeFor, eventRank, type EventTheme } from '@nam/game-data';
import { combatLevelFactor, expToNext, hash32, haversine, rad, rng, skyAt, type GeoObj } from '@nam/shared';
import { gainExp, invAdd, mailOverflow, rollRarity } from './chars';
import { publishProgress } from './character-save';
import { H, NO_CHAR } from './handlers';
import { pickMob } from './geo-spawn';
import { osmObjects } from './geo-osm';
import { T, terrainAt } from './geo-terrain';
import { recordTrace } from './traces';
import { factionContribute } from './factions-core';
import { partyProgress } from './party-play';
import { guildObjectiveAdd } from './guild-ops';
import { progress } from './progress-hooks';
import { G, now, sys, send, type DungeonState, type Player } from './state';

/**
 * Weltereignisse: deterministisch geplante, mehrphasige Gruppenereignisse mit gemeinsamem, serverseitig gespeichertem Fortschritt.
 *  Phase 1 Brut eindämmen (Kämpfe) → Phase 2 Knoten lösen (Sammeln) → Phase 3 Wächter bezwingen (kooperativer Boss).
 * Der Plan entsteht nur aus Zeit und Ort; der Zustand wird erst bei der ersten Beteiligung angelegt (kein Speicherwachstum durch unbesuchte Ereignisse).
 */
export interface Sched { key: string; theme: EventTheme; title: string; lat: number; lon: number; startsAt: number; endsAt: number; place?: string }
export interface EvState extends Sched {
  lvl: number; stage: 1 | 2 | 3; prog: number; slots: Record<string, 1>; contrib: Record<string, { n: string; pts: number }>;
  done?: number; claimUntil: number; touched: number;
}
const COLLECTION = 'wevents';
const states = new Map<string, EvState>();
const dirty = new Set<string>();
const unsafe = (terrain: number | undefined) => terrain === T.water || terrain === T.industrial || terrain === T.rock;
const OSM_THEME: Record<string, EventTheme> = { Denkmal: 'ancient', Aussichtspunkt: 'ancient', Park: 'nature', Garten: 'nature', Rathaus: 'urban', Bibliothek: 'urban' };

const window = (h: number, t: number) => {
  const { windowMs, activeMs } = WORLD_EVENT, offset = (h >>> 7) % windowMs, index = Math.floor((t + offset) / windowMs), startsAt = index * windowMs - offset;
  return t < startsAt + activeMs ? { index, startsAt, endsAt: startsAt + activeMs } : undefined;
};
const titleOf = (theme: EventTheme, h: number) => { const names = EVENT_THEMES[theme].titles; return names[h % names.length]; };

function cellEvent(row: number, col: number, t: number): Sched | undefined {
  const h = hash32(`we:${row}:${col}`);
  if (h % WORLD_EVENT.density !== 0) return;
  const w = window(h, t);
  if (!w) return;
  const key = `${row}:${col}:${w.index}`;
  if (hash32('wew:' + key) % 3 === 0) return; // nicht jedes Zeitfenster hält ein Ereignis
  const roll = rng(hash32('wep:' + key));
  const lat0 = (row + .5) * WORLD_EVENT.cellDeg, step = WORLD_EVENT.cellDeg / Math.max(.2, Math.cos(rad(lat0)));
  for (let attempt = 0; attempt < 6; attempt++) {
    const lat = (row + .15 + roll() * .7) * WORLD_EVENT.cellDeg, lon = (col + .15 + roll() * .7) * step;
    const terrain = terrainAt(lat, lon);
    if (unsafe(terrain)) continue;
    const theme: EventTheme = hash32('wet:' + key) % 4 === 0 ? 'ancient' : terrain === T.residential || terrain === T.commercial ? 'urban' : 'nature';
    return { key, theme, title: titleOf(theme, hash32('wet2:' + key)), lat, lon, startsAt: w.startsAt, endsAt: w.endsAt };
  }
}
function poiEvent(poi: GeoObj, t: number): Sched | undefined {
  const theme = OSM_THEME[String(poi.extra?.category)];
  if (!theme) return;
  const h = hash32('wepoi:' + poi.id);
  if (h % (theme === 'ancient' ? 4 : 7) !== 0) return;
  const w = window(h, t);
  if (!w || hash32(`wew:${poi.id}:${w.index}`) % 3 === 0) return;
  return { key: `${poi.id}:${w.index}`, theme, title: titleOf(theme, h >>> 3), lat: poi.lat, lon: poi.lon, startsAt: w.startsAt, endsAt: w.endsAt, place: poi.name };
}

/** Alle laufenden geplanten Ereignisse im Umkreis. */
export function scheduledEvents(lat: number, lon: number, radius: number, t = now()): Sched[] {
  const out = new Map<string, Sched>();
  const rows = Math.ceil(radius / 111320 / WORLD_EVENT.cellDeg) + 1, row0 = Math.floor(lat / WORLD_EVENT.cellDeg);
  for (let row = row0 - rows; row <= row0 + rows; row++) {
    if (Math.abs((row + .5) * WORLD_EVENT.cellDeg) > 80) continue;
    const step = WORLD_EVENT.cellDeg / Math.max(.2, Math.cos(rad((row + .5) * WORLD_EVENT.cellDeg)));
    const cols = Math.ceil(radius / (111320 * Math.max(.2, Math.cos(rad(lat)))) / step) + 1, col0 = Math.floor(lon / step);
    for (let col = col0 - cols; col <= col0 + cols; col++) {
      const event = cellEvent(row, col, t);
      if (event && haversine(lat, lon, event.lat, event.lon) <= radius) out.set(event.key, event);
    }
  }
  for (const poi of osmObjects(lat, lon, radius)) {
    const event = poiEvent(poi, t);
    if (event && !out.has(event.key)) out.set(event.key, event);
  }
  return [...out.values()];
}

const stageName = (theme: EventTheme, stage: number) => EVENT_THEMES[theme].stages[stage - 1];
const SLOTS = { 1: 8, 2: 6 } as const;
function ringPoint(s: Sched, tag: string, slot: number, count: number) {
  const roll = rng(hash32(`wer:${s.key}:${tag}:${slot}`));
  for (let attempt = 0; attempt < 4; attempt++) {
    const angle = ((slot + roll() * .6) / count) * Math.PI * 2 + attempt * .35, dist = 45 + roll() * (WORLD_EVENT.radiusM - 60);
    const lat = s.lat + Math.cos(angle) * dist / 111320, lon = s.lon + Math.sin(angle) * dist / (111320 * Math.max(.2, Math.cos(rad(s.lat))));
    if (!unsafe(terrainAt(lat, lon))) return { lat, lon };
  }
}

/** Kartenobjekte aller Ereignisse im Umkreis: Mittelpunkt, aktuelle Phasenobjekte, abgeschlossene Ereignisse während der Abholzeit. */
export function worldEventObjects(lat: number, lon: number, radius: number, t = now(), level?: number): GeoObj[] {
  const list = new Map<string, Sched | EvState>();
  for (const s of scheduledEvents(lat, lon, radius + WORLD_EVENT.radiusM, t)) list.set(s.key, states.get(s.key) ?? s);
  for (const st of states.values()) if (!list.has(st.key) && st.claimUntil > t && haversine(lat, lon, st.lat, st.lon) <= radius + WORLD_EVENT.radiusM) list.set(st.key, st);
  const out: GeoObj[] = [];
  for (const e of list.values()) {
    const st = states.get(e.key);
    const lvl = st?.lvl ?? level ?? 1, stage = st?.stage ?? 1, done = !!st?.done;
    const goal = WORLD_EVENT.goals[stage - 1];
    if (!done && e.endsAt <= t) continue;
    const theme = EVENT_THEMES[e.theme];
    out.push({ id: 'we:' + e.key, k: 'event', def: e.theme, lat: e.lat, lon: e.lon, name: `${theme.name}: ${e.title}`, r: WORLD_EVENT.radiusM, lvl,
      extra: { we: e.key, theme: e.theme, stage: done ? 3 : stage, stageName: done ? 'Abgeschlossen' : stageName(e.theme, stage), goal, prog: done ? goal : st?.prog ?? 0,
        endsAt: done ? st!.claimUntil : e.endsAt, done, place: e.place, players: st ? Object.keys(st.contrib).length : 0, color: theme.color } });
    if (done) continue;
    const eventExtra = { worldEvent: e.key, theme: e.theme, ttl: 4 * 60e3, terrain: e.theme };
    if (stage === 1) for (let slot = 0; slot < SLOTS[1]; slot++) {
      if (st?.slots['m' + slot]) continue;
      const at = ringPoint(e, 'm', slot, SLOTS[1]);
      if (!at) continue;
      const fam = theme.fams[slot % theme.fams.length], mob = pickMob('normal', lvl, hash32(`wem:${e.key}:${slot}`), fam);
      out.push({ id: `wem:${e.key}:${slot}`, k: 'mob', def: mob.id, ...at, name: mob.name, lvl: mob.lvl, fam: mob.fam, role: 'normal', extra: { ...eventExtra, slot } });
    } else if (stage === 2) for (let slot = 0; slot < SLOTS[2]; slot++) {
      if (st?.slots['n' + slot]) continue;
      const at = ringPoint(e, 'n', slot, SLOTS[2]);
      if (!at) continue;
      const def = eventNodeFor(e.theme, lvl);
      out.push({ id: `wen:${e.key}:${slot}`, k: 'node', def, ...at, name: NODES[def].name, extra: { ...eventExtra, slot } });
    } else {
      const mob = MOBS[theme.boss];
      out.push({ id: `web:${e.key}`, k: 'mob', def: mob.id, lat: e.lat, lon: e.lon, name: `${mob.name}`, lvl: Math.min(100, lvl + 2), fam: mob.fam, role: 'elite',
        extra: { regionalEvent: 'worldevent', worldEvent: e.key, theme: e.theme, rare: true, fixedLvl: true, endsAt: e.endsAt, terrain: e.theme } });
    }
  }
  return out;
}

const near = (p: Player, s: { lat: number; lon: number }, radius: number) => !!p.geo?.has && haversine(p.geo.lat, p.geo.lon, s.lat, s.lon) <= radius;
function announce(st: EvState, text: string, everyone = true) {
  for (const p of G.players.values()) {
    if (!p.online) continue;
    if (st.contrib[p.id] || (everyone && near(p, st, WORLD_EVENT.notifyM))) sys(p, text, 'boss');
  }
}

/** Zustand beim ersten Beitrag anlegen. Der Ereignislevel richtet sich nach dem ersten Teilnehmer. */
function stateFor(p: Player, key: string, t = now()): EvState | undefined {
  const existing = states.get(key);
  if (existing) return existing;
  const g = p.geo;
  if (!g?.has) return;
  const sched = scheduledEvents(g.lat, g.lon, WORLD_EVENT.listM, t).find(e => e.key === key);
  if (!sched) return;
  const st: EvState = { ...sched, lvl: Math.max(1, Math.min(100, p.c.level)), stage: 1, prog: 0, slots: {}, contrib: {}, claimUntil: sched.endsAt + WORLD_EVENT.claimMs, touched: t };
  states.set(key, st);
  return st;
}
const touch = (st: EvState, t = now()) => { st.touched = t; dirty.add(st.key); };
const bump = (st: EvState, p: Player, pts: number) => {
  const entry = st.contrib[p.id];
  if (entry) entry.pts += pts;
  else if (Object.keys(st.contrib).length < WORLD_EVENT.maxContrib) st.contrib[p.id] = { n: p.c.name, pts };
};

/** Beitrag eines Kampfes bzw. einer Ernte. Gibt true zurück, wenn der Beitrag gezählt wurde. */
export function worldEventContribute(p: Player, key: string, kind: 'kill' | 'harvest', slot: number, t = now()): boolean {
  const st = stateFor(p, key, t);
  if (!st || st.done || t >= st.endsAt) return false;
  const tag = (kind === 'kill' ? 'm' : 'n') + slot;
  if (st.stage !== (kind === 'kill' ? 1 : 2) || st.slots[tag]) return false;
  st.slots[tag] = 1;
  st.prog++;
  bump(st, p, kind === 'kill' ? WORLD_EVENT.pts.kill : WORLD_EVENT.pts.harvest);
  if (p.geo?.has) recordTrace('event', st.lat, st.lon, p.id, 2, t);
  partyProgress(p, 'events'); guildObjectiveAdd(p, 'events', 1); progress(p, 'event', st.theme);
  const goal = WORLD_EVENT.goals[st.stage - 1];
  if (st.prog >= goal) {
    st.stage = (st.stage + 1) as 2 | 3;
    st.prog = 0;
    announce(st, `${EVENT_THEMES[st.theme].name} · Phase ${st.stage}: ${stageName(st.theme, st.stage)}`);
  } else sys(p, `${EVENT_THEMES[st.theme].name}: ${st.prog}/${goal} – ${stageName(st.theme, st.stage)}`, 'quest');
  touch(st, t);
  return true;
}

/** Wächter besiegt: alle am Kampf Beteiligten erhalten den Bosspunktwert, das Ereignis ist abgeschlossen. */
export function worldEventBossDown(key: string, participants: Player[], t = now()) {
  const st = states.get(key);
  if (!st || st.done || st.stage !== 3) return;
  for (const p of participants) bump(st, p, WORLD_EVENT.pts.boss);
  st.done = t;
  st.claimUntil = t + WORLD_EVENT.claimMs;
  touch(st, t);
  announce(st, `${EVENT_THEMES[st.theme].name} „${st.title}“ ist abgeschlossen! Hole deine Belohnung im Ereignisfenster ab.`);
  for (const p of G.players.values()) if (p.online && st.contrib[p.id]) send(p, { t: 'weDone', key, title: st.title });
}

/** Der Boss-Kampf skaliert mit der Gruppengröße (mehr Leben je zusätzlichem Teilnehmer). */
export function scaleEventBoss(dungeon: DungeonState) {
  const mob = dungeon.mobs.find(m => !m.add && !m.dead);
  if (!mob || !dungeon.challenge?.weId) return;
  const base = mob.baseMax ??= mob.maxHp, n = Math.max(1, dungeon.players.size), target = Math.round(base * (1 + WORLD_EVENT.groupHp * (n - 1)));
  if (target === mob.maxHp) return;
  const ratio = mob.hp / mob.maxHp;
  mob.maxHp = target;
  mob.hp = Math.max(1, Math.round(target * ratio));
}

export const contributionShare = (st: EvState, id: string) => {
  const total = Object.values(st.contrib).reduce((sum, c) => sum + c.pts, 0);
  return total > 0 ? (st.contrib[id]?.pts ?? 0) / total : 0;
};
export function claimState(p: Player, st: EvState, t = now()) {
  if (p.c.weClaimed?.[st.key]) return 'claimed';
  if (!st.done || t > st.claimUntil) return st.done ? 'expired' : 'open';
  return (st.contrib[p.id]?.pts ?? 0) >= WORLD_EVENT.minPoints ? 'ready' : 'low';
}

const GEAR_SLOTS = ['weapon', 'head', 'chest', 'legs', 'boots', 'gloves', 'ring', 'amulet'];
export function eventReward(p: Player, st: EvState) {
  const share = contributionShare(st, p.id), rank = eventRank(share), lf = combatLevelFactor(p.c.level, st.lvl);
  const gold = Math.round((30 + st.lvl * 12) * rank.mult * (.5 + .5 * lf));
  const exp = Math.round(expToNext(p.c.level) * .03 * rank.mult * (.4 + .6 * lf));
  const theme = EVENT_THEMES[st.theme];
  const items: { id: string; qty: number; rar: 0 | 1 | 2 | 3 | 4 }[] = [{ id: theme.core, qty: 2 + Math.round(rank.mult * 2), rar: 0 }];
  const rare = { nature: RARE_MATS.herb, urban: RARE_MATS.vein, ancient: RARE_MATS.tree }[st.theme];
  items.push({ id: rare.id, qty: rank.id === 'gold' ? 2 : 1, rar: 0 });
  if (Math.random() < .22 * rank.mult) {
    const tier = Math.min(9, Math.floor(st.lvl / 10)), slot = GEAR_SLOTS[Math.floor(Math.random() * GEAR_SLOTS.length)];
    const id = slot === 'weapon' ? `w_${p.c.cls}_${tier}` : slot === 'ring' || slot === 'amulet' ? `r_${slot}_${tier}` : `a_${slot}_${Math.random() < .5 ? 'plate' : 'cloth'}_${tier}`;
    if (ITEMS[id]) items.push({ id, qty: 1, rar: Math.max(1, rollRarity(1.4)) as 1 | 2 | 3 | 4 });
  }
  return { gold, exp, items, rank, share };
}

function claim(p: Player, key: string) {
  const st = states.get(key), t = now();
  if (!st) return 'Ereignis unbekannt';
  const status = claimState(p, st, t);
  if (status === 'claimed') return 'Belohnung bereits abgeholt';
  if (status === 'open') return 'Das Ereignis ist noch nicht abgeschlossen';
  if (status === 'expired') return 'Die Abholzeit ist abgelaufen';
  if (status === 'low') return `Dafür brauchst du mindestens ${WORLD_EVENT.minPoints} Beitragspunkte`;
  const reward = eventReward(p, st);
  const lines: string[] = [`+${reward.gold} Gold`];
  publishProgress(p, () => {
    p.c.weClaimed = Object.fromEntries(Object.entries(p.c.weClaimed ?? {}).filter(([, until]) => until > t));
    p.c.weClaimed[key] = st.claimUntil;
    factionContribute(p, EVENT_FACTION[st.theme], FACTION_INFLUENCE.pts.event * reward.rank.mult, { rep: 2, at: [st.lat, st.lon] });
    p.c.gold += reward.gold;
    gainExp(p, reward.exp);
    for (const item of reward.items) {
      const left = invAdd(p.c, item.id, item.qty, item.rar);
      if (left > 0) mailOverflow(p.c, item.id, left, item.rar);
      lines.push(`${ITEMS[item.id].name} ×${item.qty}`);
    }
    sys(p, `Ereignisbelohnung (${reward.rank.name}): ${lines.join(', ')}`, 'loot');
  });
  return { claimed: true, rank: reward.rank.name, gold: reward.gold, exp: reward.exp, items: lines };
}

/** Ergänzt Ereignismarker um spielerbezogene Angaben (eigene Punkte, Abholstatus). */
export function decorateEventObjects(p: Player, objs: GeoObj[], t = now()) {
  for (const o of objs) {
    if (o.k !== 'event') continue;
    const st = states.get(String(o.extra?.we));
    o.extra = { ...o.extra, mine: st?.contrib[p.id]?.pts ?? 0, status: st ? claimState(p, st, t) : 'open' };
  }
}

export function eventView(p: Player, e: Sched | EvState, t = now()) {
  const st = states.get(e.key), theme = EVENT_THEMES[e.theme], g = p.geo;
  const stage = st?.stage ?? 1, done = !!st?.done;
  const board = st ? Object.values(st.contrib).sort((a, b) => b.pts - a.pts).slice(0, 5) : [];
  const status = st ? claimState(p, st, t) : 'open';
  const reward = st && status === 'ready' ? (({ gold, exp, items, rank }) => ({ gold, exp, rank: rank.name, items: items.map(i => `${ITEMS[i.id].name} ×${i.qty}`) }))(eventReward(p, st)) : undefined;
  return {
    key: e.key, title: e.title, place: e.place, theme: e.theme, themeName: theme.name, color: theme.color, blurb: theme.blurb, stages: theme.stages, stage: done ? 3 : stage,
    prog: done ? WORLD_EVENT.goals[2] : st?.prog ?? 0, goal: WORLD_EVENT.goals[(done ? 3 : stage) - 1], done, endsAt: done ? st!.claimUntil : e.endsAt, lvl: st?.lvl ?? p.c.level,
    distance: g?.has ? Math.round(haversine(g.lat, g.lon, e.lat, e.lon) / 10) * 10 : null, lat: e.lat, lon: e.lon,
    mine: st?.contrib[p.id]?.pts ?? 0, players: st ? Object.keys(st.contrib).length : 0, board, status, minPoints: WORLD_EVENT.minPoints, reward,
  };
}

export function registerWorldEvents() {
  H.weList = p => {
    const g = p.geo, t = now();
    if (!g?.has) return { events: [], sky: undefined };
    const list = new Map<string, Sched | EvState>();
    for (const s of scheduledEvents(g.lat, g.lon, WORLD_EVENT.listM, t)) list.set(s.key, states.get(s.key) ?? s);
    for (const st of states.values()) if (st.claimUntil > t && (st.contrib[p.id] || haversine(g.lat, g.lon, st.lat, st.lon) <= WORLD_EVENT.listM)) list.set(st.key, st);
    const events = [...list.values()].filter(e => e.endsAt > t || (states.get(e.key)?.done && states.get(e.key)!.claimUntil > t)).map(e => eventView(p, e, t)).sort((a, b) => (a.distance ?? 1e9) - (b.distance ?? 1e9)).slice(0, 12);
    return { events, sky: skyAt(g.lat, g.lon, t) };
  };
  H.weClaim = (p, m) => (typeof m.key === 'string' ? claim(p, m.key.slice(0, 120)) : 'Ungültiges Ereignis');
  NO_CHAR.add('weList');
}

// ---------- Persistenz und Benachrichtigung ----------
export async function restoreWorldEvents() {
  states.clear();
  dirty.clear();
  const t = now();
  for (const st of await G.store.all<EvState>(COLLECTION)) {
    if (typeof st?.key === 'string' && EVENT_THEME_IDS.includes(st.theme) && st.claimUntil > t - 3600e3) states.set(st.key, st);
  }
}
const notified = new WeakMap<Player, Set<string>>();
let lastSave = 0, lastScan = 0;
/** Aufruf im Kartentakt; Benachrichtigungen alle ≈ 10 s, Speichern alle 5 s, abgelaufene Zustände werden entfernt. */
export function tickWorldEvents(t = now()) {
  if (t - lastScan >= 10_000) scanNearby(t);
  if (t - lastSave < 5000) return;
  lastSave = t;
  for (const [key, st] of states) {
    if (st.claimUntil < t - 3600e3) { states.delete(key); dirty.delete(key); void G.store.del(COLLECTION, key).catch(() => {}); continue; }
    if (dirty.delete(key)) void G.store.put(COLLECTION, key, st).catch(error => { dirty.add(key); console.error('world_event_save', error); });
  }
}
function scanNearby(t: number) {
  lastScan = t;
  for (const p of G.players.values()) {
    const g = p.geo;
    if (!p.online || !g?.on || !g.has || p.inScene) continue;
    const seen = notified.get(p) ?? new Set<string>();
    notified.set(p, seen);
    for (const e of scheduledEvents(g.lat, g.lon, WORLD_EVENT.notifyM, t)) {
      if (seen.has(e.key) || states.get(e.key)?.done) continue;
      seen.add(e.key);
      if (seen.size > 40) seen.delete(seen.values().next().value!);
      const theme = EVENT_THEMES[e.theme];
      sys(p, `Weltereignis in der Nähe: ${theme.name} „${e.title}“ (${Math.round(haversine(g.lat, g.lon, e.lat, e.lon) / 10) * 10} m). Öffne die Karte oder „Mehr → Ereignisse“.`, 'boss');
    }
  }
}
export const worldEventState = (key: string) => states.get(key);
export const resetWorldEventsForTest = () => { states.clear(); dirty.clear(); };
