import assert from 'node:assert/strict';
import { TUTORIAL_STEPS, advance, stepOf } from '../src/tutorial.ts';
const char = (o: any = {}) => ({ cls: 'archer', questsDone: [] as string[], quests: {} as any, equipment: {} as any, pets: [] as any[], ...o });
const ctx = (o: any = {}) => ({ walking: false, inScene: false, panel: null, more: false, mode: 'virtual', char: char(), ...o });
const idx = (id: string) => TUTORIAL_STEPS.findIndex(s => s.id === id);
assert.equal(stepOf({}), -1, 'Ältere Figur ohne Einführung'); assert.equal(stepOf({ tut: { step: 3, done: true } }), -1);
assert.equal(stepOf({ tut: { step: 3 } }), 3); assert.equal(stepOf({ tut: { step: 99 } }), TUTORIAL_STEPS.length - 1);
assert.equal(advance(0, ctx()), 0, 'Willkommen wartet auf Weiter');
assert.equal(advance(idx('move'), ctx({ walking: true })), idx('move') + 1);
assert.equal(advance(idx('mentor'), ctx()), idx('mentor')); assert.equal(advance(idx('mentor'), ctx({ char: char({ quests: { t1: {} } }) })), idx('fight'));
for (const [id, q] of [['fight', 't1'], ['gather', 't2'], ['craft', 't3'], ['skills', 't4']] as const) {
  assert.equal(advance(idx(id), ctx()), idx(id), id); assert.equal(advance(idx(id), ctx({ char: char({ questsDone: [q] }) })), idx(id) + 1, id + ' fertig');
}
assert.equal(advance(idx('equip'), ctx({ char: char({ equipment: { chest: {} } }) })), idx('pet'));
assert.equal(advance(idx('pet'), ctx({ char: char({ pets: [{}] }) })), idx('skills'));
assert.equal(advance(idx('finish'), ctx()), idx('finish'));
for (const cls of ['dark_mage', 'light_mage', 'archer', 'shield_sword', 'dual_sword', 'healer', 'summoner', 'tank']) assert.ok(TUTORIAL_STEPS[0].body(ctx({ char: char({ cls }) })).length > 80, cls);
assert.ok(TUTORIAL_STEPS[idx('move')].body(ctx({ mode: 'gps' })) !== TUTORIAL_STEPS[idx('move')].body(ctx()), 'GPS und virtuell erklärt');
console.log('✓ Einführung (Client): Schritte, Erkennung, Klassenhinweise, Persistenzformat');
