import type { Attr, Attrs, ClassId, ItemInst } from './types';
import { RARITY_MULT } from './types';
import { addMods, itemMods, type Mods } from './itemfx';
/** Zentrale, konfigurierbare Balancewerte. Alle Formeln sind vorläufig und per Messung anzupassen. */
export const BAL = {
  maxLevel: 100, expBase: 80, expExp: 2.05, deathExpLoss: 0.05, bonusBase: 400, bonusGrowth: 1.12,
  tickMs: 400, baseAtkMs: 1500, regenOutOfCombat: 0.02, critBase: 5, critDmg: 1.5, mitigK: 40, mitigLv: 8,
  prestigeExp: 400000, prestigePerRankStat: 0.01, pvpNormLevel: 60, pvpPointsPerLevel: 1.1, partyMax: 10, invSize: 80, stashSize: 80,
  offlineCap: 8 * 3600e3, autoFarmMaxMs: 20 * 60e3, autoFarmRadius: 100, travelBaseMs: 1500, moveSpeed: 14,
  dayLengthMs: 24 * 60e3, weatherMs: 4 * 60e3, resetStonePrice: 0, auctionFee: 0.05, guildCreateCost: 5000, guildMax: 50,
  houseCost: 2500, propertyGoldPerM2: 10, propertyM2PerRoom: 28, propertyMaxGold: 90000, propertyResaleRate: .75, floorCost: 8000, repairPerPoint: 0.6,
};
export const GUILD_TERRITORY = {
  holdMs: 30_000,
  recaptureMs: 60 * 60_000,
  gpsFreshMs: 30_000,
} as const;

