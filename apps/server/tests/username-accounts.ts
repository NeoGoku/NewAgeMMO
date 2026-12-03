// Benutzername/Passwort-Konten gegen echtes PostgreSQL mit Auth-Schema-Attrappe (users/identities/sessions) und GoTrue-Attrappe.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { createAccountService, AccountError, hashCode, PASSWORD_MIN } from '../src/accounts';
import { createSessionVerifier } from '../src/supabase-auth';
import { PgStore } from '../src/store-node';

const base = process.env.DATABASE_URL;
if (!base) { console.log('– übersprungen: DATABASE_URL fehlt'); process.exit(0); }
const pg = createRequire(import.meta.url)('pg');
const admin = new pg.Client({ connectionString: base }); await admin.connect();
const dbName = 'nam_acc_' + crypto.randomBytes(4).toString('hex');
await admin.query(`create database ${dbName}`);
for (const role of ['anon', 'authenticated']) await admin.query(`do $$ begin create role ${role}; exception when duplicate_object then null; end $$`);
const url = new URL(base); url.pathname = '/' + dbName;
const setup = new pg.Client({ connectionString: url.toString() }); await setup.connect();
await setup.query(`
  create schema auth; create extension if not exists pgcrypto;
  create table auth.users (id uuid primary key, instance_id uuid, aud text, role text, email text unique, encrypted_password text,
    email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz default now(), updated_at timestamptz,
    confirmation_token text not null default '', recovery_token text not null default '', email_change_token_new text not null default '', email_change text not null default '');
  create table auth.identities (id uuid primary key, user_id uuid references auth.users on delete cascade, provider_id text not null, identity_data jsonb, provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
  create table auth.sessions (id uuid primary key, user_id uuid references auth.users on delete cascade, not_after timestamptz);
  insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at) values
    ('11111111-1111-4111-8111-111111111111', 'Max.Mustermann@Example.com', crypt('altes-passwort-1', gen_salt('bf')), now(), now() - interval '3 days'),
    ('22222222-2222-4222-8222-222222222222', 'max.mustermann@other.example', crypt('zweites', gen_salt('bf')), now(), now() - interval '2 days'),
    ('33333333-3333-4333-8333-333333333333', 'unbestaetigt@example.com', crypt('x', gen_salt('bf')), null, now());
`);
await setup.end();

process.env.DATABASE_URL = url.toString();
const store = new PgStore(url.toString(), true);
await store.init();

