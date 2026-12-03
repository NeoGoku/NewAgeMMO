// Phase 1: Protokollversion, Liveness-Ping, serverautoritative Offline-Reise (Zeitstempel), Wiederverbindung mit vollständigem Zustand.
import assert from 'node:assert/strict';
import { verifySession } from './session-fixture';
import { createCore, type SockLike } from '../src/core';
import { G } from '../src/state';
import { MemoryStore } from '../src/store';
import { PROTOCOL } from '@nam/shared';

class Client implements SockLike {
  readyState = 1; got: any[] = [];
  private receive?: (data: string) => void; private closeListener?: () => void; private seq = 0; private replies = new Map<number, (r: any) => void>();
  on(event: 'message' | 'close', listener: (data?: any) => void) { if (event === 'message') this.receive = listener; else this.closeListener = listener as () => void; }
  close() { if (this.readyState === 1) { this.readyState = 3; this.closeListener?.(); } }
  send(data: string) { const m = JSON.parse(data); this.got.push(m); this.replies.get(m.rid)?.(m); }
  request(t: string, fields = {}): Promise<any> {
    const rid = ++this.seq;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error(t + ' timed out')), 3000);
      this.replies.set(rid, r => { clearTimeout(timeout); this.replies.delete(rid); resolve(r); });
      this.receive?.(JSON.stringify({ t, rid, ...fields }));
    });
  }
}
const look = { gender: 'm', face: 1, body: 1, hair: 2, hairColor: '#aa3311', tattoo: 0, skin: '#e0b090' };
const core = await createCore(new MemoryStore(), { verifySession });
const connect = () => { const c = new Client(); core.onConnection(c); return c; };

// 1. Veralteter Client wird beim resume abgewiesen (mit Update-Hinweis); aktueller Client bekommt die Serverversion.
let c = connect();
const old = await c.request('resume', { token: 'phaseone', proto: PROTOCOL - 1 });
assert.equal(old.t, 'err'); assert.match(old.err, /^Client veraltet/);
c = connect();
const fresh = await c.request('resume', { token: 'phaseone', proto: PROTOCOL });
assert.equal(fresh.t, 'ok'); assert.equal(fresh.proto, PROTOCOL);
// Ältere Clients ohne Feld bleiben kompatibel (Rolling Update).
const legacy = connect(); assert.equal((await legacy.request('resume', { token: 'phaselegacy' })).t, 'ok');

// 2. Liveness-Ping ohne Charakter antwortet sofort (Grundlage der Wiederverbindung nach Hintergrund/Netzwechsel).
const pong = await c.request('ping'); assert.equal(pong.t, 'ok', JSON.stringify(pong)); assert.ok(pong.pong > 0);

// 3. Offline-Reise: läuft serverseitig per Zeitstempel weiter, auch wenn der Spieler abgemeldet ist.
const id = (await c.request('createChar', { name: 'Reisender', cls: 'archer', look })).id;
assert.equal((await c.request('enter', { id })).t, 'ok');
await c.request('geoConsent', { on: true, gps: false });
const here = [...c.got].reverse().find(m => m.t === 'geo')?.me ?? [...c.got].reverse().find(m => m.t === 'geoMotion')?.position;
assert.ok(here, 'Startposition bekannt');
const dest = { lat: here.lat + .002, lon: here.lon };
let geo = (await c.request('geoRoutePreview', { ...dest, mode: 'walk', direct: true }));
assert.equal(geo.t, 'ok', 'Vorschau: ' + geo.err);
const started = await c.request('geoRouteStart', { ...dest, mode: 'walk', direct: true, previewId: geo.preview.id });
assert.equal(started.t, 'ok', 'Start: ' + started.err);
const lastMotion = () => [...c.got].reverse().find(m => m.t === 'geoMotion' || m.t === 'geo')?.position ?? [...c.got].reverse().find(m => m.t === 'geo')?.me;
const remainingBefore = G.players.get(id)!.c.geo!.trip!;
assert.ok(remainingBefore.startedAt !== null, 'Reise läuft');
c.close(); await new Promise(r => setTimeout(r, 50));
assert.equal(G.players.has(id), false, 'Spieler abgemeldet');
// 10 Minuten „offline“: Startzeit zurückdrehen (statt zu warten) – der Server berechnet Position nur aus Zeitstempeln.
const saved = G.chars.get(id)!; saved.geo!.trip!.startedAt! -= 600_000;
const d = connect(); assert.equal((await d.request('resume', { token: 'phaseone', proto: PROTOCOL })).t, 'ok');
assert.equal((await d.request('enter', { id })).t, 'ok');
await d.request('geoConsent', { on: true, gps: false });
const p = G.players.get(id)!;
const final = [...d.got].reverse().find(m => m.t === 'geo' || m.t === 'geoMotion');
assert.ok(final, 'vollständiger Geo-Zustand nach Wiedereintritt gesendet');
const pos = final.position ?? final.me;
// 220 m bei ~1,4 m/s in 10 Offline-Minuten → am Ziel (Ankunft serverseitig, nicht vom Client abhängig).
assert.ok(Math.abs(pos.lat - dest.lat) < 1e-5 && Math.abs(pos.lon - dest.lon) < 1e-5, 'Position am Ziel: ' + JSON.stringify({ lat: pos.lat, lon: pos.lon, dest }));
assert.ok(!pos.travel || pos.travel.status === 'arrived', 'Reise angekommen: ' + JSON.stringify(pos.travel));
void p;
console.log('✓ Phase 1: Protokollversion, Ping, Offline-Reise');
process.exit(0);
