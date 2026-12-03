// Regressionstest: Kein Handler darf bei fehlerhaften Eingaben abstürzen (handler_error / "Serverfehler").
import { spawn } from 'node:child_process'; import WebSocket from 'ws'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const PORT = 8700 + Math.floor(Math.random() * 400); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nam-fuzz-'));
fs.writeFileSync(path.join(dir, 'index.html'), '<title>NewAgeMMO</title>'); fs.writeFileSync(path.join(dir, 'version.json'), '{"buildId":"fixture"}');
const srv = spawn(process.execPath, ['--import', 'tsx', '--import', './tests/seed-random.mjs', 'tests/start-server.ts'], { env: { ...process.env, PORT: String(PORT), DATA_DIR: dir, WEB_DIST: dir }, stdio: ['ignore', 'pipe', 'pipe'] });
let slog = ''; srv.stdout.on('data', d => slog += d); srv.stderr.on('data', d => slog += d);
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const names = new Set<string>(); const src = path.resolve('src');
for (const f of fs.readdirSync(src)) if (f.endsWith('.ts')) for (const m of fs.readFileSync(path.join(src, f), 'utf8').matchAll(/\bH\.([A-Za-z0-9_]+)\s*=/g)) names.add(m[1]);
const FIELDS = ['id', 'uid', 'name', 'to', 'qty', 'n', 'x', 'y', 'text', 'ch', 'slot', 'recipe', 'npc', 'attr', 'price', 'amount', 'cls', 'item', 'target', 'lat', 'lng', 'mode', 'dest', 'items', 'gold', 'list', 'kind', 'spec', 'skill', 'f', 'k', 'v', 'dir', 'floor', 'house', 'parcel', 'a', 'b'];
const VALUES: any[] = [null, 'x', 7, -1, 1e308, [], {}, true, 'a'.repeat(200), '__proto__', NaN, [1, 2], { id: 1 }];
let rid = 0; let ws!: WebSocket; const pend = new Map<number, (m: any) => void>();
const req = (t: string, o: any = {}) => new Promise<any>(res => { const r = ++rid; pend.set(r, res); ws.send(JSON.stringify({ t, rid: r, ...o })); setTimeout(() => res({ t: "err", err: "timeout" }), 2500); });
let fail = 0; let lastT = '';
try {
  for (let i = 0; i < 60; i++) { try { await new Promise<void>((res, rej) => { ws = new WebSocket(`ws://localhost:${PORT}`); ws.on('open', () => res()); ws.on('error', rej); }); break; } catch { await sleep(300); } }
  ws.on('close', () => console.log('WS CLOSED after', lastT)); ws.on('message', d => { const m = JSON.parse(String(d)); if (m.rid && pend.has(m.rid)) { pend.get(m.rid)!(m); pend.delete(m.rid); } });
  await req('resume', { token: 'fuzzer1' });
  const look = { gender: 'm', face: 1, body: 1, hair: 2, hairColor: '#aa3311', tattoo: 0, skin: '#e0b090' };
  const c = await req('createChar', { name: 'Fuzzer', cls: 'tank', look }); await req('enter', { id: c.id }); await sleep(500);
  for (const t of names) for (const v of VALUES) {
    const before = slog.length;
    const body: any = {}; for (const f of FIELDS) body[f] = v;
    lastT = t; const r = await req(t, body); await sleep(36);
    const bad = slog.slice(before).match(/handler_error|"ev":"error"/);
    if (bad || r.err === 'Serverfehler' || r.err === 'timeout') { fail++; console.log(`✗ ${t} <- ${JSON.stringify(v).slice(0, 40)}: ${r.err || 'log'} ${slog.slice(before).split('\n').find(l => l.includes('handler_error'))?.slice(0, 260) || ''}`); }
  }
  const alive = await req('chars'); if (alive.t !== 'ok') { fail++; console.log('✗ Verbindung nach Fuzz tot'); }
} finally { try { ws.close(); } catch { /* */ } srv.kill(); }
console.log(`${names.size} Handler geprüft, ${fail} Fehler`); process.exit(fail ? 1 : 0);
