import type { ClassId, Icon } from '@nam/shared';
export type SkillKind = 'dmg'|'aoe'|'dot'|'drain'|'heal'|'aoeheal'|'hot'|'shield'|'buff'|'debuff'|'stun'|'summon'|'taunt'|'multi'|'execute';
export type Element = 'shadow'|'light'|'fire'|'ice'|'nature'|'phys'|'arcane'|'holy';
export interface SkillDef { id: string; cls: ClassId; specialization?: Specialization; mastery?: true; name: string; lvl: number; cd: number; cost: number; kind: SkillKind; target: 'enemy'|'ally'|'self'|'aoe'|'party'; pow: number; el: Element; desc: string; dur?: number; n?: number; stat?: string; val?: number; stun?: number; summon?: string; icon: Icon }
export interface Passive { lvl: number; name: string; desc: string; mods: { atkPct?: number; defPct?: number; critAdd?: number; hpPct?: number; dodgeAdd?: number; speedPct?: number; lifesteal?: number; thorns?: number } }
export interface ClassDef { id: ClassId; name: string; role: string; desc: string; color: string; resource: string; skills: SkillDef[]; passives: Passive[]; summons?: Record<string, { name: string; color: string; kind: string }> }
export const ELEMENT_COLOR: Record<Element, string> = { shadow: '#9a4dff', light: '#fff2a0', fire: '#ff7a2d', ice: '#7fe0ff', nature: '#6fdc5a', phys: '#e8e8f0', arcane: '#ff5de0', holy: '#ffe9a0' };
type X = Partial<Pick<SkillDef, 'dur'|'n'|'stat'|'val'|'stun'|'summon'>>;
const mk = (cls: ClassId) => {
  const list: SkillDef[] = []; let i = 0;
  const f = (name: string, lvl: number, cd: number, cost: number, kind: SkillKind, target: SkillDef['target'], pow: number, el: Element, desc: string, x: X = {}) => {
    list.push({ id: `${cls}_${++i}`, cls, name, lvl, cd, cost, kind, target, pow, el, desc, ...x, icon: { shape: `sk_${kind}`, color: ELEMENT_COLOR[el] } }); return f; };
  return { list, f };
};
const classes: ClassDef[] = [];
const C = (id: ClassId, name: string, role: string, desc: string, color: string, resource: string, skills: SkillDef[], passives: Passive[], summons?: ClassDef['summons']) => classes.push({ id, name, role, desc, color, resource, skills, passives, summons });
{ const { list, f } = mk('dark_mage');
  f('Schattenblitz',1,1.5,8,'dmg','enemy',1.7,'shadow','Ein schneller Blitz aus Schatten.')('Seelenfeuer',4,6,14,'dot','enemy',2.4,'shadow','Verbrennt das Ziel über 8 Sek.',{dur:8})
  ('Nekrotische Welle',9,9,22,'aoe','aoe',1.5,'shadow','Welle der Nekrose trifft alle Gegner.')('Lebensentzug',14,8,20,'drain','enemy',2.0,'shadow','Schaden und heilt dich um 50 %.')
  ('Fluch der Schwäche',20,14,18,'debuff','enemy',0,'shadow','Ziel verursacht 30 % weniger Schaden.',{stat:'weak',val:.3,dur:12})('Schattenbarriere',26,20,25,'shield','self',3,'shadow','Absorbiert Schaden.',{dur:12})
  ('Verderbnis',33,12,30,'debuff','enemy',0,'shadow','Ziel erleidet 25 % mehr Schaden.',{stat:'vuln',val:.25,dur:10})('Dunkle Nova',42,16,45,'aoe','aoe',3.0,'shadow','Explosion dunkler Energie.')
  ('Seelenernte',55,18,35,'execute','enemy',2.5,'shadow','Doppelter Schaden unter 30 % Leben.')('Abgrund',70,40,70,'aoe','aoe',5.0,'shadow','Der Abgrund verschlingt alles. Betäubt 2 Sek.',{stun:2});
  C('dark_mage','Dunkler Magier','Fernkampf-Schaden','Meister von Schatten, Flüchen und Seelenmagie. Zerbrechlich, aber verheerend.','#9a4dff','Mana',list,[
    {lvl:10,name:'Schattenaffinität',desc:'+8 % Schaden',mods:{atkPct:.08}},{lvl:30,name:'Dunkle Resonanz',desc:'+5 Krit.',mods:{critAdd:5}},{lvl:50,name:'Seelenpakt',desc:'+10 % Leben',mods:{hpPct:.1}},{lvl:80,name:'Herr der Schatten',desc:'+12 % Schaden',mods:{atkPct:.12}}]); }
{ const { list, f } = mk('light_mage');
  f('Lichtstrahl',1,1.5,8,'dmg','enemy',1.6,'light','Gebündeltes Licht.')('Sonnenfunken',4,5,16,'multi','enemy',.7,'light','Drei Lichtfunken.',{n:3})
  ('Blendende Nova',9,10,24,'aoe','aoe',1.4,'light','Blendet alle Gegner 1 Sek.',{stun:1})('Heiliges Feuer',14,7,20,'dot','enemy',2.6,'holy','Brennt 8 Sek.',{dur:8})
  ('Lichtschild',20,18,25,'shield','self',2.5,'light','Schild aus Licht.',{dur:12})('Segensstrahl',26,25,22,'buff','self',0,'light','+15 Krit. für 15 Sek.',{stat:'crit',val:15,dur:15})
  ('Prisma',33,10,32,'multi','enemy',.75,'light','Fünf Prismastrahlen.',{n:5})('Sonnensturm',42,16,48,'aoe','aoe',3.0,'light','Sturm aus Sonnenlicht.')
  ('Gleißende Wahrheit',55,14,40,'dmg','enemy',4.0,'holy','Vernichtender Lichtschlag.')('Solarkollaps',70,40,75,'aoe','aoe',5.2,'light','Betäubt 1,5 Sek.',{stun:1.5});
  C('light_mage','Heller Magier','Fernkampf-Schaden','Wirkt Licht- und Sonnenmagie mit präzisen, kritischen Zaubern.','#ffe27a','Mana',list,[
    {lvl:10,name:'Lichtfokus',desc:'+5 Krit.',mods:{critAdd:5}},{lvl:30,name:'Strahlende Aura',desc:'+8 % Schaden',mods:{atkPct:.08}},{lvl:50,name:'Himmelsgunst',desc:'+10 % Leben',mods:{hpPct:.1}},{lvl:80,name:'Avatar des Lichts',desc:'+12 % Schaden',mods:{atkPct:.12}}]); }
{ const { list, f } = mk('archer');
  f('Schnellschuss',1,1.2,6,'dmg','enemy',1.5,'phys','Ein rascher Pfeil.')('Dreifachschuss',4,5,14,'multi','enemy',.75,'phys','Drei Pfeile.',{n:3})
  ('Giftpfeil',9,8,16,'dot','enemy',2.6,'nature','Gift über 8 Sek.',{dur:8})('Pfeilregen',14,10,24,'aoe','aoe',1.4,'phys','Pfeilhagel auf alle Gegner.')
  ('Frostpfeil',20,12,20,'stun','enemy',1.2,'ice','Friert Ziel 1,5 Sek. ein.',{stun:1.5})('Adlerauge',26,25,20,'buff','self',0,'phys','+20 Krit. für 15 Sek.',{stat:'crit',val:20,dur:15})
  ('Durchschlag',33,10,30,'dmg','enemy',3.2,'phys','Durchschlagender Schuss.')('Salvensturm',42,18,45,'multi','enemy',.6,'phys','Acht Pfeile.',{n:8})
  ('Todesschuss',55,18,38,'execute','enemy',2.6,'phys','Doppelt unter 30 % Leben.')('Sturm der Pfeile',70,40,70,'aoe','aoe',4.6,'phys','Pfeilsturm auf alle.');
  C('archer','Bogenschütze','Distanz-Schaden','Schnell, präzise und tödlich auf große Entfernung.','#7fdc5a','Fokus',list,[
    {lvl:10,name:'Scharfes Auge',desc:'+5 Krit.',mods:{critAdd:5}},{lvl:30,name:'Flinke Finger',desc:'+8 % Angriffstempo',mods:{speedPct:.08}},{lvl:50,name:'Jägerinstinkt',desc:'+5 Ausweichen',mods:{dodgeAdd:5}},{lvl:80,name:'Meisterschütze',desc:'+12 % Schaden',mods:{atkPct:.12}}]); }
{ const { list, f } = mk('shield_sword');
  f('Hieb',1,1.2,6,'dmg','enemy',1.5,'phys','Kräftiger Schwerthieb.')('Schildstoß',4,8,12,'stun','enemy',1.2,'phys','Betäubt 2 Sek.',{stun:2})
  ('Wirbelschlag',9,9,20,'aoe','aoe',1.3,'phys','Trifft alle Gegner.')('Bollwerk',14,20,20,'buff','self',0,'phys','+40 % Verteidigung 12 Sek.',{stat:'def',val:.4,dur:12})
  ('Klingentanz',20,8,22,'multi','enemy',.8,'phys','Drei Hiebe.',{n:3})('Provokation',26,16,15,'taunt','self',0,'phys','Gegner greifen dich 8 Sek. an.',{dur:8})
  ('Blutlinie',33,10,25,'dot','enemy',2.6,'phys','Blutung über 8 Sek.',{dur:8})('Heiliger Schwerthieb',42,12,35,'dmg','enemy',3.4,'holy','Gesegneter Hieb.')
  ('Gegenangriff',55,16,30,'execute','enemy',2.4,'phys','Doppelt unter 30 % Leben.')('Zorn des Paladins',70,40,65,'aoe','aoe',4.2,'holy','Heiliger Zorn.');
  C('shield_sword','Schildschwert','Nahkampf-Allrounder','Ausgewogener Kämpfer mit Schwert, Schild und Kontrolle.','#6fa8ff','Ausdauer',list,[
    {lvl:10,name:'Schildmeister',desc:'+8 % Verteidigung',mods:{defPct:.08}},{lvl:30,name:'Kampferfahrung',desc:'+8 % Schaden',mods:{atkPct:.08}},{lvl:50,name:'Zähigkeit',desc:'+10 % Leben',mods:{hpPct:.1}},{lvl:80,name:'Paladin',desc:'+10 % Verteidigung',mods:{defPct:.1}}]); }
{ const { list, f } = mk('dual_sword');
  f('Doppelstich',1,1.2,6,'multi','enemy',.8,'phys','Zwei schnelle Stiche.',{n:2})('Klingenwirbel',4,8,16,'aoe','aoe',1.3,'phys','Wirbel trifft alle Gegner.')
  ('Blutender Schnitt',9,8,14,'dot','enemy',2.4,'phys','Blutung 8 Sek.',{dur:8})('Schattenschritt',14,18,20,'buff','self',0,'shadow','+20 Ausweichen 8 Sek.',{stat:'dodge',val:20,dur:8})
  ('Rasende Klingen',20,9,26,'multi','enemy',.65,'phys','Fünf Hiebe.',{n:5})('Giftklingen',26,22,20,'buff','self',0,'nature','+25 % Schaden 15 Sek.',{stat:'atk',val:.25,dur:15})
  ('Meuchelstoß',33,10,30,'dmg','enemy',3.4,'phys','Tödlicher Stoß.')('Todestanz',42,16,45,'multi','enemy',.6,'phys','Acht Hiebe.',{n:8})
  ('Hinrichtung',55,16,35,'execute','enemy',2.7,'phys','Doppelt unter 30 % Leben.')('Klingensturm',70,40,70,'aoe','aoe',4.6,'phys','Klingensturm.');
  C('dual_sword','Doppelschwert','Nahkampf-Schaden','Blitzschneller Kämpfer mit zwei Klingen, Gift und Ausweichen.','#ff6a6a','Energie',list,[
    {lvl:10,name:'Flinke Klingen',desc:'+8 % Tempo',mods:{speedPct:.08}},{lvl:30,name:'Tänzer',desc:'+6 Ausweichen',mods:{dodgeAdd:6}},{lvl:50,name:'Meuchler',desc:'+6 Krit.',mods:{critAdd:6}},{lvl:80,name:'Klingenmeister',desc:'+12 % Schaden',mods:{atkPct:.12}}]); }
{ const { list, f } = mk('healer');
  f('Heilendes Licht',1,2,10,'heal','ally',1.8,'holy','Heilt Ziel oder dich.')('Strahl der Hoffnung',4,1.5,6,'dmg','enemy',1.2,'holy','Heiliger Schaden.')
  ('Regeneration',9,8,16,'hot','ally',3.0,'nature','Heilt über 10 Sek.',{dur:10})('Gruppenheilung',14,10,30,'aoeheal','party',1.2,'holy','Heilt die Gruppe.')
  ('Läuterung',20,12,18,'heal','ally',1.0,'holy','Entfernt Schwächungen und heilt.',{stat:'cleanse'})('Schutzsegen',26,16,24,'shield','ally',2.5,'holy','Schild auf Ziel.',{dur:12})
  ('Göttliche Intervention',33,25,40,'heal','ally',4.5,'holy','Mächtige Heilung.')('Segen des Schutzes',42,30,40,'buff','party',0,'holy','+30 % Verteidigung für die Gruppe.',{stat:'def',val:.3,dur:20})
  ('Heilregen',55,20,55,'aoeheal','party',2.2,'nature','Starke Gruppenheilung.')('Wunder',70,60,90,'aoeheal','party',4.5,'holy','Heilt alle massiv.');
  C('healer','Heiler','Unterstützung','Erhält die Gruppe am Leben und schützt mit göttlichem Segen.','#8ff0c0','Mana',list,[
    {lvl:10,name:'Sanfte Hände',desc:'+8 % Leben',mods:{hpPct:.08}},{lvl:30,name:'Gebet',desc:'+8 % Zauberkraft',mods:{atkPct:.08}},{lvl:50,name:'Aura der Ruhe',desc:'+8 % Verteidigung',mods:{defPct:.08}},{lvl:80,name:'Heiliger Beistand',desc:'+12 % Zauberkraft',mods:{atkPct:.12}}]); }
{ const { list, f } = mk('summoner');
  f('Seelenstoß',1,1.5,8,'dmg','enemy',1.5,'arcane','Seelenenergie als Geschoss.')('Wolfsgeist rufen',4,25,25,'summon','self',.8,'arcane','Ruft einen Wolfsgeist (30 Sek.).',{summon:'wolf',dur:30})
  ('Knochenpfeil',9,6,16,'dmg','enemy',2.0,'shadow','Knochengeschoss.')('Phönix rufen',14,35,35,'summon','self',1.0,'fire','Ruft einen Phönix (30 Sek.).',{summon:'phoenix',dur:30})
  ('Seelenband',20,25,20,'buff','self',0,'arcane','+20 % Verteidigung 15 Sek.',{stat:'def',val:.2,dur:15})('Golem rufen',26,45,45,'summon','self',.7,'nature','Ruft einen Golem, der Gegner bindet.',{summon:'golem',dur:40})
  ('Geisterhorde',33,12,35,'aoe','aoe',2.2,'arcane','Geister greifen alle an.')('Drache rufen',42,50,60,'summon','self',2.0,'fire','Ruft einen Drachen (35 Sek.).',{summon:'drake',dur:35})
  ('Seelenopfer',55,16,40,'dmg','enemy',3.8,'arcane','Opfert Seelenkraft für Schaden.')('Titan rufen',70,60,90,'summon','self',3.0,'ice','Ruft einen Titanen (45 Sek.).',{summon:'titan',dur:45});
  C('summoner','Kreaturen-Beschwörer','Beschwörer','Ruft mächtige Kreaturen, die an deiner Seite kämpfen.','#ff5de0','Seelenkraft',list,[
    {lvl:10,name:'Geisterband',desc:'+8 % Schaden',mods:{atkPct:.08}},{lvl:30,name:'Seelenstärke',desc:'+8 % Leben',mods:{hpPct:.08}},{lvl:50,name:'Meister der Bestien',desc:'+10 % Schaden',mods:{atkPct:.1}},{lvl:80,name:'Herr der Kreaturen',desc:'+12 % Schaden',mods:{atkPct:.12}}],
    { wolf: { name: 'Wolfsgeist', color: '#9fd0ff', kind: 'wolf' }, phoenix: { name: 'Phönix', color: '#ff8a3d', kind: 'phoenix' }, golem: { name: 'Steingolem', color: '#9a8a70', kind: 'golem' }, drake: { name: 'Drache', color: '#ff4d3d', kind: 'drake' }, titan: { name: 'Frosttitan', color: '#7fe0ff', kind: 'titan' } }); }
{ const { list, f } = mk('tank');
  f('Schmetterschlag',1,1.3,0,'dmg','enemy',1.4,'phys','Gewaltiger Hieb, erzeugt Wut.')('Spott',4,12,10,'taunt','self',0,'phys','Gegner greifen dich 8 Sek. an.',{dur:8})
  ('Erdbeben',9,10,20,'aoe','aoe',1.2,'phys','Erschüttert alle Gegner.')('Schutzhaltung',14,20,20,'buff','self',0,'phys','+50 % Verteidigung 12 Sek.',{stat:'def',val:.5,dur:12})
  ('Rache',20,8,25,'dmg','enemy',2.5,'phys','Schlägt zurück.')('Eiserne Haut',26,22,25,'shield','self',3,'phys','Schild aus 30 % Leben.',{dur:12})
  ('Hammerwurf',33,12,30,'stun','enemy',2.8,'phys','Betäubt 2 Sek.',{stun:2})('Lebenswille',42,30,35,'heal','self',3.5,'phys','Heilt dich.')
  ('Vernichtender Schlag',55,16,40,'execute','enemy',2.5,'phys','Doppelt unter 30 % Leben.')('Titanengebrüll',70,40,60,'aoe','aoe',3.6,'phys','Brüllen betäubt alle 2 Sek.',{stun:2});
  C('tank','Tank','Verteidiger','Unerschütterlicher Frontkämpfer, der Gegner bindet und Wut sammelt.','#c0c8d8','Wut',list,[
    {lvl:10,name:'Dicke Haut',desc:'+10 % Verteidigung',mods:{defPct:.1}},{lvl:30,name:'Standhaft',desc:'+12 % Leben',mods:{hpPct:.12}},{lvl:50,name:'Bollwerk',desc:'+10 % Verteidigung',mods:{defPct:.1}},{lvl:80,name:'Unsterblicher',desc:'+15 % Leben',mods:{hpPct:.15}}]); }

