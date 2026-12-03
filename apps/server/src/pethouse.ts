import { personalFloorLimit } from '@nam/shared';
import { progress } from './progress-hooks';
import { BAL, VIRTUAL_PLOT, RARITY_MULT, type PetInst, type Rarity } from '@nam/shared';
import { COMFORT_TIERS, HOUSING, housingClassOf, PET_FACILITY_FURN, type HousingProfile, guildFloorCount, comfortOf, PET_TRAIT_IDS, ITEMS, SPECIES, FURN, ROOM_STYLES, EVO_LEVELS, LOCS, NPCS, petExp, trainingReward } from '@nam/game-data';
import { G, now, uid, send, sys, toLoc, type Player, type House } from './state';
import { H } from './handlers'; import { anchorHouse, pushGeo } from './geo';
import { propertyAccess, propertyInteriorAccess, propertyPosition } from './geo-property';
import { takeUid, giveInst, invAdd, rollRarity, mkItem, recalc } from './chars';
import { profGain, addFx } from './game';
import { joinLoc, leaveHouseSilent } from './world';
const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');
const petOf = (p: Player, id: string) => p.c.pets.find(x => x.uid === id);
const atNpc = (p: Player, svc: string) => Object.values(NPCS).some(n => n.loc === p.loc && (n.services as string[]).includes(svc));
function mkPet(species: string, rar: Rarity, hatchSec: number, gen = 0, boost = 1, shinyChance = .04, genes?: [number, number, number]): PetInst { const shiny = Math.random() < shinyChance; if (shiny) boost *= 1.25; const sp = SPECIES[species]; const m = RARITY_MULT[rar]; const r = () => .85 + Math.random() * .3; const gn: [number, number, number] = genes ?? [r(), r(), r()]; let gi = 0; const gq = () => gn[gi++]; const trait = Math.random() < .35 ? PET_TRAIT_IDS[Math.floor(Math.random() * PET_TRAIT_IDS.length)] : undefined; return { ...(trait && { trait }), ...(shiny && { variant: 'shiny' as const }), uid: uid('pet'), species, name: sp.name, level: 1, exp: 0, rar, stage: 0, gen, energy: 100, hatchAt: now() + hatchSec * 1000, genes: gn, stats: { atk: Math.round(sp.atk * m * gq() * boost), hp: Math.round(sp.hp * m * gq() * boost), spd: +(sp.spd * gq()).toFixed(2) } }; }
H.petHatch = (p, m) => { const it = p.c.inventory.find(i => i.uid === S(m.uid)); const sp = it && ITEMS[it.id].use?.hatch; if (!it || !sp || !SPECIES[sp]) return 'Kein Ei'; if (p.c.pets.length >= 30) return 'Pet-Stall voll (30)'; takeUid(p.c.inventory, it.uid, 1); p.c.pets.push(mkPet(sp, rollRarity(.3), 90)); p.dirty = true; sys(p, 'Das Ei beginnt zu brüten (1,5 Minuten).'); };
H.petClaim = (p, m) => { const pet = petOf(p, S(m.uid)); if (!pet) return 'Fehlt'; if (pet.hatchAt) { if (pet.hatchAt > now()) return `Noch ${Math.ceil((pet.hatchAt - now()) / 1000)} Sek.`; delete pet.hatchAt; sys(p, `${pet.name} ist geschlüpft!`, 'loot'); send(p, { t: 'petHatched', species: pet.species }); } else if (pet.trainStart) { const gain = trainingReward(pet.trainStart, now(), pet.level, RARITY_MULT[pet.rar], BAL.offlineCap); pet.exp += gain; const mins = Math.min(BAL.offlineCap, now() - pet.trainStart) / 60000; if (pet.trainFocus && (pet.trained ?? 0) < 40) { const pts = Math.min(40 - (pet.trained ?? 0), Math.max(1, Math.floor(mins / 20))); pet.trained = (pet.trained ?? 0) + pts; if (pet.trainFocus === 'spd') pet.stats.spd = +(pet.stats.spd + pts * .01).toFixed(2); else pet.stats[pet.trainFocus] += Math.round(pet.stats[pet.trainFocus] * .02 * pts) + pts; sys(p, `Fokustraining: +${pts} Punkte (${pet.trainFocus === 'atk' ? 'Angriff' : pet.trainFocus === 'hp' ? 'Leben' : 'Tempo'}).`); } pet.trainStart = undefined; pet.trainFocus = undefined; while (pet.level < 60 && pet.exp >= petExp(pet.level)) { pet.exp -= petExp(pet.level); pet.level++; } sys(p, `${pet.name} hat ${gain} EXP trainiert.`); } p.dirty = true; };
H.petActive = (p, m) => { const id = m.uid ? S(m.uid) : null; if (id) { const pet = petOf(p, id); if (!pet || pet.hatchAt || pet.trainStart) return 'Nicht verfügbar'; } p.c.activePet = id; p.dirty = true; recalc(p); };
H.petTrain = (p, m) => { const pet = petOf(p, S(m.uid)); if (!pet || pet.hatchAt) return 'Nicht möglich'; if (!atNpc(p, 'pets') && !p.houseId) return 'Nur beim Tierzüchter oder zu Hause'; if (m.on) { if (pet.trainStart) return 'Training läuft bereits'; if (p.c.activePet === pet.uid) { p.c.activePet = null; recalc(p); } pet.trainStart = now(); pet.trainFocus = ['atk', 'hp', 'spd'].includes(m.focus) ? m.focus : undefined; } else return 'Zum Beenden „Abholen“ nutzen'; p.dirty = true; };
H.petEvolve = (p, m) => { const pet = petOf(p, S(m.uid)); if (!pet || pet.hatchAt) return 'Nicht möglich'; if (pet.stage >= 2) return 'Maximale Stufe'; const need = EVO_LEVELS[pet.stage + 1]; if (pet.level < need) return `Benötigt Level ${need}`; const cost = 5000 * (pet.stage + 1) * (pet.stage + 1); if (p.c.gold < cost) return `Kostet ${cost} Gold`; p.c.gold -= cost; pet.stage++; pet.name = SPECIES[pet.species].evo[pet.stage]; pet.stats.atk = Math.round(pet.stats.atk * 1.5); pet.stats.hp = Math.round(pet.stats.hp * 1.5); sys(p, `${pet.name} hat sich entwickelt!`, 'loot'); p.dirty = true; };
/** Vererbung: Mittel der Elterngene ± Zufall; 8 % Durchbruch (+0,10) auf ein Gen, Grenzen 0,85–1,30. */
function inheritGenes(a: PetInst, b: PetInst): [number, number, number] {
  const g = [0, 1, 2].map(i => ((a.genes?.[i] ?? 1) + (b.genes?.[i] ?? 1)) / 2 + (Math.random() - .5) * .08); if (Math.random() < .08) g[Math.floor(Math.random() * 3)] += .1;
  return g.map(v => +Math.min(1.3, Math.max(.85, v)).toFixed(3)) as [number, number, number];
}
/** Aspekt nach der letzten Entwicklung (Stufe 2): einmalige Spezialisierung gegen Gold. */
const ASPECTS = { wild: { name: 'Wildheit', atk: 1.12, hp: 1, spd: 1 }, guard: { name: 'Wächter', atk: 1, hp: 1.15, spd: 1 }, swift: { name: 'Windläufer', atk: 1.04, hp: 1.04, spd: 1.2 } } as const;
H.petAspect = (p, m) => {
  const pet = petOf(p, S(m.uid)); const k = S(m.aspect, 8) as keyof typeof ASPECTS; const a = ASPECTS[k]; if (!pet || pet.hatchAt || !a) return 'Nicht möglich'; if (pet.stage < 2) return 'Erst die letzte Entwicklungsstufe erreichen'; if (pet.aspect) return 'Aspekt bereits gewählt';
  const cost = 20000; if (p.c.gold < cost) return `Kostet ${cost} Gold`; p.c.gold -= cost; pet.aspect = k; pet.stats.atk = Math.round(pet.stats.atk * a.atk); pet.stats.hp = Math.round(pet.stats.hp * a.hp); pet.stats.spd = +(pet.stats.spd * a.spd).toFixed(2);
  p.dirty = true; sys(p, `${pet.name}: Aspekt ${a.name}`, 'loot'); return { ok: true };
};
H.petBreed = (p, m) => { if (!atNpc(p, 'pets') && !p.houseId) return 'Nur beim Tierzüchter oder zu Hause'; const a = petOf(p, S(m.a)), b = petOf(p, S(m.b)); if (!a || !b || a === b) return 'Zwei Pets wählen'; if (a.hatchAt || b.hatchAt || a.trainStart || b.trainStart) return 'Nicht verfügbar'; if (a.energy < 100 || b.energy < 100) return 'Beide Eltern brauchen volle Energie'; if (a.level < 10 || b.level < 10) return 'Beide Pets brauchen Level 10'; if (p.c.pets.length >= 30) return 'Stall voll'; if (p.c.gold < 2000) return 'Kostet 2000 Gold'; p.c.gold -= 2000;
  const sp = Math.random() < .5 ? a.species : b.species; let rar = Math.max(a.rar, b.rar) as number; if (Math.random() < .15 && rar < 4) rar++; const egg = mkPet(sp, rar as Rarity, 20 * 60, Math.max(a.gen, b.gen) + 1, 1 + (Math.max(a.gen, b.gen) + 1) * .05, a.variant && b.variant ? .5 : a.variant || b.variant ? .2 : .05, inheritGenes(a, b)); egg.bond = Math.floor(((a.bond ?? 0) + (b.bond ?? 0)) / 4); egg.stats.atk = Math.round((egg.stats.atk + (a.stats.atk + b.stats.atk) / 4) * .9); egg.stats.hp = Math.round((egg.stats.hp + (a.stats.hp + b.stats.hp) / 4) * .9); egg.stats.spd = +((egg.stats.spd + Math.max(a.stats.spd, b.stats.spd)) / 2).toFixed(2);
  const inherit = [a.trait, b.trait].filter(Boolean) as string[]; if (Math.random() < .15) egg.trait = PET_TRAIT_IDS[Math.floor(Math.random() * PET_TRAIT_IDS.length)]; else if (inherit.length && Math.random() < .7) egg.trait = inherit[Math.floor(Math.random() * inherit.length)]; else delete egg.trait; p.c.pets.push(egg); a.energy = b.energy = 0; profGain(p, 'husbandry', 50); recalc(p); sys(p, 'Ein Ei wurde gelegt (20 Min. Brutzeit, offline möglich).'); p.dirty = true; };
