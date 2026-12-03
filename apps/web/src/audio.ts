// Audio-Engine (Phase 3): CC0-Clips (docs/ASSET_LICENSES.md) über getrennte Busse
// (Musik / Effekte / Oberfläche / Umgebung) mit Limiter, Stimmenbegrenzung und Wiederholungsschutz.
// Alle Dateien werden erst bei Bedarf geladen, dekodiert und gecacht (Service Worker: CacheFirst).
// Das Spiel bleibt ohne Web Audio spielbar.
export type Volumes = { master: number; music: number; ambience: number; sfx: number; ui: number };
export const AUDIO_DEFAULTS: Volumes = { master: .8, music: .5, ambience: .5, sfx: .8, ui: .6 };

/** Anzahl Varianten je Effekt (Dateien `sfx/<name><1..n>.mp3`, erzeugt von scripts/build-audio.py). */
export const SFX_VARIANTS: Record<string, number> = {
  click: 4, hover: 2, error: 2, notify: 2, chat: 2, equip: 3, hit: 4, crit: 3, miss: 3, whoosh: 1, block: 3, blade: 3, heal: 3, levelup: 2, buff: 2,
  summon: 2, coin: 4, loot: 3, die: 1, quest: 3, craft: 3, gather: 3, travel: 2, step: 5, cast_shadow: 2, cast_light: 3, cast_fire: 4, cast_ice: 4,
  cast_nature: 3, cast_arcane: 2, cast_phys: 3, cast_holy: 2, cast_water: 3, cast_wind: 3, boss: 3, mob_hurt: 5, mob_die: 2, mob_roar: 5, pet: 5,
};
const UI_SOUNDS = new Set(['click', 'hover', 'error', 'notify', 'chat']);
/** Mindestabstand je Effekt (s), maximale Gleichzeitigkeit je Effekt und Pegel (Relativ-Lautstärke). */
const RULES: Record<string, { gap: number; max: number; gain: number }> = {
  step: { gap: .28, max: 1, gain: .5 }, hit: { gap: .09, max: 2, gain: .9 }, crit: { gap: .12, max: 2, gain: 1 }, miss: { gap: .15, max: 1, gain: .6 },
  block: { gap: .12, max: 1, gain: .9 }, click: { gap: .05, max: 2, gain: .7 }, hover: { gap: .08, max: 1, gain: .35 }, chat: { gap: .3, max: 1, gain: .5 },
  mob_hurt: { gap: .2, max: 2, gain: .8 }, mob_roar: { gap: 1, max: 1, gain: .8 }, coin: { gap: .12, max: 2, gain: .8 }, pet: { gap: 1.2, max: 1, gain: .6 },
};
const DEFAULT_RULE = { gap: .08, max: 2, gain: .85 };
const MAX_VOICES = 14;

type Track = 'explore' | 'meadow' | 'night' | 'dungeon' | 'dark' | 'combat' | 'boss';
const themeGroup: Record<string, 'city' | 'wild' | 'dark' | 'dungeon' | 'arena'> = {
  city: 'city', market: 'city', industrial: 'city', residential: 'city', guild: 'city', park: 'city', harbor: 'city',
  forest: 'wild', mountain: 'wild', moor: 'wild', sky: 'wild', junkyard: 'wild',
  dungeon: 'dungeon', void: 'dark', crystal: 'dark', ruins: 'dark', crater: 'dark', arena: 'arena',
};
const MUSIC_GAIN = .55;
const AMB_LAYERS = ['rain', 'wind', 'birds', 'dungeon'] as const;
type Layer = typeof AMB_LAYERS[number];
const AMB_GAIN = .6;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

interface Voice { src: AudioBufferSourceNode; gain: GainNode; name: string; at: number }
interface Loop { key: string; src: AudioBufferSourceNode; gain: GainNode }

class AudioEngine {
  private ctx?: AudioContext;
  private master?: GainNode;
  private bus?: Record<'music' | 'sfx' | 'ui' | 'amb', GainNode>;
  private vol: Volumes = { ...AUDIO_DEFAULTS };
  private _muted = false;
  private unlocked = false;
  private buffers = new Map<string, AudioBuffer>();
  private pending = new Map<string, Promise<AudioBuffer | undefined>>();
  private failedAt = new Map<string, number>();
  private voices: Voice[] = [];
  private last = new Map<string, number>();
  private lastVariant = new Map<string, number>();
  // Musik- und Umgebungszustand
  private theme?: string;
  private combat = false;
  private boss = false;
  private weather = 'clear';
  private night = false;
  private music?: Loop;
  private musicWant?: Track;
  private layers = new Map<Layer, Loop>();
  private layerWant = new Map<Layer, number>();
  private suspendTimer?: ReturnType<typeof setTimeout>;
  private hidden = false;

