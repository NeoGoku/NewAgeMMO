// Balance-Leitplanken Stufe 1–100: Kampfdauer, Überlebenszeit, Stufenaufstieg (Standardausrüstung, eine Fertigkeit).
import assert from 'node:assert/strict';
import { MOBS, ITEMS } from '@nam/game-data';
import { CLASS_IDS, derive, gearOf, scaleMobStats, expToNext, mitig } from '@nam/shared';
import { newChar } from '../src/chars';
const look = { gender: 'f', face: 0, hair: 0, body: 0, tattoo: 0, skin: '#eeeeee', hairColor: '#222222' } as const;
const normals = Object.values(MOBS).filter(m => m.role === 'normal');
let prevHp = 0, n = 0;
for (const L of [1, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]) {
  const base = [...normals].sort((a, b) => Math.abs(a.lvl - L) - Math.abs(b.lvl - L))[0]; const m = scaleMobStats(base, L);
  assert.ok(m.hp > prevHp, 'Gegnerleben steigt mit der Stufe'); prevHp = m.hp;
  for (const cls of CLASS_IDS) {
    const c = newChar('b', 'B', cls, look); c.level = L; const t = Math.min(9, Math.floor(L / 10)); const prim = ['archer', 'dual_sword', 'tank', 'shield_sword'].includes(cls) ? 'str' : 'int';
    (c.attrs as any)[prim] += L - 1;
    c.equipment = { weapon: { uid: 'w', id: `w_${cls}_${t}`, rar: 1, qty: 1 }, chest: { uid: 'c', id: `a_chest_plate_${t}`, rar: 1, qty: 1 }, head: { uid: 'h', id: `a_head_plate_${t}`, rar: 1, qty: 1 }, legs: { uid: 'l', id: `a_legs_plate_${t}`, rar: 1, qty: 1 } } as any;
    const d = derive(cls, L, c.attrs, gearOf(c.equipment, id => ITEMS[id]), 0, {});
    const dps = Math.max(d.atk, d.matk) * 1.7 / 1.5 * (1 - mitig(m.def, L)), ttk = m.hp / dps, surv = d.maxHp / (m.atk * (1 - mitig(d.def, L)) / 2);
    assert.ok(ttk >= .3 && ttk <= 14, `${cls} Lv${L}: Kampfdauer ${ttk.toFixed(1)} s`); assert.ok(surv >= 10 && surv <= 200, `${cls} Lv${L}: Überleben ${surv.toFixed(0)} s`); n++;
  }
  const kills = expToNext(L) / m.exp; assert.ok(kills >= 8 && kills <= 60, `Lv${L}: ${kills.toFixed(0)} Kills bis Aufstieg`);
}
console.log(`Balance OK (${n} Klassenstufen)`);