H.petRename = (p, m) => { const pet = petOf(p, S(m.uid)); const n = S(m.name, 16).replace(/[<>]/g, '').trim(); if (!pet || n.length < 2) return 'Ungültig'; pet.name = n; p.dirty = true; };
H.petRelease = (p, m) => { const pet = petOf(p, S(m.uid)); if (!pet) return 'Fehlt'; p.c.pets = p.c.pets.filter(x => x !== pet); if (p.c.activePet === pet.uid) { p.c.activePet = null; recalc(p); } p.dirty = true; };
export function offlinePets(p: Player, away: number) {
  const mins = Math.min(away, BAL.offlineCap) / 60000, house = p.c.houseId ? G.houses.get(p.c.houseId) : undefined;
  let boosted = house ? petCapacity(house) : 0, mult = house ? housingOf(house).petRegen : 1;
  for (const pet of [...p.c.pets].sort((a, b) => a.energy - b.energy)) { const m = boosted > 0 ? (boosted--, mult) : 1; pet.energy = Math.min(100, pet.energy + Math.floor(mins * 6 * m)); }
}
// ---- Wohnen ----
export const capacity = (kind: string) => { const n = [...G.houses.values()].filter(h => h.kind === kind && !h.propertyId).length; return 24 * Math.max(1, Math.ceil((n + 1) / 18)); };
/** Wohnklasse (Wohnung/Haus/Grundstück/Gildenhaus) bestimmt Grenzen und Boni. Für Orte ohne OSM-Gebäude gilt „Haus“. */
export const housingOf = (h: House): HousingProfile => HOUSING[housingClassOf(propertyPosition(h)?.building, h.kind)];
export const petFacilityCount = (h: House) => h.furniture.filter(f => (PET_FACILITY_FURN as readonly string[]).includes(f.furn)).length;
export const petCapacity = (h: House) => Math.min(housingOf(h).petFacilities, petFacilityCount(h) * 2);
export function interiorSize(h: House) {
  const building = propertyPosition(h);
  const area = building?.unitAreaM2 ?? building?.floorAreaM2 ?? 0;
  const headquarters = h.kind === 'guild' ? G.guilds.get(h.ownerId)?.hq ?? 0 : 0;
  const span = Math.min(7, Math.floor(Math.sqrt(Math.max(0, area - 45)) / 3) + headquarters);
  const additions = Math.max(0, Math.min(3, h.additions ?? 0));
  return { cols: 12 + span + additions * 2, rows: 8 + Math.floor(span / 2), additions };
}
const canEnter = (p: Player, h: House) => { const leaseAccess = propertyInteriorAccess(p, h); if (leaseAccess !== undefined) return leaseAccess; if (h.kind === 'guild') return p.c.guildId === h.ownerId; if (h.ownerId === p.c.id) return true; if (h.rent && h.rent.tenant === p.c.id && h.rent.until > now()) return true; if (h.visit === 'all') return true; if (h.visit === 'friends') return (G.chars.get(h.ownerId)?.friends || []).includes(p.c.id); return false; };
const canEdit = (p: Player, h: House) => propertyInteriorAccess(p, h) ?? (h.kind === 'guild' ? (p.c.guildId === h.ownerId && (G.guilds.get(h.ownerId)?.members[p.id]?.rank ?? 0) >= 2) : h.ownerId === p.c.id);
function floorCount(h: House) {
  return h.kind === 'guild' ? Math.max(h.floors, guildFloorCount(G.guilds.get(h.ownerId)?.hq ?? 0)) : h.floors;
}
const hview = (h: House, p: Player) => ({ housing: { class: housingOf(h).id, name: housingOf(h).name, desc: housingOf(h).desc, furnitureCap: housingOf(h).furnitureCap + (h.upgrade || 0) * 10, benchCap: housingOf(h).benchCap, petSlots: petCapacity(h), petMax: housingOf(h).petFacilities, garden: housingOf(h).garden, floorsMax: housingOf(h).floorsMax }, upgrade: h.upgrade || 0, id: h.id, kind: h.kind, owner: h.ownerName, slot: h.slot, propertyId: h.propertyId, rentalInterior: h.rentalInterior, style: h.style, floors: floorCount(h), floor: p.houseFloor, furniture: h.furniture, visit: h.visit, edit: canEdit(p, h), stash: canEdit(p, h) ? h.stash : undefined, garden: h.garden, rent: h.rent, headquarters: h.kind === 'guild' ? G.guilds.get(h.ownerId)?.hq ?? 0 : 0, ...interiorSize(h) });
const hsave = (h: House) => G.store.put('houses', h.id, h);
export const hsync = (h: House) => { const occ = G.houseOcc.get(h.id); if (!occ) return; const vis = [...occ].map(v => ({ id: v.id, name: v.c.name, cls: v.c.cls, look: v.c.look, floor: v.houseFloor })); for (const q of occ) send(q, { t: 'house', h: hview(h, q), visitors: vis }); };
const myHouse = (p: Player) => (p.houseId ? G.houses.get(p.houseId) : undefined);
H.houseList = (p) => { const kind = p.loc === 'gildenviertel' ? 'guild' : 'player'; const list = [...G.houses.values()].filter(h => h.kind === kind && !h.propertyId); send(p, { t: 'houses', kind, capacity: capacity(kind), cost: kind === 'guild' ? 20000 : BAL.houseCost, list: list.map(h => ({ id: h.id, slot: h.slot, owner: h.ownerName, style: h.style, floors: h.floors, open: canEnter(p, h), rent: h.rent && h.rent.until < now() ? h.rent.price : undefined })), mine: p.c.houseId }); };
H.houseBuy = (p) => { if (p.loc !== 'lindenhain') return 'Nur im Wohnviertel'; if (p.c.houseId) return 'Du besitzt bereits ein Haus'; if (!p.c.questsDone.includes('q_home')) return 'Schließe zuerst die Quest „Ein Dach über dem Kopf“ ab'; if (p.c.gold < BAL.houseCost) return `Kostet ${BAL.houseCost} Gold`;
  const used = new Set([...G.houses.values()].filter(h => h.kind === 'player' && !h.propertyId).map(h => h.slot)); let slot = 1; while (used.has(slot)) slot++; if (slot > capacity('player')) return 'Keine freie Parzelle'; p.c.gold -= BAL.houseCost;
  const h: House = { id: uid('h'), kind: 'player', ownerId: p.c.id, ownerName: p.c.name, slot, style: 'modern', floors: 1, furniture: [], visit: 'friends', stash: [], garden: null, created: now() }; G.houses.set(h.id, h); p.c.houseId = h.id; anchorHouse(p, h); hsave(h); p.dirty = true; sys(p, `Haus Nr. ${slot} gehört jetzt dir!`, 'quest'); };
