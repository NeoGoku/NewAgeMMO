import assert from 'node:assert/strict';
import { GEO_ANCHORS } from '@nam/game-data';
import { verifySession } from './session-fixture';
import { createCore, type SockLike } from '../src/core';
import { damageMob, locOf, worldTick } from '../src/game';
import { geoObjects } from '../src/geo-world';
import { setTerrainTile, T, tileXY } from '../src/geo-terrain';
import { acceptQuest, recordRegionalEvent, turnIn } from '../src/quests';
import { G } from '../src/state';
import { MemoryStore } from '../src/store';

class Client implements SockLike {
  readyState = 1;
  private receive?: (data: string) => void;
  private sequence = 0;
  private replies = new Map<number, (reply: any) => void>();
  on(event: 'message' | 'close', listener: (data?: any) => void) {
    if (event === 'message') this.receive = listener;
  }
  close() { this.readyState = 3; }
  states: any[] = [];
  send(data: string) {
    const reply = JSON.parse(data);
    if (reply.t === 'state') { this.states.push(reply); if (this.states.length > 5) this.states.shift(); }
    this.replies.get(reply.rid)?.(reply);
  }
  request(t: string, fields = {}): Promise<any> {
    const rid = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error(t + ' timed out')), 2000);
      this.replies.set(rid, result => {
        clearTimeout(timeout);
        this.replies.delete(rid);
        resolve(result);
      });
      this.receive?.(JSON.stringify({ t, rid, ...fields }));
    });
  }
}

// Regression: Kartenstufe, Kampfstufe und skalierte Kampfwerte stammen aus derselben Serverquelle.
import { pushGeo } from '../src/geo';
import { campObjects } from '../src/tutorial-camp';
import { MOBS } from '@nam/game-data';
import { scaleMobStats } from '@nam/shared';
import { haversine } from '@nam/shared';
const store = new MemoryStore();
const core = await createCore(store, { verifySession });
const [lat, lon] = GEO_ANCHORS.aurelia_plaza ?? GEO_ANCHORS.daemonenkluft;
const tile = tileXY(lat, lon);
for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) setTerrainTile({
  x: tile.x + dx, y: tile.y + dy, grid: new Uint8Array(4096).fill(T.grass),
  pois: [], places: [], buildings: 200, shares: [], at: Date.now(),
});
const client = new Client();
core.onConnection(client);
assert.equal((await client.request('resume', { token: 'Scaler' })).t, 'ok');
const { id } = await client.request('createChar', { name: 'Scaler', cls: 'archer', look: { gender: 'm', face: 1, body: 1, hair: 2, hairColor: '#aa3311', tattoo: 0, skin: '#e0b090' } });
assert.equal((await client.request('enter', { id })).t, 'ok');
const p = G.players.get(id)!;
p.c.tut = { step: 0, done: true }; // Starterlager (eigener Test) würde Füllgegner in Reichweite verdrängen
await client.request('geoConsent', { on: true, gps: true });
let checked = 0; const roles = new Set<string>();
for (const level of [1, 8, 33, 70]) {
  for (const role of ['normal', 'weak', 'elite'] as const) {
    p.c.level = level; p.c.hp = 1e6; p.c.geoMobCooldowns = {}; p.combatUntil = 0;
    await client.request('geoPos', { lat, lon, acc: 10, mode: 'gps' });
    const objs = geoObjects(lat, lon, 400, Date.now(), level, p.c.geoMobCooldowns, campObjects(p, lat, lon));
    const o = objs.find(x => x.k === 'mob' && x.role === role && !x.extra?.regionalEvent);
    if (!o) continue;
    p.geo!.lat = o.lat; p.geo!.lon = o.lon; pushGeo(p);
    if (level < 70) p.c.level = level + 1; // Levelaufstieg zwischen Kartenupdate und Klick darf die Begegnung nicht verändern
    const shown = geoObjects(o.lat, o.lon, 50, Date.now(), level, p.c.geoMobCooldowns, campObjects(p)).find(x => x.id === o.id)!;
    const r = await client.request('geoInteract', { id: o.id });
    assert.equal(r.t, 'ok', `${role} Lv${level}: ${r.err}`);
    const enc = p.mapEncounter!; const mob = locOf(p).mobs.find(m => m.uid === enc.target)!;
    assert.equal(mob.lvl, shown.lvl, `Kampfstufe = Kartenstufe (${role}, Spielerstufe ${level})`);
    assert.equal(mob.def.lvl, shown.lvl);
    assert.equal(mob.maxHp, scaleMobStats(MOBS[o.def], shown.lvl!).hp, 'Kampfwerte aus derselben Skalierung');
    // Anlaufzeit: Auto-Kampf (auto = true) darf vor Ablauf der Gnadenfrist weder schlagen noch die Begegnung beenden.
    worldTick();
    assert(p.inScene && !mob.dead && mob.hp === mob.maxHp, `${role} Lv${level}: kein Schaden in der Anlaufzeit der Begegnung`);
    p.auto = false; worldTick(); worldTick();
    const seen = client.states.flatMap(state => state.mobs).find((m: any) => m.uid === mob.uid);
    if (!mob.dead) { assert(seen, 'Gegner in Zustandsnachricht'); assert.equal(seen.lvl, shown.lvl, 'Zustandsnachricht trägt die skalierte Stufe'); }
    roles.add(role); checked++;
    const fl = await client.request('geoFlee'); assert.equal(fl.t, 'ok', 'geoFlee: ' + fl.err);
  }
}
assert(checked >= 6 && roles.has('normal'), 'genug Begegnungen geprüft: ' + checked);
console.log('✓ Kartenstufe, Kampfstufe und Kampfwerte stimmen überein (' + checked + ' Begegnungen)');
process.exit(0);
