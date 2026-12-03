/**
 * Sprite-Engine: Figuren, Monster, NPCs und Begleiter aus dem Atlas „Dungeon Crawl Stone Soup Tiles“ (CC0, siehe docs/ASSET_LICENSES.md).
 * Alle Sprites liegen in EINEM lazy geladenen Atlas (32×32-Zellen). Figuren werden modular aus Ebenen (Basis, Hose, Schuhe, Rüstung, Handschuhe,
 * Haare, Helm, Waffe, Schild) zusammengesetzt, einmal pro Aussehen/Ausrüstung gebacken (Kontur, Hit-Silhouette) und gecacht; pro Frame
 * entsteht nur ein drawImage mit prozeduraler Animation (Atmen, Laufen, Schlag, Zauber, Treffer, Tod). Bis der Atlas geladen ist, zeichnen
 * die bisherigen prozeduralen Renderer.
 */
import { ITEMS } from '@nam/game-data';
import type { ClassId, Look } from '@nam/shared';
import { Ctx, TAU, clamp, glow, hash, mkCanvas, ctx2, softShadow, parse } from './util';

let atlas: HTMLImageElement | undefined; let index: Record<string, number> | undefined; let cols = 24; let started = false;
const subs = new Set<() => void>();
export const spritesReady = () => !!atlas && !!index;
export const onSpritesReady = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const caches: Map<string, unknown>[] = [];
const cache = <T>() => { const m = new Map<string, T>(); caches.push(m as Map<string, unknown>); return m; };
export function loadSprites() {
  if (started || typeof Image === 'undefined') return; started = true;
  const base = (import.meta as any).env?.BASE_URL ?? '/';
  const img = new Image();
  const img$ = new Promise<HTMLImageElement>((res, rej) => { img.onload = () => res(img); img.onerror = () => rej(new Error('atlas')); img.src = base + 'sprites/dcss-atlas.png'; });
  Promise.all([import('./sprite-index'), img$]).then(([m, im]) => {
    index = m.SPRITE_INDEX; cols = m.ATLAS_COLS; atlas = im; caches.forEach(c => c.clear()); subs.forEach(f => f());
  }).catch(() => { started = false; setTimeout(loadSprites, 20000); });
}

/* ---------- Zellen, Recolor, Kontur ---------- */
const has = (n: string) => !!index && n in index;
const raw = cache<HTMLCanvasElement>();
function cell(name: string): HTMLCanvasElement | null {
  if (!atlas || !index || !(name in index)) return null;
  let c = raw.get(name); if (c) return c;
  const i = index[name]; c = mkCanvas(32, 32); const g = ctx2(c); g.drawImage(atlas, (i % cols) * 32, Math.floor(i / cols) * 32, 32, 32, 0, 0, 32, 32); raw.set(name, c); return c;
}
function rgbOf(col: string): [number, number, number] { const [r, g, b] = parse(col); return [r, g, b]; }
/** Farbton verschieben: Helligkeit des Pixels bleibt, Farbe wird zur Zielfarbe gezogen (strength 0..1). */
function recolor(src: HTMLCanvasElement, target: string, strength: number, keepLuma = true): HTMLCanvasElement {
  const out = mkCanvas(src.width, src.height), g = ctx2(out); g.drawImage(src, 0, 0);
  const im = g.getImageData(0, 0, out.width, out.height), d = im.data, [tr, tg, tb] = rgbOf(target);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue; const lum = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 150;
    const k = keepLuma ? lum : 1, nr = Math.min(255, tr * k), ng = Math.min(255, tg * k), nb = Math.min(255, tb * k);
    d[i] += (nr - d[i]) * strength; d[i + 1] += (ng - d[i + 1]) * strength; d[i + 2] += (nb - d[i + 2]) * strength;
  }
  g.putImageData(im, 0, 0); return out;
}
function silhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const s = mkCanvas(src.width, src.height), g = ctx2(s); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, s.width, s.height); return s;
}
export interface Baked { img: HTMLCanvasElement; white: HTMLCanvasElement }
const PAD = 2, BS = 32 + PAD * 2;
/** Ebenen übereinander legen, 1-px-Kontur backen, weiße Treffer-Silhouette ablegen. */
function bake(layers: HTMLCanvasElement[]): Baked {
  const flat = mkCanvas(32, 32), fg = ctx2(flat); for (const l of layers) fg.drawImage(l, 0, 0);
  const img = mkCanvas(BS, BS), g = ctx2(img), dark = silhouette(flat, 'rgba(8,10,20,.92)');
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) g.drawImage(dark, PAD + dx, PAD + dy);
  g.drawImage(flat, PAD, PAD);
  return { img, white: silhouette(img, '#ffffff') };
}
const bakeOne = (c: HTMLCanvasElement | null): Baked | null => c ? bake([c]) : null;

