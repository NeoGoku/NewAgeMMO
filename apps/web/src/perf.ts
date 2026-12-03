/**
 * Adaptive Grafikqualität: senkt Auflösung/Effekte, wenn die Bildrate dauerhaft einbricht oder der Akku fast leer ist,
 * und stellt sie bei stabiler Leistung stufenweise wieder her (mit Hysterese, damit nichts flackert).
 */
export interface Level { dpr: number; effects: boolean }
export const LEVELS: readonly Level[] = [
  { dpr: 1, effects: true }, { dpr: .85, effects: true }, { dpr: .7, effects: false }, { dpr: .55, effects: false },
];
export class PerfGovernor {
  level = 0; private low = 0; private high = 0; private cap = 0; private floor = 0; private autoCap = 0; private userCap = 0;
  /** Gerätebedingte Untergrenze: 'low' = Nutzer wählt sparsam → mindestens Stufe 1. */
  setFloor(l: number) { this.floor = Math.max(0, Math.min(LEVELS.length - 1, l)); if (this.level < this.floor) this.level = this.floor; }
  /** Akkusparen: begrenzt nach oben (schlechtere Qualität) ohne FPS-Messung. */
  setBatterySaver(on: boolean) { this.autoCap = on ? 2 : 0; this.applyCap(); }
  /** Manueller Akkusparmodus (Einstellung): gleiche Obergrenze, unabhängig vom Akkustand. */
  setUserSaver(on: boolean) { this.userCap = on ? 2 : 0; this.applyCap(); }
  private applyCap() { this.cap = Math.max(this.autoCap, this.userCap); if (this.level < this.cap) this.level = this.cap; }
  /** Pro Sekunde mit der gemessenen Bildrate aufrufen; liefert true, wenn die Stufe wechselte. */
  sample(fps: number): boolean {
    const before = this.level;
    if (fps < 28) { this.high = 0; if (++this.low >= 3 && this.level < LEVELS.length - 1) { this.level++; this.low = 0; } }
    else if (fps >= 56) { this.low = 0; if (++this.high >= 12 && this.level > Math.max(this.floor, this.cap)) { this.level--; this.high = 0; } }
    else { this.low = 0; this.high = 0; }
    return this.level !== before;
  }
  get current(): Level { return LEVELS[this.level]; }
}
export const perf = new PerfGovernor();

/** Akkustand beobachten (wo unterstützt): unter 20 % ohne Ladegerät → sparsame Stufe. */
export function watchBattery(): void {
  const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; charging: boolean; addEventListener(t: string, f: () => void): void }> };
  nav.getBattery?.().then(b => {
    const apply = () => perf.setBatterySaver(!b.charging && b.level < .2);
    apply(); b.addEventListener('levelchange', apply); b.addEventListener('chargingchange', apply);
  }).catch(() => { /* nicht verfügbar */ });
}

const subs = new Set<() => void>();
/** Benachrichtigung bei Stufenwechsel (Canvas/Karte passen ihre Auflösung an). */
export const notifyPerf = () => subs.forEach(f => f());
export const onPerf = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Ein zentraler Bildraten-Monitor; Samples nach Hintergrundphasen (>2,5 s Lücke) werden verworfen. */
export function startPerfMonitor(floor: () => number) {
  let n = 0, t = performance.now();
  const loop = (now: number) => {
    n++;
    if (now - t >= 1000) {
      const gap = now - t; const fps = n * 1000 / gap; n = 0; t = now;
      perf.setFloor(floor());
      if (!document.hidden && gap < 2500 && perf.sample(fps)) subs.forEach(f => f());
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop); watchBattery();
}
