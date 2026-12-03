// Regression: lizenzierte Glyphen, Lizenzdokumentation, UI-Schrift und der Arcane-Tactical-Stil sind vollständig und konsistent.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { GLYPHS } from '../src/render/glyphs';
import { MAP_STYLES } from '../src/geo/map-style';

const shapes = ['sword', 'dagger', 'axe', 'hammer', 'pick', 'sickle', 'staff', 'bow', 'book', 'scroll', 'helm', 'chest', 'legs', 'boots', 'gloves', 'ring', 'potion', 'food', 'meat', 'ore', 'herb', 'wood', 'hide', 'fiber', 'gem', 'essence', 'ingot', 'plank', 'leather', 'cloth', 'bomb', 'kit', 'stone', 'box', 'mount', 'egg',
  'sk_dmg', 'sk_aoe', 'sk_dot', 'sk_drain', 'sk_heal', 'sk_aoeheal', 'sk_hot', 'sk_shield', 'sk_buff', 'sk_debuff', 'sk_stun', 'sk_summon', 'sk_taunt', 'sk_multi', 'sk_execute'];
for (const s of shapes) assert.ok(GLYPHS[s] && /^[Mm]/.test(GLYPHS[s]) && GLYPHS[s].length > 100, 'Glyph fehlt/ungültig: ' + s);
const licenses = readFileSync(new URL('../../../docs/ASSET_LICENSES.md', import.meta.url), 'utf8');
for (const needle of ['Dungeon Crawl Stone Soup', 'CC0', 'game-icons.net', 'CC BY 3.0', 'Lorc', 'Delapouite', 'Rajdhani', 'OFL']) assert.ok(licenses.includes(needle), 'Lizenzvermerk fehlt: ' + needle);
for (const f of ['rajdhani-SemiBold.woff2', 'rajdhani-Bold.woff2']) assert.ok(existsSync(new URL('../public/fonts/' + f, import.meta.url)), f);
assert.ok(MAP_STYLES.some(s => s.id === 'arcane-tactical'), 'Arcane-Tactical registriert');
for (const f of ['arcane-tactical.webp', 'arcane-tactical-world.webp']) assert.ok(existsSync(new URL('../public/map-previews/' + f, import.meta.url)), f);
import { SPRITE_INDEX } from '../src/render/sprite-index';
assert.ok(existsSync(new URL('../public/sprites/dcss-atlas.png', import.meta.url)), 'Sprite-Atlas');
const need = ['base/human_male', 'base/human_female', 'm/dragon', 'm/rat', 'hand_right/long_sword', 'hand_right/quarterstaff', 'body/plate', 'head/helm_plume', 'hair/fem_black', 'hand_left/shield_holy', 'felid/cat_6'];
for (const n of need) assert.ok(n in SPRITE_INDEX, 'Sprite fehlt: ' + n);
assert.ok(Object.keys(SPRITE_INDEX).length > 700, 'Atlas vollständig');
console.log('✓ Assets: ' + shapes.length + ' lizenzierte Glyphen, Lizenzvermerke, UI-Schrift, Arcane-Tactical-Vorschau');
