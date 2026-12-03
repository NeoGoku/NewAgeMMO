import assert from 'node:assert/strict';
import { EVENT_THEMES, ITEMS, WORLD_EVENT } from '@nam/game-data';
import { BAL, ASPECTS, gatherBonus, mobSkyMod, skyAt, haversine } from '@nam/shared';
import { verifySession } from './session-fixture';
import { createCore, type SockLike } from '../src/core';
import { damageMob } from '../src/game';
import { geoObjects } from '../src/geo-world';
import { setTerrainTile, T, tileXY } from '../src/geo-terrain';
import { G } from '../src/state';
import { MemoryStore } from '../src/store';
import { clearTraces, harvestRegen, recordTrace, traceObjects, TRACE } from '../src/traces';
import { restoreWorldEvents, scheduledEvents, tickWorldEvents, worldEventState } from '../src/world-events';
import { locOf } from '../src/game';

class Client implements SockLike {
  readyState = 1;
  private receive?: (data: string) => void;
  private sequence = 0;
  private replies = new Map<number, (reply: any) => void>();
  on(event: 'message' | 'close', listener: (data?: any) => void) { if (event === 'message') this.receive = listener; }
  close() { this.readyState = 3; }
  send(data: string) { const reply = JSON.parse(data); this.replies.get(reply.rid)?.(reply); }
  request(t: string, fields = {}): Promise<any> {
    const rid = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error(t + ' timed out')), 3000);
      this.replies.set(rid, result => { clearTimeout(timeout); this.replies.delete(rid); resolve(result); });
      this.receive?.(JSON.stringify({ t, rid, ...fields }));
    });
  }
}
const ok = (name: string) => console.log('✓ ' + name);

// ---- Himmel: Tageszeit, Wetter, Strömung sind deterministisch und wirken auf Gegner und Ressourcen ----
{
  const t = 1_800_000_000_000;
  assert.deepEqual(skyAt(52.3, 10.5, t), skyAt(52.3, 10.5, t));
  const seen = new Set<string>();
  for (let i = 0; i < 400; i++) seen.add(skyAt(40 + i * .13, 5 + i * .37, t + i * 3_000_000).weather);
  assert(['clear', 'rain', 'storm', 'fog'].every(w => seen.has(w)), 'alle Wetterarten kommen vor');
  const aspects = new Set<string>();
  for (let i = 0; i < 200; i++) aspects.add(skyAt(10 + i * .21, 20 + i * .3, t + i * 11_000_000).aspect);
  assert.equal(aspects.size, Object.keys(ASPECTS).length, 'alle Strömungen kommen vor');
  const night = { night: true, weather: 'clear' as const }, day = { night: false, weather: 'clear' as const };
  assert(mobSkyMod('demon', night).atk > 1 && mobSkyMod('demon', night).exp > 1 && mobSkyMod('demon', day).atk === 1, 'Nachts sind Dämonen stärker');
  assert(mobSkyMod('robot', { night: false, weather: 'storm' }).atk > 1, 'Sturm stärkt Maschinen');
  assert(gatherBonus('herb', { night: true, weather: 'rain', aspect: 'wild' }).extra === 2, 'Zusatzertrag ist begrenzt');
  assert.equal(gatherBonus('herb', { night: true, weather: 'clear', aspect: 'iron' }).rare, 'm_rare_moon');
  assert.equal(gatherBonus('ore', { night: false, weather: 'storm', aspect: 'iron' }).rare, 'm_rare_star');
  assert.equal(gatherBonus('fish', { night: false, weather: 'clear', aspect: 'iron' }).extra, 0);
  ok('Himmel: Tageszeit/Wetter/Strömung');
}

