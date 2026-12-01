// Angekündigte Bossangriffe: Warnung, verzögerter Treffer, Unterbrechung durch Betäubung, Ausweichen.
import assert from 'node:assert/strict';
import { MOBS } from '@nam/game-data';
import { newChar, recalc } from '../src/chars';
import { G } from '../src/state';
import type { LocState, Player } from '../src/state';
import { mobTick, spawnMob, WINDUP_MS, HEAVY_REACH } from '../src/game';
import { LOCS } from '@nam/game-data';

const look = { gender: 'f', face: 0, hair: 0, body: 0, tattoo: 0, skin: '#eeeeee', hairColor: '#222222' } as const;
const boss = Object.values(MOBS).find(m => m.role === 'boss')!;
const loc = Object.values(LOCS).find(l => !l.safe)!;
function scene() {
  const l: LocState = { id: loc.id, def: loc, players: new Set(), mobs: [], nodes: [], weather: 'clear', weatherUntil: 0, evts: [], bossText: [] };
  const c = newChar('t', 'Probe', 'tank', look); c.level = 20;
  const p = { id: c.id, c, loc: loc.id, x: 50, y: 70, fx: [], online: true, dead: false, dirty: false, evq: [], stunnedUntil: 0 } as unknown as Player;
  G.locs.set(loc.id, l); recalc(p); c.hp = p.st.maxHp; G.players.set(p.id, p); l.players.add(p);
  const m = spawnMob(l, boss.id, false, { x: 54, y: 70 }); l.mobs.push(m);
  m.skills = [{ k: 'heavy', every: 1, pow: 3 } as any]; m.threat[p.id] = 1; m.target = p.id; m.atkAt = 0;
  return { l, p, m };
}
const texts = (l: LocState) => l.evts.filter((e: any) => e.k === 'text').map((e: any) => e.v);
let ok = 0; const pass = (s: string) => { ok++; console.log('✓', s); };

{ // Warnung, dann verzögerter Treffer
  const { l, p, m } = scene(); const hp = p.c.hp; const t0 = 1_000_000;
  mobTick(m, l, t0, .1);
  assert.ok(m.windup, 'Wind-up gestartet'); assert.equal(p.c.hp, hp); assert.ok(texts(l).some(v => /gleich/.test(String(v))));
  mobTick(m, l, t0 + WINDUP_MS - 200, .1); assert.equal(p.c.hp, hp); assert.ok(m.windup);
  mobTick(m, l, t0 + WINDUP_MS + 50, .1); assert.equal(m.windup, undefined); assert.ok(p.c.hp < hp, 'Treffer nach der Ankündigung');
  pass('Wuchtschlag wird angekündigt und trifft erst nach der Wind-up-Zeit');
}
{ // Betäubung unterbricht
  const { l, p, m } = scene(); const hp = p.c.hp; const t0 = 2_000_000;
  mobTick(m, l, t0, .1); assert.ok(m.windup);
  m.fx.push({ k: 'stun', until: t0 + 5000, v: 1 } as any);
  mobTick(m, l, t0 + 500, .1); assert.equal(m.windup, undefined); assert.ok(texts(l).includes('Angriff unterbrochen!'));
  mobTick(m, l, t0 + WINDUP_MS + 100, .1); assert.equal(p.c.hp, hp);
  pass('Betäubung unterbricht die Ankündigung ohne Schaden');
}
{ // Ausweichen durch Wegbewegen
  const { l, p, m } = scene(); const hp = p.c.hp; const t0 = 3_000_000;
  mobTick(m, l, t0, .1); assert.ok(m.windup);
  p.x = m.x + HEAVY_REACH + 20;
  mobTick(m, l, t0 + WINDUP_MS + 50, .1); assert.equal(p.c.hp, hp); assert.ok(texts(l).includes('Ausgewichen!'));
  pass('Wegbewegen weicht dem Wuchtschlag aus');
}
{ // Normale Gegner bleiben unangekündigt
  const { l, p, m } = scene(); const normal = Object.values(MOBS).find(x => x.role === 'normal')!; m.def = normal;
  mobTick(m, l, 4_000_000, .1); assert.equal(m.windup, undefined); pass('Normale Gegner greifen ohne Ankündigung an');
}
console.log(`Bossankündigung OK (${ok})`); process.exit(0);
