/** Erfolge: Fortschritt wird serverseitig aus dem Charakterzustand abgeleitet (keine Zusatzzähler nötig). */
export type AchMetric = 'kills' | 'elites' | 'bosses' | 'quests' | 'level' | 'prestige' | 'places' | 'pets' | 'gold' | 'prof' | 'streak';
export interface AchDef { id: string; name: string; desc: string; metric: AchMetric; target: number; gold: number; title?: string }
const A = (id: string, name: string, desc: string, metric: AchMetric, target: number, gold: number, title?: string): AchDef => ({ id, name, desc, metric, target, gold, title });
export const ACHIEVEMENTS: AchDef[] = [
  A('kill_1', 'Erster Blutstropfen', 'Besiege 1 Monster.', 'kills', 1, 20),
  A('kill_100', 'Jäger', 'Besiege 100 Monster.', 'kills', 100, 300, 'Jäger'),
  A('kill_1000', 'Schlächter von Aurelia', 'Besiege 1.000 Monster.', 'kills', 1000, 3000, 'der Schlächter'),
  A('kill_10000', 'Legende der Wildnis', 'Besiege 10.000 Monster.', 'kills', 10000, 30000, 'Wildnis-Legende'),
  A('elite_10', 'Elitenbezwinger', 'Besiege 10 Elite-Monster.', 'elites', 10, 600, 'Elitenbezwinger'),
  A('boss_1', 'Bossbrecher', 'Besiege einen Boss.', 'bosses', 1, 800),
  A('boss_10', 'Titanentöter', 'Besiege 10 Bosse.', 'bosses', 10, 8000, 'Titanentöter'),
  A('quest_10', 'Hilfsbereit', 'Schließe 10 Quests ab.', 'quests', 10, 250),
  A('quest_50', 'Held des Volkes', 'Schließe 50 Quests ab.', 'quests', 50, 2500, 'Volksheld'),
  A('quest_150', 'Chronist Aurelias', 'Schließe 150 Quests ab.', 'quests', 150, 12000, 'Chronist'),
  A('lvl_10', 'Abenteurer', 'Erreiche Level 10.', 'level', 10, 200),
  A('lvl_30', 'Veteran', 'Erreiche Level 30.', 'level', 30, 1500, 'Veteran'),
  A('lvl_60', 'Meister', 'Erreiche Level 60.', 'level', 60, 6000, 'Meister'),
  A('lvl_100', 'Höchststufe', 'Erreiche Level 100.', 'level', 100, 25000, 'Der Erhabene'),
  A('prestige_1', 'Wiedergeboren', 'Erreiche Prestige 1.', 'prestige', 1, 20000, 'der Wiedergeborene'),
  A('places_10', 'Entdecker', 'Entdecke 10 Orte.', 'places', 10, 400),
  A('places_30', 'Weltenbummler', 'Entdecke 30 Orte.', 'places', 30, 2500, 'Weltenbummler'),
  A('pets_1', 'Tierfreund', 'Besitze ein Pet.', 'pets', 1, 200),
  A('pets_5', 'Rudelführer', 'Besitze 5 Pets.', 'pets', 5, 2500, 'Rudelführer'),
  A('prof_25', 'Geselle', 'Bringe einen Beruf auf Stufe 25.', 'prof', 25, 800),
  A('prof_75', 'Berufsmeister', 'Bringe einen Beruf auf Stufe 75.', 'prof', 75, 9000, 'Meisterhandwerker'),
  A('gold_10k', 'Wohlhabend', 'Besitze 10.000 Gold.', 'gold', 10000, 500),
  A('gold_1m', 'Magnat', 'Besitze 1.000.000 Gold.', 'gold', 1000000, 20000, 'Magnat'),
  A('streak_7', 'Treuer Begleiter', 'Erreiche eine 7-Tage-Anmeldeserie.', 'streak', 7, 1000, 'der Treue'),
];
export const ACH_BY_ID: Record<string, AchDef> = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));