// ---- Spuren: Datenschutz, Verzögerung, begrenzter Speicher ----
{
  clearTraces();
  const t0 = 1_800_000_000_000, lat = 51.5, lon = 9.9;
  for (let i = 0; i < 4; i++) recordTrace('combat', lat + i * 1e-6, lon, 'a', 1, t0);
  const me = { id: 'a' } as any, other = { id: 'b' } as any;
  assert.equal(traceObjects(me, lat, lon, 1200, t0 + TRACE.delayMs + 1).length, 0, 'eigene Spuren allein werden nicht gezeigt');
  assert.equal(traceObjects(other, lat, lon, 1200, t0 + 1000).length, 0, 'Spuren erscheinen erst nach einer Verzögerung');
  const shown = traceObjects(other, lat, lon, 1200, t0 + TRACE.delayMs + 1);
  assert.equal(shown.length, 1);
  const cell = shown[0];
  assert(Math.abs(cell.lat - lat) < .0025 && haversine(lat, lon, cell.lat, cell.lon) > 0, 'nur Zellmittelpunkt');
  assert(!JSON.stringify(cell).includes('"a"') && !('by' in (cell.extra ?? {})), 'keine Spieler-IDs');
  recordTrace('combat', lat, lon, 'c', 1, t0 + 1000);
  assert.equal(traceObjects(me, lat, lon, 1200, t0 + 2000).length, 1, 'mehrere Beteiligte: sofort sichtbar');
  assert.equal(traceObjects(other, lat, lon, 1200, t0 + TRACE.lifeMs + 5000).length, 0, 'Spuren verblassen');
  for (let i = 0; i < 40; i++) recordTrace('gather', lat + i * .01, lon, 'z', 5, t0);
  assert(traceObjects(other, lat, lon, 50_000, t0 + TRACE.delayMs + 1).length <= TRACE.maxShown, 'begrenzte Anzahl');
  const base = 15 * 60e3;
  const first = harvestRegen(10, 10, base, t0), many = Array.from({ length: 12 }, () => harvestRegen(10, 10, base, t0)).at(-1)!;
  assert(first >= base && many > first && many <= base * 2, 'wiederholtes Ernten verlängert die Nachwachszeit (max. ×2)');
  assert.equal(harvestRegen(10, 10, base, t0 + 2 * 3600e3), Math.round(base * (1 + 1 / 8)), 'Erholung über die Zeit');
  clearTraces();
  ok('Spuren: Datenschutz und Begrenzung');
}

