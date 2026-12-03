// Vibration (Android/Chrome): kurze Rückmeldung für Treffer, Stufenaufstieg und Tod. Aus bei Akkusparmodus oder Einstellung.
import { state } from './store';
const PATTERNS = { tap: 8, hit: 18, crit: [24, 30, 40], levelup: [30, 60, 30, 60, 80], die: [120, 60, 200], warn: [40, 40, 40] } as const;
export type Haptic = keyof typeof PATTERNS;
let last = 0;
export function buzz(kind: Haptic) {
  try {
    const s = state.settings;
    if (!s.vibrate || s.saver || typeof navigator === 'undefined' || !navigator.vibrate || document.hidden) return;
    const now = Date.now(); if (now - last < 60) return; last = now;
    navigator.vibrate(PATTERNS[kind] as number | number[]);
  } catch { /* nicht unterstützt */ }
}