/* ---------- Figuren (modular) ---------- */
const byTier = (list: string[], tier: number) => { const l = list.filter(has); return l.length ? l[Math.min(l.length - 1, Math.floor(clamp(tier / 10) * l.length))] : ''; };
const T = (cat: string, names: string[]) => names.map(n => cat + '/' + n);
const CHEST = { plate: T('body', ['leather_armor', 'chainmail', 'half_plate', 'plate', 'plate_black']), cloth: T('body', ['jacket_2', 'coat_black', 'robe_blue', 'robe_purple', 'robe_black_gold']) };
const LEGS = { plate: T('legs', ['leg_armor_0', 'leg_armor_1', 'leg_armor_2', 'leg_armor_3', 'metal_gray']), cloth: T('legs', ['pants_brown', 'pants_blue', 'pants_black', 'pants_red', 'pants_darkgreen']) };
const BOOTS = { plate: T('boots', ['middle_brown', 'middle_gray', 'middle_gold', 'mesh_black', 'blue_gold']), cloth: T('boots', ['short_brown', 'short_purple', 'short_red', 'short_brown_2', 'long_white']) };
const GLOVES = { plate: T('gloves', ['glove_gray', 'glove_grayfist', 'gauntlet_blue', 'glove_gold', 'glove_black']), cloth: T('gloves', ['glove_short_gray', 'glove_brown', 'glove_short_blue', 'glove_purple', 'glove_white']) };
const HEAD = { plate: T('head', ['cap_black_1', 'helm_green', 'fhelm_gray_3', 'helm_plume', 'crown_gold_2']), cloth: T('head', ['hood_gray', 'hood_green', 'hood_cyan', 'hood_red', 'hood_black_2']) };
const WEAPONS: Record<string, string[]> = {
  sword: T('hand_right', ['long_sword', 'broadsword', 'long_sword_slant_new', 'great_sword', 'great_sword_slant_new']),
  dagger: T('hand_right', ['dagger_new', 'dagger_slant_new', 'dagger_old', 'enchantress_dagger', 'dagger_slant_2']),
  bow: T('hand_right', ['bow', 'bow_2', 'bow_3', 'great_bow', 'bow_blue']),
  staff: T('hand_right', ['quarterstaff', 'staff_plain', 'staff_mage', 'staff_fancy', 'staff_ring_blue']),
  hammer: T('hand_right', ['hammer_new', 'mace_new', 'large_mace', 'great_mace', 'mace_ruby_new']),
  book: T('hand_right', ['rod_brown_new', 'rod_blue_new', 'rod_emerald_new', 'rod_moon_new', 'rod_magenta_new']),
};
const SHIELDS = T('hand_left', ['buckler_green', 'shield_round_1', 'shield_kite_1', 'shield_knight_blue', 'shield_holy']);
const CLASS_BODY: Record<ClassId, string> = {
  dark_mage: 'body/robe_black_hood', light_mage: 'body/robe_blue_white', archer: 'body/leather_green', shield_sword: 'body/chainmail', dual_sword: 'body/leather_jacket',
  healer: 'body/robe_green_gold', summoner: 'body/robe_cyan', tank: 'body/half_plate',
};
const CLASS_WEAPON: Record<ClassId, string> = { dark_mage: 'staff', light_mage: 'staff', archer: 'bow', shield_sword: 'sword', dual_sword: 'dagger', healer: 'staff', summoner: 'book', tank: 'hammer' };
const CASTER = new Set<ClassId>(['dark_mage', 'light_mage', 'healer', 'summoner']);
const HAIR_M = T('hair', ['short_black', 'short_red', 'short_white', 'short_yellow', 'brown_1', 'brown_2', 'long_black', 'elf_black', 'green', 'knot_red']);
const HAIR_F = T('hair', ['fem_black', 'fem_red', 'fem_white', 'fem_yellow', 'long_black', 'long_red', 'pigtails_brown', 'pigtail_red', 'ponytail_yellow', 'knot_red']);
const BASE_BY_BODY = ['human', 'human', 'dwarf', 'elf'];
const pick = (name: string) => has(name) ? name : '';