export const GEO_TRAVEL_MODES = {
  walk: { label: 'Gehen', speedMps: 5 / 3.6, level: 1 },
  run: { label: 'Laufen', speedMps: 10 / 3.6, level: 1 },
  bike: { label: 'Fahrrad', speedMps: 20 / 3.6, level: 5 },
  mount: { label: 'Reittier', speedMps: 25 / 3.6, level: 15 },
  motorbike: { label: 'Motorrad', speedMps: 26, level: 25 },
  car: { label: 'Auto', speedMps: 34, level: 40 },
  fly: { label: 'Fliegen', speedMps: 45, level: 60 },
} as const;
export type GeoTravelMode = keyof typeof GEO_TRAVEL_MODES;
export const GEO_STEER_MODES = ['walk', 'run', 'bike', 'mount'] as const;
export type GeoSteerMode = typeof GEO_STEER_MODES[number];
/** Fahrzeug- und Reittiertabelle: Reisemodus und Geschwindigkeit (m/s) je Gegenstand. Gegenstände siehe game-data/items.ts. */
const kmh = (v: number) => v / 3.6;
export const VEHICLES: Record<string, { mode: Exclude<GeoTravelMode, 'walk' | 'run'>; mps: number }> = {
  mount_board: { mode: 'bike', mps: kmh(24) },
  veh_bike_city: { mode: 'bike', mps: kmh(22) }, veh_bike_mtb: { mode: 'bike', mps: kmh(26) }, veh_bike_ebike: { mode: 'bike', mps: kmh(32) },
  veh_moto_street: { mode: 'motorbike', mps: kmh(105) }, veh_moto_tourer: { mode: 'motorbike', mps: kmh(125) }, veh_moto_racer: { mode: 'motorbike', mps: kmh(150) },
  veh_car_compact: { mode: 'car', mps: kmh(135) }, veh_car_sport: { mode: 'car', mps: kmh(165) }, veh_car_hyper: { mode: 'car', mps: kmh(195) },
  mount_pony: { mode: 'mount', mps: kmh(27) }, mount_horse: { mode: 'mount', mps: kmh(30) }, mount_elk: { mode: 'mount', mps: kmh(33) }, mount_wolf: { mode: 'mount', mps: kmh(35) },
  mount_drake: { mode: 'fly', mps: kmh(40) }, mount_stag_glow: { mode: 'mount', mps: kmh(31) }, mount_boar_war: { mode: 'mount', mps: kmh(34) },
  mount_gryph: { mode: 'fly', mps: kmh(60) }, mount_phoenix: { mode: 'fly', mps: kmh(90) }, mount_void: { mode: 'fly', mps: kmh(120) },
};
export function geoTravelSpeed(mode: GeoTravelMode, mount?: string) {
  const vehicle = mount ? VEHICLES[mount] : undefined;
  if (vehicle && vehicle.mode === mode) return vehicle.mps;
  return GEO_TRAVEL_MODES[mode].speedMps;
}
export const expToNext = (lv: number) => Math.floor(BAL.expBase * Math.pow(lv, BAL.expExp));
export const bonusPointCost = (n: number) => Math.floor(BAL.bonusBase * Math.pow(BAL.bonusGrowth, n));
export interface ClassBase { attrs: Attrs; atkAttr: Attr[]; res: string; resMax: number; resRegen: number; melee: boolean; blockBase: number; hpMult: number }
export const BASE_ATTR: Attrs = { str: 5, vit: 5, dex: 5, int: 5, wil: 5, sta: 5, agi: 5, luk: 5, mag: 5 };
const a = (o: Partial<Attrs>): Attrs => ({ ...BASE_ATTR, ...o });
export const CLASS_BASE: Record<ClassId, ClassBase> = {
  dark_mage:    { attrs: a({ int: 9, wil: 7, mag: 8 }), atkAttr: ['int','mag'], res: 'Mana', resMax: 100, resRegen: 3, melee: false, blockBase: 0, hpMult: .85 },
  light_mage:   { attrs: a({ mag: 10, wil: 8, int: 7 }), atkAttr: ['mag','int'], res: 'Mana', resMax: 110, resRegen: 3.2, melee: false, blockBase: 0, hpMult: .9 },
  archer:       { attrs: a({ dex: 11, agi: 8, luk: 7 }), atkAttr: ['dex'], res: 'Fokus', resMax: 100, resRegen: 5, melee: false, blockBase: 0, hpMult: .95 },
  shield_sword: { attrs: a({ str: 9, sta: 9, vit: 7 }), atkAttr: ['str'], res: 'Ausdauer', resMax: 100, resRegen: 4, melee: true, blockBase: 12, hpMult: 1.15 },
  dual_sword:   { attrs: a({ dex: 9, agi: 10, str: 7, luk: 6 }), atkAttr: ['dex','str'], res: 'Energie', resMax: 100, resRegen: 6, melee: true, blockBase: 0, hpMult: 1 },
  healer:       { attrs: a({ wil: 11, mag: 8, int: 6 }), atkAttr: ['wil','mag'], res: 'Mana', resMax: 130, resRegen: 4, melee: false, blockBase: 0, hpMult: .95 },
  summoner:     { attrs: a({ int: 8, wil: 9, mag: 9 }), atkAttr: ['int','wil'], res: 'Seelenkraft', resMax: 120, resRegen: 3.5, melee: false, blockBase: 0, hpMult: .9 },
  tank:         { attrs: a({ sta: 11, vit: 10, str: 7 }), atkAttr: ['str'], res: 'Wut', resMax: 100, resRegen: 0, melee: true, blockBase: 18, hpMult: 1.4 },
};
export interface Derived { maxHp: number; maxRes: number; atk: number; matk: number; def: number; mdef: number; crit: number; critDmg: number; dodge: number; block: number; atkMs: number; healPow: number; speed: number; resRegen: number }
export interface GearSum { atk: number; def: number; mdef: number; hp: number; res: number; attrs: Partial<Attrs>; mods?: Mods }
/** Verbesserung +0..+10: je Stufe +7 % auf Angriff, Rüstung, Magieabwehr und Leben. */
export const ENH_MAX = 10;
export const enhMult = (plus = 0) => 1 + Math.min(ENH_MAX, Math.max(0, plus)) * .07;
export function gearOf(eq: Partial<Record<string, ItemInst>>, defs: (id: string) => any): GearSum {
  const g: GearSum = { atk: 0, def: 0, mdef: 0, hp: 0, res: 0, attrs: {}, mods: {} };
  for (const it of Object.values(eq)) {
    if (!it) continue; const d = defs(it.id); if (!d) continue; const m = RARITY_MULT[it.rar];
    const wear = it.dur !== undefined && it.dur <= 0 ? 0.3 : 1;
    const e = enhMult(it.plus); g.atk += (d.atk || 0) * m * wear * e; g.def += (d.def || 0) * m * wear * e; g.mdef += (d.mdef || 0) * m * wear * e; g.hp += (d.hp || 0) * m * e; g.res += (d.res || 0) * m;
    if (d.attrs) for (const k in d.attrs) g.attrs[k as Attr] = (g.attrs[k as Attr] || 0) + Math.round(d.attrs[k] * m);
    if (it.aff || it.sock || it.ench || d.fx) addMods(g.mods!, itemMods(it, d));
  }
  return g;
}
export function derive(cls: ClassId, level: number, attrs: Attrs, gear: GearSum, prestige = 0, mods: { atkPct?: number; defPct?: number; critAdd?: number; dodgeAdd?: number; speedPct?: number; hpPct?: number } = {}): Derived {
  const cb = CLASS_BASE[cls]; const A = (k: Attr) => attrs[k] + (gear.attrs[k] || 0);
  const pm = 1 + prestige * BAL.prestigePerRankStat;
  const pri = cb.atkAttr.reduce((s, k, i) => s + A(k) * (i === 0 ? 1 : .6), 0);
  const isMagic = cb.atkAttr.some(k => ['int','mag'].includes(k)) && ['dark_mage','light_mage','summoner','healer'].includes(cls);
  const raw = (4 + level + pri * 2.2 + gear.atk) * pm * (1 + (mods.atkPct || 0));
  return {
    maxHp: Math.floor((100 + A('vit') * 12 + level * 20 + gear.hp) * cb.hpMult * pm * (1 + (mods.hpPct || 0))),
    maxRes: Math.floor(cb.resMax + A('wil') * 2 + gear.res), atk: isMagic ? raw * .5 : raw, matk: isMagic ? raw : raw * .4,
    def: (A('sta') * 1.5 + gear.def) * pm * (1 + (mods.defPct || 0)), mdef: (A('wil') * 1.2 + A('mag') * .4 + gear.mdef) * pm * (1 + (mods.defPct || 0)),
    crit: Math.min(60, BAL.critBase + A('luk') * .3 + A('dex') * .1 + (mods.critAdd || 0)), critDmg: BAL.critDmg + A('luk') * .004,
    dodge: Math.min(40, A('agi') * .25 + (mods.dodgeAdd || 0)), block: cb.blockBase ? Math.min(50, cb.blockBase + A('sta') * .2) : 0,
    atkMs: Math.max(500, BAL.baseAtkMs / (1 + A('agi') * .004) / (1 + (mods.speedPct || 0))), healPow: (A('wil') * 1.4 + A('mag') * 1.1 + level + gear.atk * .5) * pm,
    speed: BAL.moveSpeed, resRegen: cb.resRegen * (1 + A('wil') * .01),
  };
}
/** Normalisierte PvP-Attribute: identische Verteilung je Klasse, Ausrüstung zählt nicht. */
export function pvpAttrs(cls: ClassId): Attrs {
  const cb = CLASS_BASE[cls]; const pts = Math.floor(BAL.pvpNormLevel * BAL.pvpPointsPerLevel); const o = { ...cb.attrs };
  const main = cb.atkAttr[0]; o[main] += Math.floor(pts * .45); o.vit += Math.floor(pts * .25); o.sta += Math.floor(pts * .2); o.agi += Math.floor(pts * .1); return o;
}
export const pvpGear = (): GearSum => ({ atk: 4 + BAL.pvpNormLevel * 1.9, def: 3 + BAL.pvpNormLevel * 1.5, mdef: 3 + BAL.pvpNormLevel * 1.5, hp: 400, res: 0, attrs: {} });
export function mitig(def: number, attackerLevel: number) { return def / (def + BAL.mitigK + BAL.mitigLv * attackerLevel); }

