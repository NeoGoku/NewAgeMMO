import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';

const web = fileURLToPath(new URL('../', import.meta.url));
const root = await mkdtemp(join(tmpdir(), 'nam-update-'));
const ids = ['1'.repeat(40), '2'.repeat(40)];
const originals = { GITHUB_SHA: process.env.GITHUB_SHA, BASE_PATH: process.env.BASE_PATH };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
let published = 0;
let serving = 0;
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (!path.startsWith('/NewAgeMMO/')) { res.writeHead(404).end(); return; }
  const name = path.slice('/NewAgeMMO/'.length) || 'index.html';
  const directory = join(root, ids[name === 'version.json' ? published : serving]);
  const file = resolve(directory, name);
  if (relative(directory, file).startsWith('..')) { res.writeHead(403).end(); return; }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store' }).end(req.method === 'HEAD' ? undefined : data);
  } catch {
    res.writeHead(404).end();
  }
});

let browser;
try {
  process.env.BASE_PATH = '/NewAgeMMO/';
  for (const id of ids) {
    process.env.GITHUB_SHA = id;
    await build({ root: web, logLevel: 'error', build: { outDir: join(root, id), emptyOutDir: true } });
  }
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = `http://127.0.0.1:${server.address().port}/NewAgeMMO/`;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
  const login = page.getByLabel('E-Mail-Adresse');
  const currentBuild = () => page.locator('meta[name=nam-build]').getAttribute('content');
  await page.goto(address);
  await login.waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert.equal(await currentBuild(), ids[0].slice(0, 12));

  await page.getByRole('button', { name: 'Optionen' }).click();
  await page.getByText('Du spielst die aktuelle Version.').waitFor();
  const check = page.getByRole('button', { name: 'Auf Updates prüfen' });
  published = 1;
  await check.click();
  await page.getByText('Update wird bereitgestellt', { exact: true }).waitFor();
  await page.getByText('Neue Version wird noch bereitgestellt', { exact: false }).first().waitFor();
  assert.equal(await currentBuild(), ids[0].slice(0, 12));
  assert.equal(page.url(), address);

  serving = 1;
  await check.click();
  await page.getByText('Update vorgemerkt', { exact: true }).waitFor();
  assert.equal(await currentBuild(), ids[0].slice(0, 12));
  await page.getByRole('button', { name: 'Fertig' }).click();
  await page.waitForURL(url => url.searchParams.get('build') === ids[1].slice(0, 12));
  await login.waitFor();
  assert.equal(await currentBuild(), ids[1].slice(0, 12));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const cachedExecutables = await page.evaluate(async () => {
    const requests = (await Promise.all((await caches.keys()).map(async key => (await caches.open(key)).keys()))).flat();
    return requests.filter(request => /\.(?:html|js)$/.test(new URL(request.url).pathname)).map(request => request.url);
  });
  assert.deepEqual(cachedExecutables, []);
  console.log('✓ Installierter Service Worker: unvollständiges Update abgewartet, neue Anmeldung geladen');
} finally {
  for (const [key, value] of Object.entries(originals)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await browser?.close();
  server.close();
  await rm(root, { recursive: true, force: true });
}