export interface CharParts { body: Baked; weapon: Baked | null; shield: Baked | null; caster: boolean; bow: boolean }
const charCache = cache<CharParts>();
export function charParts(cls: ClassId, look: Look, eq: Record<string, string>): CharParts | null {
  if (!spritesReady()) return null;
  const key = `${cls}|${JSON.stringify(look)}|${JSON.stringify(eq || {})}`; const hit = charCache.get(key); if (hit) return hit;
  const item = (slot: string) => { const d = eq?.[slot] ? ITEMS[eq[slot]] : undefined; return d ? { tier: d.tier || 0, style: (d.style || 'cloth') as 'plate' | 'cloth' } : undefined; };
  const female = look.gender === 'f', build = BASE_BY_BODY[((look.body ?? 0) % 4 + 4) % 4];
  const layers: HTMLCanvasElement[] = []; const add = (name: string, tint?: [string, number]) => { const n = pick(name); let c = n ? cell(n) : null; if (c) { if (tint) c = recolor(c, tint[0], tint[1]); layers.push(c); } };
  // Basis (Hautton aus dem Look)
  const baseName = `base/${build}_${female ? 'female' : 'male'}`; let base = cell(has(baseName) ? baseName : `base/human_${female ? 'female' : 'male'}`);
  if (base && look.skin) { const g = ctx2(base).getImageData(0, 0, 32, 32).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < g.length; i += 4) if (g[i + 3] > 200) { r += g[i]; gg += g[i + 1]; b += g[i + 2]; n++; } const ref = n ? `rgb(${r / n | 0},${gg / n | 0},${b / n | 0})` : '#c89878'; const [sr, sg, sb] = rgbOf(look.skin), [rr, rg, rb] = rgbOf(ref); void rr; void rg; void rb; base = recolorRatio(base, [sr, sg, sb], [r / n, gg / n, b / n], .75); }
  if (base) layers.push(base);
  const legs = item('legs'), boots = item('boots'), chest = item('chest'), gloves = item('gloves'), head = item('head');
  add(legs ? byTier(LEGS[legs.style], legs.tier) : 'legs/pants_brown');
  add(boots ? byTier(BOOTS[boots.style], boots.tier) : 'boots/short_brown');
  add(chest ? byTier(CHEST[chest.style], chest.tier) : CLASS_BODY[cls] || 'body/leather_jacket');
  if (gloves) add(byTier(GLOVES[gloves.style], gloves.tier));
  const hairList = female ? HAIR_F : HAIR_M, hair = hairList[((look.hair ?? 0) % hairList.length + hairList.length) % hairList.length];
  if (!head || head.style !== 'plate') add(hair, look.hairColor ? [look.hairColor, .85] : undefined);
  if (head) add(byTier(HEAD[head.style], head.tier));
  const wDef = eq?.weapon ? ITEMS[eq.weapon] : undefined; const shape = (wDef?.icon?.shape as string) in WEAPONS ? wDef!.icon!.shape as string : CLASS_WEAPON[cls] || 'sword', wTier = wDef?.tier || 0;
  const wName = byTier(WEAPONS[shape] || WEAPONS.sword, wTier), wc = wName ? cell(wName) : null;
  const sh = (cls === 'shield_sword' || cls === 'tank') ? byTier(SHIELDS, item('weapon')?.tier ?? Math.max(item('chest')?.tier ?? 0, 0)) : '';
  const shc = sh ? cell(sh) : null;
  const parts: CharParts = { body: bake(layers), weapon: bakeOne(wc), shield: bakeOne(shc), caster: CASTER.has(cls), bow: shape === 'bow' };
  if (charCache.size > 120) charCache.clear(); charCache.set(key, parts); return parts;
}
function recolorRatio(src: HTMLCanvasElement, target: [number, number, number], ref: [number, number, number], strength: number): HTMLCanvasElement {
  const out = mkCanvas(src.width, src.height), g = ctx2(out); g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, out.width, out.height), d = im.data;
  const k = [0, 1, 2].map(i => Math.max(.6, Math.min(1.45, target[i] / Math.max(40, ref[i]))));
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, d[i + c] * (1 + (k[c] - 1) * strength));
  g.putImageData(im, 0, 0); return out;
}

