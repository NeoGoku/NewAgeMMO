import {
  BufferAttribute, BufferGeometry, Camera, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, Scene,
  ShaderMaterial, Vector3, Vector4, WebGLRenderer, AdditiveBlending, LessDepth, TextureLoader, LinearMipmapLinearFilter, LinearFilter, ClampToEdgeWrapping, type Texture, type IUniform,
} from 'three';
import { MercatorCoordinate, type CustomLayerInterface, type CustomRenderMethodInput, type Map as LibreMap } from 'maplibre-gl';
import { describeBuilding } from './arch';
import { buildBuilding, newBuf, newShadow, type MeshBuf, type ShadowBuf } from './geometry';
import { placeHedges, placeLamps, placeStreetTrees, placeTrees, type BBox } from './environment';
import { applyTags, requestEnrichment, resetEnrichment, type OsmWay } from './osm-enrich';
import { centroidOf, pointInRing } from './shape';
import { AutoQuality, TIERS, deviceHints, detectTier, type MapQuality, type Tier, type TierCfg } from './quality';
import { dayPhaseAt, sunAt } from './sun';
import { DEFAULT_LOOK, lookFor, type Look } from './looks';
import { ENV_FRAG, ENV_VERT, GLOW_FRAG, GLOW_VERT, SHADOW_FRAG, SHADOW_VERT, WALL_FRAG, WALL_VERT } from './shaders';
import { broadleafGeo, coniferGeo, glowGeo, hedgeGeo, lampGeo } from './props-geo';
import { loadTile, localBuildings, localGreens, localRoads, makeAnchor, tileOf, toLocal, type Anchor } from './tiles';
import type { Arch, GreenPoly, RawBuilding, RoadLine } from './types';

export const MIN_ZOOM = 14.6;
export interface LayerHooks { quality: () => MapQuality; now: () => number; onFail: (e: unknown) => void; onReady: () => void }
interface TileState { builds: RawBuilding[]; greens: GreenPoly[]; roads: RoadLine[] }
interface Chunk { key: string; lod: 0 | 1 | 2; group: Group; own: BufferGeometry[]; dirty: boolean; verts: number; count: number; trees: number; lamps: number }
export interface Stats { tier: Tier; chunks: number; buildings: number; triangles: number; drawCalls: number; trees: number; lamps: number; tilesLoaded: number }

function toGeometry(b: MeshBuf): BufferGeometry {
  const g = new BufferGeometry(); const f = (a: number[]) => new Float32Array(a);
  g.setAttribute('position', new BufferAttribute(f(b.pos), 3)); g.setAttribute('normal', new BufferAttribute(f(b.nrm), 3));
  g.setAttribute('aWall', new BufferAttribute(f(b.wall), 4)); g.setAttribute('aInfo', new BufferAttribute(f(b.info), 4));
  g.setAttribute('aMat', new BufferAttribute(f(b.mat), 4)); g.setAttribute('aColor', new BufferAttribute(f(b.col), 3));
  g.computeBoundingSphere(); return g;
}
function shadowGeometry(s: ShadowBuf): BufferGeometry {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(s.pos), 3)); g.setAttribute('aH', new BufferAttribute(new Float32Array(s.h), 1));
  g.computeBoundingSphere(); if (g.boundingSphere) g.boundingSphere.radius += 90; return g;
}

export class Buildings3DLayer implements CustomLayerInterface {
  readonly id = 'buildings3d'; readonly type = 'custom' as const; readonly renderingMode = '3d' as const;
  private map!: LibreMap; private renderer!: WebGLRenderer; private scene = new Scene(); private camera = new Camera();
  private anchor: Anchor | null = null; private anchorMerc!: MercatorCoordinate;
  private tiles = new Map<string, TileState>(); private loading = new Set<string>();
  private chunkB = new Map<string, RawBuilding[]>(); private chunks = new Map<string, Chunk>(); private queue: string[] = [];
  private archCache = new WeakMap<RawBuilding, Arch>();
  private tier: Tier; private cfg: TierCfg; private auto: AutoQuality; private lastQuality: MapQuality | null = null;
  private atlas: Texture[] = []; private look: Look = DEFAULT_LOOK; private brightness = 1;
  private uniforms: Record<string, IUniform>; private wallMats: ShaderMaterial[] = []; private shadowMat!: ShaderMaterial; private envMat!: ShaderMaterial; private glowMat!: ShaderMaterial;
  private geos!: { broad: BufferGeometry; conifer: BufferGeometry; hedge: BufferGeometry; lamp: BufferGeometry; glow: BufferGeometry };
  private timers: ReturnType<typeof setTimeout>[] = []; private idleTimer?: ReturnType<typeof setInterval>; private building = false; private lastUpdate = 0; private lastRender = 0; private failures = 0;
  private origPixelRatio = 1; private ready = false; private removed = false; private reported = false;
  private stats: Stats = { tier: 'low', chunks: 0, buildings: 0, triangles: 0, drawCalls: 0, trees: 0, lamps: 0, tilesLoaded: 0 };

