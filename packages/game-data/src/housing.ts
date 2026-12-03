/** Phase 8: Unterschiede zwischen Wohnungen, Häusern, Grundstücken und Gildenhäusern. Alles fiktiv/virtuell – echter Zugang wird nie verlangt. */
export type HousingClass = 'apartment' | 'house' | 'land' | 'guild';
export interface HousingProfile {
  id: HousingClass; name: string; desc: string; furnitureCap: number; benchCap: number; petFacilities: number; stashMult: number; garden: boolean; gardenMult: number;
  floorsMax: number; restBonus: number; petRegen: number;
}
export const HOUSING: Record<HousingClass, HousingProfile> = {
  apartment: { id: 'apartment', name: 'Wohnung', desc: 'Kompakt und gemütlich: wenige Möbel, kein Garten, aber guter Komfort.', furnitureCap: 60, benchCap: 2, petFacilities: 2, stashMult: .8, garden: false, gardenMult: 0, floorsMax: 1, restBonus: .1, petRegen: 1.2 },
  house: { id: 'house', name: 'Haus', desc: 'Mehrere Etagen, Werkstatt, Garten und Platz für Pets.', furnitureCap: 120, benchCap: 4, petFacilities: 4, stashMult: 1, garden: true, gardenMult: 1, floorsMax: 4, restBonus: 0, petRegen: 1.5 },
  land: { id: 'land', name: 'Grundstück', desc: 'Offenes Land: große Gärten und viele Pet-Plätze, wenig Lager.', furnitureCap: 90, benchCap: 3, petFacilities: 8, stashMult: .6, garden: true, gardenMult: 2, floorsMax: 1, restBonus: 0, petRegen: 2 },
  guild: { id: 'guild', name: 'Gildenhaus', desc: 'Gemeinsame Werkstätten und Kasse; Ausbau über das Hauptquartier.', furnitureCap: 160, benchCap: 8, petFacilities: 6, stashMult: 1.5, garden: true, gardenMult: 1, floorsMax: 5, restBonus: .05, petRegen: 1.5 },
};
export const PET_FACILITY_FURN = ['furn_petbed', 'furn_pen', 'furn_res_perch'] as const;
export const HOUSING_TRANSACTIONS = ['geoPropertyBuy', 'geoPropertySell', 'geoPropertyRent', 'geoPropertyRenew', 'geoPropertyEndLease', 'geoPropertyLeaseOffer', 'geoPropertyBuild'] as const;
export function housingClassOf(building: string | undefined, kind: string): HousingClass {
  if (kind === 'guild') return 'guild';
  if (building === 'virtual_plot') return 'land';
  if (building === 'apartments' || building === 'dormitory') return 'apartment';
  return 'house';
}