/* ---------- Zeichnen mit Animation ---------- */
const FACE = 1; // DCSS-Figuren schauen nach rechts
export interface SpriteCharOpts { cls: ClassId; look: Look; eq: Record<string, string>; facing: 1 | -1; t: number; moving: boolean; attack: number; hp?: number; dead?: boolean; flash?: number; emote?: string }
const PX = 4.4;
/** Treffer-Funken: kurzer Strahlenstern über der Figur (nur solange `flash` abklingt). */
function impact(ctx: Ctx, flash: number, px: number, y: number) {
  if (flash < .25) return; const k = (flash - .25) / .75; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,236,170,${k})`; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) { const a = i * .9 + .3, r0 = 4 * px, r1 = (7 + 6 * (1 - k)) * px; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.stroke(); }
  ctx.restore();
}
function put(ctx: Ctx, b: Baked, px: number, flash: number) {
  ctx.imageSmoothingEnabled = false; ctx.drawImage(b.img, -BS / 2 * px, -(32 + PAD) * px, BS * px, BS * px);
  if (flash > .02) { ctx.globalAlpha = Math.min(.85, flash * .9); ctx.drawImage(b.white, -BS / 2 * px, -(32 + PAD) * px, BS * px, BS * px); ctx.globalAlpha = 1; }
}
/** true, wenn gezeichnet wurde. */
export function drawSpriteChar(ctx: Ctx, x: number, y: number, scale: number, o: SpriteCharOpts): boolean {
  const parts = charParts(o.cls, o.look, o.eq); if (!parts) return false;
  const px = PX * scale, dead = o.dead || (o.hp !== undefined && o.hp <= 0), flash = clamp(o.flash || 0);
  ctx.save(); ctx.translate(x, y);
  const t = o.t, atk = clamp(o.attack || 0);
  let sy = 1, sx = 1, hop = 0, lean = 0, lunge = 0;
  if (dead) { ctx.rotate(FACE * o.facing * 1.45); ctx.translate(0, -2 * px); ctx.globalAlpha = .8; }
  else {
    const br = Math.sin(t / 430); sy = 1 + br * .022; sx = 1 - br * .012;
    if (o.moving) { const s = Math.sin(t / 105); hop = Math.abs(s) * 2.2 * px; lean = s * .045; sy = 1 + Math.abs(s) * .02; }
    if (atk > 0) { const k = Math.sin(atk * Math.PI); lunge = k * 6 * px * (parts.caster ? .25 : 1); lean += k * .12 * (parts.caster ? -.6 : 1); sy *= 1 + k * (parts.caster ? .05 : -.04); }
    lunge -= flash * 3.5 * px; // Rückstoß beim Treffer
    sx *= 1 + flash * .06; sy *= 1 - flash * .05;
  }
  ctx.scale(o.facing * FACE, 1); ctx.translate(lunge, -hop); ctx.rotate(lean); ctx.scale(sx, sy);
  put(ctx, parts.body, px, flash); impact(ctx, flash, px, -16 * px);
  const pivX = -4 * px, pivY = -10 * px; // Hand der Waffe (Zelle ≈ 14/24)
  if (parts.shield) { ctx.save(); ctx.translate(Math.sin(t / 430) * .4, 0); put(ctx, parts.shield, px, flash); ctx.restore(); }
  if (parts.weapon) {
    ctx.save();
    let ang = 0, lift = 0;
    if (atk > 0) { // Ausholen → Schlag → Rückführung (Zauberer: Stab hebt sich)
      if (parts.caster) { ang = -.5 * Math.sin(atk * Math.PI); lift = -3 * px * Math.sin(atk * Math.PI); }
      else if (parts.bow) { ang = -.15 * Math.sin(atk * Math.PI); }
      else ang = atk < .3 ? -.9 * (atk / .3) : atk < .6 ? -.9 + 2.2 * ((atk - .3) / .3) : 1.3 * (1 - (atk - .6) / .4);
    } else if (!dead) ang = Math.sin(t / 430) * .03;
    ctx.translate(pivX, pivY + lift); ctx.rotate(ang); ctx.translate(-pivX, -pivY);
    put(ctx, parts.weapon, px, flash); ctx.restore();
    if (parts.caster && atk > 0 && !dead) { const k = Math.sin(atk * Math.PI); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 14 * px, -22 * px + lift, 26 * px * (.5 + k), '#9fd0ff', .55 * k); ctx.restore(); }
  }
  ctx.restore();
  return true;
}

/** Porträt (Charakterauswahl/Icons): Figur formatfüllend in die Kachel. */
export function drawSpritePortrait(c: Ctx, size: number, cls: ClassId, look: Look, eq: Record<string, string>): boolean {
  const parts = charParts(cls, look, eq); if (!parts) return false;
  c.save(); c.imageSmoothingEnabled = false; const s = size * 1.3 / BS; c.translate(size / 2, size * 1.02);
  const dr = (b: Baked | null) => { if (b) c.drawImage(b.img, -BS / 2 * s, -(BS - PAD) * s, BS * s, BS * s); };
  dr(parts.body); dr(parts.shield); dr(parts.weapon); c.restore(); return true;
}

/* ---------- Monster, Bosse, Pets, NPCs ---------- */
const MOB_SET: Record<string, string[]> = {
  rat: ['rat', 'rat_orange'], wolf: ['wolf', 'jackal'], bird: ['raven', 'bat_giant'], boar: ['hog', 'black_bear'], spider: ['spider', 'wolf_spider'], wisp: ['wisp', 'fire_vortex'],
  golem: ['golem_stone', 'golem_iron', 'golem_wood'], bear: ['bear', 'polar_bear', 'black_bear'], drake: ['drake_fire', 'drake_swamp', 'drake_forest'],
  thug: ['orc_warrior', 'human', 'ogre'], soldier: ['elf_soldier', 'orc_knight', 'knight_hell'], drone: ['orb_electricity', 'bat'], bot: ['golem_electric', 'gargoyle_metal'],
  turret: ['sentinel', 'orb_fire'], mech: ['golem_iron', 'juggernaut', 'gargoyle_metal'], assassin: ['blademaster', 'tengu', 'shadow'], cultist: ['necromancer', 'demonologist', 'wizard'],
  imp: ['imp_quasit', 'imp_shadow', 'imp_white', 'imp_iron'], hound: ['hell_hound', 'hound'], fiend: ['fiend', 'fiend_ice', 'fiend_pit'], demon: ['demon_orange', 'demon_shadow', 'demon_smoke', 'demon_caco'],
  wraith: ['wraith', 'wraith_shadow', 'wraith_freezing'], elemental: ['elemental_fire', 'elemental_air', 'elemental_water', 'elemental_earth', 'elemental_iron'],
  dragon: ['dragon', 'dragon_gold', 'dragon_ice', 'dragon_storm', 'dragon_shadow', 'dragon_iron'], seraph: ['angel', 'angel_mace'], titan: ['titan', 'giant_stone', 'giant_frost', 'giant_fire'],
  voidheart: ['void_brain', 'void_starspawn', 'void_horror', 'void_mass'], phoenix: ['phoenix'], slime: ['jelly', 'ooze', 'jelly_azure', 'ooze_brown'],
};
const BIG = new Set(['dragon', 'titan', 'seraph', 'voidheart', 'demon', 'mech', 'drake', 'golem', 'bear', 'elemental', 'fiend']);
export const hasMobSprite = (kind: string) => spritesReady() && !!MOB_SET[kind];
const mobCache = cache<Baked>();
function mobBaked(kind: string, color: string, strength: number): Baked | null {
  const list = (MOB_SET[kind] || []).filter(n => has('m/' + n)); if (!list.length) return null;
  const key = `${kind}|${color}|${strength}`; const hit = mobCache.get(key); if (hit) return hit;
  const name = list[hash(color || kind) % list.length]; let c = cell('m/' + name); if (!c) return null;
  if (strength > 0 && color) c = recolor(c, color, strength);
  const b = bake([c]); if (mobCache.size > 200) mobCache.clear(); mobCache.set(key, b); return b;
}
export interface SpriteMobOpts { t: number; flash: number; attack: number; dead: number; facing: 1 | -1; phase?: number }
export function drawSpriteMob(ctx: Ctx, sc: number, kind: string, color: string, o: SpriteMobOpts, strongTint = 0): boolean {
  const b = mobBaked(kind, color, .26 + strongTint); if (!b) return false;
  const px = (BIG.has(kind) ? 5.2 : 3.9) * sc, t = o.t, ph = o.phase || 0, atk = clamp(o.attack || 0), dead = clamp(o.dead || 0), flash = clamp(o.flash || 0);
  ctx.save();
  const br = Math.sin(t / 360 + ph); let sy = 1 + br * .03, sx = 1 - br * .015, lunge = 0, rot = 0;
  if (atk > 0) { const k = Math.sin(atk * Math.PI); lunge = k * 10 * sc * o.facing; sy *= 1 - k * .06; sx *= 1 + k * .08; rot = k * .08 * o.facing; }
  lunge -= flash * 4 * sc * o.facing; sx *= 1 + flash * .07; sy *= 1 - flash * .06;
  if (dead > 0) { rot = o.facing * dead * 1.5; ctx.translate(0, dead * 4 * sc); sy *= 1 - dead * .15; }
  ctx.translate(lunge, 0); ctx.rotate(rot); ctx.scale(o.facing, 1); ctx.scale(sx, sy);
  put(ctx, b, px, flash); impact(ctx, flash, px, -14 * px); ctx.restore(); return true;
}
/** Mob-/Pet-Kachel für Icons (Kartenmarker, Listen). */
export function drawSpriteTile(c: Ctx, kind: string, color: string, size: number, strong = 0): boolean {
  const b = mobBaked(kind, color, .26 + strong); if (!b) return false;
  c.save(); c.imageSmoothingEnabled = false; const s = size * .84 / BS; c.translate(size / 2, size * .94); c.drawImage(b.img, -BS / 2 * s, -(BS - PAD) * s, BS * s, BS * s); c.restore(); return true;
}

const PET_KIND: Record<string, string> = { rat: 'rat', fox: 'wolf', owl: 'bird', cat: 'cat', wolf: 'wolf', boar: 'boar', wisp: 'wisp', golem: 'golem', drake: 'drake', phoenix: 'phoenix', slime: 'slime', bot: 'bot' };
const petCache = cache<Baked>();
export function drawSpritePet(ctx: Ctx, scale: number, kind: string, color: string, t: number): boolean {
  const k = PET_KIND[kind] || kind; let b: Baked | null = null;
  if (k === 'cat') { const key = 'cat|' + color; b = petCache.get(key) ?? null; if (!b) { const c = cell(has('felid/cat_6') ? 'felid/cat_6' : ''); if (c) { b = bake([color && color !== '#fff' ? recolor(c, color, .3) : c]); petCache.set(key, b); } } }
  else b = mobBaked(k, color && color !== '#fff' ? color : '', color && color !== '#fff' ? .22 : 0);
  if (!b) return false;
  const px = 3.4 * scale, bob = Math.abs(Math.sin(t / 260)) * 1.6 * px, ph = Math.sin(t / 380) * .02;
  ctx.save(); softShadow(ctx, 12 * scale, 3.6 * scale, .4); ctx.translate(0, -bob); ctx.scale(1 + ph, 1 - ph); put(ctx, b, px, 0); ctx.restore(); return true;
}

const NPC_BODIES = T('body', ['jacket_2', 'coat_black', 'coat_red', 'leather_jacket', 'robe_blue', 'robe_green', 'robe_brown', 'leather_green', 'jacket_3', 'jacket_stud']);
const npcCache = cache<Baked>();
/** NPC als Doll aus Basisteilen; Farbton des NPC färbt die Kleidung leicht ein. */
export function drawSpriteNpc(ctx: Ctx, scale: number, id: string, color: string, robot: boolean, t: number): { w: number; h: number } | null {
  if (!spritesReady()) return null;
  const key = `${id}|${color}|${robot}`; let b = npcCache.get(key);
  if (!b) {
    const h = hash(id + color);
    if (robot) b = mobBaked('bot', color, .3) ?? undefined;
    else {
      const female = h % 2 === 0, base = cell(`base/human_${female ? 'female' : 'male'}`); if (!base) return null;
      const hairs = female ? HAIR_F : HAIR_M, layers: HTMLCanvasElement[] = [base];
      const add = (n: string, tint?: [string, number]) => { let c = pick(n) ? cell(n) : null; if (c) { if (tint) c = recolor(c, tint[0], tint[1]); layers.push(c); } };
      add('legs/pants_' + ['brown', 'blue', 'black', 'darkgreen'][h % 4]); add('boots/short_brown'); add(NPC_BODIES[(h >> 3) % NPC_BODIES.length], [color || '#7a8cff', .32]);
      add(hairs[(h >> 5) % hairs.length]);
      b = bake(layers);
    }
    if (!b) return null; if (npcCache.size > 120) npcCache.clear(); npcCache.set(key, b);
  }
  const px = 2.9 * scale, br = Math.sin(t / 600) * .02;
  ctx.save(); ctx.scale(1 - br * .5, 1 + br); put(ctx, b, px, 0); ctx.restore();
  return { w: BS * px * .55, h: 33 * px };
}
export { TAU };