/** Dynamische Gegnerstufe: Abweichung zur Charakterstufe je Rang, unabhängig vom Ort. Würfe stammen aus der Objekt-ID (stabil, nicht neu würfelbar). */
export const MOB_TIERS = { weak: [-3, -1], normal: [-2, 2], strong: [3, 5], elite: [5, 10] } as const;
export type MobTier = keyof typeof MOB_TIERS;
export function mobTierFor(role: string, rare: boolean, roll: number): MobTier {
  if (role === 'weak') return 'weak';
  if (role === 'normal') return 'normal';
  return rare || roll >= .5 ? 'elite' : 'strong';
}
export function scaledMobLevel(playerLevel: number, role: string, rare: boolean, roll: number, roll2: number): number {
  const [a, b] = MOB_TIERS[mobTierFor(role, rare, roll)];
  return Math.max(1, Math.min(100, playerLevel + a + Math.floor(roll2 * (b - a + 1))));
}
/** Werte (HP, Angriff, Verteidigung, EXP, Gold) folgen derselben Formel wie die Basisdaten, bezogen auf die neue Stufe. */
/** Zentrale Gegnerkurve (Stufe 1–100): Leben ~ Stufe^1.12, Angriff steigt mit Stufe leicht überlinear. Ziel: 3–10 s Kampfdauer, 20–60 s Überlebenszeit. */
export const mobHpAt = (lvl: number) => 22 * Math.pow(lvl, 1.12);
export const mobAtkAt = (lvl: number) => (8 + lvl * 1.9) * (1 + lvl / 120);
export function scaleMobStats<T extends { lvl: number; hp: number; atk: number; def: number; exp: number; gold: [number, number] }>(d: T, lvl: number): T {
  if (lvl === d.lvl) return d;
  const r = lvl / d.lvl;
  return { ...d, lvl, hp: Math.round((d.hp - 20) * mobHpAt(lvl) / mobHpAt(d.lvl) + 20), atk: Math.round(d.atk * mobAtkAt(lvl) / mobAtkAt(d.lvl)),
    def: Math.round(d.def * r), exp: Math.max(3, Math.round(d.exp * expToNext(lvl) / expToNext(d.lvl))),
    gold: [Math.round(d.gold[0] * (2 + lvl * 1.4) / (2 + d.lvl * 1.4)), Math.round(d.gold[1] * (5 + lvl * 2.4) / (5 + d.lvl * 2.4))] };
}

