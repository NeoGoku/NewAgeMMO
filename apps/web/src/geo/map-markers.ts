import { NPCS, QUESTS } from '@nam/game-data';
import type { GeoCoord, GeoObj } from '@nam/shared';

export const MARKER_CATEGORIES = {
  mob: { label: 'Monster', color: '#ff7482', icon: 'm4 5 4 3h8l4-3-1 11-7 4-7-4-1-11Zm4 7 2 1m6-1-2 1m-4 4h4' },
  elite: { label: 'Elitegegner', color: '#ffab69', icon: 'm12 2 8 8-8 12-8-12 8-8Zm-4 8h8m-4-4v8' },
  boss: { label: 'Weltbosse', color: '#ff77e2', icon: 'm4 7 5 4 3-7 3 7 5-4-2 11H6L4 7Zm3 14h10' },
  npc: { label: 'NPCs', color: '#ffe38d', icon: 'M15 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM5 20v-2c0-2.8 3.1-5 7-5s7 2.2 7 5v2Z' },
  questGiver: { label: 'Questgeber', color: '#ffda65', icon: 'm12 2 8 5v10l-8 5-8-5V7l8-5Zm0 5v6m0 3v1' },
  questObjective: { label: 'Questziele', color: '#80f6b2', icon: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm-3-10v3m0 14v3M2 12h3m14 0h3' },
  questTurnIn: { label: 'Questabgaben', color: '#d7a6ff', icon: 'm12 2 8 5v10l-8 5-8-5V7l8-5Zm-4 10 3 3 5-6' },
  dealerBike: { label: 'Fahrradhändler', color: '#7fd3ff', icon: 'M7 18a4 4 0 1 1 0-.01ZM18 18a4 4 0 1 1 0-.01ZM7 14l4-7h5l2 7M11 7 9 5H7m4 2 3 7' },
  dealerMoto: { label: 'Motorradhändler', color: '#ff8a66', icon: 'M6 18a3.5 3.5 0 1 1 0-.01ZM19 18a3.5 3.5 0 1 1 0-.01ZM6 14.5l4-6h5l3 5.5m-8-5.5-1-2H8m7 2 2-3h2' },
  dealerCar: { label: 'Autohändler', color: '#b8c8dc', icon: 'M3 15l2-6h14l2 6v4H3v-4Zm0 0h18M7 19v2m10-2v2M6.5 12h3m5 0h3' },
  dealerMount: { label: 'Reittierhändler', color: '#d8b074', icon: 'M6 20c0-6 2-10 5-12l1-4 3 3 4 2-3 2v9m-6-1h6M16 8l-1-1' },
  dealerHover: { label: 'Schwebebrett-Händler', color: '#60e4ff', icon: 'M3 14c5 3 13 3 18-1M4 17h16M8 11l2-3h4l2 3' },
  dealerPet: { label: 'Tierhändler', color: '#ffb0d0', icon: 'M8 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6-4a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM12 12c3 0 6 3 6 6 0 2-2 2-6 2s-6 0-6-2c0-3 3-6 6-6Z' },
  merchant: { label: 'Händler', color: '#ffd486', icon: 'M5 9h14l2 12H3L5 9Zm4 0V6a3 3 0 1 1 6 0v3m-6 6h6' },
  craft: { label: 'Handwerk', color: '#ffa268', icon: 'm5 4 6 1 3 3 2-2 4 4-4 4-3-3-7 9-3-3 9-7-4-4Z' },
  node: { label: 'Ressourcen', color: '#76dd8e', icon: 'm4 10 4-6h8l4 6-8 10-8-10Zm0 0h16M8 4l4 16 4-16' },
  dungeon: { label: 'Dungeons', color: '#bfa0ff', icon: 'M5 21V10a7 7 0 1 1 14 0v11H5Zm4 0v-9a3 3 0 1 1 6 0v9M2 21h20' },
  teleporter: { label: 'Teleportportale', color: '#88acff', icon: 'M16 12c0 4.4-1.8 8-4 8s-4-3.6-4-8 1.8-8 4-8 4 3.6 4 8ZM2 14l4 3-4 3m20-10-4-3 4-3' },
  city: { label: 'Regionen', color: '#6fe6f8', icon: 'M3 21h18M4 18V9h4v9m2 0V3h5v15m2 0v-6h3v6M12 6h1m-1 4h1' },
  property: { label: 'Immobilien', color: '#ffd774', icon: 'm3 11 9-8 9 8m-16-1v11h14V10m-9 11v-6h4v6' },
  house: { label: 'Häuser', color: '#f7bb8f', icon: 'm3 11 9-8 9 8m-16-1v11h14V10m-9 6h4m-2-2v4' },
  guildHouse: { label: 'Gildenhäuser', color: '#f8acff', icon: 'M4 21V7h16v14H4Zm0-14V4m5 3V4m6 3V4m5 3V4m-7 9v8m-4-5 4-3 4 3' },
  territory: { label: 'Gildengebiete', color: '#d197ff', icon: 'M4 21V4m0 1 6-3 8 3v10l-8-3-6 3m0 6h7' },
  event: { label: 'Weltereignisse', color: '#5ee0c0', icon: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 11a1 1 0 1 0 1 1M17 3l4 0 0 4m0-4-5 5' },
  trace: { label: 'Magische Spuren', color: '#d8c8ff', icon: 'm12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm7 12 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z' },
  wanderer: { label: 'NPC-Abenteurer & Händler (keine Spieler)', color: '#c8b27a', icon: 'M12 3l7 9-7 9-7-9 7-9Zm0 5v8m-3-4h6' },
  player: { label: 'Andere Spieler', color: '#9ccfff', icon: 'M11 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm3-3a3 3 0 0 1 0 6M2 20v-2a6 6 0 0 1 12 0v2H2Zm15 0h5v-2a6 6 0 0 0-6-6' },
  poi: { label: 'Orte', color: '#e2eaff', icon: 'M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z' },
} as const;
export type MarkerCategory = keyof typeof MARKER_CATEGORIES;
const questGivers = new Set(Object.values(QUESTS).filter(quest => quest.type !== 'hidden').map(quest => quest.giver));

export const PROPERTY_MARKER_STATUSES = {
  sale: { label: 'Kauf verfügbar', color: '#4cd97b', symbol: '+' },
  rentable: { label: 'Miete verfügbar', color: '#ffd23f', symbol: 'M' },
  own: { label: 'Eigener Besitz', color: '#78b9ff', symbol: '✓' },
  rent: { label: 'Von dir gemietet', color: '#7de7e8', symbol: '↻' },
  owned: { label: 'Nicht verfügbar', color: '#9aa3b2', symbol: '×' },
  plot: { label: 'Freies Baugrundstück (virtuell)', color: '#4cd97b', symbol: '▲' },
} as const;

export function propertyMarkerStatus(status: unknown, rentGold?: number) {
  if (status === 'sale' && rentGold !== undefined && rentGold > 0) {
    return { ...PROPERTY_MARKER_STATUSES.sale, label: 'Kauf oder Miete verfügbar' };
  }
  return typeof status === 'string' && Object.hasOwn(PROPERTY_MARKER_STATUSES, status)
    ? PROPERTY_MARKER_STATUSES[status as keyof typeof PROPERTY_MARKER_STATUSES] : undefined;
}

export function propertyMarkerType(building: unknown) {
  switch (building) {
    case 'virtual_plot': return { label: 'Baugrundstück', icon: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10' };
    case 'apartments': case 'dormitory':
      return { label: 'Wohngebäude', icon: 'M5 21V3h14v18H5Zm4-14h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1m-5 6v-3h4v3' };
    case 'commercial': case 'retail': case 'office':
      return { label: 'Gewerbeimmobilie', icon: 'M5 21V10m14 11V10M4 10h16l-2-6H6l-2 6Zm4 11v-7h5v7m3-7h2m-15 7h18' };
    case 'house': case 'detached': case 'semidetached_house': case 'bungalow': case 'terrace':
      return { label: 'Haus', icon: MARKER_CATEGORIES.property.icon };
    default: return { label: 'Immobilie', icon: MARKER_CATEGORIES.property.icon };
  }
}

const DEALER_SERVICES: [string, MarkerCategory][] = [['bikes', 'dealerBike'], ['motos', 'dealerMoto'], ['cars', 'dealerCar'], ['creatures', 'dealerMount'], ['hover', 'dealerHover'], ['pets', 'dealerPet']];

export function markerCategories(object: GeoObj): MarkerCategory[] {
  switch (object.k) {
    case 'mob':
      if (object.role === 'boss' || object.extra?.boss || object.extra?.rank === 'boss') return ['boss'];
      if (object.role === 'elite' || object.extra?.elite || object.extra?.rank === 'elite') return ['elite'];
      return ['mob'];
    case 'npc': {
      const npc = NPCS[object.def];
      const categories: MarkerCategory[] = [];
      for (const [service, category] of DEALER_SERVICES) if (npc?.services.includes(service as never)) categories.push(category);
      if (npc?.prof) categories.push('craft');
      if (npc?.services.some(service => ['shop', 'auction', 'stall'].includes(service))) categories.push('merchant');
      if (questGivers.has(object.def)) categories.push('questGiver');
      return categories.length ? categories : ['npc'];
    }
    case 'station': return ['craft'];
    case 'house': return [object.def === 'property' ? 'property' : object.def === 'guild' ? 'guildHouse' : 'house'];
    default: return [object.k];
  }
}

export function drawMarkerIcon(category: MarkerCategory, building?: unknown) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', category === 'property' ? propertyMarkerType(building).icon : MARKER_CATEGORIES[category].icon);
  svg.append(path);
  return svg;
}

type MarkerPoint = GeoCoord & { id: string; radius: number };
type Pixel = { x: number; y: number };
type Cluster<T> = GeoCoord & { members: T[] };

export function clusterMarkers<T extends MarkerPoint>(points: readonly T[], project: (lon: number, lat: number) => Pixel, centerLon: number): Cluster<T>[] {
  type Group = Cluster<T> & { seed: T; pixels: Pixel; sumLon: number; sumLat: number };
  const groups: Group[] = [];
  const cell = Math.max(48, 2 * points.reduce((m, q) => Math.max(m, q.radius), 0) + 8); const grid = new Map<string, number[]>();
  const byId = (a: T, b: T) => a.id.localeCompare(b.id);
  const merge = (group: Group, members: T[], sumLon: number, sumLat: number) => {
    group.members.push(...members);
    group.sumLon += sumLon;
    group.sumLat += sumLat;
    group.lon = group.sumLon / group.members.length;
    group.lat = group.sumLat / group.members.length;
  };
  for (const point of [...points].sort(byId)) {
    // Project the copy of the world nearest the camera, including at ±180°.
    const lon = point.lon + 360 * Math.round((centerLon - point.lon) / 360);
    const pixels = project(lon, point.lat);
    // Raster-Index statt linearer Suche (O(n) statt O(n²)); wählt wie zuvor die zuerst angelegte passende Gruppe.
    const cx = Math.floor(pixels.x / cell), cy = Math.floor(pixels.y / cell); let group: Group | undefined, gi = Infinity;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const idx of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
      if (idx >= gi) continue; const other = groups[idx];
      if (Math.hypot(pixels.x - other.pixels.x, pixels.y - other.pixels.y) < Math.max(40, point.radius + other.seed.radius + 6)) { group = other; gi = idx; }
    }
    if (!group) {
      groups.push({ seed: point, pixels, members: [point], lat: point.lat, lon: point.lon, sumLon: lon, sumLat: point.lat });
      const key = `${cx},${cy}`; const list = grid.get(key); if (list) list.push(groups.length - 1); else grid.set(key, [groups.length - 1]);
      continue;
    }
    merge(group, [point], lon, point.lat);
  }
  // Moving a cluster to its geographic center can put it on top of another marker.
  const radius = (group: Group) => group.members.length > 1 ? 23 : group.seed.radius;
  const center = (group: Group) => group.members.length > 1 ? project(group.lon, group.lat) : group.pixels;
  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    const a = center(group);
    const overlap = groups.findIndex((other, j) => {
      if (j <= i) return false;
      const b = center(other);
      return Math.hypot(a.x - b.x, a.y - b.y) < radius(group) + radius(other) + 3;
    });
    if (overlap === -1) continue;
    const [other] = groups.splice(overlap, 1);
    merge(group, other.members, other.sumLon, other.sumLat);
    i = -1;
  }
  return groups.map(({ lat, lon, members }) => ({ lat, lon, members: members.sort(byId) }));
}
