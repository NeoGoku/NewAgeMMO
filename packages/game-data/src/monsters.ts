import type { Family } from '@nam/shared';
import { expToNext, mobHpAt, mobAtkAt } from '@nam/shared';
export interface MobSkill { k: 'heavy'|'aoe'|'heal'|'summon'|'enrage'|'stun'|'poison'|'burn'|'chill'|'drain'|'weaken'|'bleed'; every: number; pow: number }
export interface MobDef { id: string; name: string; fam: Family; lvl: number; role: 'normal'|'elite'|'boss'; hp: number; atk: number; def: number; exp: number; gold: [number, number]; art: { kind: string; color: string; scale: number }; skills: MobSkill[]; phases?: { hp: number; skills: MobSkill[]; text: string }[]; res: Record<string, number>; drops: { id: string; p: number; min?: number; max?: number; rar?: number }[]; respawn: number; speed: number; aggro: number; tag?: 'rare'|'legendary'|'regional'|'event'; region?: string; weak?: string }
export const MOBS: Record<string, MobDef> = Object.create(null);
const ROLE = { normal: { hp: 1, atk: 1, exp: 1, gold: 1 }, elite: { hp: 4, atk: 1.5, exp: 4, gold: 3 }, boss: { hp: 45, atk: 2.2, exp: 60, gold: 40 } };
const tierOf = (l: number) => Math.min(9, Math.floor(l / 10));
export function M(id: string, name: string, fam: Family, lvl: number, role: MobDef['role'], kind: string, color: string, o: { scale?: number; skills?: MobSkill[]; phases?: MobDef['phases']; res?: Record<string, number>; drop?: string[]; aggro?: number; tag?: MobDef['tag']; region?: string; hpMul?: number; weak?: string; exp?: number } = {}) {
  const r = ROLE[role], t = tierOf(lvl);
  const drops: MobDef['drops'] = [];
  const d = o.drop || [];
  if (fam === 'beast') drops.push({ id: 'm_meat', p: .6, min: 1, max: 2 }, { id: `m_hide_${t}`, p: .5 }, { id: `m_fiber_${t}`, p: .25 });
  if (fam === 'demon' || fam === 'magic') drops.push({ id: `m_ess_${t}`, p: .45 }, { id: `m_gem_${t}`, p: .12 });
  if (fam === 'human') drops.push({ id: `pot_hp_${t}`, p: .25 }, { id: `m_fiber_${t}`, p: .3 });
  if (fam === 'robot') drops.push({ id: 'm_scrap', p: .7, min: 1, max: 3 }, { id: `m_ore_${t}`, p: .25 }, { id: `m_gem_${t}`, p: .08 });
  drops.push({ id: `pot_hp_${t}`, p: .08 }, { id: `pot_mp_${t}`, p: .06 });
  for (const x of d) drops.push({ id: x, p: .05 });
  const gearP = role === 'normal' ? .06 : role === 'elite' ? .35 : 1;
  for (const slot of ['weapon', 'head', 'chest', 'legs', 'boots', 'gloves', 'ring', 'amulet']) drops.push({ id: `@gear:${slot}:${t}`, p: gearP / 8 * (slot === 'weapon' ? 1.5 : 1) * (role === 'boss' ? 4 : 1), rar: role === 'boss' ? 2 : role === 'elite' ? 1 : 0 });
  drops.push({ id: '@gem', p: role === 'normal' ? .03 : role === 'elite' ? .25 : .9, rar: role === 'boss' ? 3 : role === 'elite' ? 2 : 1 });
  drops.push({ id: '@egg', p: role === 'normal' ? .01 : role === 'elite' ? .06 : .25 });
  if (role === 'boss') drops.push({ id: 'reset_stone', p: .08 }, { id: `tome_${t}`, p: .6 });
  const kills = 12 + lvl * .3;
  MOBS[id] = { id, name, fam, lvl, role, hp: Math.round((mobHpAt(lvl) * r.hp + 20) * (o.hpMul ?? 1)), atk: Math.round(mobAtkAt(lvl) * r.atk), def: Math.round(lvl * 1.3), exp: Math.max(3, Math.round(expToNext(lvl) / kills * r.exp * (o.exp ?? 1))), gold: [Math.round((2 + lvl * 1.4) * r.gold), Math.round((5 + lvl * 2.4) * r.gold)],
    art: { kind, color, scale: o.scale ?? (role === 'boss' ? 2.2 : role === 'elite' ? 1.35 : 1) }, skills: o.skills || (role === 'normal' ? [] : [{ k: 'heavy', every: 7, pow: 2 }]), phases: o.phases, res: o.res || {}, drops, respawn: role === 'boss' ? 300 : role === 'elite' ? 90 : 25, speed: 8, aggro: o.aggro ?? (role !== 'normal' ? 30 : 15), tag: o.tag, region: o.region, weak: o.weak };
}
const H = (k: MobSkill['k'], every: number, pow: number): MobSkill => ({ k, every, pow });
M('rat','Mutierte Ratte','beast',1,'normal','rat','#8a7a6a'); M('stray','Tollwütiger Streuner','beast',2,'normal','wolf','#a09080'); M('pigeon','Mutationstaube','beast',3,'normal','bird','#7a8a9a'); M('boarlet','Parkkeiler','beast',4,'normal','boar','#8a5a3a');
M('alpha_rat','Rattenkönig','beast',6,'elite','rat','#6a5a4a',{ skills: [H('heavy',6,2),H('summon',12,1)] });
M('wolf','Waldwolf','beast',7,'normal','wolf','#6f7a8a'); M('spider','Glimmerspinne','beast',8,'normal','spider','#5a9a6a',{ skills: [H('poison',8,1)] }); M('sprite','Irrlicht','magic',9,'normal','wisp','#7fe0ff'); M('treant','Wurzelwächter','magic',11,'normal','golem','#4a7a3a'); M('bear','Mutierter Bär','beast',12,'normal','bear','#6a4a3a');
M('elder_stag','Alter Hirsch','magic',13,'elite','drake','#7fffb0',{ skills: [H('heavy',6,2),H('heal',14,.15)] });
M('bandit','Straßenräuber','human',14,'normal','thug','#8a6a5a',{ skills: [H('bleed',8,1)] }); M('mtn_wolf','Eisenzahnwolf','beast',16,'normal','wolf','#9aa6b6'); M('harpy','Sturmharpyie','magic',18,'normal','bird','#a07ae0'); M('yeti','Bergtroll','beast',20,'normal','bear','#e8f0ff'); M('gang_boss','Räuberhauptmann Kolk','human',22,'elite','soldier','#a05a3a',{ skills: [H('heavy',5,2),H('aoe',10,1.2)] });
M('junk_drone','Schrottdrohne','robot',13,'normal','drone','#8a96a8'); M('welder','Schweißbot','robot',16,'normal','bot','#d08a3a'); M('sentry','Wachturm-KI','robot',20,'normal','turret','#9aa0b0'); M('scrap_mech','Schrott-Mech','robot',22,'elite','mech','#7a828f',{ skills: [H('heavy',6,2),H('aoe',9,1.2)] });
M('dock_thug','Hafenschläger','human',21,'normal','thug','#6a7a8a'); M('smuggler','Schmugglerin','human',24,'normal','assassin','#5a4a7a'); M('cultist','Kultist','human',26,'normal','cultist','#7a2a4a',{ skills: [H('poison',9,1)] });
M('imp','Ruinen-Imp','demon',23,'normal','imp','#ff5a3a'); M('hellhound','Höllenhund','demon',26,'normal','hound','#c03a2a',{ skills: [H('bleed',8,1)] }); M('fiend','Aschekrieger','demon',29,'normal','fiend','#8a2a2a'); M('demon_elite','Blutritter Varok','demon',30,'elite','demon','#a0102a',{ skills: [H('heavy',5,2.2),H('aoe',9,1.3),H('enrage',20,.3)] });
M('azgoroth','Fürst Azgoroth','demon',40,'boss','demon','#ff2a3a',{ skills: [H('heavy',5,2),H('aoe',10,1.2)], phases: [{ hp: .66, text: 'Azgoroth entfesselt Höllenfeuer!', skills: [H('heavy',5,2.2),H('aoe',7,1.4),H('summon',15,1)] }, { hp: .33, text: 'Azgoroth tobt vor Wut!', skills: [H('heavy',4,2.5),H('aoe',5,1.6),H('enrage',12,.4)] }] });
M('krater_bot','Kratergänger','robot',28,'normal','bot','#4ad0ff'); M('laser','Laserwache','robot',31,'normal','turret','#ff4a6a'); M('hunter','Jäger-Drohne','robot',34,'normal','drone','#c0ff4a');
M('omega','Omega-Prime','robot',36,'boss','mech','#35e0ff',{ skills: [H('heavy',5,2),H('aoe',8,1.2)], phases: [{ hp: .66, text: 'Omega-Prime schaltet auf Kampfmodus!', skills: [H('heavy',4,2.3),H('aoe',6,1.4),H('stun',12,.8)] }, { hp: .3, text: 'Omega-Prime überhitzt!', skills: [H('heavy',3,2.6),H('aoe',4,1.6),H('enrage',10,.4)] }] });
M('arc_golem','Arkaner Golem','magic',40,'normal','golem','#8f8cff'); M('academy_ghost','Akademiegeist','magic',42,'normal','wraith','#c0c8ff',{ skills: [H('weaken',9,1)] }); M('moor_witch','Moorhexe','human',46,'normal','cultist','#6a8a4a',{ skills: [H('poison',7,1.2),H('weaken',11,1)] }); M('moor_wraith','Moorphantom','magic',49,'normal','wraith','#5a6a8a'); M('moor_lord','Schattenlord Mor','magic',52,'elite','wraith','#4a3a8a',{ skills: [H('heavy',5,2.2),H('aoe',8,1.3)] });
M('sky_knight','Himmelsritter','human',62,'normal','soldier','#e0e8ff'); M('storm_elem','Sturmelementar','magic',66,'normal','elemental','#6ad0ff'); M('angel_guard','Gefallener Wächter','demon',72,'normal','fiend','#ffd0a0'); M('sky_drake','Himmelsdrache','magic',74,'elite','dragon','#8ad0ff',{ skills: [H('heavy',5,2.2),H('aoe',7,1.4)] });
M('seraph','Seraph Valkyr','magic',75,'boss','seraph','#ffe27a',{ skills: [H('heavy',5,2),H('aoe',9,1.3)], phases: [{ hp: .66, text: 'Valkyr ruft das Himmelslicht!', skills: [H('heavy',4,2.3),H('aoe',6,1.5),H('heal',16,.1)] }, { hp: .33, text: 'Valkyr entfaltet ihre wahre Gestalt!', skills: [H('heavy',3,2.6),H('aoe',4,1.8),H('enrage',10,.4)] }] });
M('void_spawn','Leerenbrut','magic',82,'normal','wraith','#9a30ff'); M('void_knight','Leerenritter','demon',88,'normal','fiend','#5a20a0'); M('void_titan','Leerentitan','magic',92,'elite','titan','#7a30ff',{ skills: [H('heavy',4,2.4),H('aoe',7,1.5)] });
M('voidheart','Das Void-Herz','magic',100,'boss','voidheart','#b05cff',{ skills: [H('heavy',4,2.2),H('aoe',8,1.3)], phases: [{ hp: .75, text: 'Das Herz pulsiert – Leerenbrut erscheint!', skills: [H('heavy',4,2.4),H('aoe',6,1.5),H('summon',14,1)] }, { hp: .5, text: 'Die Realität bricht!', skills: [H('heavy',3,2.6),H('aoe',5,1.7),H('stun',10,.8)] }, { hp: .25, text: 'DAS HERZ SCHLÄGT ZUM LETZTEN MAL!', skills: [H('heavy',3,3),H('aoe',3,2),H('enrage',8,.5)] }] });