/** Fertigkeitsränge 1..5: +12 % Stärke, −4 % Abklingzeit, −3 % Kosten je Rang. */
export const SKILL_RANK_MAX = 5;
export const skillRankMods = (rank = 1) => { const r = Math.max(0, Math.min(SKILL_RANK_MAX, rank) - 1); return { pow: 1 + .12 * r, cd: 1 - .04 * r, cost: 1 - .03 * r }; };
export const skillUpgradeCost = (rank: number, skillLvl: number) => ({ gold: Math.round(400 * rank * rank * (1 + skillLvl / 10)), train: Math.round(30 * rank * (1 + skillLvl / 15)), level: skillLvl + 5 * rank });
/** Ausrüstungs-Set: gleiche Qualitätsstufe (ab Stufe 1) auf mehreren Plätzen. 3/5/7 Teile schalten Boni frei. */
export function setBonusOf(eq: Partial<Record<string, ItemInst>>, defs: (id: string) => any) {
  const by: Record<number, number> = {}; for (const it of Object.values(eq)) { if (!it) continue; const d = defs(it.id); if (d && d.tier >= 1) by[d.tier] = (by[d.tier] || 0) + 1; }
  let tier = -1, n = 0; for (const [t, c] of Object.entries(by)) if (c > n || (c === n && +t > tier)) { tier = +t; n = c; }
  const mods = { atkPct: 0, defPct: 0, hpPct: 0, critAdd: 0, speedPct: 0 }; const lines: string[] = [];
  if (n >= 3) { mods.atkPct += .03; mods.hpPct += .03; lines.push('3 Teile: +3 % Schaden, +3 % Leben'); }
  if (n >= 5) { mods.atkPct += .03; mods.defPct += .05; lines.push('5 Teile: +3 % Schaden, +5 % Rüstung'); }
  if (n >= 7) { mods.atkPct += .04; mods.critAdd += 3; mods.speedPct += .03; lines.push('7 Teile: +4 % Schaden, +3 Krit., +3 % Tempo'); }
  const sets = new Map<string, number>();
  for (const item of Object.values(eq)) {
    const name = item && defs(item.id)?.set;
    if (typeof name === 'string') sets.set(name, (sets.get(name) ?? 0) + 1);
  }
  const namedMods = { hpPct: 0, defPct: 0, atkPct: 0, speedPct: 0 };
  for (const [id, count] of sets) {
    if (count < 3 || !Object.hasOwn(FIELD_SET_MODS, id)) continue;
    const set = FIELD_SET_MODS[id as keyof typeof FIELD_SET_MODS];
    for (const [stat, value] of Object.entries(set.bonus)) {
      namedMods[stat as keyof typeof namedMods] += value;
      mods[stat as keyof typeof namedMods] += value;
    }
    const names = { hpPct: 'Leben', defPct: 'Rüstung', atkPct: 'Schaden', speedPct: 'Tempo' };
    lines.push(`${set.name} (3 Teile): ${Object.entries(set.bonus).map(([stat, value]) => `+${Math.round(value * 100)} % ${names[stat as keyof typeof names]}`).join(', ')}`);
  }
  return { tier, n, mods, namedMods, lines };
}

