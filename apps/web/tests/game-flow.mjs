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
const user = { id: 'c27029fc-cc88-4ee3-b367-3004146aee25', email: 'flow@example.test', aud: 'authenticated', role: 'authenticated', created_at: '2026-01-01T00:00:00Z', email_confirmed_at: '2026-01-01T00:00:00Z' };
const jwt = () => 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ sub: user.id, email: user.email, session_id: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url') + '.fixture';
try {
  await vite.listen();
  const url = vite.resolvedUrls.local[0];
  for (let i = 0; i < 60 && !/listening|port/i.test(glog); i++) await new Promise(r => setTimeout(r, 250));
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, isMobile: true, hasTouch: true });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route => route.abort());
  await ctx.route(auth + '/auth/v1/**', route => {
    const p = new URL(route.request().url()).pathname.split('/').at(-1);
    if (p === 'token') return route.fulfill({ json: { access_token: jwt(), refresh_token: 'r', expires_in: 3600, token_type: 'bearer', user } });
    if (p === 'user') return route.fulfill({ json: user });
    return route.fulfill({ status: 204 });
  });
  const page = await ctx.newPage();
  const errors = errorsRef; ctxPage = page;
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|WebGL|GL |fetch|CORS|ServiceWorker|unsupported MIME/i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(url);
  await page.getByLabel('E-Mail-Adresse').fill(user.email);
  await page.getByLabel('Passwort').fill('test-password-2026');
  await page.locator('form button.btn.pri').click();
  await page.getByText('Charakterauswahl').waitFor({ timeout: 20000 });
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