  constructor(private hooks: LayerHooks) {
    const hint = detectTier(deviceHints()); this.tier = hint; this.cfg = TIERS[hint]; this.auto = new AutoQuality(hint, hint);
    const v3 = (a: number[]) => ({ value: new Vector3(a[0], a[1], a[2]) });
    this.uniforms = {
      uSunDir: v3([0, 0, 1]), uSunColor: v3([1, 1, 1]), uSunStrength: { value: 1 }, uSky: v3([0.6, 0.7, 0.8]), uGround: v3([0.3, 0.3, 0.3]),
      uNight: { value: 0 }, uForceLit: { value: 0 }, uTint: v3([1, 1, 1]), uSat: { value: 1 }, uPoster: { value: 0 }, uAmbientScale: { value: 1 },
      uGlassDay: v3([0.35, 0.5, 0.65]), uLitA: v3([1, 0.82, 0.5]), uLitB: v3([1, 0.92, 0.68]), uBright: { value: 1 }, uMatRemap: { value: [0, 1, 2, 3, 4, 5] },
      uViewDir: v3([0, -0.5, 0.85]), uAtlas: { value: null }, uRough: { value: null }, uTex: { value: 0 }, uLampColor: v3([1, 0.86, 0.55]), uFoliage: v3([1, 1, 1]), uShadowVec: { value: [0, 0] }, uShadowAlpha: { value: 0.3 },
    };
    this.applyLook();
  }
  get stat(): Stats { return { ...this.stats, tier: this.tier }; }
  /** Für Diagnose und Tests: Layer-Statistik als JSON. */
  debug() { return this.stat; }
  refresh() { this.schedule(0); }
  setLook(style: string | null) { this.look = lookFor(style); this.applyLook(); this.map?.triggerRepaint(); }
  /** Karten-Helligkeit (0,4–1) wirkt nur gedämpft auf Gebäude, damit Fassaden nie schwarz werden. */
  setBrightness(b: number) { this.brightness = b; (this.uniforms.uBright as IUniform).value = 0.65 + 0.35 * Math.min(1, Math.max(0, b)); this.map?.triggerRepaint(); }
  /** CC0-Texturatlas (ambientCG) laden; bei Fehler bleibt die prozedurale Fassade aktiv. */
  private loadAtlas() {
    const base = (import.meta.env?.BASE_URL ?? '/') + 'textures/', loader = new TextureLoader(), aniso = Math.min(this.cfg.anisotropy, this.renderer.capabilities.getMaxAnisotropy());
    const load = (file: string) => new Promise<Texture>((res, rej) => loader.load(base + file, t => {
      t.wrapS = t.wrapT = ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = aniso; t.flipY = false; res(t);
    }, undefined, rej));
    Promise.all([load('facade-atlas.jpg'), load('facade-rough.jpg')]).then(([a, r]) => {
      if (this.removed) { a.dispose(); r.dispose(); return; }
      this.atlas = [a, r]; (this.uniforms.uAtlas as IUniform).value = a; (this.uniforms.uRough as IUniform).value = r; (this.uniforms.uTex as IUniform).value = 1; this.map?.triggerRepaint();
    }).catch(e => console.warn('Fassadentexturen nicht geladen, prozedurale Fassaden aktiv:', e));
  }
  private applyLook() {
    const l = this.look, u = this.uniforms;
    // Kartenstil färbt nur Vegetation/Laternen (ENV-Shader); Fassaden, Dächer und Fensterlicht sind stilunabhängig.
    (u.uTint.value as Vector3).set(...l.tint); (u.uSat as IUniform).value = l.sat; (u.uPoster as IUniform).value = l.poster; (u.uAmbientScale as IUniform).value = 1; (u.uForceLit as IUniform).value = 0;
    (u.uGlassDay.value as Vector3).set(...l.glass); (u.uLitA.value as Vector3).set(...l.litA); (u.uLitB.value as Vector3).set(...l.litB); (u.uLampColor.value as Vector3).set(...l.lamp);
    (u.uFoliage.value as Vector3).set(...l.foliage); (u.uMatRemap as IUniform).value = [...l.remap];
  }