H.guildHouseBuy = (p) => { if (p.loc !== 'gildenviertel') return 'Nur im Gildenviertel'; const g = p.c.guildId ? G.guilds.get(p.c.guildId) : null; if (!g || g.members[p.id].rank < 3) return 'Nur der Gildenanführer'; if (g.houseId) return 'Gilde besitzt bereits ein Haus'; if (g.level < 3) return 'Gildenstufe 3 nötig'; if (g.gold < 20000) return 'Gildenkasse: 20000 Gold nötig';
  const used = new Set([...G.houses.values()].filter(h => h.kind === 'guild').map(h => h.slot)); let slot = 1; while (used.has(slot)) slot++; g.gold -= 20000; const h: House = { id: uid('h'), kind: 'guild', ownerId: g.id, ownerName: g.name, slot, style: 'arcane', floors: 1, furniture: [], visit: 'private', stash: [], garden: null, created: now() }; G.houses.set(h.id, h); g.houseId = h.id; anchorHouse(p, h); hsave(h); G.store.put('guilds', g.id, g); };
H.houseEnter = (p, m) => {
  const h = G.houses.get(S(m.id));
  if (!h) return 'Haus nicht gefunden';
  if (!canEnter(p, h)) return 'Kein Zutritt';
  if (p.combatUntil > now()) return 'Im Kampf nicht möglich';
  if (h.propertyId) {
    const position = propertyPosition(h);
    if (!position) return 'Immobilienposition nicht verfügbar';
    if (position.building === VIRTUAL_PLOT && !G.chars.get(h.ownerId)?.geoProperty?.built) return 'Auf diesem Grundstück steht noch kein Gebäude';
    const error = propertyAccess(p, position);
    if (error) return error;
    if (!p.geo?.gps) H.geoStop(p, {});
    const arrivalError = propertyAccess(p, position);
    if (arrivalError) return arrivalError;
    p.gather = p.pending = null;
  } else if (myHouse(p)?.propertyId || (!(p.loc === 'lindenhain' || p.loc === 'gildenviertel') && !p.houseId)) {
    return 'Nur im Wohnviertel';
  }
  G.locs.get(p.loc)!.players.delete(p);
  leaveHouseSilent(p);
  p.houseId = h.id;
  p.houseFloor = 0;
  p.target = null;
  p.auto = false;
  p.autoFarm = null;
  (G.houseOcc.get(h.id) || G.houseOcc.set(h.id, new Set()).get(h.id)!).add(p);
  hsync(h);
};
H.houseStairs = (p, m) => {
  const h = myHouse(p);
  if (!h || !canEnter(p, h)) return 'Kein Zutritt';
  const floor = m.floor;
  if (!Number.isInteger(floor) || floor < 0 || floor >= floorCount(h) || Math.abs(floor - p.houseFloor) !== 1) return 'Diese Treppe führt nur zur benachbarten Etage';
  p.houseFloor = floor;
  hsync(h);
};
H.houseLeave = (p) => { const h = myHouse(p); if (!h) return; leaveHouseSilent(p); const l = G.locs.get(h.propertyId ? p.loc : h.kind === 'guild' ? 'gildenviertel' : 'lindenhain')!; p.loc = l.id; p.c.loc = l.id; l.players.add(p); p.x = p.dx = 50; p.y = p.dy = 82; p.c.hp = p.st.maxHp; p.c.res = p.st.maxRes; send(p, { t: 'enter', loc: l.id, x: p.x, y: p.y }); if (h.propertyId) pushGeo(p); hsync(h); };
const fits = (h: House, id: string | null, furn: string, x: number, y: number, rot: number, floor: number) => { if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return false; const d = FURN[furn]; const [w, hh] = rot % 2 ? [d.h, d.w] : [d.w, d.h]; const { cols, rows } = interiorSize(h); if (x < 0 || y < 0 || x + w > cols || y + hh > rows) return false; return !h.furniture.some(f => f.id !== id && f.floor === floor && (() => { const e = FURN[f.furn]; const [fw, fh] = f.rot % 2 ? [e.h, e.w] : [e.w, e.h]; return x < f.x + fw && f.x < x + w && y < f.y + fh && f.y < y + hh; })()); };
H.housePlace = (p, m) => { const h = myHouse(p); if (!h || !canEdit(p, h)) return 'Keine Berechtigung'; const it = p.c.inventory.find(i => i.uid === S(m.uid)); if (!it || !FURN[it.id]) return 'Kein Möbelstück'; const x = Math.floor(Number(m.x)), y = Math.floor(Number(m.y)), rot = (Math.floor(Number(m.rot)) || 0) & 3, floor = Math.max(0, Math.min(floorCount(h) - 1, Math.floor(Number(m.floor)) || 0)); const prof = housingOf(h), def = FURN[it.id]; if (h.furniture.length >= prof.furnitureCap + (h.upgrade || 0) * 10) return `Zu viele Möbel (${prof.name}: höchstens ${prof.furnitureCap + (h.upgrade || 0) * 10})`;
    if (def.kind === 'bench' && h.furniture.filter(x => FURN[x.furn]?.kind === 'bench').length >= prof.benchCap) return `${prof.name}: höchstens ${prof.benchCap} Werkbänke`;
    if (def.kind === 'garden' && !prof.garden) return `${prof.name}: kein Garten möglich`;
    if ((PET_FACILITY_FURN as readonly string[]).includes(it.id) && petFacilityCount(h) * 2 >= prof.petFacilities) return `${prof.name}: Pet-Plätze erschöpft (${prof.petFacilities})`; if (!fits(h, null, it.id, x, y, rot, floor)) return 'Passt dort nicht'; takeUid(p.c.inventory, it.uid, 1); h.furniture.push({ id: uid('f'), furn: it.id, x, y, rot, floor }); hsave(h); hsync(h); p.dirty = true; };
