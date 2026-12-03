// Regression: GPS-Filter (Drift/Ausreißer/adaptive Rate) und adaptive Grafikstufen.
import assert from 'node:assert/strict';
import { GpsFilter, meters } from '../src/geo/gps-filter';
import { PerfGovernor } from '../src/perf';

const lat0 = 52.2625, lon0 = 10.5267, mLat = 1 / 111320;
const at = (north: number, t: number, acc = 8) => ({ lat: lat0 + north * mLat, lon: lon0, acc, t });

// Erster brauchbarer Fix geht durch, unbrauchbare nicht.
let f = new GpsFilter();
assert.equal(f.accept(at(0, 0, 400)).send, false, 'sehr ungenau verworfen');
assert.equal(f.accept(at(0, 1000)).send, true, 'erster Fix');

// Stand-Jitter innerhalb der Genauigkeit wird nicht gesendet, nur Heartbeat.
f = new GpsFilter(); f.accept(at(0, 0));
let sent = 0; for (let t = 1; t <= 14; t++) if (f.accept(at(t % 2 ? 2 : -2, t * 1000)).send) sent++;
assert.equal(sent, 0, 'Jitter nicht gesendet');
assert.equal(f.accept(at(1, 16000)).send, true, 'Heartbeat im Stand');

// Ausreißer (Sprung 2 km in 1 s) wird verworfen, nach 3 konsistenten Fixes akzeptiert (echter Standortwechsel, z. B. Zug nach Tunnel).
f = new GpsFilter(); f.accept(at(0, 0));
const v1 = f.accept(at(2000, 1000)); assert.deepEqual(v1.send, false); assert.equal((v1 as any).reason, 'outlier');
f.accept(at(2000, 2000)); const v3 = f.accept(at(2000, 3000));
assert.equal(v3.send, true, 'nach 3 konsistenten Fixes neu verankert');

// Gehen: Fixes werden bei ca. 2 s Takt gesendet, nicht jede Sekunde.
f = new GpsFilter(); f.accept(at(0, 0)); let walked = 0;
for (let t = 1; t <= 20; t++) if (f.accept(at(t * 1.4, t * 1000)).send) walked++;
assert.ok(walked >= 5 && walked <= 11, 'Gehtakt gedrosselt (nicht jede Sekunde), war ' + walked);
assert.ok(f.interval() >= 1000 && f.interval() <= 2000);
assert.ok(Math.abs(meters(at(0, 0), at(100, 0)) - 100) < 1);

// Adaptive Grafik: bricht die Bildrate ein, sinkt die Stufe; stabil → langsame Erholung; Akkusparen begrenzt.
const p = new PerfGovernor();
for (let i = 0; i < 3; i++) p.sample(15); assert.equal(p.level, 1);
for (let i = 0; i < 6; i++) p.sample(10); assert.equal(p.level, 3, 'tiefste Stufe erreicht');
for (let i = 0; i < 40; i++) p.sample(10); assert.equal(p.level, 3, 'nicht unter die tiefste Stufe');
for (let i = 0; i < 11; i++) p.sample(60); assert.equal(p.level, 3, 'Hysterese: nicht sofort erholen');
p.sample(60); assert.equal(p.level, 2);
const b = new PerfGovernor(); b.setBatterySaver(true); assert.equal(b.level, 2, 'Akkusparen');
for (let i = 0; i < 100; i++) b.sample(60); assert.equal(b.level, 2, 'Akkusparen bleibt');
b.setBatterySaver(false); for (let i = 0; i < 24; i++) b.sample(60); assert.equal(b.level, 0, 'Erholung nach Laden');
const q = new PerfGovernor(); q.setFloor(1); for (let i = 0; i < 100; i++) q.sample(60); assert.equal(q.level, 1, 'Nutzerwahl "niedrig" bleibt');
console.log('✓ GPS-Filter und adaptive Grafikstufen');
{
  const g = new PerfGovernor(); g.setUserSaver(true); assert.equal(g.level, 2, 'Manueller Akkusparmodus');
  g.setBatterySaver(true); g.setBatterySaver(false); assert.equal(g.level, 2, 'Manueller Modus bleibt trotz Akku-Auto aus');
  g.setUserSaver(false); for (let i = 0; i < 30; i++) g.sample(60); assert.equal(g.level, 0, 'Erholung nach Abschalten');
}
