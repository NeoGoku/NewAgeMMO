import { useSyncExternalStore } from 'react';
import type { Character, StateMsg } from '@nam/shared';
import { defaultPropertyFilters, type PropertyFilters } from './geo/property-filter';
export interface Toast { id: number; text: string; kind: string }
export interface Settings { master: number; music: number; ambience: number; sfx: number; ui: number; muted: boolean; vibrate: boolean; saver: boolean; showDmg: boolean; uiScale: number; quality: 'low' | 'high'; mapQuality: 'auto' | 'low' | 'medium' | 'high'; shake: boolean }
export interface S {
  newCodes: string[] | null; recoveryCodes: number;
  inScene: boolean; geoMode: string; geoWalking: boolean; navPanel: string; hudChat: boolean;
  propertyFilters: PropertyFilters;
  screen: 'auth' | 'chars' | 'create' | 'options' | 'game'; user: string; chars: any[]; createSlot: number; char: Character | null; loc: string; snap: StateMsg | null;
  chat: { ch: string; from: string; text: string; at: number; to?: string; cls?: string }[]; dialog: any; panel: string | null; toasts: Toast[]; rewards: RewardEntry[]; rewardPop: RewardEntry | null; invites: any[]; party: any; guild: any; guildList: any[]; friends: any[]; market: any; houses: any; house: any; visitors: any[]; trade: any; profile: any;
  settings: Settings; conn: 'ok' | 'lost' | 'connecting'; travel: { to: string; ms: number; start: number; from: string } | null; died: { until: number } | null; autoFarm: number; target: any; admin: boolean; selected: any; stationProf: string | null; tracked: string | null; menuOpen: boolean; combatLog: string[]; levelUp: number; fps: number; tutorial: number; tutorialReplay: boolean;
}
const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? { ...d, ...JSON.parse(v) } : d; } catch { return d; } };
const settings = load<Settings>('nam.settings', { master: .8, music: .5, ambience: .5, sfx: .8, ui: .6, muted: false, vibrate: true, saver: false, showDmg: true, uiScale: 1, quality: 'high', mapQuality: 'auto', shake: true });
export const state: S = {
  newCodes: null, recoveryCodes: 0,
  inScene: false, geoMode: 'virtual', geoWalking: false, navPanel: '', hudChat: false,
  propertyFilters: defaultPropertyFilters,
  screen: 'auth', user: '', chars: [], createSlot: 0, char: null, loc: 'aurelia_plaza', snap: null, chat: [], dialog: null, panel: null, toasts: [], rewards: [], rewardPop: null, invites: [], party: null, guild: null, guildList: [], friends: [], market: null, houses: null, house: null, visitors: [], trade: null, profile: null,
  settings, conn: 'ok', travel: null, died: null, autoFarm: 0, target: null, admin: false, selected: null, stationProf: null, tracked: null, menuOpen: true, combatLog: [], levelUp: 0, fps: 60, tutorial: -1, tutorialReplay: false,
};
const subs = new Set<() => void>(); let ver = 0; const cache = new Map<(s: S) => any, { v: number; r: any }>();
export function set(patch: Partial<S>) { Object.assign(state, patch); ver++; subs.forEach(f => f()); }
/** Selektoren müssen stabile Referenzen liefern (keine neuen Arrays/Objekte erzeugen). */
export function useS<T>(sel: (s: S) => T): T { return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => sel(state)); }
export interface RewardEntry { at: number; src: string; exp: number; gold: number; items: { id: string; name: string; rar: number; qty: number }[]; prof: Record<string, number>; plv: Record<string, number>; level?: number; prestige?: number }
const RW_KEY = (id: string) => 'nam.rewards.' + id; const RW_MAX = 150;
export function loadRewards(id: string): RewardEntry[] { try { const v = JSON.parse(localStorage.getItem(RW_KEY(id)) || '[]'); return Array.isArray(v) ? v.slice(-RW_MAX) : []; } catch { return []; } }
let rwTimer: ReturnType<typeof setTimeout> | undefined;
/** Server-Belohnung übernehmen: kompakte Einblendung (verschwindet von selbst) und dauerhafter Verlauf je Charakter. */
export function pushReward(r: RewardEntry) {
  const list = [...state.rewards, r].slice(-RW_MAX); set({ rewards: list, rewardPop: r });
  if (state.char) { try { localStorage.setItem(RW_KEY(state.char.id), JSON.stringify(list)); } catch { /* Speicher voll oder gesperrt: Verlauf bleibt nur im Arbeitsspeicher */ } }
  clearTimeout(rwTimer); rwTimer = setTimeout(() => set({ rewardPop: null }), 6000);
}
let tid = 1; export function toast(text: string, kind = 'info') { const t = { id: tid++, text, kind }; set({ toasts: [...state.toasts.slice(-4), t] }); setTimeout(() => set({ toasts: state.toasts.filter(x => x.id !== t.id) }), 3800); }
export function saveSettings() { try { localStorage.setItem('nam.settings', JSON.stringify(state.settings)); } catch { /* ignorieren */ } }
void cache; void ver;
