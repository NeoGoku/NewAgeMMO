import { masteryUnlocked } from '@nam/game-data';
import { craftDuration } from '@nam/shared';
import { dungeonX } from '@nam/game-data';
import { pathTalent, SPECIALIZATIONS, type Specialization } from '@nam/game-data';
import { BAL, ATTRS, CLASS_BASE, RARITY_MULT, bonusPointCost, type Attr, type Rarity, type Slot, type ItemInst } from '@nam/shared';
import { placeNear, BENCH_PROFS, guildRoomsOnFloor } from '@nam/game-data';
import { haversine } from '@nam/shared';
import { PROF_SPECS, PROF_SPEC_LEVEL, PROF_RESPEC_GOLD, MASTER_MAT, ITEMS, LOCS, NPCS, QUESTS, RECIPES, PROFS, SKILLS, CLASSES, SPECIES, MOBS, NODES, petExp } from '@nam/game-data';
import { G, now, uid, send, sys, dist, clamp, type Player } from './state';
import { invAdd, invRemove, invCount, takeUid, giveInst, recalc, isEquip, mkItem, repairCost, repairAll, rollRarity, gainExp, trainCost, addTrainExp, summary, eqView } from './chars';
import { useSkill, usePotion, profGain, startGather, heal, locOf, addFx, ev, canEngageMob } from './game';
import { startTravel, teleportTo, joinLoc } from './world';
import { progress } from './progress-hooks';
import { acceptQuest, turnIn, availableAt, readyAt, questEvent, dailyReset } from './quests';
import { guildQuestAdd } from './guild-quest';
import { regionalNpcNearby } from './geo-world';
import { mentorNearby } from './tutorial-camp';
type HandlerResult = string | null | void | Record<string, any>;
export type Handler = (p: Player, m: any, receivedAt?: number) => HandlerResult | Promise<HandlerResult>;
export const H: Record<string, Handler> = {};
export const NO_CHAR = new Set(['walk', 'target', 'auto', 'skill', 'hotbar', 'ping', 'emote', 'chat', 'npc', 'gather', 'autoFarm', 'profile', 'houseList', 'shop']);
const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');
const N = (v: any, a: number, b: number, d = a) => { const x = Number(v); return Number.isFinite(x) ? clamp(Math.floor(x), a, b) : d; };
H.ping = (p, m) => ({ pong: now() });
H.walk = (p, m) => {
  if (p.dead || p.travel || p.houseId) return;
  const x = Number(m.x);
  const y = Number(m.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 'Ungültiges Bewegungsziel';
  const run = p.dungeon?.dungeon.run;
  p.dx = clamp(x, 4, run ? dungeonX(run.room, 97) : 97);
  p.dy = clamp(y, 52, 94);
  p.pending = null;
  p.gather = null;
  if (!m.keep) {
    p.autoFarm = null;
    // Manual movement takes priority over attack pursuit, while retaining the selected enemy.
    p.auto = false;
  }
};
H.target = (p, m) => { if (p.dead) return; const id = S(m.id) || null; p.target = id; if (id && !p.autoFarm) { /* Ziel gewählt: Auto-Angriff nur bei feindlichem Ziel */ const l = locOf(p); p.auto = !!l.mobs.find(x => x.uid === id && canEngageMob(p, x)) || !!(G.players.get(id) && (G.players.get(id)!.duel || LOCS[p.loc].pvp) && id !== p.id); } if (!id) p.auto = false; };
H.auto = (p, m) => { p.auto = !!m.on && !!p.target; };
H.specialize = (p, m) => {
  const path = S(m.path) as Specialization;
  if (!Object.hasOwn(SPECIALIZATIONS, path)) return 'Unbekannter Fertigkeitspfad';
  if (p.c.level < SPECIALIZATIONS[path].level) return `Benötigt Level ${SPECIALIZATIONS[path].level}`;
  if (p.inScene || p.duel || p.combatUntil > now()) return 'Nur außerhalb des Kampfes möglich';
  if (p.c.choices.specialization !== path) delete p.c.choices.pathTalent;
  p.c.choices.specialization = path;
  p.skillChainUntil = undefined;
  p.c.hotbar = p.c.hotbar.map(id => id && SKILLS[id]?.specialization && SKILLS[id].specialization !== path ? null : id);
  p.dirty = true;
};
H.learnPathTalent = (p, m) => {
  if (p.inScene || p.duel || p.combatUntil > now()) return 'Nur außerhalb des Kampfes möglich';
  const talent = pathTalent(m.id, p.c.choices.specialization, p.c.level);
  if (!talent) return 'Dein Pfad oder deine Stufe passt nicht zu diesem Talent';
  if (p.c.choices.pathTalent) return 'Setze zuerst dein aktives Talent zurück';
  p.c.choices.pathTalent = m.id;
  p.dirty = true;
};
H.resetPathTalent = p => {
  if (p.inScene || p.duel || p.combatUntil > now()) return 'Nur außerhalb des Kampfes möglich';
  delete p.c.choices.pathTalent;
  p.dirty = true;
};
H.skillPreset = (p, m) => {
  if (p.inScene || p.duel || p.combatUntil > now()) return 'Vorlagen sind außerhalb des Kampfes verfügbar';
  if (m.slot !== 0 && m.slot !== 1 && m.slot !== 2) return 'Unbekannter Vorlagenplatz';
  const slot = m.slot as 0 | 1 | 2;
  const available = (id: string | null) => {
    if (id === null) return true;
    const s = SKILLS[id];
    return !!s && s.cls === p.c.cls && masteryUnlocked(s, p.c.questsDone) && s.lvl <= p.c.level && (!s.specialization || s.specialization === p.c.choices.specialization);
  };
  if (m.action === 'save') {
    p.c.skillPresets ??= {};
    p.c.skillPresets[slot] = Array.from({ length: 6 }, (_, index) => {
      const id = p.c.hotbar[index] ?? null;
      return available(id) ? id : null;
    });
  } else if (m.action === 'load') {
    const saved = p.c.skillPresets?.[slot];
    if (!saved) return 'Dieser Vorlagenplatz ist leer';
    if (saved.length !== 6 || !saved.every(available)) return 'Diese Vorlage benötigt andere Fertigkeiten oder einen anderen Pfad';
    p.c.hotbar = [...saved];
  } else return 'Unbekannte Vorlagenaktion';
  p.dirty = true;
};
H.skill = (p, m) => { const e = useSkill(p, S(m.id)); if (e) return e; p.manualAt = Date.now(); };
H.hotbar = (p, m) => { const s = N(m.slot, 0, 5); const id = m.id ? S(m.id) : null; if (id && (!SKILLS[id] || SKILLS[id].cls !== p.c.cls || !masteryUnlocked(SKILLS[id], p.c.questsDone) || SKILLS[id].lvl > p.c.level || (SKILLS[id].specialization && SKILLS[id].specialization !== p.c.choices.specialization))) return 'Nicht verfügbar'; p.c.hotbar[s] = id; p.dirty = true; };
H.emote = (p, m) => { p.emote = { k: S(m.k, 12), until: now() + 4000 }; };
H.autoFarm = (p, m) => { if (!m.on) { p.autoFarm = null; p.auto = false; p.target = null; return; } if (LOCS[p.loc].safe) return 'In sicheren Zonen nicht möglich'; if (p.dead) return 'Du bist tot'; if (LOCS[p.loc].kind === 'arena') return 'Nicht in der Arena'; p.autoFarm = { until: now() + BAL.autoFarmMaxMs, hx: p.x, hy: p.y }; send(p, { t: 'autoFarm', on: true, ms: BAL.autoFarmMaxMs }); };
H.settings = (p, m) => { for (const k of ['autoPotion', 'autoLoot', 'autoQuest'] as const) if (k in m) p.c.settings[k] = !!m[k]; p.dirty = true; };
// ---- Attribute ----
H.stat = (p, m) => { const a = S(m.attr, 4) as Attr; const n = N(m.n, 1, 100, 1); if (!ATTRS.includes(a)) return 'Ungültig'; if (p.c.statPoints < n) return 'Nicht genug Punkte'; p.c.statPoints -= n; p.c.attrs[a] += n; recalc(p); p.dirty = true; };
H.buyBonus = (p, m) => { const a = S(m.attr, 4) as Attr; if (!ATTRS.includes(a)) return 'Ungültig'; const cost = bonusPointCost(p.c.bonusPoints); if (p.c.trainExp < cost) return `Benötigt ${cost} Trainings-EXP`; p.c.trainExp -= cost; p.c.bonusPoints++; p.c.attrs[a]++; recalc(p); p.dirty = true; sys(p, `+1 ${a.toUpperCase()} durch Training (nächster Punkt: ${bonusPointCost(p.c.bonusPoints)} EXP)`); };
// ---- Inventar ----
H.useItem = (p, m) => {
  const it = p.c.inventory.find(i => i.uid === S(m.uid)); if (!it) return 'Gegenstand fehlt'; const d = ITEMS[it.id]; if (p.dead) return 'Du bist tot'; const u = d.use;
  if (isEquip(it.id)) return H.equip(p, m); if (!u) return 'Nicht benutzbar'; if (p.c.level < d.lvl && d.type === 'consumable' && !u.resetAttrs && !u.hatch && !u.teleport && u.trainExp === undefined) return `Benötigt Level ${d.lvl}`;
  if (u.hatch) return H.petHatch(p, m); if (u.teleport) { if (p.combatUntil > now()) return 'Im Kampf nicht möglich'; if (p.duel) return 'Im Duell nicht möglich'; it.qty--; if (it.qty <= 0) p.c.inventory.splice(p.c.inventory.indexOf(it), 1); joinLoc(p, u.teleport); return; }
  if (u.resetAttrs) { const base = CLASS_BASE[p.c.cls].attrs; let pts = 0; for (const a of ATTRS) { pts += p.c.attrs[a] - base[a]; p.c.attrs[a] = base[a]; } p.c.statPoints += pts - p.c.bonusPoints; p.c.attrs.str = p.c.attrs.str; /* Bonuspunkte bleiben als normale Punkte erhalten */ p.c.statPoints += p.c.bonusPoints; recalc(p); sys(p, 'Attribute zurückgesetzt – verteile deine Punkte neu.'); }
  if (u.hp) heal(p, u.hp); if (u.res) p.c.res = Math.min(p.st.maxRes, p.c.res + u.res); if (u.trainExp) addTrainExp(p, u.trainExp); if (u.exp) gainExp(p, u.exp);
  if (u.buff) { const k = ({ atk: 'b_atk', def: 'b_def', crit: 'b_crit', speed: 'b_speed', regen: 'regen' } as any)[u.buff.stat]; addFx(p.fx, k, u.buff.dur, u.buff.stat === 'regen' ? Math.round(p.st.maxHp * .004) : u.buff.val, 'item:' + d.id); }
  if (u.repair) { repairAll(p.c); recalc(p); sys(p, 'Ausrüstung repariert.'); }
  if (u.petFood) { const pet = p.c.pets.find(x => x.uid === (m.pet === undefined ? p.c.activePet : S(m.pet))); if (!pet || pet.hatchAt || pet.trainStart) return 'Kein verfügbarer Begleiter'; pet.energy = Math.min(100, pet.energy + 30); pet.exp += u.petFood;
    while (pet.level < 60 && pet.exp >= petExp(pet.level)) { pet.exp -= petExp(pet.level); pet.level++; }
    if (pet.uid === p.c.activePet) recalc(p);
    sys(p, `${pet.name} frisst genüsslich.`); }
  if (u.dmg) { const l = locOf(p); if (l.def.safe) return 'In sicheren Zonen nicht erlaubt'; const t = p.target && l.mobs.find(x => x.uid === p.target && !x.dead && canEngageMob(p, x)); if (!t) return 'Kein Ziel'; for (const mm of l.mobs) if (!mm.dead && canEngageMob(p, mm) && dist(mm, t) < 25) { mm.hp -= 0; import('./game').then(g => g.damageMob(p, mm, u.dmg!, false, 'fire')); } }
  it.qty--; if (it.qty <= 0) p.c.inventory.splice(p.c.inventory.indexOf(it), 1); p.dirty = true;
};
H.equip = (p, m) => {
  const it = p.c.inventory.find(i => i.uid === S(m.uid)); if (!it) return 'Gegenstand fehlt'; const d = ITEMS[it.id]; if (!d.slot) return 'Nicht ausrüstbar'; if (p.c.level < d.lvl) return `Benötigt Level ${d.lvl}`; if (d.cls && d.cls !== p.c.cls) return 'Falsche Klasse';
  if (p.combatUntil > now() && d.slot === 'weapon') return 'Im Kampf nicht möglich'; const old = p.c.equipment[d.slot]; p.c.inventory.splice(p.c.inventory.indexOf(it), 1); p.c.equipment[d.slot] = it; if (old) p.c.inventory.push(old); recalc(p); p.dirty = true;
};
H.unequip = (p, m) => { const s = S(m.slot, 8) as Slot; const it = p.c.equipment[s]; if (!it) return; if (p.c.inventory.length >= BAL.invSize) return 'Inventar voll'; delete p.c.equipment[s]; p.c.inventory.push(it); recalc(p); p.dirty = true; };
H.destroy = (p, m) => { if (p.c.inventory.find(i => i.uid === S(m.uid))?.lock) return 'Gegenstand ist gesperrt'; const it = takeUid(p.c.inventory, S(m.uid), N(m.qty, 1, 9999, 1)); if (!it) return 'Fehlt'; p.dirty = true; };
H.sortInv = (p) => { p.c.inventory.sort((a, b) => ITEMS[a.id].type.localeCompare(ITEMS[b.id].type) || ITEMS[b.id].tier - ITEMS[a.id].tier || b.rar - a.rar || ITEMS[a.id].name.localeCompare(ITEMS[b.id].name)); p.dirty = true; };
H.stashPut = (p, m) => { const it = takeUid(p.c.inventory, S(m.uid), N(m.qty, 1, 9999, 1)); if (!it) return 'Fehlt'; if (!giveInst(p.c, it, p.c.stash, BAL.stashSize)) { giveInst(p.c, it); return 'Lager voll'; } p.dirty = true; };
H.stashTake = (p, m) => { const it = takeUid(p.c.stash, S(m.uid), N(m.qty, 1, 9999, 1)); if (!it) return 'Fehlt'; if (!giveInst(p.c, it)) { giveInst(p.c, it, p.c.stash, 999); return 'Inventar voll'; } p.dirty = true; };
// ---- NPC / Shops ----
const npcHere = (p: Player, id: string) => {
  const npc = NPCS[id];
  if (!npc) return null;
  const g = p.geo;
  if (!g?.on || p.inScene) return npc.loc === p.loc ? npc : null;
  if (!g.has) return null;
  const [lat, lon] = placeNear(npc.loc, 'npc:' + npc.id);
  return haversine(g.lat, g.lon, lat, lon) <= 260 || regionalNpcNearby(id, g.lat, g.lon, 160) || mentorNearby(p, id) ? npc : null;
};
const miraRadio = (p: Player, id: string) => id === 'mira' && p.geo?.on && p.geo.has && !p.inScene && !p.houseId;

function shopList(p: Player, id: string) {
  const n = NPCS[id]; if (!n?.shop) return []; const out: { id: string; price: number }[] = [];
  for (const d of Object.values(ITEMS)) { if (d.npcStock === false || !n.shop.types.includes(d.type) || !n.shop.tiers.includes(d.tier)) continue; if (d.type === 'weapon' && d.cls !== p.c.cls) continue; if (d.id.startsWith('tome_') || d.id.startsWith('elx_') && d.tier > 3 && false) continue; if (d.type === 'mount') continue; out.push({ id: d.id, price: d.price }); }
  if (n.services.includes('shop') && n.shop.types.includes('consumable') && n.shop.tiers.includes(0)) out.push({ id: 'tp_scroll', price: ITEMS.tp_scroll.price });
  return out;
}
H.npc = (p, m) => {
  const radio = m.radio === true && miraRadio(p, S(m.id));
  const n = radio ? NPCS.mira : npcHere(p, S(m.id)); if (!n) return 'NPC nicht hier'; questEvent(p, 'talk', n.id); dailyReset(p);
  const avail = availableAt(p, n.id); const ready = readyAt(p, n.id); const active = Object.entries(p.c.quests).filter(([id, s]) => s.state === 'active' && (QUESTS[id].giver === n.id || QUESTS[id].turnin === n.id)).map(([id]) => id);
  send(p, { t: 'dialog', npc: { id: n.id, name: n.name, title: radio ? 'Feldfunk' : n.title, greeting: radio ? 'Hier spricht Mira. Ich habe Aufträge aus deinem Bezirk.' : n.greeting, services: radio ? [] : n.services, color: n.color, kind: n.kind, prof: n.prof }, avail, ready, active, shop: n.services.includes('shop') ? shopList(p, n.id) : undefined, repair: !radio && n.services.includes('repair') ? repairCost(p.c) : undefined });
};
H.shopBuy = (p, m) => { const n = npcHere(p, S(m.npc)); if (!n || !n.services.includes('shop')) return 'Kein Händler'; const row = shopList(p, n.id).find(x => x.id === m.id); if (!row) return 'Nicht im Sortiment'; const q = N(m.qty, 1, 999, 1); const cost = row.price * q; if (p.c.gold < cost) return 'Nicht genug Gold'; const left = invAdd(p.c, row.id, q); if (left === q) return 'Inventar voll'; p.c.gold -= row.price * (q - left); p.dirty = true; };
H.shopSell = (p, m) => { const n = npcHere(p, S(m.npc)); if (!n || !n.services.includes('shop') && !n.services.includes('repair')) return 'Kein Händler'; const it = p.c.inventory.find(i => i.uid === S(m.uid)); if (!it) return 'Fehlt'; const d = ITEMS[it.id]; if (d.price <= 0) return 'Unverkäuflich'; const q = N(m.qty, 1, it.qty, 1); const g = Math.max(1, Math.floor(d.price * .25 * RARITY_MULT[it.rar])) * q; takeUid(p.c.inventory, it.uid, q); p.c.gold += g; p.dirty = true; sys(p, `Verkauft für ${g} Gold.`); };
H.repair = (p, m) => { const n = npcHere(p, S(m.npc)); if (!n || !n.services.includes('repair')) return 'Kein Reparaturdienst'; const c = repairCost(p.c); if (!c) return 'Nichts zu reparieren'; if (p.c.gold < c) return `Benötigt ${c} Gold`; p.c.gold -= c; repairAll(p.c); recalc(p); p.dirty = true; };
const VEHICLE_SERVICE = { bike: 'bikes', moto: 'motos', car: 'cars', creature: 'creatures', hover: 'hover' } as const;
H.mountBuy = (p, m) => { const n = npcHere(p, S(m.npc)); const d = ITEMS[S(m.id)]; if (!d || d.type !== 'mount' || !d.use?.vehicle) return 'Unbekannt'; if (!n || !n.services.includes(VEHICLE_SERVICE[d.use.vehicle])) return 'Dieser Händler führt das nicht'; if (p.c.level < d.lvl) return `Benötigt Level ${d.lvl}`; if (p.c.gold < d.price) return 'Nicht genug Gold'; if (invAdd(p.c, d.id, 1)) return 'Inventar voll'; p.c.gold -= d.price; p.dirty = true; };
H.heal = (p, m) => { const n = npcHere(p, S(m.npc)); if (!n || !n.services.includes('heal')) return 'Kein Heiler'; const cost = Math.round(p.c.level * 2); if (p.c.gold < cost) return `Benötigt ${cost} Gold`; p.c.gold -= cost; p.c.hp = p.st.maxHp; if (CLASS_BASE[p.c.cls].resRegen) p.c.res = p.st.maxRes; p.dirty = true; sys(p, 'Du fühlst dich erfrischt.'); };
H.travel = (p, m) => startTravel(p, S(m.to));
H.teleport = (p, m) => { if (p.geo?.on) return 'Nutze ein Teleportportal auf der Karte'; const n = ['vex', 'hafenmeister', 'rat_magier'].find(i => npcHere(p, i)); if (!n) return 'Kein Teleporter'; const to = S(m.to); const d = LOCS[to]; if (!d || d.tele === undefined || !p.c.discovered.includes(to)) return 'Ziel nicht verfügbar'; if (to === p.loc) return 'Du bist bereits dort'; return teleportTo(p, to, d.tele); };
H.questAccept = (p, m) => { const q = QUESTS[S(m.id)]; if (!q) return 'Unbekannt'; if (q.giver && !npcHere(p, q.giver) && !miraRadio(p, q.giver)) return 'Falscher Ort'; return acceptQuest(p, q.id); };
H.questTurnin = (p, m) => { const q = QUESTS[S(m.id)]; if (!q) return 'Unbekannt'; if (!npcHere(p, q.turnin) && !miraRadio(p, q.turnin)) return 'Falscher Ort'; return turnIn(p, q.id, S(m.choice, 16)); };
H.questAbandon = (p, m) => { const id = S(m.id); const q = QUESTS[id]; if (!q || !p.c.quests[id]) return 'Nicht aktiv'; if (q.give) invRemove(p.c, q.give.id, q.give.qty); delete p.c.quests[id]; send(p, { t: 'quests', q: p.c.quests, done: p.c.questsDone }); p.dirty = true; };
H.gather = (p, m) => { const l = locOf(p); const n = l.nodes.find(x => x.uid === S(m.uid)); if (!n) return 'Nicht gefunden'; if (dist(p, n) > 14) { p.dx = clamp(n.x - 4, 3, 97); p.dy = clamp(n.y + 2, 52, 94); p.pending = { kind: 'gather', uid: n.uid }; return; } const e = startGather(p, n, l); if (e) return e; };
H.stats = () => ({});
// ---- Handwerk ----
const benchProfs = BENCH_PROFS;
export function stationOk(p: Player, prof: string) {
  if (p.houseId) {
    const h = G.houses.get(p.houseId);
    if (!h) return '';
    if (h.furniture.some(f => f.floor === p.houseFloor && benchProfs[f.furn]?.includes(prof))) return 'house';
    const guild = h.kind === 'guild' && p.c.guildId === h.ownerId && G.guilds.get(h.ownerId);
    return guild && guild.members[p.id] && guildRoomsOnFloor(guild.hq ?? 0, p.houseFloor).some(room => room.profs.includes(prof)) ? 'house' : '';
  }
  return LOCS[p.loc].hotspots.some(h => h.kind === 'station' && h.prof === prof) ? 'station' : '';
}
H.craft = (p, m) => {
  const r = RECIPES[S(m.recipe, 80)]; if (!r || (r.hidden && !p.c.known?.includes(r.id))) return 'Unbekanntes Rezept'; const qty = N(m.qty, 1, 20, 1); const st = stationOk(p, r.prof); if (!st) return `Benötigt Werkstatt für ${PROFS.find(x => x.id === r.prof)!.name}`;
  const pr = (p.c.prof[r.prof] ||= { lvl: 1, exp: 0 }); if (pr.lvl < r.lvl) return `Benötigt ${PROFS.find(x => x.id === r.prof)!.name} Level ${r.lvl}`; if (p.c.craftJobs.length >= 5) return 'Warteschlange voll (5)';
  for (const i of r.in) if (invCount(p.c, i.id) < i.n * qty) return `Material fehlt: ${ITEMS[i.id].name} x${i.n * qty}`;
  const master = !!m.master; const mm = MASTER_MAT[r.prof]; if (master) { if (!mm || invCount(p.c, mm) < qty) return `Meisterfertigung benötigt ${mm ? ITEMS[mm].name : 'ein seltenes Material'} x${qty}`; }
  const spec = specOf(p.c, r.prof);
  for (const i of r.in) invRemove(p.c, i.id, i.n * qty); if (master) invRemove(p.c, mm, qty); const secs = craftDuration(r.sec, qty, pr.lvl, st === 'house', spec?.fast);
  const last = p.c.craftJobs.reduce((t, j) => Math.max(t, j.end), now()); p.c.craftJobs.push({ id: uid('j'), recipe: r.id, qty, start: last, end: last + secs * 1000, ...(master ? { master: true } : {}) }); p.dirty = true; sys(p, `Herstellung gestartet: ${r.name} x${qty}`);
};
const specOf = (c: any, prof: string) => PROF_SPECS[prof]?.find(x => x.id === c.profSpec?.[prof]);
H.profSpec = (p, m) => {
  const prof = S(m.prof, 20), id = S(m.id, 20), sp = PROF_SPECS[prof]?.find(x => x.id === id); if (!sp) return 'Unbekannte Spezialisierung';
  if ((p.c.prof[prof]?.lvl ?? 1) < PROF_SPEC_LEVEL) return `Benötigt Berufsstufe ${PROF_SPEC_LEVEL}`; const cur = p.c.profSpec?.[prof]; if (cur === id) return 'Bereits aktiv';
  if (cur) { if (p.c.gold < PROF_RESPEC_GOLD) return `Wechsel kostet ${PROF_RESPEC_GOLD} Gold`; p.c.gold -= PROF_RESPEC_GOLD; }
  (p.c.profSpec ||= {})[prof] = id; p.dirty = true; sys(p, `Spezialisierung: ${sp.name}`, 'loot'); return { ok: true };
};
export function claimCrafts(p: Player) {
  const t = now(); const done = p.c.craftJobs.filter(j => j.end <= t); if (!done.length) return 0;
  for (const j of done) { const r = RECIPES[j.recipe]; if (!r) continue; const pr = p.c.prof[r.prof] ||= { lvl: 1, exp: 0 }; let outs = r.out.n * j.qty; guildQuestAdd(p, 'craft', j.qty); const spec = specOf(p.c, r.prof);
    if (spec?.save) { let back = 0; for (let k = 0; k < j.qty; k++) if (Math.random() < spec.save) back++; if (back) for (const i of r.in) { const left = invAdd(p.c, i.id, i.n * back); if (left) p.c.mail.push({ id: uid('ml'), from: 'Werkstatt', subject: 'Eingespartes Material', gold: 0, items: [mkItem(i.id, left)], t }); } }
    if (isEquip(r.out.id)) { for (let i = 0; i < j.qty; i++) { const it = mkItem(r.out.id, 1, (j.master ? Math.max(3, rollRarity(pr.lvl / 25 + 1)) : rollRarity(pr.lvl / 25 + (pr.lvl >= 50 ? .5 : 0) + (pr.lvl >= 100 ? 1 : 0) + (spec?.rar ?? 0))) as Rarity); if (!giveInst(p.c, it)) p.c.mail.push({ id: uid('ml'), from: 'Werkstatt', subject: ITEMS[r.out.id].name, gold: 0, items: [it], t }); } }
    else { if (pr.lvl >= 50 && Math.random() < .2) outs += r.out.n; if (spec?.dbl && Math.random() < spec.dbl) outs += r.out.n; if (j.master) outs *= 2; const left = invAdd(p.c, r.out.id, outs); if (left) p.c.mail.push({ id: uid('ml'), from: 'Werkstatt', subject: ITEMS[r.out.id].name, gold: 0, items: [mkItem(r.out.id, left)], t }); }
    profGain(p, r.prof, r.exp * j.qty); questEvent(p, 'craft', r.out.id, outs); questEvent(p, 'item', r.out.id, outs); progress(p, p.houseId ? 'house' : 'craft', r.prof, outs); }
  p.c.craftJobs = p.c.craftJobs.filter(j => j.end > t); p.dirty = true; sys(p, `${done.length} Herstellung(en) abgeschlossen.`, 'loot'); return done.length;
}
H.craftClaim = (p) => { if (!claimCrafts(p)) return 'Noch nichts fertig'; };
H.craftCancel = (p, m) => {
  const time = now();
  const index = p.c.craftJobs.findIndex(job => job.id === S(m.id));
  const job = p.c.craftJobs[index];
  if (!job || job.end <= time) return 'Dieser Auftrag lässt sich nicht mehr abbrechen';
  const recipe = RECIPES[job.recipe];
  const returned: ItemInst[] = [];
  for (const material of recipe.in) {
    const left = invAdd(p.c, material.id, material.n * job.qty);
    if (left) returned.push(mkItem(material.id, left));
  }
  if (returned.length) p.c.mail.push({ id: uid('ml'), from: 'Werkstatt', subject: 'Erstattete Materialien', gold: 0, items: returned, t: time });
  p.c.craftJobs.splice(index, 1);
  let nextStart = Math.max(time, p.c.craftJobs[index - 1]?.end ?? time);
  for (const next of p.c.craftJobs.slice(index)) {
    const duration = next.end - next.start;
    next.start = nextStart;
    next.end = nextStart + duration;
    nextStart = next.end;
  }
  p.dirty = true;
};
H.mailClaim = (p, m) => {
  const letter = p.c.mail.find(entry => entry.id === S(m.id));
  if (!letter) return 'Nachricht fehlt';
  const inventory = p.c.inventory.map(item => ({ ...item }));
  for (const item of letter.items) {
    if (ITEMS[item.id].stack > 1) {
      if (invAdd(p.c, item.id, item.qty, item.rar, inventory)) return 'Inventar voll';
    } else if (!giveInst(p.c, item, inventory)) return 'Inventar voll';
  }
  p.c.inventory = inventory;
  p.c.gold += letter.gold;
  p.c.mail = p.c.mail.filter(entry => entry !== letter);
  p.dirty = true;
};
H.profile = (p, m) => { const c = [...G.chars.values()].find(x => x.name.toLowerCase() === S(m.name, 16).toLowerCase()); if (!c) return 'Spieler nicht gefunden'; const g = c.guildId ? G.guilds.get(c.guildId) : null; send(p, { t: 'profile', p: { name: c.name, cls: c.cls, level: c.level, prestige: c.prestige, look: c.look, eq: eqView(c), guild: g?.name, kills: Object.values(c.kills).reduce((a, b) => a + b, 0), honor: c.honor, online: !!G.byName.get(c.name.toLowerCase())?.online, loc: G.byName.get(c.name.toLowerCase())?.online ? c.loc : undefined, titles: c.titles } }); };
H.prestigeInfo = () => ({});
