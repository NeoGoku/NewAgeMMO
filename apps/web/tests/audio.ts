// Audio-Engine: Asset-Vollständigkeit, Stimmenlimit, Wiederholungsschutz, Musikwahl, Stumm/Hintergrund.
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public/audio/', import.meta.url));
const started: { name: string }[] = [];
let time = 0, states: string[] = [];
class Node_ { connect(n: unknown) { return n; } disconnect() {} gain = { value: 1, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {}, linearRampToValueAtTime() {} }; }
class FakeSource extends Node_ { buffer: { duration: number } | null = null; loop = false; playbackRate = { value: 1 }; onended: (() => void) | null = null; start() { started.push({ name: (this.buffer as any).__n }); } stop() { setTimeout(() => this.onended?.(), 0); } }
class FakeCtx {
  state = 'suspended'; destination = new Node_(); onstatechange: (() => void) | null = null;
  get currentTime() { return time; }
  createGain() { return new Node_(); } createBufferSource() { return new FakeSource(); } createDynamicsCompressor() { const n = new Node_() as any; for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = { value: 0 }; return n; }
  createBuffer() { return { duration: .3 }; }
  decodeAudioData(data: ArrayBuffer, ok: (b: unknown) => void) { ok({ duration: .3, __n: data.byteLength }); }
  resume() { this.state = 'running'; states.push('resume'); return Promise.resolve(); } suspend() { this.state = 'suspended'; states.push('suspend'); return Promise.resolve(); }
}
const g = globalThis as any;
g.AudioContext = FakeCtx; g.document = { hidden: false, addEventListener() {} }; g.addEventListener = () => {}; g.removeEventListener = () => {};
g.fetch = async (url: string) => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(String(url).length) });
const { audio, SFX_VARIANTS } = await import('../src/audio.ts');

// 1) Alle referenzierten Dateien existieren und bleiben klein.
for (const [name, n] of Object.entries(SFX_VARIANTS)) for (let i = 1; i <= n; i++) {
  const f = `${root}sfx/${name}${i}.mp3`;
  assert.ok(existsSync(f), `fehlt: sfx/${name}${i}.mp3`);
  assert.ok(statSync(f).size < 120_000, `zu groß: ${name}${i}`);
}
for (const f of ['explore', 'meadow', 'night', 'dungeon', 'dark', 'combat', 'boss']) assert.ok(existsSync(`${root}music/${f}.mp3`), `Musik fehlt: ${f}`);
for (const f of ['rain', 'wind', 'birds', 'dungeon']) assert.ok(existsSync(`${root}amb/${f}.mp3`), `Ambiente fehlt: ${f}`);

// 2) Ohne Entsperren bleibt alles stumm.
audio.sfx('click'); assert.equal(started.length, 0);
audio.unlock(); await new Promise(r => setTimeout(r, 20));
assert.ok(audio.running);
started.length = 0;

// 3) Effekte: erst laden, dann spielen; Mindestabstand und Stimmenlimit je Effekt.
audio.sfx('hit'); await new Promise(r => setTimeout(r, 20)); // lädt Variante
const hitStart = started.length;
for (let i = 0; i < 20; i++) audio.sfx('hit');
assert.ok(started.length - hitStart <= 1, 'Mindestabstand verletzt');
time += 1; const before = started.length;
for (let i = 0; i < 6; i++) { time += .2; audio.sfx('step'); }
await new Promise(r => setTimeout(r, 30));
assert.ok(started.length - before <= 6);

// 4) Lautstärken getrennt, geklemmt und persistierbar.
audio.setVolumes({ master: 2, music: -1, ui: .3, sfx: .5, ambience: .1 });
assert.deepEqual({ ...audio.volumes }, { master: 1, music: 0, ambience: .1, sfx: .5, ui: .3 });
audio.setVolumes({ music: .5 });

// 5) Stumm blockiert Wiedergabe und suspendiert den Kontext (Akku).
audio.muted = true; time += 2;
const muted = started.length; audio.sfx('crit'); await new Promise(r => setTimeout(r, 20));
assert.equal(started.length, muted, 'stumm darf nichts spielen');
await new Promise(r => setTimeout(r, 1700));
assert.ok(states.includes('suspend'), 'Kontext sollte suspendiert werden');
audio.muted = false; await new Promise(r => setTimeout(r, 20));
assert.ok(audio.running, 'Entstummen setzt fort');

// 6) Musikwahl nach Ort/Kampf (startet geladene Schleifen, Hintergrund stoppt sie).
const loops0 = started.length;
audio.startMusic('forest'); await new Promise(r => setTimeout(r, 30));
assert.ok(started.length > loops0, 'Musik startet');
audio.setCombat(true, true); await new Promise(r => setTimeout(r, 30));
audio.setCombat(false); audio.stopMusic();
console.log('audio ok');
process.exit(0);
