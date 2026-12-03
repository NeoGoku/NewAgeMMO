import crypto from 'node:crypto';
import { startGameServer } from '../src/http-server';
import { AccountError, newCodes, normalizeCode } from '../src/accounts';
import { makeStore } from './store-fixture';

// Browser-Fixture: unsignierte JWTs und eine Konten-Attrappe (Speicher) hinter derselben HTTP-Schnittstelle wie in Produktion.
const users = new Map<string, { id: string; password: string; codes: Set<string> }>();
const idOf = (name: string) => { const h = crypto.createHash('sha1').update(name).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; };
const session = (name: string) => {
  const payload = Buffer.from(JSON.stringify({ sub: idOf(name), email: name, session_id: idOf(name), exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  return { access_token: 'eyJhbGciOiJIUzI1NiJ9.' + payload + '.fixture', refresh_token: 'refresh-' + name, expires_in: 3600, token_type: 'bearer' };
};
const accounts = {
  async register(_ip: string, b: any) {
    const key = String(b.username).toLowerCase(); if (users.has(key)) throw new AccountError('Dieser Benutzername ist bereits vergeben.', 409);
    if (String(b.password).length < 6) throw new AccountError('Das Passwort braucht mindestens 6 Zeichen.');
    const codes = newCodes(); users.set(key, { id: idOf(key), password: b.password, codes: new Set(codes.map(normalizeCode)) });
    return { session: session(key), codes };
  },
  async login(_ip: string, b: any) {
    const key = String(b.username).toLowerCase(); const u = users.get(key);
    if (!u || u.password !== b.password) throw new AccountError('Benutzername oder Passwort ist falsch.', 401);
    return { session: session(key) };
  },
  async recover(_ip: string, b: any) {
    const key = String(b.username).toLowerCase(); const u = users.get(key); const code = normalizeCode(String(b.code));
    if (!u || !u.codes.delete(code)) throw new AccountError('Benutzername oder Wiederherstellungscode ist ungültig.', 401);
    u.password = b.password; const codes = newCodes(); u.codes = new Set(codes.map(normalizeCode));
    return { session: session(key), codes };
  },
  async renewCodes() { return { codes: newCodes() }; },
  async countCodes() { return 0; },
} as any;

await startGameServer(makeStore(), {
  accounts, recoveryCodes: async () => 0,
  verifySession: async token => {
    try {
      const c = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
      if (!c.sub || c.exp * 1000 < Date.now()) return;
      return { id: c.sub, name: c.email, created: 0 };
    } catch { return; }
  },
});