H.houseMove = (p, m) => { const h = myHouse(p); if (!h || !canEdit(p, h)) return 'Keine Berechtigung'; const f = h.furniture.find(i => i.id === S(m.id)); if (!f) return 'Fehlt'; const x = Math.floor(Number(m.x)), y = Math.floor(Number(m.y)), rot = (Math.floor(Number(m.rot)) || 0) & 3; if (!fits(h, f.id, f.furn, x, y, rot, f.floor)) return 'Passt dort nicht'; f.x = x; f.y = y; f.rot = rot; hsave(h); hsync(h); };
H.houseRemove = (p, m) => { const h = myHouse(p); if (!h || !canEdit(p, h)) return 'Keine Berechtigung'; const f = h.furniture.find(i => i.id === S(m.id)); if (!f) return 'Fehlt'; if (invAdd(p.c, f.furn, 1)) return 'Inventar voll'; h.furniture = h.furniture.filter(i => i !== f); hsave(h); hsync(h); p.dirty = true; };
H.houseStyle = (p, m) => { const h = myHouse(p); if (!h || !canEdit(p, h)) return 'Keine Berechtigung'; const st = ROOM_STYLES.find(s => s.id === S(m.style, 12)); if (!st) return 'Unbekannt'; if (st.id !== h.style) { if (h.kind === 'player' && p.c.gold < st.price) return `Kostet ${st.price} Gold`; if (h.kind === 'player') p.c.gold -= st.price; h.style = st.id; } hsave(h); hsync(h); p.dirty = true; };
H.houseExpand = (p) => {
  const h = myHouse(p);
  if (!h || !canEdit(p, h) || h.rentalInterior || h.ownerId !== p.id) return 'Nur der Eigentümer kann anbauen';
  const { additions } = interiorSize(h);
  if (additions >= 3) return 'Alle Anbauten fertiggestellt';
  const cost = BAL.floorCost * (additions + 1);
  if (p.c.gold < cost) return `Kostet ${cost} Gold`;
  p.c.gold -= cost;
  h.additions = additions + 1;
  p.dirty = true;
  hsave(h);
  hsync(h);
};
/** Aufwertung (Eigentümer, Stufe 1–5): +20 Lagerplätze je Truhe und +15 % Wohnkomfort je Stufe. Gold-Senke. */
export const houseUpgradeCost = (n: number) => 8000 * (n + 1) * (n + 1);
H.houseUpgrade = (p) => {
  const h = myHouse(p); if (!h || h.rentalInterior || h.ownerId !== p.id) return 'Nur der Eigentümer kann aufwerten'; const n = h.upgrade || 0; if (n >= 5) return 'Höchste Aufwertung erreicht';
  const cost = houseUpgradeCost(n); if (p.c.gold < cost) return `Kostet ${cost} Gold`; p.c.gold -= cost; h.upgrade = n + 1; p.dirty = true; hsave(h); hsync(h); sys(p, `Immobilie aufgewertet (Stufe ${h.upgrade}).`, 'loot');
};
H.houseFloor = (p) => { const h = myHouse(p); if (!h || !canEdit(p, h) || h.kind !== 'player') return 'Keine Berechtigung'; if (h.floors >= housingOf(h).floorsMax) return `${housingOf(h).name}: keine weiteren Etagen möglich`; const limit = personalFloorLimit(p.c.level); if (h.floors >= limit) return `Maximal ${limit} Etagen`; const cost = BAL.floorCost * h.floors; if (p.c.gold < cost) return `Kostet ${cost} Gold`; p.c.gold -= cost; h.floors++; hsave(h); hsync(h); p.dirty = true; };
H.houseVisit = (p, m) => { const h = myHouse(p); if (!h || h.rentalInterior || h.ownerId !== p.c.id || !canEdit(p, h)) return 'Nur der Besitzer'; const v = S(m.mode, 8); if (!['all', 'friends', 'private'].includes(v)) return 'Ungültig'; h.visit = v as any; hsave(h); hsync(h); };
H.houseRent = (p, m) => { const h = myHouse(p); if (!h || h.ownerId !== p.c.id) return 'Nur der Besitzer'; if (h.propertyId) return 'Vermietung ist für Parzellen verfügbar'; const price = Math.max(0, Math.min(1e6, Math.floor(Number(m.price)) || 0)); h.rent = price ? { tenant: '', tenantName: '', price, until: 0 } : null; hsave(h); hsync(h); };
H.houseRentTake = (p, m) => { const h = G.houses.get(S(m.id)); if (!h || h.propertyId || !h.rent || h.rent.until > now()) return 'Nicht zu mieten'; if (p.c.gold < h.rent.price) return 'Nicht genug Gold'; p.c.gold -= h.rent.price; const o = G.chars.get(h.ownerId); if (o) { o.mail.push({ id: uid('ml'), from: 'Miete', subject: `Miete von ${p.c.name}`, gold: h.rent.price, items: [], t: now() }); } h.rent.tenant = p.c.id; h.rent.tenantName = p.c.name; h.rent.until = now() + 864e5; hsave(h); p.dirty = true; sys(p, 'Haus für 24 h gemietet.'); };
H.houseStash = (p, m) => { const h = myHouse(p); if (!h || !canEdit(p, h)) return 'Keine Berechtigung'; if (!h.furniture.some(f => FURN[f.furn]?.kind === 'chest')) return 'Stelle eine Lagertruhe auf'; const cap = Math.round(h.furniture.filter(f => FURN[f.furn]?.kind === 'chest').length * (60 + (h.upgrade || 0) * 20) * housingOf(h).stashMult); if (m.put) { const it = takeUid(p.c.inventory, S(m.uid), Math.max(1, Number(m.qty) | 0 || 1)); if (!it) return 'Fehlt'; if (!giveInst(p.c, it, h.stash, cap)) { giveInst(p.c, it); return 'Truhe voll'; } } else { const it = takeUid(h.stash, S(m.uid), Math.max(1, Number(m.qty) | 0 || 1)); if (!it) return 'Fehlt'; if (!giveInst(p.c, it)) { giveInst(p.c, it, h.stash, 999); return 'Inventar voll'; } } hsave(h); hsync(h); p.dirty = true; };
H.houseGarden = (p) => { const h = myHouse(p); if (!h || !canEdit(p, h)) return 'Keine Berechtigung'; if (!h.furniture.some(f => FURN[f.furn]?.kind === 'garden')) return 'Stelle ein Kräuterbeet oder einen Obstgarten auf'; if (!h.garden) { h.garden = { plantedAt: now() }; sys(p, 'Kräuter gepflanzt (reif in 10 Min., auch offline).'); } else if (now() - h.garden.plantedAt >= 600e3) { const t = Math.min(9, Math.floor(p.c.level / 10)); const herb = `m_herb_${t}`;
    const beds = Math.min(4, h.furniture.filter(f => f.furn === 'furn_garden' || f.furn === 'furn_orchard' || f.furn === 'furn_res_grove').length); const left = invAdd(p.c, herb, Math.round(((8 + Math.floor(Math.random() * 6)) * beds + (h.furniture.some(f => f.furn === 'furn_orchard') ? 6 : 0) + (h.furniture.some(f => f.furn === 'furn_res_grove') ? 10 : 0)) * housingOf(h).gardenMult));
    if (left) p.c.mail.push({ id: uid('ml'), from: 'Garten', subject: 'Deine Kräuterernte', items: [mkItem(herb, left)], gold: 0, t: now() }); h.garden = null; profGain(p, 'herbalism', 20 + t * 10); sys(p, 'Ernte eingebracht!', 'loot'); } else return `Noch ${Math.ceil((600e3 - (now() - h.garden.plantedAt)) / 60e3)} Min.`; hsave(h); hsync(h); p.dirty = true; };
