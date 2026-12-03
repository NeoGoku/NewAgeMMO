import { GEO } from '@nam/shared';

/**
 * Clientseitiger GPS-Filter: verwirft Ausreißer und Stand-Jitter und passt die Sendefrequenz an die Geschwindigkeit an.
 * Der Server bleibt autoritativ (Plausibilitätsprüfung); der Filter spart nur Akku, Funk und unnötige Strikes.
 */
export interface Fix { lat: number; lon: number; acc: number; t: number }
export type Verdict = { send: true; fix: Fix } | { send: false; reason: 'accuracy' | 'outlier' | 'jitter' | 'interval' };

const R = 6371000, rad = (d: number) => d * Math.PI / 180;
export function meters(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export class GpsFilter {
  private last?: Fix; private speed = 0; private outliers = 0; private lastSent = 0;
  static readonly MAX_ACC = 100;        // darüber ist ein Fix für Spielzwecke unbrauchbar (Server: 150)
  static readonly FIRST_ACC = 150;      // erster Fix darf gröber sein, damit der Start nicht ewig dauert
  static readonly MAX_SPEED = GEO.maxSpeed.gps * .9;
  static readonly HEARTBEAT_MS = 15000; // auch im Stand gelegentlich melden (Sitzung/Zeitstempel)

  /** Sendeintervall in ms abhängig von der gemessenen Geschwindigkeit (m/s). */
  interval(speed = this.speed) { return speed < .4 ? 6000 : speed < 3 ? 2000 : Math.max(GEO.minPosIntervalMs + 100, 1100); }
  get currentSpeed() { return this.speed; }
  reset() { this.last = undefined; this.speed = 0; this.outliers = 0; this.lastSent = 0; }

  accept(fix: Fix): Verdict {
    if (!Number.isFinite(fix.lat) || !Number.isFinite(fix.lon) || !Number.isFinite(fix.acc)) return { send: false, reason: 'accuracy' };
    const prev = this.last;
    if (fix.acc > (prev ? GpsFilter.MAX_ACC : GpsFilter.FIRST_ACC)) return { send: false, reason: 'accuracy' };
    if (!prev) { this.last = fix; this.lastSent = fix.t; return { send: true, fix }; }
    const dt = Math.max(.25, (fix.t - prev.t) / 1000);
    const d = meters(prev, fix);
    // Ausreißer: physikalisch unmögliche Sprünge (Funkzellen-Wechsel). Nach 3 konsistenten Folgefixes gilt die neue Position als echt.
    if (d > GpsFilter.MAX_SPEED * dt + prev.acc + fix.acc && dt < 600) {
      if (++this.outliers < 3) return { send: false, reason: 'outlier' };
    }
    this.outliers = 0;
    // Jitter: Bewegung innerhalb der Messungenauigkeit ist Rauschen, keine Bewegung.
    const noise = Math.max(3, Math.min(fix.acc, prev.acc) * .5);
    const moved = d >= noise;
    if (moved) this.speed = this.speed * .5 + (d / dt) * .5; else if (dt > 8) this.speed *= .6; // nur nach längerem Stillstand abklingen
    if (moved) this.last = fix; else this.last = { ...prev, acc: Math.min(prev.acc, fix.acc) }; // Ankerzeit bleibt: Strecke/Zeit seit der letzten echten Bewegung
    const since = fix.t - this.lastSent;
    if (!moved && since < GpsFilter.HEARTBEAT_MS) return { send: false, reason: 'jitter' };
    if (since < this.interval()) return { send: false, reason: 'interval' };
    this.lastSent = fix.t;
    return { send: true, fix: moved ? fix : { ...prev, t: fix.t } };
  }
}