  constructor() {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => this.onVisibility());
    addEventListener('pagehide', () => { this.hidden = true; this.suspendSoon(0); });
    addEventListener('pageshow', () => this.onVisibility());
  }

  /** Muss aus einer Nutzergeste aufgerufen werden (Android/iOS-Autoplay-Regeln). Idempotent und billig. */
  unlock() {
    try {
      if (!this.ctx) {
        const env = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext };
        const Context = env.AudioContext || env.webkitAudioContext;
        if (!Context) return;
        const ctx = this.ctx = new Context({ latencyHint: 'interactive' } as AudioContextOptions);
        // Limiter am Ende der Kette verhindert Übersteuern bei vielen gleichzeitigen Effekten.
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -8; limiter.knee.value = 6; limiter.ratio.value = 14; limiter.attack.value = .003; limiter.release.value = .18;
        this.master = ctx.createGain();
        this.master.connect(limiter).connect(ctx.destination);
        const mk = () => { const g = ctx.createGain(); g.connect(this.master!); return g; };
        this.bus = { music: mk(), sfx: mk(), ui: mk(), amb: mk() };
        ctx.onstatechange = () => this.onState();
        this.applyVol(true);
        // iOS: einen stillen Puffer abspielen, damit die Ausgabe sicher freigeschaltet ist.
        try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch { /* */ }
        this.preload();
      }
      this.unlocked = true;
      this.hidden = typeof document !== 'undefined' && document.hidden;
      this.wake();
      this.refresh();
    } catch { /* Audio bleibt optional */ }
  }

  get running() { return this.ctx?.state === 'running'; }
  get muted() { return this._muted; }
  set muted(muted: boolean) {
    this._muted = muted;
    this.applyVol();
    if (muted) this.suspendSoon(1500); else { this.wake(); this.refresh(); }
  }
  get volumes(): Readonly<Volumes> { return this.vol; }

  setVolumes(values: Partial<Volumes>) {
    for (const key of Object.keys(AUDIO_DEFAULTS) as (keyof Volumes)[]) {
      const level = values[key];
      if (typeof level === 'number' && Number.isFinite(level)) this.vol[key] = clamp01(level);
    }
    this.applyVol();
    this.refresh();
  }

  private audible() { return !this._muted && this.vol.master > 0; }

  private applyVol(immediate = false) {
    if (!this.ctx || !this.master || !this.bus) return;
    const at = this.ctx.currentTime;
    const set = (g: GainNode, v: number) => {
      g.gain.cancelScheduledValues(at);
      if (immediate) g.gain.setValueAtTime(v, at); else g.gain.setTargetAtTime(v, at, .04);
    };
    set(this.master, this._muted ? 0 : this.vol.master ** 1.6);
    set(this.bus.music, this.vol.music ** 1.6 * MUSIC_GAIN);
    set(this.bus.amb, this.vol.ambience ** 1.6 * AMB_GAIN);
    set(this.bus.sfx, this.vol.sfx ** 1.6);
    set(this.bus.ui, this.vol.ui ** 1.6);
  }

  // ---- Lebenszyklus: Hintergrund, Unterbrechungen, Akku ----
  private onVisibility() {
    this.hidden = document.hidden;
    if (this.hidden) this.suspendSoon(0);
    else { this.wake(); this.refresh(); }
  }
  private onState() {
    // iOS setzt den Kontext bei Anrufen/Siri auf 'interrupted'; er wird bei der nächsten Geste/Rückkehr fortgesetzt.
    if (!this.ctx || !this.unlocked || this.hidden || !this.audible()) return;
    if (this.ctx.state !== 'running') this.armResume();
  }
  private armResume() {
    const go = () => { removeEventListener('pointerdown', go, true); removeEventListener('touchend', go, true); removeEventListener('keydown', go, true); this.wake(); };
    addEventListener('pointerdown', go, true); addEventListener('touchend', go, true); addEventListener('keydown', go, true);
  }
  private suspendSoon(ms: number) {
    clearTimeout(this.suspendTimer);
    if (!this.ctx) return;
    this.suspendTimer = setTimeout(() => {
      if ((this.hidden || !this.audible()) && this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {});
    }, ms);
  }
  private wake() {
    clearTimeout(this.suspendTimer);
    const ctx = this.ctx;
    if (!ctx || this.hidden || !this.audible() || !this.unlocked) return;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {}).then(() => { if (ctx.state !== 'running') this.armResume(); });
  }

  // ---- Laden / Dekodieren ----
  private load(path: string): Promise<AudioBuffer | undefined> {
    const hit = this.buffers.get(path);
    if (hit) return Promise.resolve(hit);
    const wait = this.pending.get(path);
    if (wait) return wait;
    const failed = this.failedAt.get(path);
    if (failed && Date.now() - failed < 60_000) return Promise.resolve(undefined);
    const ctx = this.ctx;
    if (!ctx) return Promise.resolve(undefined);
    const job = (async () => {
      try {
        const res = await fetch(`${(import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './'}audio/${path}`);
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.arrayBuffer();
        const buf = await new Promise<AudioBuffer>((ok, bad) => { ctx.decodeAudioData(data, ok, bad); });
        this.buffers.set(path, buf);
        return buf;
      } catch { this.failedAt.set(path, Date.now()); return undefined; } finally { this.pending.delete(path); }
    })();
    this.pending.set(path, job);
    return job;
  }

  /** Lädt die häufigsten Effekte im Leerlauf vor (klein, ~100 KB), damit der erste Treffer nicht stumm bleibt. */
  preload(names: string[] = ['click', 'hit', 'crit', 'step', 'coin', 'miss', 'block']) {
    if (!this.ctx) return;
    const run = () => names.forEach(n => { for (let i = 1; i <= (SFX_VARIANTS[n] || 0); i++) void this.load(`sfx/${n}${i}.mp3`); });
    const ric = (globalThis as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
    ric ? ric(run) : setTimeout(run, 800);
  }

  // ---- Effekte ----
  sfx(name: string) {
    const ctx = this.ctx, bus = this.bus;
    const n = SFX_VARIANTS[name];
    if (!ctx || !bus || !n || ctx.state !== 'running' || !this.audible() || this.hidden) return;
    const ui = UI_SOUNDS.has(name);
    if (!(ui ? this.vol.ui : this.vol.sfx)) return;
    const rule = RULES[name] ?? DEFAULT_RULE;
    const now = ctx.currentTime;
    if (now - (this.last.get(name) ?? -Infinity) < rule.gap) return;
    if (this.voices.filter(v => v.name === name).length >= rule.max) return;
    // Wiederholungsschutz: nie zweimal dieselbe Variante hintereinander.
    let variant = 1 + Math.floor(Math.random() * n);
    if (n > 1 && variant === this.lastVariant.get(name)) variant = variant % n + 1;
    this.last.set(name, now);
    this.lastVariant.set(name, variant);
    const path = `sfx/${name}${variant}.mp3`;
    const buf = this.buffers.get(path);
    if (buf) this.play(buf, name, ui ? bus.ui : bus.sfx, rule.gain);
    else void this.load(path).then(b => { if (b && ctx.state === 'running' && !this.hidden) this.play(b, name, ui ? bus.ui : bus.sfx, rule.gain, true); });
  }

  private play(buf: AudioBuffer, name: string, out: GainNode, level: number, late = false) {
    const ctx = this.ctx!;
    if (late && buf.duration > .6 && name !== 'levelup') return; // zu spät geladene lange Effekte nicht mehr nachträglich abspielen
    while (this.voices.length >= MAX_VOICES) this.stop(this.voices[0], .03);
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = name === 'levelup' || name === 'boss' ? 1 : .94 + Math.random() * .12; // leichte Tonhöhenvariation
    gain.gain.value = level * (.9 + Math.random() * .1);
    src.connect(gain).connect(out);
    const voice: Voice = { src, gain, name, at: ctx.currentTime };
    this.voices.push(voice);
    src.onended = () => {
      src.disconnect(); gain.disconnect();
      const i = this.voices.indexOf(voice); if (i >= 0) this.voices.splice(i, 1);
    };
    src.start();
  }
  private stop(v: Voice, fade: number) {
    const ctx = this.ctx!;
    try { v.gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); v.src.stop(ctx.currentTime + fade); } catch { /* bereits beendet */ }
    const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1);
  }

  // ---- Musik und Umgebung: Zustand -> gewünschte Spur ----
  startMusic(theme: string) { this.theme = theme; this.refresh(); }
  stopMusic() { this.theme = undefined; this.combat = false; this.boss = false; this.refresh(); }
  setCombat(on: boolean, boss = false) {
    if (this.combat === on && this.boss === boss) return;
    if (boss && !this.boss) this.sfx('boss');
    this.combat = on; this.boss = boss; this.refresh();
  }
  setAmbient(weather: string) {
    if (this.weather === weather && this.night === this.isNight()) return;
    this.weather = weather; this.refresh();
  }
  private isNight() { const h = new Date().getHours(); return h >= 21 || h < 6; }

  private pick(): Track | undefined {
    if (!this.theme) return undefined;
    if (this.combat) return this.boss ? 'boss' : 'combat';
    const group = themeGroup[this.theme] ?? 'city';
    if (group === 'dungeon') return 'dungeon';
    if (group === 'dark') return 'dark';
    if (group === 'arena') return 'combat';
    return this.night ? 'night' : group === 'wild' ? 'meadow' : 'explore';
  }

  private layerTargets(): Map<Layer, number> {
    const t = new Map<Layer, number>();
    if (!this.theme) return t;
    const group = themeGroup[this.theme] ?? 'city';
    const { weather } = this;
    if (weather === 'rain' || weather === 'storm') t.set('rain', weather === 'storm' ? 1 : .65);
    if (group === 'dungeon' || group === 'dark') t.set('dungeon', .9);
    else {
      const windy = weather === 'storm' || weather === 'snow' || this.theme === 'mountain' || this.theme === 'sky' || this.theme === 'moor';
      if (windy) t.set('wind', weather === 'storm' ? .9 : .55);
      else if (group === 'wild' || this.theme === 'park') t.set('wind', .25);
      if (!this.night && group !== 'arena' && (group === 'wild' || this.theme === 'park') && weather !== 'storm' && weather !== 'rain') t.set('birds', .6);
    }
    return t;
  }

  private refresh() {
    this.night = this.isNight();
    const ctx = this.ctx, bus = this.bus;
    if (!ctx || !bus || !this.unlocked) return;
    const live = this.audible() && !this.hidden;
    // Musik
    const want = live && this.vol.music > 0 ? this.pick() : undefined;
    this.musicWant = want;
    if (want?.toString() !== this.music?.key) {
      const old = this.music; this.music = undefined;
      if (old) this.release(old, want ? (this.combat ? 1 : 2.2) : .6);
      if (want) void this.startLoop(`music/${want}.mp3`, bus.music, want === 'combat' || want === 'boss' ? .7 : 2.2, v => { if (this.musicWant !== want || this.music) return false; this.music = v; return true; }, want);
    }
    // Umgebung
    const targets = live && this.vol.ambience > 0 ? this.layerTargets() : new Map<Layer, number>();
    for (const layer of AMB_LAYERS) {
      const level = targets.get(layer) ?? 0;
      this.layerWant.set(layer, level);
      const cur = this.layers.get(layer);
      if (!level) { if (cur) { this.layers.delete(layer); this.release(cur, 2.5); } continue; }
      if (cur) cur.gain.gain.setTargetAtTime(level, ctx.currentTime, .8);
      else void this.startLoop(`amb/${layer}.mp3`, bus.amb, 2.5, v => {
        if (!(this.layerWant.get(layer)) || this.layers.has(layer)) return false;
        this.layers.set(layer, v); v.gain.gain.setTargetAtTime(this.layerWant.get(layer)!, ctx.currentTime, .8); return true;
      }, layer, 0);
    }
    this.trimBuffers();
    if (!live) this.suspendSoon(this.hidden ? 0 : 1500);
  }

  private async startLoop(path: string, out: GainNode, fade: number, adopt: (l: Loop) => boolean, key: string, start = 1) {
    const ctx = this.ctx!;
    const buf = await this.load(path);
    if (!buf || ctx.state === 'closed') return;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf; src.loop = true;
    gain.gain.value = 0;
    src.connect(gain).connect(out);
    const loop: Loop = { key, src, gain };
    if (!adopt(loop)) { src.disconnect(); gain.disconnect(); return; }
    src.start(0, Math.random() * (buf.duration * .3));
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(start, ctx.currentTime + fade);
  }

  private release(loop: Loop, fade: number) {
    const ctx = this.ctx!;
    loop.gain.gain.cancelScheduledValues(ctx.currentTime);
    loop.gain.gain.setValueAtTime(loop.gain.gain.value, ctx.currentTime);
    loop.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
    try { loop.src.stop(ctx.currentTime + fade + .05); } catch { /* */ }
    setTimeout(() => { try { loop.src.disconnect(); loop.gain.disconnect(); } catch { /* */ } }, (fade + .2) * 1000);
  }

  /** Speicher: nur aktive Musik-/Umgebungspuffer behalten (Effekte sind klein und bleiben). */
  private trimBuffers() {
    const keep = new Set<string>();
    if (this.music) keep.add(`music/${this.music.key}.mp3`);
    if (this.musicWant) keep.add(`music/${this.musicWant}.mp3`);
    for (const k of this.layers.keys()) keep.add(`amb/${k}.mp3`);
    for (const k of this.layerWant.keys()) if (this.layerWant.get(k)) keep.add(`amb/${k}.mp3`);
    for (const p of [...this.buffers.keys()]) if ((p.startsWith('music/') || p.startsWith('amb/')) && !keep.has(p)) this.buffers.delete(p);
  }
}
export const audio = new AudioEngine();
