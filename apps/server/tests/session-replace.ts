// Regression: „Zuerst Charakter abmelden“ / „Charakter ist bereits online“ dürfen Spieler nie aussperren.
import assert from 'node:assert/strict';
import { verifySession } from './session-fixture';
import { createCore, type SockLike } from '../src/core';
import { G } from '../src/state';
import { MemoryStore } from '../src/store';

class Client implements SockLike {
  readyState = 1; got: any[] = [];
  private receive?: (data: string) => void; private closeListener?: () => void; private seq = 0; private replies = new Map<number, (r: any) => void>();
  on(event: 'message' | 'close', listener: (data?: any) => void) { if (event === 'message') this.receive = listener; else this.closeListener = listener as () => void; }
  close() { if (this.readyState === 1) { this.readyState = 3; this.closeListener?.(); } }
  send(data: string) { const m = JSON.parse(data); this.got.push(m); this.replies.get(m.rid)?.(m); }
  /** Netzabbruch ohne sauberes Schließen auf dem Server: der Server merkt es erst später. */
  halfOpen() { this.receive = undefined; }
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
const store = new MemoryStore();
const core = await createCore(store, { verifySession });
const open = async (token: string) => { const c = new Client(); core.onConnection(c); assert.equal((await c.request('resume', { token })).t, 'ok'); return c; };

const a = await open('sessiontester');
const idA = (await a.request('createChar', { name: 'Alpha', cls: 'archer', look })).id;
const idB = (await a.request('createChar', { name: 'Beta', cls: 'tank', look })).id;
assert.equal((await a.request('enter', { id: idA })).t, 'ok');

// 1. Wiederholtes enter (verlorene Antwort) → dieselbe Sitzung, kein Fehler.
const again = await a.request('enter', { id: idA });
assert.equal(again.t, 'ok', 'wiederholtes enter: ' + again.err); assert.equal(again.char.id, idA);
assert.equal([...G.players.values()].filter(p => p.id === idA).length, 1);

// 2. Charakterwechsel auf derselben Verbindung ohne manuelles Abmelden; A wird gespeichert und freigegeben.
G.players.get(idA)!.c.gold += 777;
const switched = await a.request('enter', { id: idB });
assert.equal(switched.t, 'ok', 'Wechsel: ' + switched.err);
assert.equal(G.players.has(idA), false, 'bisheriger Charakter freigegeben');
assert.equal(G.chars.get(idA)!.gold >= 777, true, 'Fortschritt vor dem Wechsel gesichert');

// 3. Zweites Gerät übernimmt denselben Charakter: Speicherung, kein Doppelspieler, altes Gerät wird benachrichtigt und getrennt.
const pB = G.players.get(idB)!; pB.c.gold += 1234; const goldBefore = pB.c.gold; const itemsBefore = pB.c.inventory.length;
const second = await open('sessiontester');
const takeover = await second.request('enter', { id: idB });
assert.equal(takeover.t, 'ok', 'Übernahme: ' + takeover.err);
assert.equal(takeover.char.gold, goldBefore, 'Fortschritt bleibt erhalten'); assert.equal(takeover.char.inventory.length, itemsBefore, 'keine Duplikate');
assert(a.got.some(m => m.t === 'replaced'), 'altes Gerät erhält „replaced“'); assert.equal(a.readyState, 3);
const live = G.players.get(idB)!; assert.notEqual(live, pB); assert.equal(live.online, true); assert.equal(pB.online, false);
assert.equal([...G.players.values()].filter(p => p.id === idB).length, 1);
assert.equal(G.chars.get(idB)!.gold, goldBefore);
// Schließen der alten Verbindung darf die neue Sitzung nicht beenden.
await new Promise(r => setTimeout(r, 50));
assert.equal(G.players.get(idB)?.online, true, 'neue Sitzung bleibt nach dem Schließen der alten');
assert.equal((await a.request('chat', { ch: 'local', text: 'x' }).catch(() => ({ t: 'err' }))).t, 'err');

// 4. Halbtotes Socket (Netzverlust): Wiedereintritt klappt sofort, ohne auf den Heartbeat zu warten.
second.halfOpen();
const third = await open('sessiontester');
const recovered = await third.request('enter', { id: idB });
assert.equal(recovered.t, 'ok', 'Wiedereintritt nach Netzverlust: ' + recovered.err);
assert.equal(G.players.get(idB)!.ws, third);

// 5. Fremdes Konto kann den Charakter nicht übernehmen.
const intruder = await open('intruder');
assert.equal((await intruder.request('enter', { id: idB })).err, 'Nicht gefunden');
assert.equal(G.players.get(idB)!.ws, third);

// 6. Ordentliches Schließen speichert und gibt frei; erneutes Betreten funktioniert sofort.
third.close(); await new Promise(r => setTimeout(r, 100));
assert.equal(G.players.has(idB), false);
const fourth = await open('sessiontester');
assert.equal((await fourth.request('enter', { id: idB })).t, 'ok');
console.log('✓ Sitzungen: Wiederholung, Wechsel, Geräteübernahme, Netzverlust, Kontotrennung, Freigabe');
process.exit(0);
