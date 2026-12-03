import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { WebSocket } from 'ws';

const authUrl = process.env.TEST_SUPABASE_URL;
const key = process.env.TEST_SUPABASE_KEY;
const gameUrl = process.env.TEST_GAME_URL;
assert(authUrl && key && gameUrl, 'Test-Supabase und einen Test-Spielserver mit Konten-API angeben.');

const suffix = randomUUID().replaceAll('-', '').slice(0, 9);
const password = randomUUID().slice(0, 12);
const game = (route: string, body: unknown, token?: string) => fetch(new URL('/api/account/' + route, gameUrl!.replace(/^ws/, 'http')), {
  method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
  body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
}).then(async response => ({ status: response.status, ...await response.json() }));
const original = { username: 'live_' + suffix, password };
const different = { username: 'other_' + suffix, password };
const registered = await game('register', original);
assert.equal(registered.status, 200); assert.equal(registered.codes.length, 6);
const firstSession = registered.session;
const otherSession = (await game('register', different)).session;
const secondSession = (await game('login', original)).session;
assert.notEqual(secondSession.access_token, firstSession.access_token);
assert.equal((await game('register', original)).status, 409);
assert.equal((await game('login', { ...original, password: 'falsch-falsch' })).status, 401);

async function account(path: string, body?: unknown, token?: string) {
  const response = await fetch(new URL('/auth/v1/' + path, authUrl), {
    method: 'POST',
    headers: { apikey: key!, 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  assert(response.ok, 'Supabase ' + path + ' meldet HTTP ' + response.status);
  return response.status === 204 ? undefined : response.json();
}
const sockets: WebSocket[] = [];
async function connect() {
  const ws = new WebSocket(gameUrl!, { handshakeTimeout: 5000 });
  sockets.push(ws);
  await new Promise<void>((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
  });
  let seq = 0;
  return (t: string, args = {}) => new Promise<any>((resolve, reject) => {
    const rid = ++seq;
    const listener = (raw: WebSocket.RawData) => {
      const result = JSON.parse(String(raw));
      if (result.rid !== rid) return;
      clearTimeout(timeout);
      ws.off('message', listener);
      resolve(result);
    };
    const timeout = setTimeout(() => {
      ws.off('message', listener);
      reject(new Error('WebSocket-Zeitüberschreitung für ' + t));
    }, 5000);
    ws.on('message', listener);
    ws.send(JSON.stringify({ t, rid, ...args }));
  });
}
try {
  const first = await connect();
  const second = await connect();
  const other = await connect();
  assert.equal((await first('enter', { id: 'legacy' })).t, 'err');
  assert.equal((await first('resume', { token: firstSession.access_token })).t, 'ok');
  assert.equal((await first('cloudImport', { entries: [] })).t, 'err');

  const created = await first('createChar', {
    name: 'Figur ' + suffix, cls: 'dark_mage', slot: 0,
    look: { gender: 'm', face: 0, body: 0, hair: 0, tattoo: 0, skin: '#ffcbaf', hairColor: '#222222' },
  });
  assert.equal(created.t, 'ok');
  const id = created.id;
  assert.equal((await other('resume', { token: otherSession.access_token })).chars.length, 0);
  assert.equal((await other('enter', { id })).t, 'err');
  assert.equal((await other('deleteChar', { id, confirm: 'Figur ' + suffix })).t, 'err');
  assert.equal((await second('resume', { token: secondSession.access_token })).chars[0].id, id);

  const started = await first('enter', { id });
  assert.equal(started.t, 'ok');
  assert.equal((await second('enter', { id })).t, 'err');
  const autoPotion = !started.char.settings.autoPotion;
  assert.equal((await first('settings', { autoPotion })).t, 'ok');
  assert.equal((await first('logout')).t, 'ok');
  const resumed = await second('enter', { id });
  assert.equal(resumed.t, 'ok');
  assert.equal(resumed.char.settings.autoPotion, autoPotion);

  const refreshed = await account('token?grant_type=refresh_token', { refresh_token: secondSession.refresh_token });
  assert.equal((await second('refreshSession', { token: refreshed.access_token })).t, 'ok');
  await account('logout?scope=local', undefined, firstSession.access_token);
  const revoked = await connect();
  assert.equal((await revoked('resume', { token: firstSession.access_token })).t, 'err');
  assert.equal((await second('logout')).t, 'ok');
  console.log('OK: Benutzername-Registrierung, Anmeldung, Kontotrennung, Gerätewechsel, Spielstand, Sitzungserneuerung und Widerruf');
} finally {
  for (const ws of sockets) ws.close();
}
