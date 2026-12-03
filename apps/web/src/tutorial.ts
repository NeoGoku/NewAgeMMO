// Geführte Einführung: Schritte, Fortschrittserkennung und Speicherung (pro Gerät).
export interface TutCtx { walking: boolean; inScene: boolean; panel: string | null; more: boolean }
export interface TutStep { id: string; title: string; body: string; /** Navigationsknopf, der hervorgehoben wird. */ spot?: string; /** Erfüllt → automatisch weiter. Ohne Prädikat: manuelles „Weiter“. */ done?: (c: TutCtx) => boolean; hint?: string }
export const TUTORIAL_STEPS: readonly TutStep[] = [
  { id: 'welcome', title: 'Willkommen in Aurelia!', body: 'Die Weltkarte ist deine Hauptansicht. In dieser kurzen Einführung probierst du die wichtigsten Dinge selbst aus. Du kannst sie jederzeit überspringen und unter Einstellungen wiederholen.' },
  { id: 'move', title: 'Bewegen', body: 'Tippe auf die Karte oder ziehe den Joystick, um dich zu bewegen. Mit GPS läufst du einfach selbst.', done: c => c.walking, hint: 'Bewege dich einmal …' },
  { id: 'fight', title: 'Kämpfen', body: 'Monster erscheinen als Markierungen auf der Karte. Tippe auf eines in deiner Nähe und starte den Kampf.', done: c => c.inScene, hint: 'Tippe auf ein Monster …' },
  { id: 'leave', title: 'Skills & Rückkehr', body: 'Im Kampf nutzt du die Skillleiste unten (oder Tasten 1–6, Leertaste für Auto-Angriff). Mit „Zur Karte“ oben rechts verlässt du den Kampf wieder.', done: c => !c.inScene, hint: 'Tippe auf „Zur Karte“ …' },
  { id: 'inv', title: 'Inventar', body: 'Hier verwaltest du Ausrüstung, Tränke und Beute. Tippe auf einen Gegenstand, um ihn anzulegen.', spot: 'inv', done: c => c.panel === 'inv', hint: 'Öffne das Inventar …' },
  { id: 'quest', title: 'Quests', body: 'Aufgaben bringen Erfahrung und Belohnungen. Täglich gibt es neue Gebiets- und Erkundungsaufträge.', spot: 'quest', done: c => c.panel === 'quest', hint: 'Öffne die Quests …' },
  { id: 'more', title: 'Mehr entdecken', body: 'Unter „Mehr“ warten Handwerk, Haustiere, Immobilien, Gilde, Markt und die Einstellungen (Ton, Akkusparmodus, Vibration). Viel Spaß!', spot: 'more', done: c => c.more, hint: 'Öffne „Mehr“ …' },
];
const KEY = 'nam.tutorial';
/** -1 = abgeschlossen/übersprungen, sonst Schrittindex. Altes Format „1“ bedeutet abgeschlossen. */
export function parseTutorial(raw: string | null): number {
  if (raw === null) return 0;
  if (raw === '1' || raw === 'done') return -1;
  const n = /^s\d+$/.test(raw) ? +raw.slice(1) : 0;
  return n >= TUTORIAL_STEPS.length ? -1 : n;
}
export const loadTutorial = (): number => { try { return parseTutorial(localStorage.getItem(KEY)); } catch { return -1; } };
export const saveTutorial = (i: number) => { try { localStorage.setItem(KEY, i < 0 ? 'done' : `s${i}`); } catch { /* ignorieren */ } };
/** Nächster Schritt nach Auswertung des Zustands (nur ein Schritt pro Aufruf, damit jede Rückmeldung sichtbar bleibt). */
export function advance(i: number, ctx: TutCtx): number {
  const s = TUTORIAL_STEPS[i];
  if (!s || !s.done || !s.done(ctx)) return i;
  return i + 1 >= TUTORIAL_STEPS.length ? -1 : i + 1;
}