H.houseRest = (p) => { const h = myHouse(p); if (!h) return 'Nicht zu Hause'; p.c.hp = p.st.maxHp; p.c.res = p.st.maxRes; { let slots = petCapacity(h), rested = 0; for (const pt of [...p.c.pets].sort((a, b) => a.energy - b.energy)) { if (slots <= 0) break; if (pt.energy < 100) { pt.energy = 100; slots--; rested++; pt.bond = Math.min(100, (pt.bond ?? 0) + 2); } } if (rested) progress(p, 'pet', 'rest', rested); }
  const comfort = Math.round(comfortOf(h.furniture) * (1 + (h.upgrade || 0) * .15 + housingOf(h).restBonus)), tier = [...COMFORT_TIERS].reverse().find(t => comfort >= t.min); const last = +(p.c.choices.homeRestAt || 0);
  if (tier && now() - last >= 600e3) { p.c.choices.homeRestAt = String(now()); addFx(p.fx, 'b_atk', 1200, tier.atk); if (tier.def) addFx(p.fx, 'b_def', 1200, tier.def); if (tier.speed) addFx(p.fx, 'b_speed', 1200, tier.speed); sys(p, `Du ruhst dich aus. Wohnkomfort ${comfort} (${tier.name}): Boni für 20 Minuten.`); p.dirty = true; }
  else sys(p, `Du ruhst dich aus.${tier ? ' Der Komfortbonus ist noch aktiv oder auf Abklingzeit (10 Min.).' : ` Wohnkomfort ${comfort}: ab 2000 gibt es Boni – stelle Möbel auf.`}`); };
void LOCS; void toLoc; void joinLoc; void mkItem;