type PM = Passive['mods'];
const XP = (name: string, lvl: number, mods: PM, desc: string): Passive => ({ lvl, name, desc, mods });
const EXTRA: Record<string, Passive[]> = {
  dark_mage: [XP('Seelensog', 20, { lifesteal: .02 }, '+2 % Lebensraub'), XP('Fluchmeister', 40, { critAdd: 4 }, '+4 Krit.'), XP('Verderbte Macht', 60, { atkPct: .05 }, '+5 % Schaden'), XP('Gevatter Tod', 90, { lifesteal: .03, critAdd: 3 }, '+3 % Lebensraub, +3 Krit.')],
  light_mage: [XP('Heilige Hülle', 20, { hpPct: .05 }, '+5 % Leben'), XP('Gleißender Fokus', 40, { critAdd: 4 }, '+4 Krit.'), XP('Strahlende Macht', 60, { atkPct: .06 }, '+6 % Schaden'), XP('Sonnenavatar', 90, { speedPct: .05, atkPct: .04 }, '+5 % Tempo, +4 % Schaden')],
  archer: [XP('Leichtfüßig', 20, { speedPct: .04 }, '+4 % Tempo'), XP('Adlerauge', 40, { critAdd: 5 }, '+5 Krit.'), XP('Windtänzer', 60, { dodgeAdd: 3 }, '+3 Ausweichen'), XP('Meisterschütze', 90, { atkPct: .06, critAdd: 4 }, '+6 % Schaden, +4 Krit.')],
  shield_sword: [XP('Eiserne Haut', 20, { defPct: .06 }, '+6 % Rüstung'), XP('Dornenwehr', 40, { thorns: .08 }, 'Reflektiert 8 % erlittenen Schaden'), XP('Standhaft', 60, { hpPct: .06 }, '+6 % Leben'), XP('Bollwerk', 90, { defPct: .06, thorns: .06 }, '+6 % Rüstung, +6 % Reflexion')],
  dual_sword: [XP('Schattenschritt', 20, { dodgeAdd: 3 }, '+3 Ausweichen'), XP('Klingentanz', 40, { lifesteal: .02 }, '+2 % Lebensraub'), XP('Todesstoß', 60, { critAdd: 5 }, '+5 Krit.'), XP('Klingensturm', 90, { atkPct: .06, speedPct: .04 }, '+6 % Schaden, +4 % Tempo')],
  healer: [XP('Sanfte Hände', 20, { hpPct: .05 }, '+5 % Leben'), XP('Gnadenschutz', 40, { defPct: .05 }, '+5 % Rüstung'), XP('Segenskraft', 60, { atkPct: .05 }, '+5 % Heilung/Schaden'), XP('Lebensquell', 90, { hpPct: .06, dodgeAdd: 3 }, '+6 % Leben, +3 Ausweichen')],
  summoner: [XP('Seelenband', 20, { atkPct: .05 }, '+5 % Schaden'), XP('Geisterhülle', 40, { hpPct: .05 }, '+5 % Leben'), XP('Seelenraub', 60, { lifesteal: .02 }, '+2 % Lebensraub'), XP('Herr der Legion', 90, { atkPct: .07, speedPct: .04 }, '+7 % Schaden, +4 % Tempo')],
  tank: [XP('Kräftiger Wuchs', 20, { hpPct: .06 }, '+6 % Leben'), XP('Dornenpanzer', 40, { thorns: .10 }, 'Reflektiert 10 % erlittenen Schaden'), XP('Unbeugsam', 60, { defPct: .08 }, '+8 % Rüstung'), XP('Titanenherz', 90, { hpPct: .08, thorns: .08 }, '+8 % Leben, +8 % Reflexion')],
};
for (const c of classes) { c.passives.push(...(EXTRA[c.id] ?? [])); c.passives.sort((a, b) => a.lvl - b.lvl); }
const specializationNames: Record<ClassId, [string, string]> = {
  dark_mage: ['Seelenbruch', 'Schattenschutz'],
  light_mage: ['Sonnenlanze', 'Prismenschild'],
  archer: ['Nadelsalve', 'Dornenwall'],
  shield_sword: ['Schildspalter', 'Eiserne Deckung'],
  dual_sword: ['Kreuzschnitt', 'Klingenwirbel'],
  healer: ['Läuterung', 'Lebensquell'],
  summoner: ['Astraler Biss', 'Ätherischer Schutz'],
  tank: ['Bebenstoß', 'Letztes Bollwerk'],
};
export const SPECIALIZATIONS = {
  assault: { name: 'Angriff', level: 20 },
  ward: { name: 'Schutz', level: 40 },
} as const;
export type Specialization = keyof typeof SPECIALIZATIONS;
export const PATH_TALENTS = {
  impact: { path: 'assault', level: 35, name: 'Durchschlagskraft', desc: 'Die Angriffsfertigkeit verursacht 20 % mehr Schaden.', power: 1.2, cooldown: 1, cost: 1 },
  tempo: { path: 'assault', level: 35, name: 'Schnelle Folge', desc: 'Die Angriffsfertigkeit klingt 25 % schneller ab.', power: 1, cooldown: .75, cost: 1 },
  resolve: { path: 'ward', level: 55, name: 'Standhaftigkeit', desc: 'Die Schutzfertigkeit heilt oder absorbiert 25 % mehr.', power: 1.25, cooldown: 1, cost: 1 },
  reserve: { path: 'ward', level: 55, name: 'Kraftreserve', desc: 'Die Schutzfertigkeit verbraucht 30 % weniger Ressource und klingt 15 % schneller ab.', power: 1, cooldown: .85, cost: .7 },
} as const;
export type PathTalent = keyof typeof PATH_TALENTS;