// GoTrue-Attrappe: Passwortprüfung mit den von PostgreSQL erzeugten bcrypt-Hashes, Sitzungen in auth.sessions.
let outage = false;
const gotrue: typeof fetch = async (input, init) => {
  if (outage) return new Response('{}', { status: 503 });
  const { email, password } = JSON.parse(String(init?.body));
  const r = await store.pool.query('select id from auth.users where email = $1 and email_confirmed_at is not null and encrypted_password = crypt($2, encrypted_password)', [email, password]);
  if (!r.rowCount) return Response.json({ error_code: 'invalid_credentials' }, { status: 400 });
  const sessionId = crypto.randomUUID();
  await store.pool.query('insert into auth.sessions (id, user_id) values ($1, $2)', [sessionId, r.rows[0].id]);
  const payload = Buffer.from(JSON.stringify({ sub: r.rows[0].id, session_id: sessionId, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  return Response.json({ access_token: 'x.' + payload + '.y', refresh_token: 'r' + sessionId, user: { id: r.rows[0].id } });
};
const accounts = createAccountService(store, 'https://auth.example', 'key', gotrue);
const verify = createSessionVerifier('https://auth.example', 'key', (u, s) => store.sessionAccount(u, s), async (_url, init) => {
  const token = String((init?.headers as any).authorization).slice(7);
  const sub = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).sub;
  return Response.json({ id: sub, email: 'x@y', created_at: new Date().toISOString() });
});
const rejects = async (promise: Promise<unknown>, status: number, message?: RegExp) => {
  const error: any = await promise.then(() => undefined, e => e);
  assert(error instanceof AccountError, 'AccountError erwartet: ' + error); assert.equal(error.status, status, error.message);
  if (message) assert.match(error.message, message);
};
const idOf = (session: any) => JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url').toString()).sub as string;
let step = 0; const pass = (m: string) => console.log('✓', m, ++step);

// Übernahme bestehender Konten
assert.equal((await store.findByKey('max.mustermann'))?.userId, '11111111-1111-4111-8111-111111111111');
assert.equal((await store.findByKey('max.mustermann2'))?.userId, '22222222-2222-4222-8222-222222222222');
assert.equal(await store.findByLegacyEmail('unbestaetigt@example.com'), null);
pass('Bestehende Konten erhalten eindeutige Benutzernamen, ohne Änderung der Konto-ID');
const legacy = await accounts.login('1.1.1.1', { username: 'Max.Mustermann', password: 'altes-passwort-1' });
assert.equal(idOf(legacy.session), '11111111-1111-4111-8111-111111111111');
assert.equal((await accounts.login('1.1.1.2', { username: 'max.mustermann@example.com', password: 'altes-passwort-1' })).session.access_token.length > 10, true);
const legacyAccount = await verify(legacy.session.access_token);
assert.equal(legacyAccount?.name, 'Max.Mustermann'); assert.equal(legacyAccount?.email, 'max.mustermann@example.com');
pass('Bestehendes Passwort funktioniert mit Benutzername oder früherer E-Mail; Verifizierer liefert Benutzername und Admin-Alias');
await rejects(accounts.login('1.1.1.3', { username: 'unbestaetigt@example.com', password: 'x' }), 401);

// Registrierung
await rejects(accounts.register('2.0.0.1', { username: 'ab', password: 'geheim' }), 400, /Benutzername/);
await rejects(accounts.register('2.0.0.1', { username: 'a@b.de', password: 'geheim' }), 400, /Benutzername/);
await rejects(accounts.register('2.0.0.1', { username: 'Neuer_Held', password: '12345' }), 400, new RegExp(String(PASSWORD_MIN)));
const reg = await accounts.register('2.0.0.1', { username: 'Neuer_Held', password: '123456' });
assert.equal(reg.codes.length, 6); assert.match(reg.codes[0], /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);
const userId = idOf(reg.session);
const me = await verify(reg.session.access_token);
assert.deepEqual([me?.id, me?.name, me?.email], [userId, 'Neuer_Held', undefined]);
pass('Registrierung nur mit Benutzername und 6-stelligem Passwort, ohne E-Mail bestätigt anmeldbar');
await rejects(accounts.register('2.0.0.2', { username: 'neuer_held', password: 'anderes' }), 409);
pass('Benutzernamen sind unabhängig von der Groß-/Kleinschreibung eindeutig');
assert.equal((await accounts.login('3.0.0.1', { username: 'NEUER_HELD', password: '123456' })).session.refresh_token.length > 1, true);
await rejects(accounts.login('3.0.0.2', { username: 'neuer_held', password: 'falsch!' }), 401);
await rejects(accounts.login('3.0.0.3', { username: 'gibtsnicht', password: '123456' }), 401);
pass('Anmeldung: richtig, falsches Passwort, unbekannter Benutzer (gleiche Antwort)');

// Kontotrennung: ein unmapped Auth-Konto (z. B. direkte GoTrue-Anmeldung) wird abgewiesen
const stranger = crypto.randomUUID(); const sid = crypto.randomUUID();
await store.pool.query("insert into auth.users (id, email, email_confirmed_at) values ($1, 'fremd@example.com', now())", [stranger]);
await store.pool.query('insert into auth.sessions (id, user_id) values ($1, $2)', [sid, stranger]);
const strangerToken = 'x.' + Buffer.from(JSON.stringify({ sub: stranger, session_id: sid, exp: Math.floor(Date.now() / 1000) + 600 })).toString('base64url') + '.y';
assert.equal(await verify(strangerToken), undefined);
pass('Nicht über den Spielserver registrierte Auth-Konten erhalten keinen Spielzugang');

// Wiederherstellung
await rejects(accounts.recover('4.0.0.1', { username: 'neuer_held', code: 'AAAA-BBBB-CCCC-DDDD', password: 'neu123' }), 401);
await rejects(accounts.recover('4.0.0.1', { username: 'neuer_held', code: reg.codes[0], password: '123' }), 400);
const rec = await accounts.recover('4.0.0.2', { username: 'Neuer_Held', code: reg.codes[0].toLowerCase().replaceAll('-', ' '), password: 'neu123' });
assert.equal(rec.codes.length, 6); assert(!rec.codes.includes(reg.codes[0]));
await rejects(accounts.login('5.0.0.1', { username: 'neuer_held', password: '123456' }), 401);
assert.equal(idOf((await accounts.login('5.0.0.2', { username: 'neuer_held', password: 'neu123' })).session), userId);
assert.equal((await store.pool.query('select count(*)::int as n from auth.sessions where user_id = $1 and id <> $2', [userId, JSON.parse(Buffer.from(rec.session.access_token.split('.')[1], 'base64url').toString()).session_id])).rows[0].n, 1, 'nur die Sitzung der neuen Anmeldung (und die eben erstellte) bleiben');
assert.equal(await verify(reg.session.access_token), undefined, 'alte Sitzung widerrufen');
await rejects(accounts.recover('4.0.0.3', { username: 'neuer_held', code: reg.codes[0], password: 'nochmal' }), 401);
await rejects(accounts.recover('4.0.0.3', { username: 'neuer_held', code: reg.codes[1], password: 'nochmal' }), 401); // alle alten Codes sind ersetzt
pass('Wiederherstellung per Code: Passwort ersetzt, Sitzungen widerrufen, Codes einmalig und erneuert');
assert.equal(await accounts.countCodes(userId), 6);
await rejects(accounts.renewCodes('6.0.0.1', userId, { password: 'falsch' }), 401);
const renewed = await accounts.renewCodes('6.0.0.1', userId, { password: 'neu123' });
assert.equal(await accounts.countCodes(userId), 6); assert(!renewed.codes.some(c => rec.codes.includes(c)));
assert.equal((await store.pool.query('select 1 from nam_game.recovery_codes where code_hash = $1', [hashCode(rec.codes[0])])).rowCount, 0);
pass('Neue Codes nur mit Passwort; frühere Codes verfallen');
const stored = (await store.pool.query('select encrypted_password from auth.users where id = $1', [userId])).rows[0].encrypted_password;
assert.match(stored, /^\$2[aby]\$10\$/); assert(!stored.includes('neu123'));
pass('Passwörter liegen ausschließlich als bcrypt-Hash vor');

// Ratenbegrenzung
for (let i = 0; i < 8; i++) await accounts.login('7.0.0.1', { username: 'rate', password: 'x' }).catch(() => undefined);
await rejects(accounts.login('7.0.0.9', { username: 'rate', password: 'x' }), 429);
for (let i = 0; i < 6; i++) await accounts.register('8.0.0.1', { username: 'bulk' + i, password: 'geheim' }).catch(() => undefined);
await rejects(accounts.register('8.0.0.1', { username: 'bulk9', password: 'geheim' }), 429);
pass('Ratenbegrenzung für Anmeldung und Registrierung');

// Ausfall des Auth-Dienstes ist nicht „falsches Passwort“
outage = true;
await rejects(accounts.login('9.0.0.1', { username: 'neuer_held', password: 'neu123' }), 503);
outage = false;
pass('Ausfall des Anmeldedienstes wird als 503 gemeldet');

await admin.end(); // Die Testdatenbank bleibt bis zum Ende des (kurzlebigen) Datenbankdienstes bestehen: der Spielstand-Besitzer hält die Sperre.
console.log('Konten-Test OK'); process.exit(0);
