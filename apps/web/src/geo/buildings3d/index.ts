import type { Map as LibreMap } from 'maplibre-gl';
import type { MapQuality } from './quality';
export type { MapQuality } from './quality';

/**
 * Einstieg der 3D-Gebäudeschicht (Three.js als MapLibre-Custom-Layer). Three.js wird erst beim Aktivieren der 3D-Ansicht nachgeladen.
 * Fällt WebGL2, das Laden oder das Rendern aus, bleiben die leichten MapLibre-Extrusionen als Rückfallebene sichtbar.
 */
interface Hooks { quality: () => MapQuality; now: () => number }
let hooks: Hooks = { quality: () => 'auto', now: () => Date.now() };
export const configureBuildings3D = (h: Partial<Hooks>) => { hooks = { ...hooks, ...h }; };
interface Entry { status: 'loading' | 'ready' | 'failed'; layer?: { setLook(s: string | null): void; setBrightness(b: number): void; debug(): unknown; refresh(): void } }
const entries = new WeakMap<LibreMap, Entry>();
export const buildings3dActive = (map: LibreMap) => entries.get(map)?.status === 'ready';
export const buildings3dRefresh = (map: LibreMap) => entries.get(map)?.layer?.refresh();
export const buildings3dDebug = (map: LibreMap) => entries.get(map)?.layer?.debug();
export const isBuildings3DSupported = () => typeof document !== 'undefined' && typeof WebGL2RenderingContext !== 'undefined';

export interface SyncOptions { enabled: boolean; look: string | null; brightness: number; before?: string; refresh: () => void }
export async function syncBuildings3D(map: LibreMap, o: SyncOptions): Promise<void> {
  if (!isBuildings3DSupported() || typeof map.getCanvas !== 'function') return;
  let e = entries.get(map);
  if (!o.enabled) {
    if (e?.layer && map.getLayer('buildings3d')) map.removeLayer('buildings3d');
    if (e && e.status !== 'failed') entries.delete(map);
    return;
  }
  if (e?.status === 'failed') return;
  if (e?.layer) { e.layer.setLook(o.look); e.layer.setBrightness(o.brightness / 100); return; }
  if (e) return; // wird gerade geladen
  e = { status: 'loading' }; entries.set(map, e);
  try {
    const { Buildings3DLayer } = await import('./layer');
    if (entries.get(map) !== e) return;
    const layer = new Buildings3DLayer({
      quality: () => hooks.quality(), now: () => hooks.now(),
      onReady: () => { if (e) { e.status = 'ready'; o.refresh(); } },
      onFail: err => { console.warn('3D-Gebäude deaktiviert:', err); if (e) e.status = 'failed'; try { if (map.getLayer('buildings3d')) map.removeLayer('buildings3d'); } catch { /* bereits entfernt */ } o.refresh(); },
    });
    e.layer = layer; layer.setLook(o.look); layer.setBrightness(o.brightness / 100);
    map.addLayer(layer, o.before && map.getLayer(o.before) ? o.before : undefined);
  } catch (err) { console.warn('3D-Gebäude nicht verfügbar:', err); e.status = 'failed'; o.refresh(); }
}
