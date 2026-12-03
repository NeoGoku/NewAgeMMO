// Geführte Einführung: Schritte und Fortschrittserkennung. Der Schritt wird serverseitig an der Figur gespeichert
// (geräte-, verbindungs- und neustartfest); Quests und Lager (Mentorin, Gegner, Rohstoffe, Werkbank) liefert der Server.
import { CLASS_TIPS } from '@nam/game-data';
import type { Character } from '@nam/shared';
export interface TutCtx { walking: boolean; inScene: boolean; panel: string | null; more: boolean; char: Character; mode: string }
export interface TutStep { id: string; title: string; body: (c: TutCtx) => string; /** Navigationsknopf, der hervorgehoben wird. */ spot?: string; /** Erfüllt → automatisch weiter. Ohne Prädikat: manuelles „Weiter“. */ done?: (c: TutCtx) => boolean; hint?: string; sfx?: string }
const q = (c: TutCtx, id: string) => c.char.questsDone.includes(id);
export const TUTORIAL_STEPS: readonly TutStep[] = [
  { id: 'welcome', title: 'Willkommen in Aurelia!', body: c => `Die Weltkarte ist deine Hauptansicht. In dieser kurzen Einführung probierst du alles selbst aus – du kannst sie jederzeit überspringen und später unter Einstellungen wiederholen. ${CLASS_TIPS[c.char.cls]}` },
  { id: 'move', title: 'Bewegen: GPS oder virtuell', body: c => c.mode === 'gps' ? 'Mit GPS bewegst du dich, indem du selbst ein paar Schritte gehst. Alles in deiner Umgebung ist real auffindbar; ohne Empfang kannst du über die Pille oben auf „Virtuell“ wechseln.' : 'Im virtuellen Modus tippst du auf die Karte oder ziehst den Joystick, um zu laufen. Mit der Pille oben wechselst du jederzeit zu GPS – beide Wege geben dieselben Belohnungen.', done: c => c.walking, hint: 'Bewege dich einmal …' },
  { id: 'mentor', title: 'Mentorin Lia finden', body: () => 'Ganz in der Nähe wartet Lia Wegweiser (leuchtendes Symbol). Tippe darauf – bist du zu weit weg, lauf näher heran – und nimm ihre erste Aufgabe an.', done: c => 't1' in c.char.quests || q(c, 't1'), hint: 'Sprich mit Lia und nimm „Erste Bewährung“ an …' },
  { id: 'fight', title: 'Kämpfen', body: c => `Tippe auf eine leuchtende Ratte, um den Kampf zu starten (Auto-Angriff ist an). Unten findest du deine Skillleiste (Tasten 1–6). ${CLASS_TIPS[c.char.cls]} Mit „Zur Karte“ oben verlässt du einen Kampf. Danach bei Lia abgeben.`, done: c => q(c, 't1'), hint: 'Besiege 3 Ratten und gib die Quest bei Lia ab …', sfx: 'quest' },
  { id: 'gather', title: 'Rohstoffe sammeln', body: () => 'Die leuchtenden Punkte am Lager sind Kräuter, Erz und Holz. Tippe sie an, um zu sammeln. Berufe steigen mit jeder Ernte. Gib die Quest anschließend bei Lia ab.', done: c => q(c, 't2'), hint: 'Sammle je 2 Kräuter, Erz und Holz …', sfx: 'quest' },
  { id: 'craft', title: 'Herstellen', body: () => 'An der Feldwerkbank (Alchemie) stellst du Dinge her. Tippe auf die Werkbank, wähle „Heiltrank“ und starte die Herstellung. Danach Quest bei Lia abgeben.', done: c => q(c, 't3'), hint: 'Braue einen Heiltrank …', sfx: 'quest' },
  { id: 'equip', title: 'Ausrüstung & Inventar', body: () => 'Lia hat dir eine Rüstung geschenkt. Öffne das Inventar, tippe auf das Rüstungsteil und lege es an. Dein Gegenstandswert steigt sofort.', spot: 'inv', done: c => !!c.char.equipment.chest, hint: 'Lege die Rüstung an …' },
  { id: 'pet', title: 'Dein erster Gefährte', body: () => 'Das Ei von Lia wird zum Begleiter. Öffne „Mehr › Pets“, wähle das Ei und lass es schlüpfen. Pets helfen im Kampf und trainieren sogar offline.', spot: 'more', done: c => c.char.pets.length > 0, hint: 'Brüte das Ei aus …', sfx: 'notify' },
  { id: 'skills', title: 'Skills im Kampf', body: c => `Kämpfe noch einmal und setze deine Skills ein – Abklingzeiten siehst du auf den Tasten. ${CLASS_TIPS[c.char.cls]} Gib die letzte Quest bei Lia ab.`, done: c => q(c, 't4'), hint: 'Besiege 3 weitere Ratten mit Skills …', sfx: 'quest' },
  { id: 'finish', title: 'Bereit für Aurelia!', body: () => 'Unter „Quests“ findest du die nächsten Aufgaben, unter „Mehr“ Handwerk, Pets, Immobilien, Gilde und Markt. Einstellungen: Ton, Akkusparmodus, Vibration. Viel Spaß!' },
];
export const TUTORIAL_LENGTH = TUTORIAL_STEPS.length;
/** Schritt aus dem Charakter: −1 = nicht aktiv (fertig oder ältere Figur ohne Einführung). */
export const stepOf = (c: Pick<Character, 'tut'>): number => (!c.tut || c.tut.done ? -1 : Math.max(0, Math.min(TUTORIAL_LENGTH - 1, c.tut.step)));
/** Nächster Schritt nach Auswertung des Zustands (ein Schritt je Aufruf, damit jede Rückmeldung sichtbar bleibt); −1 nach dem letzten. */
export function advance(i: number, ctx: TutCtx): number {
  const s = TUTORIAL_STEPS[i];
  if (!s || !s.done || !s.done(ctx)) return i;
  return i + 1 >= TUTORIAL_LENGTH ? -1 : i + 1;
}