// ---- Weltereignisse ----
const store = new MemoryStore();
const core = await createCore(store, { verifySession });
const wall = Date.now;
try {
  const base = wall();
  let found: { lat: number; lon: number; at: number } | undefined;
  const patch = (lat: number, lon: number, fill: number) => { const tile = tileXY(lat, lon); for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) setTerrainTile({ x: tile.x + dx, y: tile.y + dy, grid: new Uint8Array(4096).fill(fill), pois: [], places: [], buildings: 200, shares: [], at: base }); };
  // Ländliches Gebiet fern aller Städte: Ereignisse und Ressourcen müssen auch dort entstehen.
  const lat0 = 47.2, lon0 = 12.4;
  patch(lat0, lon0, T.forest);
  for (let gy = 0; gy < 8 && !found; gy++) for (let gx = 0; gx < 8 && !found; gx++) for (let step = 0; step < 9 && !found; step++) {
    const lat = lat0 + gy * .012, lon = lon0 + gx * .012, at = base + step * 10 * 60e3;
    const e = scheduledEvents(lat, lon, 1100, at).find(x => x.endsAt - at > 50 * 60e3 && x.startsAt <= at);
    if (e) found = { lat: e.lat, lon: e.lon, at };
  }
  assert(found, 'auch ländliche Gebiete erhalten Ereignisse');
  Date.now = () => found!.at;
  const at = found.at;
  const sched = scheduledEvents(found.lat, found.lon, 400, at)[0];
  assert.equal(sched.theme === 'nature' || sched.theme === 'ancient', true, 'Waldgelände: Natur oder Ruinen');
  assert(!scheduledEvents(found.lat, found.lon, 400, at + WORLD_EVENT.windowMs * 5).some(e => e.key === sched.key), 'Ereignisse laufen ab');
  // Unsichere Orte (Wasser, Industrie, Fels) erhalten nie Ereignisse
  { const w = patchedCount(T.water), i = patchedCount(T.industrial), r = patchedCount(T.rock); assert.deepEqual([w, i, r], [0, 0, 0]); patch(lat0, lon0, T.forest); }
  function patchedCount(fill: number) { patch(60.1, 20.1, fill); let n = 0; for (let k = 0; k < 6; k++) n += scheduledEvents(60.1, 20.1, 2500, base + k * 90 * 60e3).length; return n; }
  // Städtische Gelände erzeugen urbane Ereignisse
  patch(52.9, 11.9, T.residential);
  const urban = new Set<string>(); for (let k = 0; k < 30; k++) for (const e of scheduledEvents(52.9, 11.9, 3000, base + k * 90 * 60e3)) urban.add(e.theme);
  assert(urban.has('urban'), 'Wohngebiete erzeugen urbane Anomalien');
  patch(lat0, lon0, T.forest);
  ok('Ereignisplan: ländlich, sicher, thematisch');

  const make = async (name: string, level: number) => {
    const client = new Client();
    core.onConnection(client);
    assert.equal((await client.request('resume', { token: name })).t, 'ok');
    const { id } = await client.request('createChar', { name, cls: 'archer', look: { gender: 'm', face: 1, body: 1, hair: 2, hairColor: '#aa3311', tattoo: 0, skin: '#e0b090' } });
    assert.equal((await client.request('enter', { id })).t, 'ok');
    const p = G.players.get(id)!;
    p.c.level = level;
    await client.request('geoConsent', { on: true, gps: true });
    assert.equal((await client.request('geoPos', { lat: found!.lat, lon: found!.lon, acc: 10, mode: 'gps' })).t, 'ok');
    return { client, p };
  };
  const a = await make('Aveline', 20), b = await make('Borwin', 20);
  const objects = (p = a.p) => geoObjects(found!.lat, found!.lon, 600, Date.now(), p.c.level, p.c.geoMobCooldowns, []);
  const goTo = (p: typeof a.p, o: { lat: number; lon: number }) => { Object.assign(p.geo!, { lat: o.lat, lon: o.lon }); };
  const marker = objects().find(o => o.k === 'event' && o.extra.we === sched.key);
  assert(marker && marker.extra.stage === 1 && marker.r === WORLD_EVENT.radiusM, 'Ereignismarker mit Phase 1');
  assert.equal(JSON.stringify(marker).includes(a.p.id), false);

  // Phase 1: sechs Brutwesen besiegen (zwei Spieler teilen den Fortschritt)
  const fight = async (who: typeof a, id: string) => {
    const o = objects(who.p).find(x => x.id === id)!;
    assert(o, 'Objekt vorhanden ' + id);
    goTo(who.p, o);
    const r = await who.client.request('geoInteract', { id });
    assert.equal(r.t, 'ok', JSON.stringify(r));
    const m = locOf(who.p).mobs.find(x => x.uid === who.p.mapEncounter!.target)!;
    assert.deepEqual(m.we, { key: sched.key, slot: Number(o.extra.slot) });
    m.atkAt = Infinity;
    damageMob(who.p, m, m.hp + (m.guard ?? 0), false, 'phys');
    await who.client.request('ping');
    who.p.combatUntil = 0;
    who.p.c.hp = who.p.st.maxHp;
  };
  for (let i = 0; i < WORLD_EVENT.goals[0]; i++) {
    const mob = objects().find(o => o.k === 'mob' && o.extra?.worldEvent === sched.key);
    assert(mob, 'Brutwesen vorhanden');
    await fight(i % 2 ? b : a, mob.id);
  }
  let st = worldEventState(sched.key)!;
  assert.equal(st.stage, 2, 'nach sechs Kämpfen beginnt Phase 2');
  assert.equal(st.lvl, 20, 'Ereignislevel folgt dem ersten Teilnehmer');
  assert.equal(st.contrib[a.p.id].pts, 30);
  assert.equal(st.contrib[b.p.id].pts, 30);
  assert(!objects().some(o => o.k === 'mob' && o.extra?.worldEvent), 'Phase-1-Gegner verschwinden');
  const sameMarker = objects().find(o => o.k === 'event')!;
  assert.equal(sameMarker.extra.stage, 2);

  // Phase 2: vier Knoten lösen – ohne Berufsstufe/Werkzeug, aber nur einmal je Knoten
  for (let i = 0; i < WORLD_EVENT.goals[1]; i++) {
    const node = objects().find(o => o.k === 'node' && o.extra?.worldEvent === sched.key)!;
    assert(node, 'Knoten vorhanden');
    const who = i % 2 ? b : a;
    goTo(who.p, node);
    const r = await who.client.request('geoInteract', { id: node.id });
    assert.equal(r.t, 'ok', JSON.stringify(r));
    await who.client.request('ping');
    const again = await who.client.request('geoInteract', { id: node.id });
    assert.equal(again.t, 'err', 'ein Knoten wird nur einmal geerntet');
  }
  st = worldEventState(sched.key)!;
  assert.equal(st.stage, 3);
  assert.equal(st.contrib[a.p.id].pts, 58);

  // Phase 3: kooperativer Wächter, Leben wächst mit der Gruppe
  const boss = objects().find(o => o.id === 'web:' + sched.key)!;
  assert(boss && boss.lvl === 22 && boss.extra.regionalEvent === 'worldevent');
  goTo(a.p, boss); goTo(b.p, boss);
  assert.equal((await a.client.request('geoInteract', { id: boss.id })).t, 'ok');
  const instance = a.p.dungeon!.dungeon;
  const wm = instance.mobs.find(m => !m.add)!;
  const solo = wm.maxHp;
  assert.equal((await b.client.request('geoInteract', { id: boss.id })).t, 'ok');
  assert(b.p.dungeon?.dungeon === instance, 'gleiche Instanz');
  assert.equal(wm.maxHp, Math.round(solo * (1 + WORLD_EVENT.groupHp)), 'Lebenspunkte skalieren mit der Gruppengröße');
  assert.equal(instance.challenge?.weId, sched.key);
  a.p.auto = b.p.auto = false;
  damageMob(a.p, wm, Math.round(wm.maxHp / 2), false, 'phys');
  damageMob(b.p, wm, wm.hp + (wm.guard ?? 0), false, 'phys');
  await Promise.all([a, b].map(x => x.client.request('ping')));
  st = worldEventState(sched.key)!;
  assert(st.done, 'Ereignis abgeschlossen');
  assert(!objects().some(o => o.id === 'web:' + sched.key), 'Boss verschwunden');
  assert.equal(objects().find(o => o.k === 'event')?.extra.done, true, 'Marker bleibt für die Abholung');

  // Belohnung genau einmal
  const goldBefore = a.p.c.gold, coreId = EVENT_THEMES[sched.theme].core;
  const list = await a.client.request('weList');
  const view = list.events.find((e: any) => e.key === sched.key);
  assert(view && view.status === 'ready' && view.reward && view.board.length === 2 && view.mine >= 58);
  const claim = await a.client.request('weClaim', { key: sched.key });
  assert.equal(claim.t, 'ok', JSON.stringify(claim));
  await a.client.request('ping');
  assert(a.p.c.gold >= goldBefore + claim.gold, 'Gold');
  assert(a.p.c.inventory.some(i => i.id === coreId) && ITEMS[coreId], 'Ereigniskern');
  const again2 = await a.client.request("weClaim", { key: sched.key });
  assert.match(again2.err, /bereits/, 'keine doppelte Belohnung');
  const afterReconnect = (await store.get('chars', a.p.id)).weClaimed;
  assert(afterReconnect?.[sched.key], 'Abholung ist gespeichert');
  const late = await make('Cedric', 20);
  assert.match((await late.client.request('weClaim', { key: sched.key })).err, /Beitragspunkte/);
  ok('Dreiphasiges Ereignis: Kämpfe, Ernte, Gruppenboss, einmalige Belohnung');

  // Persistenz: Zustand überlebt Neustart
  Date.now = () => at + 10_000;
  tickWorldEvents(at + 10_000);
  await new Promise(resolve => setTimeout(resolve, 20));
  const saved = await store.get('wevents', sched.key);
  assert(saved && saved.done && saved.contrib[a.p.id].pts >= 58);
  await restoreWorldEvents();
  assert.equal(worldEventState(sched.key)!.stage, 3);
  ok('Persistenz der Ereignisse');

  // Benachrichtigung in der Nähe: ein zweites, noch offenes Ereignis
  let second: { key: string; lat: number; lon: number } | undefined;
  patch(lat0 + .4, lon0, T.grass);
  for (let gy = 0; gy < 10 && !second; gy++) for (let gx = 0; gx < 10 && !second; gx++) {
    const e = scheduledEvents(lat0 + .4 + gy * .012, lon0 + gx * .012, 1100, at + 20_000).find(x => x.key !== sched.key);
    if (e) second = e;
  }
  assert(second, 'zweites Ereignis im Testgebiet');
  const notice = await make('Dorian', 5);
  const chat: any[] = [];
  const orig = notice.client.send.bind(notice.client);
  notice.client.send = (d: string) => { const m = JSON.parse(d); if (m.t === 'chat') chat.push(m); orig(d); };
  Object.assign(notice.p.geo!, { lat: second.lat, lon: second.lon });
  Date.now = () => at + 20_000;
  tickWorldEvents(at + 40_000);
  assert(chat.some(m => /Weltereignis in der Nähe/.test(m.text)), 'Hinweis auf nahes Ereignis');
  const count = chat.length;
  tickWorldEvents(at + 60_000);
  assert.equal(chat.length, count, 'jedes Ereignis wird nur einmal gemeldet');
  ok('Benachrichtigung in der Nähe');

  // Ländliche Gebiete: mindestens zwei Ressourcenpunkte im Umkreis; Nachtwesen nur nachts
  const nodeSpots = Array.from({ length: 12 }, (_, i) => [lat0 + .02 + i * .0107, lon0 + .03 + i * .0131] as const);
  for (const [la, lo] of nodeSpots) {
    const nodes = geoObjects(la, lo, 600, at, 20, undefined, []).filter(o => o.k === 'node' && haversine(la, lo, o.lat, o.lon) <= 230);
    assert(nodes.length >= 2, `ländliche Ressourcen bei ${la.toFixed(4)},${lo.toFixed(4)}: ${nodes.length}`);
  }
  const phase = (n: number) => base - (base % BAL.dayLengthMs) + n * BAL.dayLengthMs;
  const nightAt = phase(10) + Math.floor(BAL.dayLengthMs * .05), dayAt = phase(10) + Math.floor(BAL.dayLengthMs * .5);
  const nm = (t: number) => { let n = 0; for (const [la, lo] of nodeSpots) n += geoObjects(la, lo, 900, t, 20, undefined, []).filter(o => o.id.startsWith('nm:')).length; return n; };
  assert(nm(nightAt) > 0 && nm(dayAt) === 0, 'Nachtwesen erscheinen nur nachts');
  const nightMob = (() => { for (const [la, lo] of nodeSpots) { const o = geoObjects(la, lo, 900, nightAt, 20, undefined, []).find(x => x.id.startsWith('nm:')); if (o) return o; } })()!;
  assert(/^Nachtwesen/.test(nightMob.name) && ['magic', 'beast', 'demon'].includes(nightMob.fam!));
  ok('Ländliche Ressourcen, Nachtwesen, Strömung');
} finally {
  Date.now = wall;
  await core.shutdown();
}
void BAL;
