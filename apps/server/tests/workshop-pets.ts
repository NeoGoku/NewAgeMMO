import assert from 'node:assert/strict';
import { BAL } from '@nam/shared';
import { ITEMS, RECIPES, trainingReward } from '@nam/game-data';
import { mkItem, newChar } from '../src/chars';
import { H } from '../src/handlers';
import '../src/pethouse';
import type { Player } from '../src/state';

const c = newChar('test', 'Mira', 'healer', { gender: 'f', face: 0, hair: 0, body: 0, tattoo: 0, skin: '#eeeeee', hairColor: '#222222' });
const p = { c, loc: 'lindenhain', dirty: false } as Player;
const recipe = Object.values(RECIPES)[0];
const time = Date.now();
const job = (id: string, start: number, end: number) => ({ id, recipe: recipe.id, qty: 1, start: time + start, end: time + end });
const current = job('laufend', -1000, 60_000);
const later = job('danach', 120_000, 180_000);
c.craftJobs = [current, job('abbruch', 60_000, 120_000), later];
const sword = Object.values(ITEMS).find(item => item.type === 'weapon')!.id;
c.inventory = Array.from({ length: BAL.invSize }, () => mkItem(sword));
await H.craftCancel(p, { id: 'abbruch' });
assert.equal(current.start, time - 1000);
assert.equal(later.start, current.end);
assert.equal(later.end - later.start, 60_000);
assert.deepEqual(c.mail[0].items.map(item => [item.id, item.qty]), recipe.in.map(item => [item.id, item.n]));

const letter = c.mail[0];
letter.items = [mkItem(sword), mkItem(sword)];
c.inventory.pop();
const before = structuredClone(c.inventory);
assert.equal(await H.mailClaim(p, { id: letter.id }), 'Inventar voll');
assert.deepEqual(c.inventory, before);
assert.equal(c.mail.length, 1);
c.inventory.pop();
await H.mailClaim(p, { id: letter.id });
assert.equal(c.mail.length, 0);
assert.equal(c.inventory.length, BAL.invSize);

for (const species of ['rat', 'fox']) {
  const egg = mkItem('egg_' + species);
  c.inventory.push(egg);
  await H.petHatch(p, { uid: egg.uid });
}
for (const parent of c.pets) { delete parent.hatchAt; parent.level = 10; }
const [a, b] = c.pets;
const parents = { a: a.uid, b: b.uid };
c.gold = 5000;
await H.petBreed(p, parents);
assert.equal(c.pets.length, 3);
assert.equal(c.gold, 3000);
assert.equal(a.energy, 0);
assert.equal(b.energy, 0);
assert.equal(await H.petBreed(p, parents), 'Beide Eltern brauchen volle Energie');
assert.equal(c.gold, 3000);
assert.ok(c.prof.husbandry);
await H.petTrain(p, { uid: a.uid, on: true });
const started = a.trainStart;
assert.equal(await H.petTrain(p, { uid: a.uid, on: true }), 'Training läuft bereits');
assert.equal(a.trainStart, started);
assert.equal(trainingReward(time + 60000, time, 1, 1, BAL.offlineCap), 0);
console.log('Werkstatt, Post und Begleiter geprüft.');
