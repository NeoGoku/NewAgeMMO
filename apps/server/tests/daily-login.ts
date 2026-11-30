import assert from 'node:assert/strict';
import { newChar, dailyLogin } from '../src/chars';
import type { Player } from '../src/state';

const c = newChar('acc', 'Tester', 'dark_mage', { gender: 'm', face: 0, body: 1, hair: 0, hairColor: '#fff', tattoo: 0, skin: '#e8c0a0' });
const p = { c, dirty: false } as unknown as Player;
const first = dailyLogin(p); assert.ok(first && first.includes('Serie 1/7')); assert.equal(c.mail.length, 1); assert.ok(c.mail[0].gold > 0);
assert.equal(dailyLogin(p), null, 'nur einmal pro Tag'); assert.equal(c.mail.length, 1);
c.lastLoginDay = Math.floor(Date.now() / 864e5) - 1; assert.ok(dailyLogin(p)!.includes('Serie 2/7'));
c.lastLoginDay = Math.floor(Date.now() / 864e5) - 3; assert.ok(dailyLogin(p)!.includes('Serie 1/7'), 'Serie bricht bei Lücke');
console.log('daily-login ok');
