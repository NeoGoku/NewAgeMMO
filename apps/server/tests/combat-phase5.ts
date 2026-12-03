import assert from 'node:assert/strict';
import { verifySession } from './session-fixture';
import { createCore, type SockLike } from '../src/core';
import { damageMob, locOf, mobTick, spawnMob, scaledMobDef, synergyBonus, useSkill, worldTick } from '../src/game';
import { enterScene } from '../src/world';
import { CLASSES, MOBS, SKILLS, SYNERGY_TEXT } from '@nam/game-data';
import { CLASS_IDS } from '@nam/shared';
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


// 1. Klassenbalance: Schadensfertigkeiten-Rotation (ohne Ausrüstung) – Schadensklassen eng beieinander, Unterstützer nicht abgehängt.
const dmgKinds = new Set(['dmg', 'aoe', 'dot', 'drain', 'multi', 'execute', 'stun']);
for (const L of [1, 10, 25, 50, 75, 100]) {
  const dps: Record<string, number> = {};
  for (const cls of CLASS_IDS) { let d = 1 / 1.5; for (const s of CLASSES[cls].skills.filter(x => x.lvl <= L && !x.mastery && !x.specialization && dmgKinds.has(x.kind))) d += s.pow * (s.kind === 'multi' ? s.n ?? 3 : 1) / Math.max(s.cd, 1.2); dps[cls] = d; }
  const core5 = ['dark_mage', 'light_mage', 'archer', 'shield_sword', 'dual_sword'].map(c => dps[c]);
  assert(Math.max(...core5) / Math.min(...core5) <= 1.35, `Schadensklassen Lv${L}: Spreizung ${(Math.max(...core5) / Math.min(...core5)).toFixed(2)}`);
  for (const c of ['healer', 'summoner', 'tank']) assert(dps[c] / Math.max(...core5) >= .3, `${c} Lv${L} nicht abgehängt`);
}
for (const cls of CLASS_IDS) assert(SYNERGY_TEXT[cls] && CLASSES[cls].desc.includes('Synergie'), cls + ' hat Synergie');
// 2. Begegnung aufsetzen
const store = new MemoryStore();
const core = await createCore(store, { verifySession });
const client = new Client();
core.onConnection(client);
assert.equal((await client.request('resume', { token: 'Kaempfer' })).t, 'ok');
const { id } = await client.request('createChar', { name: 'Kaempfer', cls: 'summoner', look: { gender: 'm', face: 1, body: 1, hair: 2, hairColor: '#aa3311', tattoo: 0, skin: '#e0b090' } });
assert.equal((await client.request('enter', { id })).t, 'ok');
const p = G.players.get(id)!; p.c.tut = { step: 0, done: true }; p.c.level = 40; p.c.hp = 1e6;
enterScene(p, 'stadtpark'); const l = locOf(p);
const mk = (def = 'rat', lvl = 40) => { const m = spawnMob(l, def, true, { x: 70, y: 70 }); m.def = scaledMobDef(MOBS[def], lvl); m.lvl = lvl; m.maxHp = m.hp = m.def.hp * 100; m.mapEncounter = p.mapEncounter = { target: m.uid, origin: 'stadtpark', mobPosition: { lat: 0, lon: 0 }, finish: () => {} } as any; m.threat[p.id] = 1; p.target = m.uid; return m; };
const fxOn = (m: any, k: string, v = .2) => m.fx.push({ k, until: Date.now() + 5000, v, src: 't' });
// 3. Synergien: Grundbonus, je Schwächung, Obergrenze, Beschwörer-Bund
let m = mk(); p.summons = []; p.c.activePet = null as any; p.c.choices.specialization = undefined as any; p.fx = [];
assert.equal(synergyBonus(p, m), 0, 'ohne Schwächung kein Bonus');
fxOn(m, 'vuln'); assert(Math.abs(synergyBonus(p, m) - .08) < 1e-9, 'Schwachstelle +8 %');
for (const k of ['weak', 'slow', 'dot', 'stun']) fxOn(m, k); assert(synergyBonus(p, m) <= .7 && synergyBonus(p, m) >= .24, 'Schwächungen gedeckelt bei 3');
m = mk(); p.summons = [{ kind: 'wolf', until: Date.now() + 9e3, next: 0, pow: 1 }, { kind: 'golem', until: Date.now() + 9e3, next: 0, pow: 1 }];
assert(Math.abs(synergyBonus(p, m) - .12) < 1e-9, 'Beschwörer-Bund +6 % je Beschwörung');
// 4. Bossschild absorbiert, bricht und betäubt
m = mk(); m.guard = 500; m.fx.push({ k: 'guard', until: Date.now() + 9e5, v: 1 }); const hp0 = m.hp;
damageMob(p, m, 300, false, 'phys'); assert.equal(m.hp, hp0, 'Schild absorbiert'); assert.equal(m.guard, 200);
damageMob(p, m, 450, false, 'phys'); assert.equal(m.guard, 0); assert.equal(m.hp, hp0 - 250, 'Rest geht durch'); assert(m.fx.some((f: any) => f.k === 'stun'), 'Schildbruch betäubt');
assert(!m.fx.some((f: any) => f.k === 'guard'), 'Schildanzeige entfernt');
// 5. Unterbrechen: Betäubung während Windup löscht ihn und macht verwundbar
m = mk('alpha_rat'); m.windup = { s: { k: 'heavy', every: 1, pow: 2 }, until: Date.now() + 1400, tgt: p.id } as any; fxOn(m, 'stun', 1);
mobTick(m, l, Date.now(), .25); assert(!m.windup, 'Windup unterbrochen'); assert(m.fx.some((f: any) => f.k === 'vuln' && f.v >= .2), 'Aus dem Takt: verwundbar');
// 6. Neue Gegnerfertigkeiten sind verdrahtet
for (const [id2, kind] of [['cultist', 'poison'], ['moor_witch', 'weaken'], ['bandit', 'bleed']] as const) assert(MOBS[id2].skills.some(s => s.k === kind), id2 + ' nutzt ' + kind);
console.log('✓ Kampf: Klassenbalance 1–100, Synergien, Bossschild, Unterbrechen, neue Gegnerfertigkeiten');
process.exit(0);
