// Konto-Ablauf im Browser: Registrierung, Abmeldung, falsches Passwort, Wiederherstellung per Code (ohne E-Mail), Codes nur einmal gültig.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const PORT = 8700 + Math.floor(Math.random() * 300);
const auth = 'https://auth.example';
process.env.VITE_SUPABASE_URL = auth;
process.env.VITE_SUPABASE_ANON_KEY = 'test-publishable-key';
process.env.VITE_DEFAULT_SERVER = 'ws://127.0.0.1:' + PORT;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nam-recovery-'));
fs.writeFileSync(path.join(dir, 'index.html'), '<title>x</title>');
fs.writeFileSync(path.join(dir, 'version.json'), '{"buildId":"fixture"}');
const serverRoot = fileURLToPath(new URL('../../server/', import.meta.url));
const game = spawn(process.execPath, ['--import', 'tsx', 'tests/start-server-jwt.ts'], {
  cwd: serverRoot, env: { ...process.env, PORT: String(PORT), DATA_DIR: dir, WEB_DIST: dir }, stdio: ['ignore', 'pipe', 'pipe'] });
let glog = ''; game.stdout.on('data', d => glog += d); game.stderr.on('data', d => glog += d);
const vite = await createServer({ root: fileURLToPath(new URL('../', import.meta.url)), server: { host: '127.0.0.1', port: 0 } });
let browser, ctxPage; const errorsRef = [];
const jwtUser = token => { const c = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')); return { id: c.sub, aud: 'authenticated', role: 'authenticated', created_at: '2026-01-01T00:00:00Z', app_metadata: {}, user_metadata: {} }; };
try {
  await vite.listen();
  const url = vite.resolvedUrls.local[0];
  for (let i = 0; i < 60 && !/listening|port/i.test(glog); i++) await new Promise(r => setTimeout(r, 250));
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const ctx = await browser.newContext();
  await ctx.route(auth + '/auth/v1/**', route => {
    const p = new URL(route.request().url()).pathname.split('/').at(-1);
    if (p === 'user') return route.fulfill({ json: jwtUser(String(route.request().headers().authorization).slice(7)) });
    return route.fulfill({ status: 204 });
  });
  const page = await ctx.newPage();
  const form = async (user, pass, extra) => {
    await page.getByLabel('Benutzername').fill(user);
    if (extra) await page.getByLabel('Wiederherstellungscode').fill(extra);
    await page.getByLabel(extra ? 'Neues Passwort' : 'Passwort', { exact: true }).fill(pass);
    await page.locator('form button.btn.pri').click();
  };
  const codesFromScreen = async () => {
    await page.getByText('Wiederherstellungscodes', { exact: true }).waitFor({ timeout: 20000 });
    const codes = await page.locator('[data-testid=recovery-codes] div').allTextContents();
    await page.getByLabel('Ich habe die Codes gesichert').check();
    await page.getByRole('button', { name: 'Weiter' }).click();
    await page.getByText('Charakterauswahl').waitFor();
    return codes;
  };
  await page.goto(url);
  assert.equal(await page.getByText(/E-Mail|Postfach/i).count(), 0, 'keine E-Mail-Oberfläche');
  await page.getByRole('button', { name: 'Konto erstellen' }).first().click();
  await form('Recover_Me', '12345');
  await page.getByText('mindestens 6 Zeichen').waitFor();
  await form('Recover_Me', 'abcdef');
  const first = await codesFromScreen();
  assert.equal(first.length, 6);
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await page.getByLabel('Benutzername').waitFor();
  await form('Recover_Me', 'falsch1');
  await page.getByText('Benutzername oder Passwort ist falsch.').waitFor();
  await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
  await form('Recover_Me', 'neuespw', first[2]);
  const second = await codesFromScreen();
  assert.ok(!second.includes(first[2]) && second.length === 6);
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await page.getByLabel('Benutzername').waitFor();
  await page.getByRole('button', { name: 'Passwort vergessen?' }).click();
  await form('Recover_Me', 'nochmal', first[2]);
  await page.getByText('ungültig').waitFor();
  await page.getByRole('button', { name: 'Zur Anmeldung' }).click();
  await form('Recover_Me', 'neuespw');
  await page.getByText('Charakterauswahl').waitFor();
  console.log('✓ Konto ohne E-Mail: Registrierung, Passwort-Mindestlänge, Wiederherstellung per Code (einmalig), Anmeldung mit neuem Passwort');
} catch (e) { console.log(glog.split('\n').filter(l => /error/i.test(l)).slice(-5).join('\n')); throw e; }
finally { await browser?.close(); await vite.close(); game.kill(); }
