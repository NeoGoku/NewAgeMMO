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
  await ctx.addInitScript(() => {
    const Native = window.WebSocket; window.__msgs = []; window.__ws = [];
    window.WebSocket = class extends Native { constructor(...a) { super(...a); window.__ws.push(this); this.addEventListener('message', e => { try { window.__msgs.push(JSON.parse(e.data)); } catch { /* */ } }); } };
    let rid = 1e6; window.__rpc = (t, f = {}) => new Promise(res => { const id = ++rid; const sock = window.__ws.at(-1); const h = e => { const m = JSON.parse(e.data); if (m.rid === id) { sock.removeEventListener('message', h); res(m); } }; sock.addEventListener('message', h); sock.send(JSON.stringify({ t, rid: id, ...f })); });
  });
  const page = await ctx.newPage();
  const spriteRequests = []; page.on('request', r => { if (/sprites\/|dcss-atlas/.test(r.url())) spriteRequests.push(r.url()); });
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
  // Kartenstufe = Kampfstufe in echtem Spielablauf: Begegnung über die laufende Verbindung auslösen und Anzeige im Kampf lesen.
  const { MOBS } = await vite.ssrLoadModule('@nam/game-data');
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__rpc('geoConsent', { on: true, gps: true, visible: false }));
  await page.evaluate(() => window.__rpc('geoPos', { lat: 52.2625, lon: 10.4975, acc: 10, mode: 'gps' }));
  await page.waitForTimeout(1500);
  const mobs = await page.evaluate(() => (window.__msgs.filter(m => m.t === 'geo' && m.objs).at(-1)?.objs ?? []).filter(o => o.k === 'mob' && o.role !== 'boss' && !o.extra?.regionalEvent));
  assert.ok(mobs.length > 3, 'Gegner auf der Karte: ' + mobs.length);
  const differing = mobs.filter(o => Math.abs(MOBS[o.def].lvl - o.lvl) >= 3);
  assert.ok(differing.length > 0, 'Karte enthält Gegner, deren Artstufe von der skalierten Stufe abweicht');
  const target = differing[0];
  await page.evaluate(o => window.__rpc('geoPos', { lat: o.lat, lon: o.lon, acc: 10, mode: 'gps' }), target);
  const fight = await page.evaluate(async id => { const r = await window.__rpc('geoInteract', { id }); await window.__rpc('auto', { on: false }); return r; }, target.id);
  assert.equal(fight.t, 'ok', 'Begegnung: ' + fight.err);
  await page.locator('.tgt .pill').waitFor({ timeout: 20000 }).catch(async e => {
    // Nur Diagnose (kein erneuter Versuch): Ereignisse der Begegnung, Verbindungen und letzte Zustände ausgeben.
    console.log('Diagnose Zielrahmen:', JSON.stringify(await page.evaluate(t => ({ target: { def: t.def, role: t.role, lvl: t.lvl, extra: t.extra }, fight: t.fight, sockets: window.__ws.length, events: window.__msgs.filter(m => !['state', 'geo'].includes(m.t)).slice(-15).map(m => ({ t: m.t, on: m.on, err: m.err, loc: m.loc, text: String(m.text ?? '').slice(0, 60) })), lastState: (({ loc, mobs, me }) => ({ loc, mobs: mobs?.length, target: me?.target, auto: me?.auto, combat: me?.combat }))(window.__msgs.filter(m => m.t === 'state').at(-1) ?? {}) }), { def: target.def, role: target.role, lvl: target.lvl, extra: target.extra, fight })));
    throw e;
  });
  if (await page.locator('.tutorial').count()) { // Einführungskarte darf im Kampf den Zielrahmen nicht verdecken
    const a = await page.locator('.tgt').first().boundingBox(), b = await page.locator('.tutorial').first().boundingBox();
    assert.ok(!(a && b && a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y), 'Einführungskarte überdeckt den Zielrahmen');
  }
  assert.equal((await page.locator('.tgt .pill').first().textContent()).trim(), 'Lv ' + target.lvl, 'Zielrahmen zeigt Kartenstufe');
  await page.waitForFunction(() => document.querySelector('canvas[data-mob-levels]')?.dataset.mobLevels);
  assert.equal(await page.locator('canvas[data-mob-levels]').first().getAttribute('data-mob-levels'), String(target.lvl), 'Namensschild im Kampf zeigt Kartenstufe');
  console.log(`✓ Karte Lv ${target.lvl} (Art Lv ${MOBS[target.def].lvl}) = Zielrahmen = Namensschild im Kampf`);
  // Wiederverbindung: tote Verbindung (ausgehende Nachrichten gehen verloren, kein close-Ereignis) wird beim Zurückkehren erkannt und neu aufgebaut.
  const socketsBefore = await page.evaluate(() => window.__ws.length);
  await page.evaluate(() => { window.__ws.at(-1).send = () => {}; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(n => window.__ws.length > n, socketsBefore, { timeout: 30000 });
  await page.locator('.navbar').waitFor({ timeout: 20000 });
  assert.equal((await page.evaluate(() => window.__rpc('ping'))).t, 'ok', 'Ping nach Wiederverbindung');
  console.log('✓ Wiederverbindung nach toter Verbindung (Ping-Erkennung, erneuter Spielstart)');
  // Prozedurale Grafik (glatt, kein Pixel-Art): alle Monsterarten, Klassen, Pets und NPCs zeichnen tatsächlich Pixel (kein Rückfall auf Platzhalter).
  assert.deepEqual(spriteRequests, [], 'Keine Pixel-Sprite-Atlanten im Spiel');
  const sprite = await page.evaluate(async () => {
    const r = await import('/src/render/index.ts');
    const cv = document.createElement('canvas'); cv.width = 400; cv.height = 400; const ctx = cv.getContext('2d');
    const smooth = () => { const d = ctx.getImageData(0, 0, 400, 400).data; let on = 0, soft = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) { on++; if (d[i] < 235) soft++; } return on ? soft / on : 0; };
    const px = () => { const d = ctx.getImageData(0, 0, 400, 400).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n; };
    const kinds = ['rat','wolf','bird','boar','spider','wisp','golem','bear','drake','thug','soldier','drone','bot','turret','mech','assassin','cultist','imp','hound','fiend','demon','wraith','elemental','dragon','seraph','titan','voidheart'];
    const missing = []; for (const k of kinds) { ctx.clearRect(0, 0, 400, 400); r.drawMob(ctx, 200, 380, 1, { kind: k, color: '#c04030', scale: 1 }, { t: 0, flash: 0, attack: 0, dead: 0, facing: 1 }); if (px() < 80) missing.push(k + '(leer)'); else if (smooth() < .03) missing.push(k + '(pixelig)'); }
    const look = { gender: 'f', face: 1, body: 1, hair: 3, hairColor: '#aa3311', tattoo: 0, skin: '#e0b090' };
    for (const cls of ['dark_mage','light_mage','archer','shield_sword','dual_sword','healer','summoner','tank']) { for (const [attack, dead] of [[0, false], [.5, false], [0, true]]) { ctx.clearRect(0, 0, 400, 400); r.drawCharacter(ctx, 200, 380, 1, { cls, look, eq: { weapon: `w_${cls}_3`, chest: 'a_chest_plate_5' }, facing: 1, t: 500, moving: false, attack, dead }); if (px() < 150) missing.push(cls + (dead ? '-tot' : attack ? '-schlag' : '')); } }
    for (const sp of ['rat','fox','owl','cat','wolfpup','boarlet','sprite','golemling','drakelet','phoenixling','slime','botling']) { ctx.clearRect(0, 0, 400, 400); r.drawPet(ctx, 200, 380, 1, sp, '', 1, 0); if (px() < 40) missing.push('pet:' + sp); }
    ctx.clearRect(0, 0, 400, 400); r.drawHotspot(ctx, 'person', 200, 380, 1, 0, false, 'Mira', '#ffb0c0'); if (px() < 150) missing.push('npc');
    return missing;
  });
  assert.deepEqual(sprite, [], 'Sprites fehlen/leer: ' + sprite.join(','));
  console.log('✓ Prozedurale Grafik: glatte Kanten, kein Sprite-Atlas, 27 Monsterarten, 8 Klassen (Idle/Schlag/Tod), Pets und NPCs zeichnen');
  // Viewport-Regression: Navigation klebt am sichtbaren unteren Rand, keine leere Fläche – für alle Größen, Ausrichtungen, UI-Skalierungen und Toolbar-Änderungen.
  const fills = async label => {
    const r = await page.evaluate(() => { const b = (q) => document.querySelector(q)?.getBoundingClientRect(); const a = b('.app'), n = b('.navbar');
      return { w: innerWidth, h: innerHeight, app: a && [a.left, a.top, a.right, a.bottom], nav: n && [n.left, n.right, n.bottom] }; });
    const ok = (x, y) => Math.abs(x - y) <= 1.5;
    assert.ok(r.app && r.nav, label + ': App/Navigation fehlt');
    assert.ok(ok(r.app[0], 0) && ok(r.app[1], 0) && ok(r.app[2], r.w) && ok(r.app[3], r.h), `${label}: App füllt Fenster nicht ${JSON.stringify(r)}`);
    assert.ok(ok(r.nav[2], r.h) && ok(r.nav[0], 0) && ok(r.nav[1], r.w), `${label}: Navigation nicht am unteren Rand ${JSON.stringify(r)}`);
  };
  for (const scale of [0.8, 1, 1.4]) {
    await page.evaluate(sc => { const o = JSON.parse(localStorage.getItem('nam.settings') || '{}'); localStorage.setItem('nam.settings', JSON.stringify({ ...o, uiScale: sc })); }, scale);
    await page.reload(); await page.getByText('Flowheld').first().click(); await page.getByRole('button', { name: /Spielen/ }).click(); await page.locator('.navbar').waitFor({ timeout: 30000 }).catch(async e => { console.log('BODY', (await page.innerText('body')).slice(0, 300)); throw e; });
    for (const [w, h] of [[360, 640], [412, 915], [915, 412], [412, 780], [390, 844], [844, 390], [768, 1024]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(120);
      await fills(`Skalierung ${scale} ${w}x${h}`);
    }
  }
  console.log('✓ Viewport: App und Navigation füllen alle Größen/Ausrichtungen/Skalierungen');
  const mute = page.getByTestId('mute-toggle');
  await mute.waitFor({ timeout: 15000 });
  await mute.click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('nam.settings')).muted), true, 'Stumm wird gespeichert');
  assert.equal(await mute.getAttribute('aria-pressed'), 'true');
  await mute.click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('nam.settings')).muted), false);
  await page.waitForTimeout(1500);
  const audioReq = await page.evaluate(() => performance.getEntriesByType('resource').filter(r => r.name.includes('/audio/')).length);
  assert.ok(audioReq > 0 && audioReq < 40, `Audio wird nach der Geste lazy vorgeladen (${audioReq} Dateien)`);
  console.log('✓ Audio: HUD-Stummschalter persistiert, Effekte lazy geladen');
  // Phase 4: Zurück-Geste schließt Fenster, Einführung ist bedienbar
  await page.locator('.navbar button', { hasText: 'Inventar' }).click();
  await page.waitForSelector('.panel, .win, [role="dialog"]:not(.tutorial)', { timeout: 5000 }).catch(() => {});
  const openBefore = await page.evaluate(() => document.querySelectorAll('.panel, .win').length);
  await page.goBack().catch(() => {});
  await page.waitForTimeout(400);
  const openAfter = await page.evaluate(() => document.querySelectorAll('.panel, .win').length);
  assert.ok(openBefore > openAfter, `Zurück schließt das Fenster (${openBefore} -> ${openAfter})`);
  assert.ok(await page.locator('.navbar').isVisible(), 'App bleibt nach Zurück im Spiel');
  console.log('✓ Zurück-Taste schließt Fenster, App bleibt geöffnet');
  // Phase 4: Einführung ist serverseitig persistent; Überspringen gilt dauerhaft
  assert.ok(await page.locator('.tutorial').first().isVisible(), 'Einführung erscheint bei neuer Figur');
  const stepBefore = await page.locator('.tutorial').first().getAttribute('data-step');
  await page.locator('.tutorial button', { hasText: 'Weiter' }).first().click().catch(() => {});
  await page.reload(); await page.getByText('Flowheld').first().click(); await page.getByRole('button', { name: /Spielen/ }).click(); await page.locator('.navbar').waitFor({ timeout: 30000 });
  await page.locator('.tutorial').first().waitFor({ timeout: 10000 });
  const stepAfter = await page.locator('.tutorial').first().getAttribute('data-step');
  assert.notEqual(stepAfter, stepBefore === 'welcome' ? 'welcome' : '__none__', 'Schritt bleibt nach Neuladen erhalten (' + stepBefore + ' -> ' + stepAfter + ')');
  await page.locator('.tutorial button', { hasText: 'Alles überspringen' }).first().click();
  await page.reload(); await page.getByText('Flowheld').first().click(); await page.getByRole('button', { name: /Spielen/ }).click(); await page.locator('.navbar').waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  assert.equal(await page.locator('.tutorial').count(), 0, 'Überspringen gilt auch nach Neuladen');
  console.log('✓ Einführung: Schritt und Überspringen serverseitig gespeichert');
  console.log('✓ Keine Skriptfehler');
} catch (e) { try { console.log('PAGE:', (await ctxPage?.innerText('body'))?.slice(0, 400), '\nERRORS:', errorsRef.join('|')); } catch { /* */ } console.log(glog.split('\n').filter(l => /error/i.test(l)).slice(-5).join('\n')); throw e; }
finally { await browser?.close(); await vite.close(); game.kill(); }
