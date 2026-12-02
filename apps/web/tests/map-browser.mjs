import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const web = fileURLToPath(new URL('../', import.meta.url));
const vite = await createServer({ root: web, server: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  await vite.listen();
  const origin = vite.resolvedUrls.local[0];
  const tile = await readFile(new URL('../public/icon-192.png', import.meta.url));
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  let streetTiles = 0;
  page.on('pageerror', error => errors.push(error.message));
  // Local tile fixtures keep the gate independent of public-provider outages and rate limits.
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(origin).origin) return route.continue();
    if (url.hostname === 'tiles.openfreemap.org') return route.fulfill({
      json: { tilejson: '3.0.0', tiles: [`${origin}test-vector/{z}/{x}/{y}.pbf`], maxzoom: 14 },
    });
    if (url.hostname === 'tile.openstreetmap.org') streetTiles++;
    return route.fulfill({ contentType: 'image/png', body: tile });
  });
  await page.route('**/test-vector/**', route => route.fulfill({ contentType: 'application/x-protobuf', body: '' }));
  await page.goto(new URL('style-lab.html?zoom=12', origin).href);
  await page.waitForFunction(() => window.__ready || window.__errors?.length);
  assert.deepEqual(await page.evaluate(() => window.__errors), []);
  assert.ok(streetTiles > 0, 'Standard requests street tiles');
  assert.ok(await page.locator('canvas.maplibregl-canvas').isVisible());

  const checked = await page.evaluate(async () => {
    const { MAP_STYLES, MAP_TYPES } = await import('/src/geo/map-style.ts');
    const map = window.__map;
    const visited = [];
    for (const { id: kind } of MAP_TYPES) {
      for (const style of [null, ...MAP_STYLES.map(theme => theme.id)]) {
        window.__apply({ kind, style });
        if (!map.getLayer('cities-fill')) throw new Error('Gameplay layer disappeared');
        if (style && !map.getStyle().layers.some(layer => layer.id.startsWith('theme-'))) throw new Error('Theme layers missing');
        if (kind === 'satellite' && map.getLayoutProperty('satellite-overview', 'visibility') !== 'visible') throw new Error('Imagery missing');
        if (kind === 'buildings' && !map.getLayer('buildings')) throw new Error('Buildings missing');
        visited.push([kind, style]);
      }
    }
    map.once('idle', () => { window.__testedStylesSettled = true; });
    return visited.length;
  });
  assert.equal(checked, 21);
  await page.waitForFunction(() => window.__testedStylesSettled === true);
  assert.deepEqual(await page.evaluate(() => window.__errors), []);
  assert.deepEqual(errors, []);
  console.log('✓ MapLibre WebGL, street tiles and 21 map type/theme combinations');
} finally {
  await browser?.close();
  await vite.close();
}
