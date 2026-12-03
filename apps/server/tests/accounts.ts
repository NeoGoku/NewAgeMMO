import assert from 'node:assert/strict';
import { AuthUnavailableError, createSessionVerifier } from '../src/supabase-auth';
import { createCore, type SockLike } from '../src/core';
import { MemoryStore } from '../src/store';
import { G, type Account } from '../src/state';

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
  return active ? { username: 'Tester', legacyEmail: 'account@example.com' } : null;
}, async (endpoint, request) => {
  authRequests++;
  assert.equal(String(endpoint), 'https://auth.example/auth/v1/user');
  assert.equal(new Headers(request?.headers).get('authorization'), 'Bearer ' + token(claims));
  return Response.json({ id: userId, email: 'account@example.com', email_confirmed_at: '2026-01-01', created_at: '2026-01-01' }, { status });
});
assert.equal(await verifier(token({ ...claims, exp: 1 })), undefined);
assert.equal(authRequests, 0);
const verified = await verifier(token(claims));
assert.equal(verified?.id, userId);
assert.equal(verified?.name, 'Tester'); assert.equal(verified?.email, 'account@example.com');
active = false;
assert.equal(await verifier(token(claims)), undefined);
active = true;
status = 401;
assert.equal(await verifier(token(claims)), undefined);
// Regression: a Supabase outage must read as 'unknown', never as 'revoked' (it used to disconnect every player).
for (const outage of [503, 429]) { status = outage; await assert.rejects(verifier(token(claims)), AuthUnavailableError); }
status = 200;
console.log('✓ Supabase-Sitzungsprüfung: gültig, abgelaufen, widerrufen und abgelehnt');

const accounts = new Map<string, Account>();
for (const name of ['eins', 'zwei']) accounts.set(name, { id: name, name, created: Date.now() });
const store = new MemoryStore();
const core = await createCore(store, { verifySession: async (token: string) => accounts.get(token) });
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
  assert.equal((await otherDevice('enter', { id: created.id })).t, 'ok'); // Gerätewechsel: die bestehende Sitzung wird ersetzt
  assert.equal((await otherDevice('enter', { id: created.id })).t, 'ok');

  const peer = await second('createChar', { name: 'Figur Zwei', cls: 'tank', look: G.chars.get(created.id)!.look });
  assert.equal((await second('enter', { id: peer.id })).t, 'ok');
  assert.equal((await otherDevice('tradeRequest', { name: 'Figur Zwei' })).t, 'ok');
  assert.equal((await second('tradeAccept', { from: created.id })).t, 'ok');
  const firstGold = G.chars.get(created.id)!.gold;
  const secondGold = G.chars.get(peer.id)!.gold;
  assert.equal((await otherDevice('tradeOffer', { gold: 7 })).t, 'ok');
  assert.equal((await otherDevice('tradeConfirm')).t, 'ok');

  const putCharacters = store.putCharacters;
  store.putCharacters = async () => { throw new Error('test trade write failure'); };
  try {
    assert.equal((await second('tradeConfirm')).t, 'err');
    assert.equal(G.chars.get(created.id)!.gold, firstGold);
    assert.equal(G.chars.get(peer.id)!.gold, secondGold);
  } finally { store.putCharacters = putCharacters; }

  assert.equal((await otherDevice('tradeConfirm')).t, 'ok');
  assert.equal((await second('tradeConfirm')).t, 'ok');
  assert.equal((await store.get('chars', created.id)).gold, firstGold - 7);
  assert.equal((await store.get('chars', peer.id)).gold, secondGold + 7);
  console.log('✓ Handel: fehlgeschlagene Speicherung und atomarer Wiederholungsversuch');

  assert.equal((await otherDevice('duel', { name: 'Figur Zwei' })).t, 'ok');
  assert.equal((await second('duelAccept', { from: created.id })).t, 'ok');
  assert.equal(G.players.get(created.id)!.duel?.opp, peer.id);
  assert.equal(G.players.get(peer.id)!.duel?.opp, created.id);
  assert.equal((await second('logout')).t, 'ok');
  assert.equal(G.players.get(created.id)!.duel, null);
  console.log('✓ Duell: Annahme und Auflösung beim Abmelden');
} finally {
  await core.shutdown();
}
