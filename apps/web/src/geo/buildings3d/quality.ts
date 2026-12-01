/** Grafikstufen der 3D-Gebäude. Die Voreinstellung „Automatisch“ wählt nach Gerät und misst zur Laufzeit nach. */
export type MapQuality = 'auto' | 'low' | 'medium' | 'high';
export type Tier = 'low' | 'medium' | 'high';
export interface TierCfg {
  radius: number; maxBuildings: number; lod0: number; lod1: number; cell: number;
  shadows: boolean; vegetation: number; lights: boolean; details: boolean; pixelRatioCap: number; buildPerFrame: number; anisotropy: number;
}
export const TIERS: Record<Tier, TierCfg> = {
  low: { radius: 240, maxBuildings: 450, lod0: 45, lod1: 110, cell: 200, shadows: false, vegetation: 0, lights: false, details: false, pixelRatioCap: 1.25, buildPerFrame: 1, anisotropy: 1 },
  medium: { radius: 420, maxBuildings: 1300, lod0: 85, lod1: 210, cell: 180, shadows: true, vegetation: 0.55, lights: true, details: true, pixelRatioCap: 1.75, buildPerFrame: 1, anisotropy: 2 },
  high: { radius: 650, maxBuildings: 2800, lod0: 130, lod1: 320, cell: 160, shadows: true, vegetation: 1, lights: true, details: true, pixelRatioCap: 2, buildPerFrame: 2, anisotropy: 4 },
};
const ORDER: Tier[] = ['low', 'medium', 'high'];
export const stepTier = (t: Tier, d: -1 | 1): Tier => ORDER[Math.min(2, Math.max(0, ORDER.indexOf(t) + d))];

export interface DeviceHints { cores?: number; memoryGb?: number; dpr?: number; width?: number; mobile?: boolean }
/** Startstufe für „Automatisch“ anhand grober Geräteeigenschaften. */
export function detectTier(h: DeviceHints = {}): Tier {
  const cores = h.cores ?? 4, mem = h.memoryGb ?? 4, mobile = !!h.mobile;
  if (cores <= 4 || mem <= 3) return 'low';
  if (mobile || cores <= 6 || mem <= 6) return 'medium';
  return 'high';
}
export const deviceHints = (): DeviceHints => {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & { deviceMemory?: number };
  return { cores: nav.hardwareConcurrency, memoryGb: nav.deviceMemory, dpr: typeof window !== 'undefined' ? window.devicePixelRatio : 1, width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    mobile: /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent || '') };
};

/** Laufzeit-Regelung: bei dauerhaft > 38 ms pro Bild eine Stufe tiefer, bei dauerhaft < 17 ms vorsichtig eine höher (max. Gerätestufe). */
export class AutoQuality {
  private avg = 16; private slow = 0; private fast = 0; private cooldown = 0;
  constructor(public tier: Tier, private ceiling: Tier) {}
  sample(dtMs: number): Tier | null {
    if (dtMs > 250) return null; // Pausen (Tab-Wechsel, Ladevorgang) nicht bewerten
    this.avg += (dtMs - this.avg) * 0.08;
    if (this.cooldown > 0) { this.cooldown -= dtMs; return null; }
    if (this.avg > 38) { this.slow += dtMs; this.fast = 0; } else if (this.avg < 17) { this.fast += dtMs; this.slow = 0; } else { this.slow = this.fast = 0; }
    if (this.slow > 2500 && this.tier !== 'low') { this.tier = stepTier(this.tier, -1); this.reset(); return this.tier; }
    if (this.fast > 12000 && ORDER.indexOf(this.tier) < ORDER.indexOf(this.ceiling)) { this.tier = stepTier(this.tier, 1); this.reset(); return this.tier; }
    return null;
  }
  private reset() { this.slow = this.fast = 0; this.avg = 24; this.cooldown = 6000; }
}
