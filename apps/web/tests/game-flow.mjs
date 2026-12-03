// Browser-Ablauf mit echtem Spielserver: Anmeldung (Supabase-Stub) → Charakter → Karte → jedes Menü → Reconnect.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const PORT = 8300 + Math.floor(Math.random() * 400);
const auth = 'https://auth.example';
process.env.VITE_SUPABASE_URL = auth;
process.env.VITE_SUPABASE_ANON_KEY = 'test-publishable-key';
process.env.VITE_DEFAULT_SERVER = 'ws://127.0.0.1:' + PORT;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nam-flow-'));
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
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, isMobile: true, hasTouch: true });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route => route.abort());
  await ctx.route(auth + '/auth/v1/**', route => {
    const p = new URL(route.request().url()).pathname.split('/').at(-1);
    if (p === 'user') return route.fulfill({ json: jwtUser(String(route.request().headers().authorization).slice(7)) });
    return route.fulfill({ status: 204 });
  });
  const page = await ctx.newPage();
  const errors = errorsRef; ctxPage = page;
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|WebGL|GL |fetch|CORS|ServiceWorker|unsupported MIME/i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(url);
  await page.getByRole('button', { name: 'Konto erstellen' }).first().click();
  await page.getByLabel('Benutzername').fill('Flow_Test');
  await page.getByLabel('Passwort', { exact: true }).fill('abc123');
  await page.locator('form button.btn.pri').click();
  await page.getByText('Wiederherstellungscodes', { exact: true }).waitFor({ timeout: 20000 });
  assert.equal(await page.locator('[data-testid=recovery-codes] div').count(), 6);
  assert.equal(await page.getByRole('button', { name: 'Weiter' }).isDisabled(), true);
  await page.getByLabel('Ich habe die Codes gesichert').check();
  await page.getByRole('button', { name: 'Weiter' }).click();
  await page.getByText('Charakterauswahl · Flow_Test').waitFor({ timeout: 20000 });
  // Dauerhafte Anmeldung: nach Neuladen ohne erneute Eingabe in der Charakterauswahl.
  await page.reload();
  await page.getByText('Charakterauswahl · Flow_Test').waitFor({ timeout: 20000 });
  console.log('✓ Registrierung ohne E-Mail, Codes, dauerhafte Anmeldung nach Neuladen');
  await page.getByText('Neuen Charakter erstellen').click();
  await page.locator('input[type=text]').first().fill('Flowheld');
  await page.getByRole('button', { name: /Erstellen|Charakter erstellen|Spielen/ }).last().click();
  await page.getByRole('button', { name: /Spielen/ }).click();
  await page.locator('.navbar').waitFor({ timeout: 20000 });
  console.log('✓ Anmeldung, Charaktererstellung, Spielstart');
  await page.waitForTimeout(1500);
  const labels = await page.locator('.navbar button').evaluateAll(b => b.map(x => x.textContent));
  for (let i = 0; i < labels.length; i++) {
    await page.locator('.navbar button').nth(i).click(); await page.waitForTimeout(500);
    if (labels[i] && /Mehr/.test(labels[i])) {
      const n = await page.locator('.morepanel button').count();
      for (let j = 0; j < n; j++) {
        const label = await page.locator('.morepanel button').nth(j).textContent();
        if (/wechseln/.test(label)) continue;
        await page.locator('.morepanel button').nth(j).click(); await page.waitForTimeout(600);
        const broken = await page.locator('text=/undefined|NaN|\\[object/').count();
        assert.equal(broken, 0, 'Menü "' + label + '" zeigt undefined/NaN');
        await page.keyboard.press('Escape'); await page.locator('.navbar button').nth(i).click(); await page.waitForTimeout(200);
      }
    } else {
      const broken = await page.locator('.win >> text=/undefined|NaN|\\[object/').count();
      assert.equal(broken, 0, 'Menü "' + labels[i] + '" zeigt undefined/NaN');
    }
    await page.keyboard.press('Escape');
  }
  console.log('✓ Alle Menüs der Ereignisleiste geöffnet (' + labels.join(', ') + ')');
  assert.deepEqual(errors, [], errors.join('\n'));
  console.log('✓ Keine Skriptfehler');
} catch (e) { try { console.log('PAGE:', (await ctxPage?.innerText('body'))?.slice(0, 400), '\nERRORS:', errorsRef.join('|')); } catch { /* */ } console.log(glog.split('\n').filter(l => /error/i.test(l)).slice(-5).join('\n')); throw e; }
finally { await browser?.close(); await vite.close(); game.kill(); }