/** One assignment gives roughly a third of a level and a bounded equipment budget. */
export function fieldReward(level: number) {
  return { exp: level === BAL.maxLevel ? Math.round(BAL.prestigeExp * .35) : Math.round(expToNext(level) * .35),
    gold: Math.round(35 + level ** 1.65 * 2.4), train: 20 + level * 4 };
}
export const combatLevelFactor = (playerLevel: number, enemyLevel: number) =>
  Math.max(.1, 1 - Math.max(0, playerLevel - enemyLevel - 8) * .1);
export const companionCombatXP = (rewardXP: number, levelFactor: number) =>
  Math.max(1, Math.floor(rewardXP * .2 * Math.max(.25, levelFactor)));
export function craftDuration(baseSeconds: number, quantity: number, proficiency: number, home: boolean, speed = 1) {
  return Math.max(2, baseSeconds * quantity * (proficiency >= 100 ? .6 : proficiency >= 50 ? .8 : proficiency >= 25 ? .9 : 1)
    * (home ? .8 : 1) * speed);
}
export const FIELD_SET_MODS = {
  ember: { name: 'Aschenwacht', bonus: { hpPct: .04, defPct: .04 } },
  storm: { name: 'Sturmwacht', bonus: { atkPct: .04, speedPct: .03 } },
  rift: { name: 'Risswacht', bonus: { hpPct: .05, atkPct: .04 } },
  fac_rat: { name: 'Siegel des Rates', bonus: { atkPct: .03, hpPct: .03 } },
  fac_syndikat: { name: 'Schattenpfad', bonus: { speedPct: .04, atkPct: .03 } },
  fac_union: { name: 'Werkseinsatz', bonus: { defPct: .04, hpPct: .03 } },
  res_nature: { name: 'Hainresonanz', bonus: { hpPct: .05, defPct: .04 } },
  res_urban: { name: 'Neonresonanz', bonus: { atkPct: .05, speedPct: .04 } },
  res_ancient: { name: 'Wächterresonanz', bonus: { defPct: .05, atkPct: .04 } },
} as const;

export const combatGoldFactor = (levelFactor: number) => .5 + .5 * levelFactor;
export const personalFloorLimit = (level: number) => level >= 60 ? 4 : 3;

export function apexRewardCaps(level: number, role: string) {
  const boss = role === 'boss';
  const scale = boss ? 1 : role === 'elite' ? .22 : .1;
  return { exp: Math.round(expToNext(level) * .65 * scale), gold: Math.round(fieldReward(level).gold * 2 * scale) };
}
