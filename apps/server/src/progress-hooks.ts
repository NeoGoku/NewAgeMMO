import type { Player } from './state';
/**
 * Leichtgewichtiger Fortschrittsverteiler (nur Typimport, keine Zyklen): Weltereignisse, Handel, Handwerk, Gilde und Haus
 * melden hier. Kampagnenaufträge und Endgame-Verträge hören mit.
 */
export type ProgressKind = 'event' | 'trade' | 'craft' | 'guild' | 'house' | 'dungeon' | 'pet' | 'kill' | 'chapter';
type Listener = (p: Player, kind: ProgressKind, target: string, n: number) => void;
const listeners: Listener[] = [];
export const onProgress = (fn: Listener) => { listeners.push(fn); };
export const progress = (p: Player, kind: ProgressKind, target: string, n = 1) => { for (const fn of listeners) fn(p, kind, target, n); };