  onAdd(map: LibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    if (typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) throw new Error('WebGL2 nicht verfügbar');
    this.map = map; this.origPixelRatio = (map as any).getPixelRatio?.() ?? window.devicePixelRatio ?? 1;
    this.renderer = new WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: false, alpha: true });
    this.renderer.autoClear = false; this.renderer.autoClearColor = false; this.renderer.autoClearDepth = false; this.renderer.autoClearStencil = false;
    const shared = this.uniforms;
    const wall = (detail: number) => new ShaderMaterial({ vertexShader: WALL_VERT, fragmentShader: WALL_FRAG, uniforms: { ...shared, uDetail: { value: detail } } });
    this.wallMats = [wall(1), wall(0.55), wall(0)];
    this.shadowMat = new ShaderMaterial({ vertexShader: SHADOW_VERT, fragmentShader: SHADOW_FRAG, uniforms: shared, transparent: true, depthWrite: true, depthFunc: LessDepth, side: DoubleSide });
    this.envMat = new ShaderMaterial({ vertexShader: ENV_VERT, fragmentShader: ENV_FRAG, uniforms: shared });
    this.glowMat = new ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: shared, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
    this.geos = { broad: broadleafGeo(), conifer: coniferGeo(), hedge: hedgeGeo(), lamp: lampGeo(), glow: glowGeo() };
    this.applyTier(this.tier, false); this.loadAtlas();
    for (const ev of ['move', 'moveend', 'zoomend', 'idle'] as const) map.on(ev, this.onMapEvent);
    this.idleTimer = setInterval(() => { if (!this.removed && !document.hidden && map.getZoom() >= MIN_ZOOM) map.triggerRepaint(); }, 1500);
    this.ready = true; this.schedule(0);
  }
  onRemove() {
    this.removed = true; this.ready = false;
    for (const ev of ['move', 'moveend', 'zoomend', 'idle'] as const) this.map.off(ev, this.onMapEvent);
    this.timers.forEach(clearTimeout); if (this.idleTimer) clearInterval(this.idleTimer);
    for (const c of [...this.chunks.values()]) this.disposeChunk(c);
    this.atlas.forEach(t => t.dispose()); Object.values(this.geos).forEach(g => g.dispose()); [...this.wallMats, this.shadowMat, this.envMat, this.glowMat].forEach(m => m.dispose());
    this.renderer.dispose(); (this.map as any).setPixelRatio?.(this.origPixelRatio);
  }

  /* ---------- Qualität ---------- */
  private effectiveTier(): Tier { const q = this.hooks.quality(); return q === 'auto' ? this.auto.tier : q; }
  private applyTier(t: Tier, rebuild = true) {
    this.tier = t; this.cfg = TIERS[t];
    const ratio = Math.min(window.devicePixelRatio || 1, this.cfg.pixelRatioCap); (this.map as any).setPixelRatio?.(ratio);
    if (rebuild) { for (const c of [...this.chunks.values()]) this.disposeChunk(c); this.chunks.clear(); this.queue.length = 0; this.reindex(); this.schedule(0); }
  }
  private syncQuality() {
    const q = this.hooks.quality(); if (q !== this.lastQuality) {
      this.lastQuality = q; if (q === 'auto') { const hint = detectTier(deviceHints()); this.auto = new AutoQuality(hint, hint); }
    }
    const t = this.effectiveTier(); if (t !== this.tier) this.applyTier(t);
  }

  /* ---------- Daten ---------- */
  private onMapEvent = () => this.schedule(this.lastUpdate + 450 < performance.now() ? 0 : 450);
  private schedule(ms: number) { if (this.removed) return; this.timers.push(setTimeout(() => { this.timers = this.timers.filter(t => t !== undefined); this.update(); }, ms)); if (this.timers.length > 32) this.timers.splice(0, 16); }
  private chunkKey(x: number, y: number) { return `${Math.floor(x / this.cfg.cell)}:${Math.floor(y / this.cfg.cell)}`; }
  private chunkCenter(key: string): [number, number] { const [i, j] = key.split(':').map(Number); return [(i + 0.5) * this.cfg.cell, (j + 0.5) * this.cfg.cell]; }
  private arch(b: RawBuilding): Arch { let a = this.archCache.get(b); if (!a) { a = describeBuilding(b); this.archCache.set(b, a); } return a; }
  private resetWorld(a: Anchor) {
    for (const c of [...this.chunks.values()]) this.disposeChunk(c);
    this.chunks.clear(); this.queue.length = 0; this.tiles.clear(); this.chunkB.clear(); this.loading.clear(); resetEnrichment();
    this.anchor = a; this.anchorMerc = MercatorCoordinate.fromLngLat({ lng: a.lon, lat: a.lat }, 0);
  }
  private reindex() {
    this.chunkB.clear();
    for (const t of this.tiles.values()) for (const b of t.builds) { const c = centroidOf(b.rings[0]); const k = this.chunkKey(c[0], c[1]); (this.chunkB.get(k) ?? this.chunkB.set(k, []).get(k)!).push(b); }
  }
  private ingest(key: string, geo: Awaited<ReturnType<typeof loadTile>>) {
    const a = this.anchor!; const st: TileState = { builds: localBuildings(geo, a), greens: localGreens(geo, a), roads: localRoads(geo, a) };
    this.tiles.set(key, st);
    for (const b of st.builds) { const c = centroidOf(b.rings[0]); const k = this.chunkKey(c[0], c[1]); (this.chunkB.get(k) ?? this.chunkB.set(k, []).get(k)!).push(b); }
  }
  private lodFor(d: number, cur?: 0 | 1 | 2): 0 | 1 | 2 {
    const c = this.cfg, h = cur === undefined ? 0 : 18;
    const l0 = c.lod0 + (cur === 0 ? h : 0), l1 = c.lod1 + (cur !== undefined && cur <= 1 ? h : 0);
    return d < l0 ? 0 : d < l1 ? 1 : 2;
  }
  private update() {
    if (this.removed || !this.ready) return; this.lastUpdate = performance.now(); this.syncQuality();
    const z = this.map.getZoom(); const ctr = this.map.getCenter();
    if (z < MIN_ZOOM) { this.scene.visible = false; return; } this.scene.visible = true;
    if (!this.anchor || Math.hypot(...toLocal(this.anchor, ctr.lng, ctr.lat)) > 3500) this.resetWorld(makeAnchor(ctr.lat, ctr.lng));
    const a = this.anchor!, cfg = this.cfg; const [fx, fy] = toLocal(a, ctr.lng, ctr.lat), R = cfg.radius + 80;
    // Kacheln laden
    const [x0, y1] = tileOf(a.lat + (fy - R) / a.ky, a.lon + (fx - R) / a.kx), [x1, y0] = tileOf(a.lat + (fy + R) / a.ky, a.lon + (fx + R) / a.kx);
    const need = new Set<string>();
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = `14/${x}/${y}`; need.add(k);
      if (!this.tiles.has(k) && !this.loading.has(k)) { this.loading.add(k); const anchor = a; void loadTile(x, y).then(geo => { this.loading.delete(k); if (this.removed || this.anchor !== anchor) return; this.ingest(k, geo); this.stats.tilesLoaded = this.tiles.size; this.schedule(0); }); }
    }
    let evicted = false;
    for (const k of [...this.tiles.keys()]) if (!need.has(k)) { this.tiles.delete(k); evicted = true; }
    if (evicted) this.reindex();
    // Chunks nach Entfernung wählen (Budget)
    const cand = [...this.chunkB.keys()].map(k => { const [cx, cy] = this.chunkCenter(k); return { k, d: Math.hypot(cx - fx, cy - fy) }; }).filter(c => c.d < cfg.radius + cfg.cell * 0.7).sort((p, q) => p.d - q.d);
    const wanted = new Map<string, number>(); let total = 0;
    for (const c of cand) { const n = this.chunkB.get(c.k)!.length; if (total + n > cfg.maxBuildings && wanted.size) break; wanted.set(c.k, c.d); total += n; }
    for (const [k, ch] of [...this.chunks]) if (!wanted.has(k)) this.disposeChunk(ch);
    for (const [k, d] of wanted) { const ch = this.chunks.get(k), lod = this.lodFor(d, ch?.lod); if (!ch || ch.lod !== lod || ch.dirty || ch.count !== this.chunkB.get(k)!.length) { if (!this.queue.includes(k)) this.queue.push(k); } }
    this.queue.sort((p, q) => (wanted.get(p) ?? 1e9) - (wanted.get(q) ?? 1e9));
    this.wantedDist = wanted; this.runQueue();
    // OSM-Tags (Stockwerke, Material, Dachform) für mittlere/hohe Stufe
    if (this.tier !== 'low') for (const dx of [-0.004, 0, 0.004]) for (const dy of [-0.004, 0, 0.004]) requestEnrichment(ctr.lat + dy, ctr.lng + dx, a, ways => this.applyEnrichment(ways, a));
  }
  private wantedDist = new Map<string, number>();
  private applyEnrichment(ways: OsmWay[], anchor: Anchor) {
    if (this.anchor !== anchor) return; let changed = 0;
    for (const t of this.tiles.values()) for (const b of applyTags(t.builds, ways)) { this.archCache.delete(b); const c = centroidOf(b.rings[0]); const ch = this.chunks.get(this.chunkKey(c[0], c[1])); if (ch) { ch.dirty = true; if (!this.queue.includes(ch.key)) this.queue.push(ch.key); } changed++; }
    if (changed) this.runQueue();
  }

  /* ---------- Chunk-Aufbau (zeitgeteilt) ---------- */
  private runQueue() {
    if (this.building || !this.queue.length) return; this.building = true;
    const step = () => {
      if (this.removed) { this.building = false; return; }
      const t0 = performance.now(); let n = 0;
      while (this.queue.length && (n < this.cfg.buildPerFrame || performance.now() - t0 < 6)) {
        const key = this.queue.shift()!; const list = this.chunkB.get(key); if (!list) continue;
        const d = this.wantedDist.get(key); if (d === undefined) continue;
        try { this.buildChunk(key, list, this.lodFor(d, this.chunks.get(key)?.lod)); } catch (e) { this.fail(e); }
        n++; if (performance.now() - t0 > 12) break;
      }
      this.map.triggerRepaint();
      if (this.queue.length) setTimeout(step, 0); else this.building = false;
    };
    setTimeout(step, 0);
  }
  private disposeChunk(c: Chunk) { this.scene.remove(c.group); c.own.forEach(g => g.dispose()); c.group.traverse((o: Object3D) => { const im = o as InstancedMesh; if (im.isInstancedMesh) im.dispose(); }); this.chunks.delete(c.key); }
  private nearBuildings(ci: number, cj: number): RawBuilding[] {
    const out: RawBuilding[] = []; for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const l = this.chunkB.get(`${i}:${j}`); if (l) out.push(...l); } return out;
  }
  private buildChunk(key: string, list: RawBuilding[], lod: 0 | 1 | 2) {
    const old = this.chunks.get(key); if (old) this.disposeChunk(old);
    const cfg = this.cfg, group = new Group(); group.matrixAutoUpdate = false; const own: BufferGeometry[] = [];
    const buf = newBuf(), sh = cfg.shadows && lod < 2 ? newShadow() : null;
    for (const b of list) {
      try { const verts = b.rings.reduce((s, r) => s + r.length, 0); buildBuilding(buf, sh, b, this.arch(b), { lod: lod === 0 && verts > 140 ? 1 : lod, details: cfg.details }); } catch { /* defektes Polygon überspringen */ }
      if (buf.pos.length / 3 > 260_000) break;
    }
    if (buf.pos.length) { const g = toGeometry(buf); own.push(g); const m = new Mesh(g, this.wallMats[lod]); m.matrixAutoUpdate = false; m.renderOrder = 2; group.add(m); }
    if (sh && sh.pos.length) { const g = shadowGeometry(sh); own.push(g); const m = new Mesh(g, this.shadowMat); m.matrixAutoUpdate = false; m.renderOrder = 1; group.add(m); }
    let trees = 0, lamps = 0;
    if (lod <= 1 && (cfg.vegetation > 0 || cfg.lights)) { const r = this.addEnvironment(group, key, list, lod, own); trees = r.trees; lamps = r.lamps; }
    this.scene.add(group);
    const [ci, cj] = key.split(':').map(Number);
    this.chunks.set(key, { key, lod, group, own, dirty: false, verts: buf.pos.length / 3, count: list.length, trees, lamps }); void ci; void cj;
  }
  private addEnvironment(group: Group, key: string, list: RawBuilding[], lod: 0 | 1 | 2, own: BufferGeometry[]) {
    const cfg = this.cfg, [ci, cj] = key.split(':').map(Number), s = cfg.cell, box: BBox = [ci * s, cj * s, (ci + 1) * s, (cj + 1) * s];
    const near = this.nearBuildings(ci, cj).map(b => ({ b, bb: [Math.min(...b.rings[0].map(p => p[0])), Math.min(...b.rings[0].map(p => p[1])), Math.max(...b.rings[0].map(p => p[0])), Math.max(...b.rings[0].map(p => p[1]))] }));
    const blockedB = (x: number, y: number) => near.some(({ b, bb }) => x > bb[0] - 1.5 && x < bb[2] + 1.5 && y > bb[1] - 1.5 && y < bb[3] + 1.5 && (pointInRing(x, y, b.rings[0]) || nearRing(b.rings[0], x, y, 1.6)));
    const greens: GreenPoly[] = [], roads: RoadLine[] = [];
    for (const t of this.tiles.values()) { for (const g of t.greens) if (g.bbox[0] <= box[2] && g.bbox[2] >= box[0] && g.bbox[1] <= box[3] && g.bbox[3] >= box[1]) greens.push(g); for (const r of t.roads) if (r.bbox[0] <= box[2] + 8 && r.bbox[2] >= box[0] - 8 && r.bbox[1] <= box[3] + 8 && r.bbox[3] >= box[1] - 8) roads.push(r); }
    const segs: number[] = []; for (const r of roads) for (let i = 1; i < r.pts.length; i++) segs.push(r.pts[i - 1][0], r.pts[i - 1][1], r.pts[i][0], r.pts[i][1]);
    const nearRoad = (x: number, y: number) => { for (let i = 0; i < segs.length; i += 4) if (distSeg(x, y, segs[i], segs[i + 1], segs[i + 2], segs[i + 3]) < 3.6) return true; return false; };
    const q = new Quaternion(), pos = new Vector3(), scl = new Vector3(), m = new Matrix4(), up = new Vector3(0, 0, 1), col = new Color();
    let trees = 0, lamps = 0;
    const mk = (geo: BufferGeometry, mat: ShaderMaterial, n: number) => { const im = new InstancedMesh(geo, mat, n); im.matrixAutoUpdate = false; im.renderOrder = 2; return im; };
    if (cfg.vegetation > 0) {
      const dens = cfg.vegetation * (lod === 1 ? 0.6 : 1);
      const tr = [...placeTrees(greens, box, dens, (x, y) => blockedB(x, y) || nearRoad(x, y)), ...placeStreetTrees(roads, box, 26 / Math.sqrt(dens), blockedB)];
      const broad = tr.filter(t => !t.conifer), con = tr.filter(t => t.conifer);
      for (const [list2, geo] of [[broad, this.geos.broad], [con, this.geos.conifer]] as const) if (list2.length) {
        const im = mk(geo, this.envMat, list2.length);
        list2.forEach((t, i) => { q.setFromAxisAngle(up, t.tone * 6.28); pos.set(t.x, t.y, 0); scl.setScalar(t.s); m.compose(pos, q, scl); im.setMatrixAt(i, m); col.setRGB(0.8 + t.tone * 0.4, 0.85 + t.tone * 0.3, 0.8 + (1 - t.tone) * 0.25); im.setColorAt(i, col); });
        im.instanceMatrix.needsUpdate = true; group.add(im); trees += list2.length;
      }
      if (lod === 0) { const hd = placeHedges(greens, box, blockedB); if (hd.length) { const im = mk(this.geos.hedge, this.envMat, hd.length); hd.forEach((h, i) => { q.setFromAxisAngle(up, h.ang); pos.set(h.x, h.y, 0); scl.set(h.len, 0.9, 1); m.compose(pos, q, scl); im.setMatrixAt(i, m); }); im.instanceMatrix.needsUpdate = true; group.add(im); } }
    }
    if (cfg.lights) {
      const lp = placeLamps(roads, box, lod === 0 ? 34 : 52, blockedB);
      if (lp.length) {
        const im = mk(this.geos.lamp, this.envMat, lp.length), gl = lod === 0 ? mk(this.geos.glow, this.glowMat, lp.length) : null;
        lp.forEach((l, i) => { q.setFromAxisAngle(up, l.ang); pos.set(l.x, l.y, 0); scl.setScalar(1); m.compose(pos, q, scl); im.setMatrixAt(i, m);
          if (gl) { pos.set(l.x + Math.cos(l.ang) * 1.3, l.y + Math.sin(l.ang) * 1.3, 0.08); scl.set(9, 9, 1); q.identity(); m.compose(pos, q, scl); gl.setMatrixAt(i, m); } });
        im.instanceMatrix.needsUpdate = true; group.add(im); if (gl) { gl.instanceMatrix.needsUpdate = true; gl.renderOrder = 3; group.add(gl); } lamps += lp.length;
      }
    }
    void list; void own; return { trees, lamps };
  }

  /* ---------- Rendern ---------- */
  render(gl: WebGLRenderingContext | WebGL2RenderingContext, { defaultProjectionData }: CustomRenderMethodInput) {
    if (!this.ready || !this.scene.visible || this.map.getZoom() < MIN_ZOOM || !this.anchor) return;
    try {
      const now = performance.now(), dt = now - this.lastRender; this.lastRender = now;
      if (this.hooks.quality() === 'auto' && this.map.isMoving()) { if (this.auto.sample(dt)) this.schedule(0); }
      const merc = this.anchorMerc, s = merc.meterInMercatorCoordinateUnits();
      const model = new Matrix4().makeTranslation(merc.x, merc.y, 0).scale(new Vector3(s, -s, s));
      this.camera.projectionMatrix.fromArray(defaultProjectionData.mainMatrix).multiply(model); this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
      const inv = this.camera.projectionMatrixInverse, n0 = new Vector4(0, 0, -1, 1).applyMatrix4(inv), f0 = new Vector4(0, 0, 1, 1).applyMatrix4(inv);
      const vd = new Vector3(n0.x / n0.w - f0.x / f0.w, n0.y / n0.w - f0.y / f0.w, n0.z / n0.w - f0.z / f0.w).normalize(); // zeigt vom Boden zur Kamera
      if (Number.isFinite(vd.x + vd.y + vd.z)) { if (vd.z < 0) vd.negate(); (this.uniforms.uViewDir.value as Vector3).copy(vd); }
      const sun = sunAt(dayPhaseAt(this.hooks.now())), u = this.uniforms;
      (u.uSunDir.value as Vector3).set(...sun.dir); (u.uSunColor.value as Vector3).set(...sun.color); (u.uSunStrength as IUniform).value = sun.strength;
      (u.uSky.value as Vector3).set(...sun.sky); (u.uGround.value as Vector3).set(...sun.ground); (u.uNight as IUniform).value = sun.night;
      const sinE = sun.dir[2], len = Math.min(3.2, 1 / Math.max(sinE, 0.2)), hz = Math.hypot(sun.dir[0], sun.dir[1]) || 1;
      (u.uShadowVec as IUniform).value = [(-sun.dir[0] / hz) * len * (1 - sinE), (-sun.dir[1] / hz) * len * (1 - sinE)];
      (u.uShadowAlpha as IUniform).value = this.look.shadow * Math.min(1, Math.max(0, (sinE - 0.08) / 0.25));
      this.renderer.resetState(); this.renderer.setViewport(0, 0, (gl as WebGL2RenderingContext).drawingBufferWidth, (gl as WebGL2RenderingContext).drawingBufferHeight);
      this.renderer.render(this.scene, this.camera);
      const info = this.renderer.info.render; this.stats.drawCalls = info.calls; this.stats.triangles = info.triangles; this.stats.chunks = this.chunks.size;
      this.stats.buildings = [...this.chunks.values()].reduce((a, c) => a + c.count, 0); this.stats.trees = [...this.chunks.values()].reduce((a, c) => a + c.trees, 0); this.stats.lamps = [...this.chunks.values()].reduce((a, c) => a + c.lamps, 0);
      this.renderer.info.reset(); this.failures = 0;
      if (!this.reported && this.chunks.size) { this.reported = true; this.hooks.onReady(); }
    } catch (e) { if (++this.failures >= 3) this.fail(e); }
  }
  private fail(e: unknown) { if (this.removed) return; this.removed = true; this.hooks.onFail(e); }
}

function distSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0; return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
function nearRing(ring: [number, number][], x: number, y: number, r: number) { for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; if (distSeg(x, y, p[0], p[1], q[0], q[1]) < r) return true; } return false; }
