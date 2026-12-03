import { BAL } from './balance';
import { hash32 } from './geo';

/** Tageszeit, Wetter und regionale Strömung der Weltkarte (deterministisch aus Ort und Serverzeit; Client und Server rechnen gleich). */
export type SkyWeather = 'clear' | 'rain' | 'storm' | 'fog';
export type Aspect = 'aether' | 'wild' | 'iron' | 'dusk';
export interface Sky { night: boolean; dusk: boolean; weather: SkyWeather; aspect: Aspect; label: string; aspectLabel: string; hint: string }

export const WEATHER_NAMES: Record<SkyWeather, string> = { clear: 'Klar', rain: 'Regen', storm: 'Sturm', fog: 'Nebel' };
export const ASPECTS: Record<Aspect, { name: string; fam: 'magic' | 'beast' | 'robot' | 'demon'; kinds: string[]; text: string }> = {
  aether: { name: 'Ätherflut', fam: 'magic', kinds: ['ess'], text: 'Magische Wesen und Ätherquellen häufen sich.' },
  wild: { name: 'Wildwuchs', fam: 'beast', kinds: ['herb', 'wood'], text: 'Mehr Kreaturen, Kräuter und Holz.' },
  iron: { name: 'Eiserne Stunde', fam: 'robot', kinds: ['ore', 'scrap'], text: 'Maschinen streifen umher, Erz und Schrott sind ergiebiger.' },
  dusk: { name: 'Dämmerfront', fam: 'demon', kinds: ['gem'], text: 'Dämonen dringen vor, Kristalladern leuchten stärker.' },
};
const ASPECT_ORDER: Aspect[] = ['aether', 'wild', 'iron', 'dusk'];
export const ASPECT_MS = 3 * 3600e3;

export const isNightAt = (t: number) => { const ph = (t % BAL.dayLengthMs) / BAL.dayLengthMs; return ph < .22 || ph > .78; };
const isDuskAt = (t: number) => { const ph = (t % BAL.dayLengthMs) / BAL.dayLengthMs; return (ph >= .22 && ph < .3) || (ph > .7 && ph <= .78); };

/** Grobe Region ≈ 55 km, damit Wetter räumlich zusammenhängt. */
const block = (lat: number, lon: number, size: number) => `${Math.floor(lat / size)}:${Math.floor(lon / (size / Math.max(.2, Math.cos(lat * Math.PI / 180))))}`;
export function weatherAt(lat: number, lon: number, t: number): SkyWeather {
  const r = hash32(`wx:${block(lat, lon, .5)}:${Math.floor(t / (2 * 3600e3))}`) % 100;
  return r < 56 ? 'clear' : r < 78 ? 'rain' : r < 84 ? 'storm' : 'fog';
}
export function aspectAt(lat: number, lon: number, t: number): Aspect {
  return ASPECT_ORDER[hash32(`asp:${block(lat, lon, .18)}:${Math.floor(t / ASPECT_MS)}`) % ASPECT_ORDER.length];
}
export function skyAt(lat: number, lon: number, t: number): Sky {
  const night = isNightAt(t), weather = weatherAt(lat, lon, t), aspect = aspectAt(lat, lon, t);
  const effects: string[] = [];
  if (night) effects.push('Nachts sind Dämonen und Magiewesen stärker (+EXP), Kräuter und Ätherquellen ergiebiger');
  if (weather === 'rain') effects.push('Regen: mehr Kräuter und Holz');
  if (weather === 'storm') effects.push('Sturm: Blitzwesen und Maschinen gefährlicher, Erzadern freigelegt');
  if (weather === 'fog') effects.push('Nebel: seltene Funde in Kräutern');
  return { night, dusk: isDuskAt(t), weather, aspect, label: `${night ? 'Nacht' : 'Tag'} · ${WEATHER_NAMES[weather]}`, aspectLabel: ASPECTS[aspect].name, hint: [...effects, ASPECTS[aspect].text].join('. ') + '.' };
}

export interface MobSkyMod { atk: number; hp: number; exp: number }
/** Kampfwerte von Gegnern je nach Tageszeit/Wetter (nur PvE-Kartenbegegnungen). */
export function mobSkyMod(fam: string, sky: Pick<Sky, 'night' | 'weather'>): MobSkyMod {
  const hp = 1; let atk = 1, exp = 1; // Lebenspunkte bleiben an die Kartenstufe gebunden (angezeigte Werte = Kampfwerte)
  if (sky.night && (fam === 'demon' || fam === 'magic')) { atk *= 1.08; exp *= 1.12; }
  if (sky.weather === 'storm' && (fam === 'magic' || fam === 'robot')) { atk *= 1.1; exp *= 1.1; }
  if (!sky.night && sky.weather === 'clear' && fam === 'human') { exp *= 1.05; }
  return { atk, hp, exp };
}

export interface GatherBonus { extra: number; rare?: 'm_rare_moon' | 'm_rare_root' | 'm_rare_star'; rareP: number }
/** Zusatzertrag und Chance auf ein seltenes Material je nach Ressourcenart (`kind` des Knotens: herb, wood, ore, scrap, gem, ess, fish). */
export function gatherBonus(kind: string, sky: Pick<Sky, 'night' | 'weather' | 'aspect'>): GatherBonus {
  let extra = 0, rare: GatherBonus['rare'], rareP = 0;
  if (sky.night && (kind === 'herb' || kind === 'ess')) { extra++; if (kind === 'herb') { rare = 'm_rare_moon'; rareP += .06; } }
  if (sky.weather === 'rain' && (kind === 'herb' || kind === 'wood')) { extra++; if (kind === 'wood') { rare = 'm_rare_root'; rareP += .04; } }
  if (sky.weather === 'storm' && (kind === 'ore' || kind === 'scrap')) { extra++; rare = 'm_rare_star'; rareP += .04; }
  if (sky.weather === 'fog' && kind === 'herb') { rare ??= 'm_rare_moon'; rareP += .04; }
  if (ASPECTS[sky.aspect].kinds.includes(kind)) extra++;
  return { extra: Math.min(2, extra), rare, rareP: Math.min(.12, rareP) };
}
