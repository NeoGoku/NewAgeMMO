export interface SpeciesDef { id: string; name: string; role: 'attack'|'heal'|'tank'|'buff'|'loot'|'finder'; atk: number; hp: number; spd: number; color: string; art: string; evo: [string, string, string] }
export const SPECIES: Record<string, SpeciesDef> = Object.create(null);
const S = (id: string, name: string, role: SpeciesDef['role'], atk: number, hp: number, spd: number, color: string, art: string, evo: [string, string, string]) => { SPECIES[id] = { id, name, role, atk, hp, spd, color, art, evo }; };
S('rat','Ratte','finder',4,20,1.2,'#8a7a6a','rat',['Ratte','Riesenratte','Rattenkönig']); S('fox','Fuchs','loot',6,24,1.3,'#ff9a4a','fox',['Fuchs','Silberfuchs','Neunschwanz']);
S('owl','Eule','buff',5,18,1,'#c0a070','owl',['Eule','Weiseneule','Mondeule']); S('cat','Katze','attack',8,22,1.4,'#c0c0d0','cat',['Katze','Schattenkatze','Sphinx']);
S('wolfpup','Wolfsjunges','attack',10,30,1.2,'#8a96a8','wolf',['Wolfsjunges','Wolf','Fenrir']); S('boarlet','Frischling','tank',5,45,.9,'#8a5a3a','boar',['Frischling','Keiler','Urkeiler']);
S('sprite','Irrlicht','heal',4,16,1,'#7fe0ff','wisp',['Irrlicht','Waldgeist','Lichtfee']); S('golemling','Golemling','tank',6,55,.8,'#9a8a70','golem',['Golemling','Steingolem','Titan']);
S('drakelet','Drakling','attack',14,34,1.1,'#ff6a3a','drake',['Drakling','Drache','Urdrache']); S('phoenixling','Phönixküken','heal',8,28,1,'#ffb02e','phoenix',['Küken','Phönix','Sonnenphönix']);
S('slime','Schleim','buff',4,30,.9,'#6fdc9a','slime',['Schleim','Königsschleim','Arkanschleim']); S('botling','Botling','finder',7,26,1.1,'#35e0ff','bot',['Botling','Servobot','Nexus']);
// Weitere Arten (Grafik: vorhandene Körperformen in neuen Farben)
S('raven','Rabe','finder',6,20,1.4,'#3a3a4a','owl',['Rabe','Unglücksrabe','Schattenrabe']); S('hound','Schattenhund','attack',12,32,1.3,'#4a3a6a','wolf',['Schattenhund','Nachtjäger','Höllenhund']);
S('frostcub','Frostbär','tank',6,60,.8,'#bfe6ff','boar',['Frostbär','Eisbär','Gletscherkoloss']); S('emberfox','Glutfuchs','attack',11,26,1.4,'#ff6a2a','fox',['Glutfuchs','Flammenfuchs','Aschenfürst']);
S('mossling','Moosling','heal',5,30,.9,'#5a8a4a','slime',['Moosling','Waldwächter','Urwaldseele']); S('crystalite','Kristallit','buff',6,28,1,'#a8e8ff','golem',['Kristallit','Prisma','Regenbogenkern']);
S('stormbird','Sturmvogel','loot',7,22,1.5,'#6ad0ff','owl',['Sturmvogel','Gewitterfalke','Donnerroc']); S('voidling','Leerling','attack',16,30,1.2,'#9a30ff','phoenix',['Leerling','Riss-Wandler','Leerenspross']);
S('relay_wisp', 'Relaislicht', 'buff', 6, 27, 1.15, '#79ecc9', 'wisp', ['Relaislicht', 'Spektralwächter', 'Prismensignal']);
export const SPECIES_RARE_COLORS: Record<string, string> = { raven: '#e0e0ff', hound: '#ff4aa0', frostcub: '#ffffff', emberfox: '#ffe27a', mossling: '#ff9ad0', crystalite: '#ffd34d', stormbird: '#fff27a', voidling: '#35e0ff' };
export const petExp = (l: number) => Math.floor(40 * Math.pow(l, 1.7));
export const EVO_LEVELS = [0, 20, 50];

export function trainingReward(start: number, end: number, level: number, rarityMultiplier: number, maxDuration: number) {
  const minutes = Math.min(maxDuration, Math.max(0, end - start)) / 60000;
  return Math.floor(minutes * (4 + level * 1.5) * rarityMultiplier);
}

/** Erbliche Eigenschaften: werden bei der Zucht an Nachkommen weitergegeben (70 %), Mutation 15 %. */
export const PET_TRAITS: Record<string, { name: string; desc: string; atk?: number; hp?: number; exp?: number; loot?: number }> = {
  strong: { name: 'Kräftig', desc: '+12 % Angriff', atk: .12 }, tough: { name: 'Zäh', desc: '+15 % Leben/Schutz', hp: .15 }, wise: { name: 'Weise', desc: '+25 % Pet-EXP', exp: .25 }, lucky: { name: 'Glückskind', desc: '+8 % Beute-Bonus', loot: .08 },
};
export const PET_TRAIT_IDS = Object.keys(PET_TRAITS);
/** Spezialfähigkeit je Rolle ab Entwicklungsstufe 1 (jede 4. Aktion). */
export const PET_ABILITY: Record<string, { name: string; desc: string }> = {
  attack: { name: 'Raubtierbiss', desc: 'Dreifacher Schaden auf das Ziel' }, heal: { name: 'Lichtpuls', desc: 'Heilt dich um 12 % Leben und entfernt Gifte' },
  tank: { name: 'Schutzwall', desc: 'Zieht Gegner auf sich und reduziert Schaden um 25 % für 5 Sek.' }, buff: { name: 'Kraftgesang', desc: '+12 % Angriff für 12 Sek.' },
  loot: { name: 'Beutenase', desc: 'Findet zusätzlich Gold nach Kämpfen (passiv)' }, finder: { name: 'Spürsinn', desc: 'Mehr Ertrag beim Sammeln (passiv)' },
};

/** Gefährtenhaltung im Kampf: Stärke, Energieverbrauch je Aktion und Wächterheilung (Anteil der max. LP bei unter 50 % LP). Bindung gibt zusätzlich +0,2 % Stärke je Punkt (max. 100). */
export const PET_STANCES = {
  balanced: { name: 'ausgewogen', pow: 1, drain: .5, guard: 0, desc: 'Standardverhalten.' },
  bold: { name: 'kühn', pow: 1.15, drain: .75, guard: 0, desc: '+15 % Stärke, mehr Energieverbrauch.' },
  guard: { name: 'Wächter', pow: 1, drain: .5, guard: .02, desc: 'Heilt dich bei unter 50 % LP.' },
  thrifty: { name: 'sparsam', pow: .9, drain: .25, guard: 0, desc: 'Halber Energieverbrauch, −10 % Stärke.' },
} as const;
export type PetStance = keyof typeof PET_STANCES;
export const petBondMult = (bond = 0) => 1 + Math.min(100, Math.max(0, bond)) * .002;
