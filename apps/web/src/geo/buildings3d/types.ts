/** Gemeinsame Typen der 3D-Gebäudeschicht (reine Daten, ohne Three.js, damit Node-Tests laufen). */
export type Pt = [number, number];
/** Ring in lokalen Metern (x = Ost, y = Nord). Außenring gegen den Uhrzeigersinn, Löcher im Uhrzeigersinn. */
export interface Rings { rings: Pt[][]; /** Kante i (ring 0) liegt auf einer Kachelgrenze und bleibt fensterlos */ blank?: boolean[][] }
export interface OsmTags { [key: string]: string }
export type Kind = 'house' | 'apartments' | 'commercial' | 'industrial' | 'highrise' | 'church' | 'garage' | 'shed';
export type RoofShape = 'flat' | 'gabled' | 'hipped' | 'skillion';
/** Wandmaterial-IDs (Shader): 0 Putz, 1 Backstein, 2 Beton, 3 Glas, 4 Holz, 5 Metall */
export const MATERIALS = ['plaster', 'brick', 'concrete', 'glass', 'wood', 'metal'] as const;
export type Material = typeof MATERIALS[number];
/** Dachmaterial-IDs: 0 Ziegel, 1 Schiefer, 2 Metall, 3 Flachdach (Kies/Bitumen) */
export type RoofMat = 0 | 1 | 2 | 3;
export interface RawBuilding {
  id: string; lat: number; lon: number; areaM2: number;
  /** Ringe in lokalen Metern relativ zum Anker */
  rings: Pt[][]; blank: boolean[][]; clipped: boolean;
  props: { h?: number; minH?: number; colour?: string };
  tags?: OsmTags;
}
export interface Arch {
  kind: Kind; floors: number; floorH: number; wallH: number; minH: number;
  roofShape: RoofShape; roofH: number; roofMat: RoofMat;
  material: number; color: [number, number, number]; roofColor: [number, number, number];
  seed: number; bayW: number; winStyle: number; shopFront: boolean; balconies: boolean;
  chimney: boolean; rooftop: 'none' | 'hvac' | 'tank' | 'antenna' | 'stair'; door: boolean;
}
export interface GreenPoly { cls: string; rings: Pt[][]; bbox: [number, number, number, number] }
export interface RoadLine { cls: string; pts: Pt[]; bbox: [number, number, number, number]; len: number }
