import assert from 'node:assert/strict';
import { createSessionVerifier } from '../src/supabase-auth';
import { createCore, type SockLike } from '../src/core';
import { MemoryStore } from '../src/store';
import type { Account } from '../src/state';

const userId = 'c27029fc-cc88-4ee3-b367-3004146aee25';
const sessionId = '1c42639e-41da-4a14-8ac9-36bc6685c983';
const claims = { sub: userId, session_id: sessionId, exp: Math.floor(Date.now() / 1000) + 60 };
const token = (data: typeof claims) => 'fixture.' + Buffer.from(JSON.stringify(data)).toString('base64url') + '.fixture';
let active = true;
let status = 200;
let authRequests = 0;
const verifier = createSessionVerifier('https://auth.example', 'test-publishable-key', async (user, session) => {
  assert.equal(user, userId);
  assert.equal(session, sessionId);
  return active;
}, async (endpoint, request) => {
  authRequests++;
  assert.equal(String(endpoint), 'https://auth.example/auth/v1/user');
  assert.equal(new Headers(request?.headers).get('authorization'), 'Bearer ' + token(claims));
  return Response.json({ id: userId, email: 'account@example.com', email_confirmed_at: '2026-01-01', created_at: '2026-01-01' }, { status });
});
assert.equal(await verifier(token({ ...claims, exp: 1 })), undefined);
assert.equal(authRequests, 0);
assert.equal((await verifier(token(claims)))?.id, userId);
active = false;
assert.equal(await verifier(token(claims)), undefined);
active = true;
status = 401;
assert.equal(await verifier(token(claims)), undefined);
console.log('✓ Supabase-Sitzungsprüfung: gültig, abgelaufen, widerrufen und abgelehnt');

const accounts = new Map<string, Account>();
for (const name of ['eins', 'zwei']) accounts.set(name, { id: name, name, created: Date.now(), hash: '', salt: '', tokens: [] });
const core = await createCore(new MemoryStore(), { verifySession: async (token: string) => accounts.get(token) });
function connect() {
  let receive: (data: string) => void;
  let reply: (data: any) => void;
  let rid = 0;
  const socket: SockLike = {
    readyState: 1, close() { this.readyState = 3; },
    on(event, fn) { if (event === 'message') receive = fn; },
    send(data) { const result = JSON.parse(data); if (result.rid) reply(result); },
  };
  core.onConnection(socket);
  return (t: string, args = {}) => new Promise<any>(resolve => {
    reply = resolve;
    receive(JSON.stringify({ t, rid: ++rid, ...args }));
  });
}
try {
  const first = connect();
  const second = connect();
  assert.equal((await first('enter', { id: 'legacy' })).t, 'err');
  assert.equal((await first('register', { user: 'legacy', pass: 'legacy-password' })).t, 'err');
  assert.equal((await first('resume', { token: 'eins' })).t, 'ok');
  assert.equal((await first('cloudImport', { entries: [] })).t, 'err');
  const created = await first('createChar', { name: 'Figur Eins', cls: 'dark_mage', look: { gender: 'm', face: 0, body: 0, hair: 0, tattoo: 0, skin: '#ffcbaf', hairColor: '#222222' } });
  assert.equal(created.t, 'ok');
  assert.equal((await second('resume', { token: 'zwei' })).chars.length, 0);
  assert.equal((await second('enter', { id: created.id })).t, 'err');
  const otherDevice = connect();
  assert.equal((await otherDevice('resume', { token: 'eins' })).chars[0].id, created.id);
  assert.equal((await first('enter', { id: created.id })).t, 'ok');
  assert.equal((await otherDevice('enter', { id: created.id })).t, 'err');
  assert.equal((await first('logout')).t, 'ok');
  assert.equal((await otherDevice('enter', { id: created.id })).t, 'ok');
} finally {
  await core.shutdown();
}
