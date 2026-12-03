import { ITEMS } from './items';
export interface FurnDef { id: string; name: string; w: number; h: number; kind: 'deco'|'chest'|'bench'|'garden'|'petbed'|'bed'|'light'|'table'|'plant'; price: number; color: string; shape: string }
const F = (id: string, name: string, w: number, h: number, kind: FurnDef['kind'], price: number, color: string, shape = 'box'): FurnDef => ({ id: 'furn_' + id, name, w, h, kind, price, color, shape });
export const FURNITURE: FurnDef[] = [
  F('bed','Bett',3,2,'bed',200,'#6a7fd0','bed'), F('bed2','Doppelbett',4,2,'bed',500,'#a35cd0','bed'), F('sofa','Sofa',3,1,'deco',300,'#c0605a','sofa'), F('table','Esstisch',3,2,'table',250,'#a67c52','table'),
  F('chair','Stuhl',1,1,'deco',60,'#8a6a45','chair'), F('shelf','Bücherregal',2,1,'deco',280,'#7a5a3a','shelf'), F('lamp','Stehlampe',1,1,'light',120,'#ffe9a0','lamp'), F('neon','Neon-Schild',2,1,'light',400,'#ff4dd8','neon'),
  F('chest','Lagertruhe',2,1,'chest',800,'#b88a3a','chest'), F('chest2','Großer Tresor',2,2,'chest',4000,'#8a96a8','safe'), F('anvil','Werkbank',3,1,'bench',1500,'#707880','bench'), F('alch','Alchemietisch',2,1,'bench',1800,'#4aa88a','alch'),
  F('garden','Kräuterbeet',3,2,'garden',900,'#4a8f3a','garden'), F('petbed','Tierbett',2,1,'petbed',350,'#d08a5a','petbed'), F('plant','Zimmerpflanze',1,1,'plant',90,'#3fae5a','plant'), F('tree','Zierbaum',2,2,'plant',600,'#2f8f4a','tree'),
  F('rug','Teppich',4,3,'deco',220,'#8a4a6a','rug'), F('tv','Holo-Display',2,1,'deco',900,'#5ad0ff','tv'), F('fish','Aquarium',3,1,'deco',1200,'#3aa0d8','aquarium'), F('statue','Magierstatue',1,2,'deco',2500,'#b8b8c8','statue'),
  F('piano','Klavier',3,2,'deco',3000,'#2a2a30','piano'), F('fire','Kamin',3,1,'light',1100,'#d8602a','fire'), F('desk','Schreibtisch',3,1,'table',320,'#9a7a52','desk'), F('crystal','Mana-Kristall',1,1,'light',1700,'#b05cff','crystal'),
  F('forge','Heimschmiede',3,2,'bench',3200,'#e0702a','bench'), F('loom','Webstuhl',3,1,'bench',2200,'#c46cff','bench'), F('stove','Küchenherd',3,1,'bench',2000,'#ffb02e','bench'), F('joinery','Tischlerbank',3,1,'bench',1900,'#a67c52','bench'), F('pen','Zuchtgehege',3,2,'petbed',2600,'#ff7aa8','petbed'), F('rack','Werkzeugwand',2,1,'deco',700,'#9aa3ad','shelf'), F('orchard','Obstgarten',4,3,'garden',2400,'#6fbf4a','garden'),
  F('wardrobe','Kleiderschrank',2,1,'chest',2200,'#8a6a45','chest'), F('vault','Gildentresor',3,2,'chest',9000,'#6a7488','safe'), F('flowerbed','Blumenbeet',3,1,'garden',600,'#e06aa0','garden'), F('orchard','Kleiner Obstgarten',4,3,'garden',3800,'#5aa04a','garden'),
  F('bench_garden','Gartenbank',2,1,'deco',150,'#9a7a52','chair'), F('fountain','Brunnen',2,2,'deco',2600,'#5ab0e0','aquarium'), F('globe','Weltkugel',1,1,'deco',700,'#3a78c8','statue'), F('banner','Wappenbanner',1,1,'deco',380,'#c04a4a','statue'),
  F('relay_table','Relaiskartentisch',4,2,'table',2700,'#5acdc7','table'),
  F('signal_lamp','Signalleuchte',1,1,'light',1400,'#76f2e4','lamp'),
  F('watch_standard','Banner der Wacht',1,2,'deco',2100,'#9b93ff','statue'),
  F('res_altar','Resonanzaltar',3,2,'bench',9000,'#35e0ff','bench'), F('res_grove','Hain-Schrein',3,2,'garden',5200,'#5ee06a','garden'), F('res_beacon','Neon-Resonator',1,1,'light',3600,'#35e0ff','crystal'),
  F('res_relic','Wächterrelief',2,1,'deco',4200,'#f2b84a','statue'), F('res_perch','Resonanz-Ruheplatz',2,1,'petbed',3000,'#9b93ff','petbed'),
  F('hearth','Steinofen',2,1,'light',1700,'#e0802a','fire'), F('bookcase','Große Bibliothek',3,1,'deco',1900,'#6a4a2a','shelf'), F('trophy','Trophäenwand',3,1,'deco',2400,'#d8b04a','statue'), F('bath','Badewanne',2,1,'deco',1300,'#bfe6ff','aquarium'),
];
export const ROOM_STYLES = [
  { id: 'modern', name: 'Modern', wall: '#d8dde6', floor: '#8a9098', price: 0 }, { id: 'rustic', name: 'Rustikal', wall: '#b88a5a', floor: '#6a4a2a', price: 600 },
  { id: 'neon', name: 'Neon-Loft', wall: '#2a2040', floor: '#151025', price: 1500 }, { id: 'arcane', name: 'Arkan', wall: '#3a3a78', floor: '#22224a', price: 2500 },
  { id: 'garden', name: 'Gartenzimmer', wall: '#a8d890', floor: '#6a8a4a', price: 1000 }, { id: 'industrial', name: 'Industrial', wall: '#6a6f78', floor: '#3a3c40', price: 1200 },
];
for (const f of FURNITURE) ITEMS[f.id] = { id: f.id, name: f.name, type: 'furniture', tier: 0, lvl: 1, price: f.price, stack: 20, desc: `Möbel (${f.w}x${f.h}).`, icon: { shape: 'furn_' + f.shape, color: f.color }, tradable: true, furn: { w: f.w, h: f.h, kind: f.kind } };
export const FURN: Record<string, FurnDef> = Object.fromEntries(FURNITURE.map(f => [f.id, f]));