export function pathTalent(id: unknown, path: string | undefined, level: number) {
  if (typeof id !== 'string' || !Object.hasOwn(PATH_TALENTS, id)) return;
  const talent = PATH_TALENTS[id as PathTalent];
  if (talent.path === path && level >= talent.level) return talent;
}

for (const cls of classes) {
  const [attack, defense] = specializationNames[cls.id];
  const element = cls.skills[0].el;
  const variants = [
    { path: 'assault', name: attack, kind: 'dmg', target: 'enemy', pow: 2.8, cd: 10, cost: 22 },
    { path: 'ward', name: defense, kind: cls.id === 'healer' ? 'heal' : 'shield', target: 'self', pow: 2.4, cd: 18, cost: 24 },
  ] as const;
  for (const { path, ...variant } of variants) {
    cls.skills.push({
      ...variant, id: cls.id + '_' + path, cls: cls.id, lvl: SPECIALIZATIONS[path].level,
      specialization: path, el: element, desc: 'Nach deiner ersten Klassenfertigkeit: 25 % stärker innerhalb von sechs Sekunden.',
      icon: { shape: 'sk_' + variant.kind, color: ELEMENT_COLOR[element] },
    });
  }
}
type MasterySkill = Pick<SkillDef, 'name' | 'kind' | 'target' | 'pow' | 'desc'> & X;
const masterySkills: Record<ClassId, [MasterySkill, MasterySkill]> = {
  dark_mage: [
    { name: 'Abgrundernte', kind: 'drain', target: 'enemy', pow: 3.2, desc: 'Entzieht dem Ziel Leben und heilt dich.' },
    { name: 'Nachtmantel', kind: 'shield', target: 'self', pow: 2.8, dur: 14, desc: 'Ein langlebiger Schild aus verdichteter Dunkelheit.' },
  ],
  light_mage: [
    { name: 'Sonnenaufgang', kind: 'aoe', target: 'aoe', pow: 2.2, desc: 'Licht trifft die Gruppe um dein Ziel.' },
    { name: 'Umbra-Prisma', kind: 'shield', target: 'ally', pow: 2.8, desc: 'Schirmt einen Verbündeten oder dich ab.' },
  ],
  archer: [
    { name: 'Dreifachfährte', kind: 'multi', target: 'enemy', pow: 1.15, n: 3, desc: 'Drei Schüsse treffen dasselbe Ziel.' },
    { name: 'Pfadfinderzeichen', kind: 'buff', target: 'party', pow: 1, stat: 'dodge', val: 12, dur: 10, desc: 'Erhöht vorübergehend das Ausweichen der Gruppe.' },
  ],
  shield_sword: [
    { name: 'Bastionsbrecher', kind: 'stun', target: 'enemy', pow: 2.6, stun: 1.2, desc: 'Ein Schildhieb unterbricht das Ziel kurz.' },
    { name: 'Schildreihe', kind: 'buff', target: 'party', pow: 1, stat: 'def', val: .22, dur: 10, desc: 'Stärkt die Rüstung der Gruppe.' },
  ],
  dual_sword: [
    { name: 'Letzter Schnitt', kind: 'execute', target: 'enemy', pow: 2, desc: 'Doppelter Schaden gegen schwer verwundete Gegner.' },
    { name: 'Klingenparade', kind: 'buff', target: 'self', pow: 1, stat: 'dodge', val: 18, dur: 8, desc: 'Erhöht kurz dein Ausweichen.' },
  ],
  healer: [
    { name: 'Gericht des Morgens', kind: 'dot', target: 'enemy', pow: 3.1, dur: 6, desc: 'Brennt sechs Sekunden lang auf dem Ziel.' },
    { name: 'Chor der Heilung', kind: 'aoeheal', target: 'party', pow: 2.4, desc: 'Heilt anwesende Gruppenmitglieder.' },
  ],
  summoner: [
    { name: 'Titanenbund', kind: 'summon', target: 'self', pow: 1.2, dur: 16, summon: 'titan', desc: 'Ruft einen Titanen für Flächenangriffe.' },
    { name: 'Fessel des Hüters', kind: 'summon', target: 'self', pow: 1.15, dur: 20, summon: 'golem', desc: 'Der Golem bindet Gegner an sich.' },
  ],
  tank: [
    { name: 'Erdriss', kind: 'aoe', target: 'aoe', pow: 2.1, desc: 'Trifft mehrere Gegner in der Front.' },
    { name: 'Unerschütterlich', kind: 'taunt', target: 'self', pow: 1, dur: 11, desc: 'Bindet Gegner und mindert erlittenen Schaden.' },
  ],
};
for (const cls of classes) {
  for (const [index, path] of (['assault', 'ward'] as const).entries()) {
    const skill = masterySkills[cls.id][index];
    const el = cls.skills[0].el;
    cls.skills.push({ ...skill, cls: cls.id, id: `${cls.id}_master_${path}`, mastery: true, lvl: 80,
      specialization: path, cost: 33, cd: path === 'assault' ? 22 : 32, el, icon: { shape: 'sk_' + skill.kind, color: ELEMENT_COLOR[el] } });
  }
}
/** Klassensynergien (Wirkung: `synergyBonus` in apps/server/src/game.ts). */
export const SYNERGY_TEXT: Record<ClassId, string> = {
  dark_mage: '+12 % Schaden gegen Ziele mit Schadenseffekt (Seelenfeuer).',
  light_mage: '+20 % Schaden gegen betäubte/geblendete Ziele.',
  archer: '+15 % Schaden gegen verlangsamte oder eingefrorene Ziele.',
  shield_sword: '+15 % Schaden, solange dein Schild hält.',
  dual_sword: '+15 % Schaden nach erfolgreichem Ausweichen.',
  healer: '+20 % Schaden für 6 Sek. nach jeder Heilung (Heiliger Zorn).',
  summoner: '+6 % Schaden je aktive Beschwörung (max. 3) und +5 % mit Begleiter-Pet.',
  tank: '+15 % Schaden, solange Spott oder Bollwerk aktiv sind.',
};
for (const cls of classes) cls.desc += ' Synergie: ' + SYNERGY_TEXT[cls.id] + ' Zusätzlich +8 % Schaden je Schwächung auf dem Ziel (max. 3).';
export const masteryUnlocked = (skill: SkillDef, quests: readonly string[]) =>
  !skill.mastery || quests.includes(`mastery_${skill.cls}_a`) || quests.includes(`mastery_${skill.cls}_b`);

export const CLASSES: Record<ClassId, ClassDef> = Object.fromEntries(classes.map(c => [c.id, c])) as any;
export const SKILLS: Record<string, SkillDef> = Object.fromEntries(classes.flatMap(c => c.skills.map(s => [s.id, s])));
export const defaultHotbar = (cls: ClassId) => { const s = CLASSES[cls].skills; return [s[0].id, s[1].id, s[2].id, null, null, null] as (string|null)[]; };
export const SUMMON_STATS: Record<string, { hits: number; aoe?: boolean; taunt?: boolean }> = { wolf: { hits: 1 }, phoenix: { hits: 1, aoe: true }, golem: { hits: 1, taunt: true }, drake: { hits: 2 }, titan: { hits: 2, aoe: true } };
