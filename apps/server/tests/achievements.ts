import assert from 'node:assert/strict';
import { validateData } from '@nam/game-data';
import { newChar } from '../src/chars';
import { H } from '../src/handlers';
import '../src/achievements';
import type { Player } from '../src/state';

assert.deepEqual(validateData(), []);
const c = newChar('acc', 'Achiever', 'dark_mage', { gender: 'm', face: 0, body: 1, hair: 0, hairColor: '#fff', tattoo: 0, skin: '#e8c0a0' });
const p = { c, dirty: false, ws: { send() {} }, online: false } as unknown as Player;
assert.equal(await H.achClaim(p, { id: 'kill_1' }), 'Noch nicht erreicht');
c.kills['rat'] = 150; const g = c.gold;
const r: any = await H.achClaim(p, { id: 'kill_100' }); assert.equal(c.gold, g + 300); assert.equal(c.title, 'Jäger'); assert.ok(r.list.find((x: any) => x.id === 'kill_100').claimed);
assert.equal(await H.achClaim(p, { id: 'kill_100' }), 'Bereits abgeholt');
assert.equal(await H.achTitle(p, { title: 'Veteran' }), 'Titel nicht freigeschaltet');
await H.achTitle(p, { title: '' }); assert.equal(c.title, '');
console.log('achievements ok');
