import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const auth = 'https://auth.example';
process.env.VITE_SUPABASE_URL = auth;
process.env.VITE_SUPABASE_ANON_KEY = 'test-publishable-key';
const server = await createServer({
  root: fileURLToPath(new URL('../', import.meta.url)),
  server: { host: '127.0.0.1', port: 0 },
});
let browser;
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const email = 'recovery@example.test';
  const user = { id: 'c27029fc-cc88-4ee3-b367-3004146aee25', email, aud: 'authenticated',
    role: 'authenticated', created_at: '2026-01-01T00:00:00Z' };
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const ctx = await browser.newContext();
  const calls = [];
  await ctx.route(auth + '/auth/v1/**', async route => {
    const request = route.request();
    const parsed = new URL(request.url());
    const path = parsed.pathname.split('/').at(-1);
    calls.push({ method: request.method(), path, redirect: parsed.searchParams.get('redirect_to') });
    if (path === 'user') return route.fulfill({ json: user });
    if (path === 'recover') return route.fulfill({ json: {} });
    if (path === 'logout') return route.fulfill({ status: 204 });
    return route.fulfill({ status: 400, json: { msg: 'Unexpected test request' } });
  });

  const login = await ctx.newPage();
  await login.goto(url);
  await login.getByRole('button', { name: 'Passwort vergessen?' }).click();
  await login.getByLabel('E-Mail-Adresse').fill(email);
  await login.locator('form button.btn.pri').click();
  await login.getByText('erhältst du einen Link per E-Mail', { exact: false }).waitFor();
  assert.ok(calls.some(call => call.method === 'POST' && call.path === 'recover' && call.redirect));

  // Model the email opening in a separate tab. Recovery does not establish a game session.
  const recovery = await ctx.newPage();
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, sub: user.id })).toString('base64url');
  const hash = new URLSearchParams({
    type: 'recovery', access_token: 'eyJhbGciOiJIUzI1NiJ9.' + payload + '.fixture',
    refresh_token: 'test-refresh', expires_in: '3600', token_type: 'bearer',
  });
  await recovery.goto(url + '#' + hash);
  await recovery.getByLabel('Neues Passwort', { exact: true }).fill('test-password-2026');
  await recovery.getByLabel('Passwort wiederholen').fill('test-password-2026');
  await recovery.locator('form button.btn.pri').click();
  await recovery.getByText('Dein Passwort wurde geändert.', { exact: false }).waitFor();
  assert.ok(calls.some(call => call.method === 'PUT' && call.path === 'user'));
  assert.ok(calls.some(call => call.method === 'POST' && call.path === 'logout'));
  assert.equal(await recovery.evaluate(() => localStorage.getItem('nam.auth.v2')), null);
  console.log('✓ Password recovery request, separate-tab reset and logout');
} finally {
  await browser?.close();
  await server.close();
}