/* ---------- Erweiterung: Gegnervielfalt Stufe 1–100, Resistenzen/Schwächen, seltene, legendäre und regionale Gegner ---------- */
const E = (id: string, name: string, fam: Family, lvl: number, kind: string, color: string, res: Record<string, number>, skills: MobSkill[] = [], o: Parameters<typeof M>[7] = {}) => {
  M(id, name, fam, lvl, 'normal', kind, color, { ...o, res, skills });
  const w = Object.entries(res).find(([, v]) => v < 0); if (w) MOBS[id].weak = w[0];
};
// Normale Gegner (Lücken 1–100 füllen)
E('sewer_snake','Kanalschlange','beast',5,'spider','#6a8a4a',{ nature: .2, fire: -.25 },[H('poison',9,.8)]);
E('crow','Aasrabe','beast',10,'bird','#3a3a4a',{ shadow: .3, holy: -.25 });
E('bog_toad','Sumpfkröte','beast',15,'boar','#5a8a5a',{ nature: .3, ice: -.3 },[H('poison',8,.9)]);
E('flame_imp','Funkenteufel','demon',17,'imp','#ff7a3a',{ fire: .6, ice: -.4 },[H('burn',8,.8)]);
E('rust_hound','Rosthund','robot',19,'hound','#a0684a',{ arcane: -.3, shadow: .2 });
E('frost_wolf','Frostfang','beast',24,'wolf','#bfe6ff',{ ice: .6, fire: -.4 },[H('chill',8,.8)]);
E('cave_bat','Höhlenfledermaus','beast',25,'bird','#5a4a6a',{ holy: -.2, shadow: .3 },[H('drain',9,.8)]);
E('ember_golem','Glutgolem','magic',30,'golem','#ff6a2a',{ fire: .7, ice: -.5 },[H('burn',7,1),H('heavy',9,1.8)]);
E('night_stalker','Nachtpirscher','human',32,'assassin','#4a3a6a',{ shadow: .4, holy: -.4 },[H('poison',8,1)]);
E('ice_wraith','Eisphantom','magic',36,'wraith','#8fd8ff',{ ice: .7, fire: -.5 },[H('chill',7,1)]);
E('grid_walker','Netzläufer','robot',38,'bot','#35e0ff',{ arcane: .4, nature: -.3 },[H('stun',14,.7)]);
E('swamp_hydra','Sumpfhydra','beast',44,'drake','#4a8a5a',{ nature: .5, fire: -.4 },[H('poison',6,1.2),H('heavy',9,1.8)]);
E('bone_knight','Knochenritter','human',48,'soldier','#d8d0b8',{ shadow: .4, holy: -.5 },[H('heavy',7,1.8)]);
E('thunder_hawk','Donnerfalke','beast',54,'bird','#ffe66a',{ arcane: .4, nature: -.3 },[H('stun',13,.6)]);
E('lava_titan','Lavatitan','magic',58,'titan','#ff5a1a',{ fire: .8, ice: -.6 },[H('burn',6,1.2),H('aoe',10,1.2)]);
E('mirror_phantom','Spiegelphantom','magic',60,'wraith','#e0e8ff',{ arcane: .5, shadow: -.4 },[H('drain',8,1)]);
E('plague_doctor','Seuchenarzt','human',64,'cultist','#6a8a3a',{ nature: .5, holy: -.3 },[H('poison',6,1.4)]);
E('blade_construct','Klingenkonstrukt','robot',68,'mech','#c0c8d0',{ ice: .2, arcane: -.4 },[H('heavy',6,2)]);
E('storm_roc','Sturmroch','magic',70,'bird','#6ad0ff',{ arcane: .5, nature: -.4 },[H('chill',8,1)]);
E('shadow_assassin','Schattenklinge','human',76,'assassin','#2a2a3a',{ shadow: .6, holy: -.5 },[H('drain',7,1.1)]);
E('crystal_golem','Kristallgolem','magic',78,'golem','#a8e8ff',{ arcane: .5, ice: .3, fire: -.3 },[H('stun',12,.8)]);
E('inferno_drake','Infernodrache','magic',80,'dragon','#ff4a2a',{ fire: .8, ice: -.6 },[H('burn',6,1.4),H('aoe',9,1.3)]);
E('chaos_hound','Chaoshund','demon',84,'hound','#a02a9a',{ shadow: .5, holy: -.5 },[H('drain',7,1.2)]);
E('rift_walker','Risswandler','magic',86,'wraith','#c08aff',{ arcane: .4, nature: -.4 },[H('stun',11,.8)]);
E('omega_sentinel','Omega-Wächter','robot',90,'turret','#35e0ff',{ arcane: .5, shadow: -.4 },[H('aoe',8,1.3)]);
E('eclipse_priest','Finsterpriester','human',94,'cultist','#3a1a5a',{ shadow: .6, holy: -.6 },[H('drain',6,1.3),H('poison',9,1.2)]);
E('void_leviathan','Leerenschlund','magic',96,'titan','#7a30ff',{ shadow: .6, arcane: .4, holy: -.5 },[H('heavy',5,2.2)]);
E('ancient_guardian','Urwächter','robot',98,'mech','#ffd34d',{ fire: .3, ice: .3, arcane: -.5 },[H('heavy',5,2.2),H('stun',12,.8)]);
// Dungeon-Bosse der neuen Dungeons
M('wurzelkoenig','Wurzelkönig Thorn','magic',18,'boss','golem','#4a8a3a',{ res: { nature: .6, fire: -.5 }, skills: [H('heavy',5,2),H('poison',8,1)], phases: [{ hp: .5, text: 'Der Wurzelkönig lässt Ranken aus dem Boden brechen!', skills: [H('heavy',4,2.2),H('poison',6,1.2),H('summon',14,1)] }] }); MOBS['wurzelkoenig'].weak = 'fire';
M('kristallkoenigin','Kristallkönigin Prisma','magic',60,'boss','golem','#a8e8ff',{ res: { ice: .5, arcane: .4, shadow: -.4 }, skills: [H('heavy',5,2.1),H('chill',7,1.1)], phases: [{ hp: .6, text: 'Prisma bricht das Licht – Splitter fliegen!', skills: [H('heavy',4,2.3),H('aoe',6,1.4),H('chill',6,1.2)] }, { hp: .3, text: 'Die Königin zerspringt in gleißende Fragmente!', skills: [H('heavy',3,2.6),H('aoe',4,1.7),H('enrage',10,.4)] }] }); MOBS['kristallkoenigin'].weak = 'shadow';
// Seltene Gegner (erscheinen mit eigener Kennzeichnung, bessere Beute)
const R = (id: string, name: string, fam: Family, lvl: number, kind: string, color: string, res: Record<string, number>, skills: MobSkill[], drop: string[], o: Parameters<typeof M>[7] = {}) => {
  M(id, name, fam, lvl, 'elite', kind, color, { scale: 1.5, hpMul: 1.4, exp: 1.6, ...o, res, skills, drop, tag: 'rare' }); MOBS[id].drops.push({ id: ['m_rare_star','m_rare_moon','m_rare_root'][id.length % 3], p: .35 });
  const w = Object.entries(res).find(([, v]) => v < 0); if (w) MOBS[id].weak = w[0];
};
R('r_albino_rat','Albinoratte Nagezahn','beast',4,'rat','#ffffff',{ shadow: .3, holy: -.3 },[H('heavy',6,2),H('poison',9,.8)],['pot_hp_0']);
R('r_ghost_stag','Geisterhirsch','magic',18,'drake','#c8f0ff',{ shadow: .5, fire: -.3 },[H('heavy',6,2),H('heal',14,.12)],['m_ess_1']);
R('r_iron_boar','Eberkönig Eisenhauer','beast',28,'boar','#8a96a8',{ arcane: -.3, ice: .3 },[H('heavy',5,2.2),H('enrage',16,.3)],['m_hide_2']);
R('r_cinder_witch','Aschenhexe Kyra','human',42,'cultist','#ff8a4a',{ fire: .6, ice: -.5 },[H('burn',6,1.2),H('aoe',9,1.2)],['m_ess_4']);
R('r_frost_queen','Eiskönigin Skadi','magic',56,'wraith','#b8e8ff',{ ice: .8, fire: -.6 },[H('chill',6,1.2),H('aoe',9,1.3)],['m_gem_5']);
R('r_war_machine','Kriegsmaschine Z-9','robot',70,'mech','#a0a8b8',{ arcane: -.5, ice: .2 },[H('heavy',5,2.3),H('stun',12,.8)],['m_scrap','m_ore_7']);
R('r_dusk_lord','Dämmerfürst Vael','demon',86,'demon','#8a2a6a',{ shadow: .6, holy: -.6 },[H('drain',6,1.3),H('aoe',8,1.5)],['m_ess_8']);
// Legendäre Gegner (streifen über die Karte, einzigartige Beute)
const Lg = (id: string, name: string, fam: Family, lvl: number, kind: string, color: string, res: Record<string, number>, skills: MobSkill[], drop: string[], phases?: MobDef['phases']) => {
  M(id, name, fam, lvl, 'elite', kind, color, { scale: 2, hpMul: 3, exp: 3, res, skills, drop, phases, tag: 'legendary', aggro: 40 });
  MOBS[id].drops.push({ id: `l_${id}`, p: .4, rar: 4 }, { id: '@legw', p: .1, rar: 4 }, { id: 'tome_' + Math.min(9, Math.floor(lvl / 10)), p: .5 }, { id: '@gem', p: .8, rar: 3 }); MOBS[id].respawn = 900;
  const w = Object.entries(res).find(([, v]) => v < 0); if (w) MOBS[id].weak = w[0];
};
Lg('g_fenrir','Fenrir der Schattenjäger','beast',25,'wolf','#3a3a5a',{ shadow: .6, holy: -.5 },[H('heavy',5,2.2),H('drain',9,1),H('enrage',18,.3)],[],[{ hp: .5, text: 'Fenrir heult – das Rudel kommt!', skills: [H('heavy',4,2.4),H('summon',12,1),H('drain',7,1.1)] }]);
Lg('g_ignis','Ignis der Aschenfürst','demon',50,'demon','#ff5a1a',{ fire: .9, ice: -.6 },[H('burn',5,1.4),H('aoe',8,1.4)],[],[{ hp: .5, text: 'Ignis steht in Flammen!', skills: [H('burn',4,1.6),H('aoe',6,1.6),H('enrage',12,.4)] }]);
Lg('g_aegis','Aegis, der Uralte Wächter','robot',75,'mech','#ffd34d',{ fire: .4, ice: .4, arcane: -.6 },[H('heavy',5,2.3),H('stun',11,.8)],[],[{ hp: .5, text: 'Aegis aktiviert den Schutzmodus!', skills: [H('heavy',4,2.5),H('stun',9,.9),H('heal',14,.1)] }]);
Lg('g_nyx','Nyx, Mutter der Leere','magic',95,'seraph','#9a30ff',{ shadow: .7, arcane: .4, holy: -.6 },[H('drain',5,1.4),H('aoe',7,1.5)],[],[{ hp: .5, text: 'Nyx reißt den Himmel auf!', skills: [H('drain',4,1.6),H('aoe',5,1.8),H('summon',12,1)] }]);
// Regionale Gegner (nur in Gebieten mit passender Eigenschaft: Moor, Küste, Ruinen, Berge, Industrie)
const Rg = (id: string, name: string, fam: Family, lvl: number, kind: string, color: string, region: string, res: Record<string, number>, skills: MobSkill[]) => {
  M(id, name, fam, lvl, 'normal', kind, color, { res, skills, region, tag: 'regional', drop: [] });
  const w = Object.entries(res).find(([, v]) => v < 0); if (w) MOBS[id].weak = w[0];
};
Rg('rg_marsh_lurker','Moorlauerer','beast',20,'spider','#4a6a4a','wetland',{ nature: .5, fire: -.4 },[H('poison',7,1)]);
Rg('rg_marsh_wisp','Sumpflicht','magic',45,'wisp','#9aff9a','wetland',{ arcane: .4, shadow: -.3 },[H('drain',9,.9)]);
Rg('rg_rock_crawler','Felskriecher','beast',35,'bear','#8a7a6a','rock',{ fire: .3, ice: .3, nature: -.4 },[H('heavy',8,1.8)]);
Rg('rg_cliff_harpy','Klippenharpyie','magic',65,'bird','#c0a0e0','rock',{ arcane: .3, ice: -.4 },[H('chill',8,1)]);
Rg('rg_wild_boar_chief','Keilerhäuptling','beast',14,'boar','#8a5a3a','forest',{ nature: .3, fire: -.3 },[H('heavy',7,1.8)]);
Rg('rg_ancient_ent','Uralter Ent','magic',55,'golem','#3a6a2a','forest',{ nature: .7, fire: -.6 },[H('heavy',8,1.9),H('heal',16,.1)]);
Rg('rg_grid_overseer','Netzaufseher','robot',52,'turret','#35e0ff','industrial',{ arcane: .3, nature: -.4 },[H('stun',12,.7)]);
Rg('rg_smog_drone','Smogdrohne','robot',27,'drone','#9a9a8a','industrial',{ fire: .3, ice: -.3 },[H('poison',8,1)]);
export const EGG_SPECIES_BY_FAMILY: Record<string, string[]> = { beast: ['rat','fox','owl','cat','wolfpup','boarlet','raven','hound','frostcub','emberfox','stormbird'], demon: ['drakelet','phoenixling','hound','voidling'], human: ['cat','fox','raven'], robot: ['botling','crystalite'], magic: ['sprite','golemling','slime','mossling','crystalite','stormbird'], elite: ['drakelet','emberfox','voidling'], boss: ['phoenixling','drakelet','voidling'] };
