import { configureOsrm } from './geo-routing';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { GameStoreBusyError, type Store } from './store';
import { setTimeout as delay } from 'node:timers/promises';
import { G } from './state';
import { createCore, log } from './core';
import { LOCS, NPCS } from '@nam/game-data';
import { configureRegionalProperties } from './geo-property-regions';
import { configureTerrain } from './geo-terrain';
import { configureOsm } from './geo-osm';
import { WalkingNetwork, WALKING_NETWORK_MAX_BYTES } from './walking-network';
import { readPropertyCatalog } from './property-file';
export async function startGameServer(
  store: Store,
  authentication: Pick<NonNullable<Parameters<typeof createCore>[1]>, 'verifySession' | 'testAuth'>,
  cutoverStatus?: () => Promise<boolean>,
) {
  const port = Number(process.env.PORT || 8080);
  const bundledCatalog = fileURLToPath(new URL('../../web/public/braunschweig.geojson', import.meta.url));
  const catalogPath = process.env.PROPERTY_CATALOG_GEOJSON ?? (fs.existsSync(bundledCatalog) ? bundledCatalog : undefined);
  const walkingPath = fileURLToPath(new URL('../../web/public/braunschweig-walking.json', import.meta.url));
  const walkingNetwork = fs.existsSync(walkingPath) ? async () => {
    if ((await fs.promises.stat(walkingPath)).size > WALKING_NETWORK_MAX_BYTES) throw new Error('OSM-Gehwegenetz ist zu groß');
    return new WalkingNetwork(JSON.parse(await fs.promises.readFile(walkingPath, 'utf8')));
  } : undefined;
  // Render stops the old instance only after the replacement passes its health check.
  // A standby opens the health port but does not serve game clients until it owns the lock.
  const standby = (req: http.IncomingMessage, res: http.ServerResponse) => {
    res.writeHead(req.url === '/health' ? 200 : 503, {
      'content-type': 'application/json', 'cache-control': 'no-store',
    });
    res.end(JSON.stringify({ ok: false, status: 'waiting_for_game_store' }));
  };
  const server = http.createServer();
  const boot = () => createCore(store, { ...authentication,
    propertyCatalog, adminUsers: () => process.env.ADMIN_USERS,
    routingUrl: process.env.VALHALLA_URL, walkingNetwork,
  });
  const propertyCatalog = await readPropertyCatalog(catalogPath);
  const core = await boot().catch(async error => {
    if (!(error instanceof GameStoreBusyError) || process.env.RENDER !== 'true' || !cutoverStatus) throw error;
    server.on('request', standby);
    server.listen(port);
    log('waiting_for_game_store', { port });
    const deadline = Date.now() + 120_000;
    do {
      await delay(2000);
      try {
        return await boot();
      } catch (retryError) {
        if (!(retryError instanceof GameStoreBusyError)) throw retryError;
      }
    } while (Date.now() < deadline);
    throw error;
  });
  server.off('request', standby);
  const overpass = process.env.OSM_OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
  configureOsrm(process.env.OSRM_URL ?? 'https://routing.openstreetmap.de');
  configureTerrain(process.env.OSM_TERRAIN_ENABLED !== '0');
  configureOsm(overpass, store.osmCache);
  configureRegionalProperties(process.env.PROPERTY_OVERPASS_URL ?? overpass);
  server.on('request', (req, res) => {
    const cors = { 'access-control-allow-origin': '*' };
    if (req.url === '/health') {
      void (cutoverStatus?.() ?? Promise.resolve(false)).then(cutoverReady => {
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors });
        res.end(JSON.stringify({
          ok: true, ...(cutoverStatus && { accountSystem: 'supabase', cutoverReady }), store: G.store.kind,
          online: [...G.players.values()].filter(player => player.online).length,
          tickMs: G.stats.tickMs, uptime: Math.round((Date.now() - G.startedAt) / 1000),
        }));
      }, () => {
        res.writeHead(503, cors);
        res.end();
      });
      return;
    }
    const dist = path.resolve(process.env.WEB_DIST || '../web/dist');
    let pathname: string;
    try { pathname = decodeURIComponent((req.url || '/').split('?')[0]); }
    catch { res.writeHead(400, cors); res.end(); return; }
    if (pathname.includes('\0')) { res.writeHead(400, cors); res.end(); return; }
    let file = path.resolve(dist, '.' + pathname);
    const relative = path.relative(dist, file);
    if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
      res.writeHead(403, cors);
      res.end();
      return;
    }
    const index = path.join(dist, 'index.html');
    if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile() && !path.extname(pathname)) file = index;
    if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
      res.writeHead(404, cors);
      res.end('Datei nicht gefunden');
      return;
    }
    const ext = path.extname(file);
    const mime: Record<string, string> = {
      '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
      '.json': 'application/json', '.geojson': 'application/geo+json', '.webmanifest': 'application/manifest+json',
      '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
    };
    res.writeHead(200, {
      'content-type': mime[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' || file === path.join(dist, 'version.json') || file === path.join(dist, 'sw.js')
        ? 'no-store' : 'no-cache',
    });
    if (req.method === 'HEAD') res.end();
    else fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
  const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
  wss.on('connection', (ws, req) => core.onConnection(ws as any, String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '')));
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.delete(ws)) ws.terminate();
      else ws.ping();
    }
  }, 20000);
  const alive = new WeakSet<import('ws').WebSocket>();
  wss.on('connection', ws => {
    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
  });
  let stopping = false;
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => {
    if (stopping) return;
    stopping = true;
    clearInterval(heartbeat);
    log('shutdown');
    try { await core.shutdown(); process.exit(0); }
    catch (error) { log('shutdown_error', { msg: String(error) }); process.exit(1); }
  });
  const ready = () => log('listening', { port, locs: Object.keys(LOCS).length, npcs: Object.keys(NPCS).length });
  if (server.listening) ready();
  else server.listen(port, ready);
}
