import type { ClassId } from '@nam/shared';
/** Einführungsquests (Reihenfolge = Kette). Alle sind überall erfüllbar (Lager-Objekte des Mentors, siehe Server `tutorial.ts`). */
export const TUTORIAL_QUESTS = ['t1', 't2', 't3', 't4'] as const;
/** Klassenspezifische Kurzanleitung für die Einführung. */
export const CLASS_TIPS: Record<ClassId, string> = {
  dark_mage: 'Dunkelmagier verursachen hohen Zauberschaden über Zeit. Halte Abstand, setze Flüche früh und nutze Ressource sparsam.',
  light_mage: 'Lichtmagier treffen schnell und schwächen Gegner. Wechsle Zauber nach Abklingzeit und weiche aus, wenn Gegner nah kommen.',
  archer: 'Bogenschützen kämpfen aus der Ferne mit hohem Einzelschaden. Beginne Kämpfe aus Distanz und nutze Skills, sobald sie bereit sind.',
  shield_sword: 'Schildkämpfer halten viel aus und verursachen soliden Schaden. Blocke mit Skills und kämpfe auch gegen mehrere Gegner.',
  dual_sword: 'Doppelklingen-Kämpfer sind schnell und kritisch. Reihe Angriffe aneinander und nutze Skills für Schadensspitzen.',
  healer: 'Heiler halten sich und Gruppen am Leben. Heile dich rechtzeitig mit dem ersten Skill und greife zwischendurch an.',
  summoner: 'Beschwörer kämpfen mit Begleitern. Rufe deine Beschwörung früh und lass sie Gegner binden, während du Skills einsetzt.',
  tank: 'Tanks ziehen Aufmerksamkeit auf sich und halten Schaden aus. Nutze Schutz-Skills und bleibe nah am Gegner.',
};
/** Rüstungsstil der Starterbelohnung je Klasse. */
export const CLASS_ARMOR: Record<ClassId, 'cloth' | 'plate'> = {
  dark_mage: 'cloth', light_mage: 'cloth', archer: 'cloth', healer: 'cloth', summoner: 'cloth', shield_sword: 'plate', dual_sword: 'plate', tank: 'plate',
};