/** Welche Heim-Möbel schalten welche Berufe zuhause frei (Werkstatt im Haus). */
export const BENCH_PROFS: Record<string, string[]> = {
  furn_anvil: ['smithing', 'engineering', 'tailoring', 'building'], furn_alch: ['alchemy', 'cooking', 'husbandry'],
  furn_forge: ['smithing', 'engineering'], furn_loom: ['tailoring'], furn_stove: ['cooking'], furn_joinery: ['building'], furn_pen: ['husbandry'],
  furn_res_altar: ['smithing', 'engineering', 'tailoring', 'building', 'alchemy', 'cooking', 'husbandry'],
};
/** Wohnkomfort: Summe des Möbelwerts (ohne Truhen/Beete); Stufen geben beim Ausruhen Boni. */
export const COMFORT_TIERS = [{ min: 2000, name: 'Gemütlich', atk: .05, def: 0, speed: 0 }, { min: 6000, name: 'Behaglich', atk: .08, def: .08, speed: 0 }, { min: 15000, name: 'Luxuriös', atk: .12, def: .1, speed: .1 }];
export const comfortOf = (furn: { furn: string }[]) => furn.reduce((s, f) => { const d = FURN[f.furn]; return s + (d && d.kind !== 'chest' && d.kind !== 'garden' ? d.price : 0); }, 0);
