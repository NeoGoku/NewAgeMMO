import { FACTION_TRACKS, FACTION_RANKS, FIELD_LEVELS } from './progression';
import { fieldReward } from '@nam/shared';
import { EXPEDITIONS } from './dungeons';
import { CLASS_IDS, expToNext, type ClassId } from '@nam/shared';
import { PROFS } from './professions';
import { CLASSES } from './classes';
import { MOBS } from './monsters';
import { LOCS, NPCS } from './world';
export interface Goal { k: 'kill'|'collect'|'craft'|'visit'|'talk'|'gather'|'boss'|'dungeon'|'expedition'|'region'|'survey'|'regional_hunt'|'regional_gather'|'regional_event'|'event'|'trade'; t: string; n: number; label?: string; minLevel?: number }
export interface Reward { exp?: number; gold?: number; items?: { id: string; qty: number; rar?: number }[]; rep?: Record<string, number>; train?: number; stat?: number }
export interface QuestDef { id: string; name: string; type: 'main'|'side'|'daily'|'weekly'|'bounty'|'class'|'prof'|'hidden'|'event'; giver: string; turnin: string; lvl: number; reputation?: { faction: string; minimum: number }; prereq?: string; cls?: ClassId; branch?: { quest: string; option: string }; desc: string; offer: string; done: string; goals: Goal[]; reward: Reward; choice?: { text: string; options: { id: string; label: string; response?: string; rep: Record<string, number> }[] }; autoStart?: string; repeat?: 'daily'|'weekly'|'repeat'; scale?: boolean; mult?: number; chain?: string; classText?: Partial<Record<ClassId, string>>; give?: { id: string; qty: number } }
export const FACTIONS: Record<string, string> = Object.fromEntries(Object.entries(FACTION_TRACKS).map(([id, track]) => [id, track.name]));
export const QUESTS: Record<string, QuestDef> = Object.create(null);
const Q = (q: Omit<QuestDef, 'desc'|'offer'|'done'> & Partial<Pick<QuestDef, 'desc'|'offer'|'done'>>) => { QUESTS[q.id] = { desc: q.offer || '', offer: q.desc || '', done: 'Gut gemacht. Hier ist deine Belohnung.', ...q } as QuestDef; };
const g = (k: Goal['k'], t: string, n: number, label?: string): Goal => ({ k, t, n, label });
// Einführung (Mentorin Lia): überall spielbar, belohnt GPS und virtuelle Spieler gleich
Q({ id: 't1', name: 'Erste Bewährung', type: 'main', giver: 'mentor', turnin: 'mentor', lvl: 1, desc: 'Besiege 3 Ratten in der Nähe des Lagers. Tippe sie auf der Karte an.', goals: [g('kill', 'rat', 3)], reward: { exp: 60, gold: 50, items: [{ id: 'pot_hp_0', qty: 3 }] }, done: 'Gut gekämpft! Hier ist eine Rüstung für dich – lege sie im Inventar an.' });
Q({ id: 't2', name: 'Material sammeln', type: 'main', giver: 'mentor', turnin: 'mentor', lvl: 1, prereq: 't1', desc: 'Sammle je 2 Kräuter, Erz und Holz an den Rohstoffpunkten beim Lager.', goals: [g('collect', 'm_herb_0', 2), g('collect', 'm_ore_0', 2), g('collect', 'm_wood_0', 2)], reward: { exp: 70, gold: 40, items: [{ id: 'm_herb_0', qty: 4 }], train: 20 }, done: 'Prima! Mit Kräutern kannst du an der Feldwerkbank einen Trank brauen.' });
Q({ id: 't3', name: 'Die Feldwerkbank', type: 'main', giver: 'mentor', turnin: 'mentor', lvl: 1, prereq: 't2', desc: 'Braue an der Feldwerkbank beim Lager einen Heiltrank (Alchemie). Dafür brauchst du Kräuter.', goals: [g('craft', '*', 1)], reward: { exp: 80, gold: 60, items: [{ id: 'egg_rat', qty: 1 }] }, done: 'Ein Gefährte wartet schon: Brüte dieses Ei unter „Mehr › Pets“ aus.' });
Q({ id: 't4', name: 'Kampfkunst', type: 'main', giver: 'mentor', turnin: 'mentor', lvl: 1, prereq: 't3', desc: 'Besiege 3 weitere Ratten und setze dabei Skills aus der Skillleiste ein.', goals: [g('kill', 'rat', 3)], reward: { exp: 120, gold: 120, items: [{ id: 'pot_hp_0', qty: 5 }, { id: 'pot_mp_0', qty: 3 }], stat: 1 }, done: 'Du bist bereit! Entdecke Quests, Dungeons, Gilden und Haustiere in deinem Tempo.' });
// Hauptgeschichte: Das Erwachen der Leere
Q({ id: 'm1', name: 'Willkommen in Aurelia', type: 'main', giver: 'mira', turnin: 'orwin', lvl: 1, desc: 'Sprich mit Archivar Orwin am Schwarzen Brett.', goals: [g('talk', 'orwin', 1, 'Mit Orwin sprechen')], reward: { exp: 40, gold: 60, items: [{ id: 'pot_hp_0', qty: 5 }] } });
Q({ id: 'm2', name: 'Erste Schritte im Park', type: 'main', giver: 'orwin', turnin: 'orwin', lvl: 1, prereq: 'm1', desc: 'Mutierte Ratten bedrohen den Stadtpark. Besiege 5 Ratten.', goals: [g('kill', 'rat', 5)], reward: { exp: 120, gold: 120, items: [{ id: 'tp_scroll', qty: 2 }] } });
Q({ id: 'm3', name: 'Das Paket', type: 'main', giver: 'orwin', turnin: 'ranger', lvl: 2, prereq: 'm2', desc: 'Bringe das versiegelte Paket zu Förster Elias im Stadtpark.', give: { id: 'q_package', qty: 1 }, goals: [g('talk', 'ranger', 1, 'Paket abliefern')], reward: { exp: 200, gold: 200, items: [{ id: 'elx_atk_0', qty: 2 }] } });
Q({ id: 'm4', name: 'Stimmen im Wald', type: 'main', giver: 'ranger', turnin: 'wanderer', lvl: 6, prereq: 'm3', desc: 'Im Glimmerwald tauchen Glimmerspinnen auf. Reise dorthin und besiege 6.', goals: [g('visit', 'glimmerwald', 1, 'Glimmerwald betreten'), g('kill', 'spider', 6)], reward: { exp: 900, gold: 400, items: [{ id: 'm_ess_0', qty: 5 }] } });
Q({ id: 'm5', name: 'Eisenzahn-Pässe', type: 'main', giver: 'wanderer', turnin: 'scout', lvl: 14, prereq: 'm4', desc: 'Räuber blockieren die Pässe. Besiege 8 Straßenräuber.', goals: [g('kill', 'bandit', 8)], reward: { exp: 6000, gold: 1200, items: [{ id: 'w_shield_sword_1', qty: 1, rar: 1 }], rep: { rat: 10 } } });
Q({ id: 'm6', name: 'Ruf des Hafens', type: 'main', giver: 'scout', turnin: 'hafenmeister', lvl: 20, prereq: 'm5', desc: 'Erreiche Port Nocturne und melde dich beim Hafenmeister.', goals: [g('visit', 'port_nocturne', 1, 'Port Nocturne erreichen'), g('talk', 'hafenmeister', 1)], reward: { exp: 20000, gold: 3000, items: [{ id: 'mount_horse', qty: 1 }] } });
Q({ id: 'm7', name: 'Rat oder Syndikat', type: 'main', giver: 'hafenmeister', turnin: 'syndikat_boss', lvl: 22, prereq: 'm6', desc: 'Raven vom Syndikat will mit dir reden. Doch auch der Magierrat will dich. Wem hilfst du?', goals: [g('talk', 'syndikat_boss', 1)], choice: { text: 'Wem schließt du dich an?', options: [{ id: 'rat', label: 'Dem Magierrat dienen', rep: { rat: 100, syndikat: -50 } }, { id: 'syndikat', label: 'Für das Syndikat arbeiten', rep: { syndikat: 100, rat: -50 } }, { id: 'union', label: 'Mit der Technikerunion verbünden', rep: { union: 100 } }] }, reward: { exp: 30000, gold: 4000 } });
Q({ id: 'm8', name: 'Dämonen von Valdris', type: 'main', giver: 'syndikat_boss', turnin: 'valdris_priest', lvl: 24, prereq: 'm7', desc: 'Dämonen strömen aus den Ruinen. Besiege 10 Ruinen-Imps.', goals: [g('kill', 'imp', 10)], reward: { exp: 52000, gold: 5000, stat: 1 } });
Q({ id: 'm9', name: 'Fürst Azgoroth', type: 'main', giver: 'valdris_priest', turnin: 'kluft_waechter', lvl: 36, prereq: 'm8', desc: 'Besiege den Dämonenfürsten Azgoroth in der Dämonenkluft. Er ist ein Weltboss – bring Freunde mit!', goals: [g('boss', 'azgoroth', 1)], reward: { exp: 400000, gold: 20000, items: [{ id: 'reset_stone', qty: 1 }], stat: 2 } });
Q({ id: 'm10', name: 'Omega-Protokoll', type: 'main', giver: 'krater_ing', turnin: 'krater_ing', lvl: 34, prereq: 'm8', desc: 'Omega-Prime, die Kriegsmaschine im Neonkrater, muss abgeschaltet werden.', goals: [g('boss', 'omega', 1)], reward: { exp: 330000, gold: 15000, rep: { union: 100 }, stat: 2 } });
Q({ id: 'm11', name: 'Der Seraph', type: 'main', giver: 'rat_magier', turnin: 'turm_waechter', lvl: 70, prereq: 'm9', desc: 'Seraph Valkyr herrscht über den Himmelsturm. Beende ihre Herrschaft.', goals: [g('boss', 'seraph', 1)], reward: { exp: 4000000, gold: 80000, stat: 3 } });
Q({ id: 'm12', name: 'Herz der Leere', type: 'main', giver: 'turm_waechter', turnin: 'leere_seher', lvl: 90, prereq: 'm11', desc: 'Das Void-Herz bedroht die Welt. Zerstöre es – gemeinsam.', goals: [g('boss', 'voidheart', 1)], reward: { exp: 20000000, gold: 300000, items: [{ id: 'w_tank_9', qty: 1, rar: 4 }], stat: 5 } });
// Nebenquests
Q({ id: 's1', name: 'Rattenplage', type: 'side', giver: 'ranger', turnin: 'ranger', lvl: 1, desc: 'Besiege 10 Mutierte Ratten.', goals: [g('kill', 'rat', 10)], reward: { exp: 90, gold: 80 } });
Q({ id: 's2', name: 'Tollwut', type: 'side', giver: 'ranger', turnin: 'ranger', lvl: 2, prereq: 's1', desc: 'Besiege 8 Tollwütige Streuner.', goals: [g('kill', 'stray', 8)], reward: { exp: 180, gold: 120, items: [{ id: 'pot_hp_0', qty: 5 }] } });
Q({ id: 's3', name: 'Kräutersammler', type: 'side', giver: 'kraeuterhex', turnin: 'kraeuterhex', lvl: 1, desc: 'Sammle 6 Kräuter (Kräuterkunde).', goals: [g('collect', 'm_herb_0', 6)], reward: { exp: 100, gold: 60, train: 40 } });
Q({ id: 's4', name: 'Erz für Brokk', type: 'side', giver: 'minenmeister', turnin: 'minenmeister', lvl: 1, desc: 'Bringe 6 Alltags-Erz.', goals: [g('collect', 'm_ore_0', 6)], reward: { exp: 100, gold: 80, train: 40 } });
Q({ id: 's5', name: 'Holz für den Bau', type: 'side', giver: 'holzfaeller', turnin: 'holzfaeller', lvl: 1, desc: 'Bringe 8 Alltags-Holz.', goals: [g('collect', 'm_wood_0', 8)], reward: { exp: 100, gold: 80, train: 40 } });
Q({ id: 's6', name: 'Wolfsjagd', type: 'side', giver: 'wanderer', turnin: 'wanderer', lvl: 7, desc: 'Besiege 10 Waldwölfe.', goals: [g('kill', 'wolf', 10)], reward: { exp: 1100, gold: 300 } });
Q({ id: 's7', name: 'Der alte Hirsch', type: 'side', giver: 'wanderer', turnin: 'wanderer', lvl: 12, prereq: 's6', desc: 'Besiege den Alten Hirsch (Elite).', goals: [g('kill', 'elder_stag', 1)], reward: { exp: 3500, gold: 800, items: [{ id: 'm_ess_1', qty: 5 }] } });
Q({ id: 's8', name: 'Drohnenjagd', type: 'side', giver: 'techniker', turnin: 'techniker', lvl: 13, desc: 'Zerstöre 10 Schrottdrohnen.', goals: [g('kill', 'junk_drone', 10)], reward: { exp: 2800, gold: 600, rep: { union: 15 } } });
Q({ id: 's9', name: 'Schrottsammler', type: 'side', giver: 'techniker', turnin: 'techniker', lvl: 14, desc: 'Sammle 15 Schrottteile.', goals: [g('collect', 'm_scrap', 15)], reward: { exp: 3000, gold: 500, items: [{ id: 'kit_1', qty: 3 }], rep: { union: 15 } } });
Q({ id: 's10', name: 'Räuberhauptmann', type: 'side', giver: 'scout', turnin: 'scout', lvl: 22, prereq: 'm5', desc: 'Besiege Räuberhauptmann Kolk.', goals: [g('kill', 'gang_boss', 1)], reward: { exp: 14000, gold: 2000, items: [{ id: 'r_ring_2', qty: 1, rar: 2 }] } });
Q({ id: 's11', name: 'Hafenschläger', type: 'side', giver: 'hafenmeister', turnin: 'hafenmeister', lvl: 21, desc: 'Vertreibe 8 Hafenschläger in den Eisenzahn-Bergen.', goals: [g('kill', 'dock_thug', 8)], reward: { exp: 12000, gold: 1800 } });
Q({ id: 's12', name: 'Moorphantome', type: 'side', giver: 'moor_hexe', turnin: 'moor_hexe', lvl: 46, desc: 'Banne 10 Moorphantome.', goals: [g('kill', 'moor_wraith', 10)], reward: { exp: 200000, gold: 12000 } });
Q({ id: 's13', name: 'Gutes Essen', type: 'side', giver: 'markt_koch', turnin: 'markt_koch', lvl: 1, desc: 'Koche 3 Kampfgerichte (Kochen).', goals: [g('craft', 'food_atk_0', 3)], reward: { exp: 150, gold: 100, train: 60 } });
Q({ id: 's14', name: 'Der erste Barren', type: 'side', giver: 'schmied', turnin: 'schmied', lvl: 1, desc: 'Schmelze 3 Barren (Schmieden).', goals: [g('craft', 'i_ingot_0', 3)], reward: { exp: 150, gold: 100, train: 60 } });
Q({ id: 's15', name: 'Kristallforschung', type: 'side', giver: 'rat_magier', turnin: 'rat_magier', lvl: 40, desc: 'Besiege 8 Arkane Golems.', goals: [g('kill', 'arc_golem', 8)], reward: { exp: 120000, gold: 8000, rep: { rat: 20 } } });
// Wohnung, Gilde, Berufe, Klassen
Q({ id: 'q_home', name: 'Ein Dach über dem Kopf', type: 'side', giver: 'makler', turnin: 'makler', lvl: 3, desc: 'Baue 2 Bretter bei der Tischlerei, dann schalte ich dir ein Haus frei.', goals: [g('craft', 'i_plank_0', 2)], reward: { exp: 200, gold: 300, items: [{ id: 'furn_bed', qty: 1 }, { id: 'furn_lamp', qty: 1 }] } });
for (const p of PROFS) {
  const t0 = p.kind === 'gather' ? g('collect', p.id === 'mining' ? 'm_ore_0' : p.id === 'herbalism' ? 'm_herb_0' : 'm_wood_0', 5) : g('craft', { smithing: 'i_ingot_0', tailoring: 'i_cloth_0', alchemy: 'pot_hp_0', engineering: 'bomb_0', cooking: 'food_atk_0', building: 'i_plank_0', husbandry: 'petfood_0' }[p.id] as string, 3);
  const trainer = { mining: 'minenmeister', herbalism: 'kraeuterhex', woodcutting: 'holzfaeller', smithing: 'schmied', tailoring: 'schneider', alchemy: 'alchemist', engineering: 'ingenieur', cooking: 'koch', building: 'baumeister', husbandry: 'zuechter' }[p.id] as string;
  Q({ id: `p_${p.id}`, name: `Berufung: ${p.name}`, type: 'prof', giver: trainer, turnin: trainer, lvl: 1, desc: `Beweise dich im Beruf ${p.name}.`, goals: [t0], reward: { exp: 120, gold: 80, train: 150 } });
}
for (const c of CLASS_IDS) Q({ id: `c_${c}`, name: `Prüfung: ${CLASSES[c].name}`, type: 'class', cls: c, giver: 'orwin', turnin: 'orwin', lvl: 10, prereq: 'm2', desc: `Beweise deine Meisterschaft als ${CLASSES[c].name}: besiege 12 Waldwölfe.`, goals: [g('kill', 'wolf', 12)], reward: { exp: 2500, gold: 500, items: [{ id: `w_${c}_1`, qty: 1, rar: 2 }], stat: 1 } });
// Tägliche Quests (skalieren mit Level)
export const REGIONAL_QUEST_ID = 'd_regional';
Q({
  id: REGIONAL_QUEST_ID, name: 'Täglich: Die Gegend erkunden', type: 'daily', giver: 'mira', turnin: 'mira',
  lvl: 1, repeat: 'daily',
  desc: 'Erreiche das markierte Gebiet in deiner Umgebung. Prozedurale Gebiete sind nur im virtuellen Modus aktiv.',
  goals: [g('region', '*', 1, 'Erkundungsgebiet erreichen')], reward: { exp: 25, gold: 30, train: 30 }
});
Q({
  id: 'd_regional_survey', name: 'Täglich: Feldnotizen', type: 'daily', giver: 'mira', turnin: 'mira',
  lvl: 1, repeat: 'daily',
  desc: 'Erreiche den markierten Ort, wähle die Quest auf der Karte und nimm Feldnotizen auf. Im GPS-Modus benötigst du einen öffentlichen Kartenort in der Nähe.',
  goals: [g('survey', '*', 1, 'Feldnotizen aufnehmen')], reward: { exp: 35, gold: 45, train: 40 }
});
Q({
  id: 'd_regional_hunt', name: 'Täglich: Patrouille in der Region', type: 'daily', giver: 'mira', turnin: 'mira',
  lvl: 1, repeat: 'daily',
  desc: 'Besiege einen gewöhnlichen Gegner von der Karte im markierten Gebiet. Öffne die Begegnung über seinen Kartenmarker.',
  goals: [g('regional_hunt', '*', 1, 'Gegner im Zielgebiet besiegen')], reward: { exp: 60, gold: 55, train: 35 }
});
Q({
  id: 'd_regional_supply', name: 'Täglich: Vorräte vor Ort', type: 'daily', giver: 'mira', turnin: 'mira',
  lvl: 1, repeat: 'daily',
  desc: 'Sammle mit passendem Werkzeug eine Ressource im markierten Gebiet. Nur Kartenfunde im Zielgebiet zählen.',
  goals: [g('regional_gather', '*', 1, 'Ressource im Zielgebiet sammeln')], reward: { exp: 35, gold: 40, train: 40 }
});
Q({
  id: 'd_regional_storm', name: 'Täglich: Im Auge des Äthersturms', type: 'daily', giver: 'mira', turnin: 'mira',
  lvl: 1, repeat: 'daily',
  desc: 'Schließe dich dem Äthersturm im markierten Gebiet an und trage zum Sieg bei. Andere Spieler können am selben Kampf teilnehmen.',
  goals: [g('regional_event', 'aetherstorm', 1, 'Zum Sieg im Äthersturm beitragen')], reward: QUESTS.d_regional_hunt.reward,
});
Q({ id: 'd_kill', name: 'Täglich: Monsterjagd', type: 'daily', giver: 'orwin', turnin: 'orwin', lvl: 1, repeat: 'daily', scale: true, desc: 'Besiege 20 beliebige Gegner.', goals: [g('kill', '*', 20)], reward: {} });
Q({ id: 'd_gather', name: 'Täglich: Sammler', type: 'daily', giver: 'orwin', turnin: 'orwin', lvl: 1, repeat: 'daily', scale: true, desc: 'Sammle 10 Ressourcen.', goals: [g('gather', '*', 10)], reward: { train: 80 } });
Q({ id: 'd_craft', name: 'Täglich: Handwerker', type: 'daily', giver: 'orwin', turnin: 'orwin', lvl: 1, repeat: 'daily', scale: true, desc: 'Stelle 3 Gegenstände her.', goals: [g('craft', '*', 3)], reward: { train: 100 } });
Q({ id: 'd_dungeon', name: 'Täglich: Kluftsäuberung', type: 'daily', giver: 'kluft_waechter', turnin: 'kluft_waechter', lvl: 30, repeat: 'daily', scale: true, desc: 'Besiege 20 Gegner in der Dämonenkluft.', goals: [g('dungeon', 'daemonenkluft', 20)], reward: { items: [{ id: 'm_gem_3', qty: 3 }] } });
Q({ id: 'd_void', name: 'Täglich: Leerenjagd', type: 'daily', giver: 'leere_seher', turnin: 'leere_seher', lvl: 80, repeat: 'daily', scale: true, desc: 'Besiege 25 Gegner im Void-Herz.', goals: [g('dungeon', 'voidherz', 25)], reward: { items: [{ id: 'm_gem_8', qty: 3 }] } });
// Versteckte Quests (starten automatisch)
Q({ id: 'h_market', name: 'Der Taschendieb', type: 'hidden', giver: '', turnin: 'petra', lvl: 1, autoStart: 'aurelia_market', desc: 'Ein Fremder hat im Markt etwas verloren. Sprich mit Petra.', goals: [g('talk', 'petra', 1)], reward: { exp: 300, gold: 500, items: [{ id: 'egg_cat', qty: 1 }] } });
Q({ id: 'h_moor', name: 'Flüstern im Nebel', type: 'hidden', giver: '', turnin: 'moor_hexe', lvl: 42, autoStart: 'schattenmoor', desc: 'Eine Stimme ruft aus dem Moor. Sammle 5 Void-Kristalle? Nein – sprich mit der Moorweisen.', goals: [g('talk', 'moor_hexe', 1)], reward: { exp: 40000, gold: 3000, stat: 1 } });
Q({ id: 'h_crater', name: 'Der Schaltkreis', type: 'hidden', giver: '', turnin: 'krater_ing', lvl: 26, autoStart: 'neonkrater', desc: 'Sammle 5 Schrottteile für den Forscher.', goals: [g('collect', 'm_scrap', 5)], reward: { exp: 20000, gold: 1500, items: [{ id: 'bomb_2', qty: 5 }] } });
// ---- Erweiterung: Ketten, Kopfgelder, Wochen- und Wiederholquests ----
const hubOf = (loc: string) => Object.values(NPCS).find(n => n.loc === loc && n.id !== 'mira' && !n.services.includes('trainer'))?.id;
const BOUNTY_NPC_FALLBACK = 'orwin';
for (const loc of Object.values(LOCS)) {
  if (loc.kind !== 'wild' && loc.kind !== 'boss') continue;
  const npc = hubOf(loc.id) ?? BOUNTY_NPC_FALLBACK;
  for (const sp of loc.spawns) {
    const m = MOBS[sp.mob]; if (!m || m.role === 'boss') continue;
    const n = m.role === 'elite' ? 1 : 10;
    Q({ id: `b_${m.id}`, name: `Kopfgeld: ${m.name}`, type: 'bounty', giver: npc, turnin: npc, lvl: Math.max(1, m.lvl - 2), repeat: 'daily', scale: true, chain: 'bounty',
      desc: m.role === 'elite' ? `${m.name} bedroht ${loc.name}. Besiege die Elite.` : `Die Lage in ${loc.name} ist unsicher. Besiege ${n} ${m.name}.`,
      done: `Die Region ${loc.name} ist ein Stück sicherer. Das Kopfgeld gehört dir.`, goals: [g('kill', m.id, n)], reward: { train: 20 + m.lvl } });
  }
}
// Kopfgelder auch für Gegner ohne festen Ort (neue, seltene, regionale, legendäre Arten) – überall auf der Welt erfüllbar
for (const m of Object.values(MOBS)) {
  if (QUESTS[`b_${m.id}`] || m.role === 'boss') continue;
  const single = m.tag === 'rare' || m.tag === 'legendary'; const n = single ? 1 : m.tag === 'regional' ? 8 : 10;
  Q({ id: `b_${m.id}`, name: `${m.tag === 'legendary' ? 'Legendenjagd' : m.tag === 'rare' ? 'Seltenheitsjagd' : 'Kopfgeld'}: ${m.name}`, type: 'bounty', giver: BOUNTY_NPC_FALLBACK, turnin: BOUNTY_NPC_FALLBACK, lvl: Math.max(1, m.lvl - 2), repeat: m.tag === 'legendary' ? 'weekly' : 'daily', scale: true, chain: 'bounty',
    desc: single ? `${m.name} wurde in deiner Umgebung gesichtet (Kartenmarker beachten). Besiege es.` : `Besiege ${n} ${m.name}. Sie tauchen auf der Karte rund um dich auf.`, done: 'Orwin: „Gute Arbeit – der Rat schreibt es in die Chronik.“', goals: [g('kill', m.id, n)], reward: { train: 30 + m.lvl * (single ? 3 : 1), ...(m.tag === 'legendary' ? { items: [{ id: 'tome_' + Math.min(9, Math.floor(m.lvl / 10)), qty: 2 }] } : {}) } });
}
// ---- Klassengeschichten: je Klasse eine verzweigte Kette (Entscheidung → Pfad A/B → Finale), Mentor: Orwin ----
const CLASS_STORY: Record<ClassId, { title: string; intro: string; a: [string, string]; b: [string, string] }> = {
  dark_mage: { title: 'Der Preis der Schatten', intro: 'Die Schatten flüstern dir Namen zu. Besiege 8 Nachtpirscher, die ihre Stimme tragen.', a: ['Die Macht zügeln', 'Du bindest die Schatten an deinen Willen.'], b: ['Den Schatten Raum geben', 'Du lässt die Dunkelheit durch dich sprechen.'] },
  light_mage: { title: 'Das gleißende Erbe', intro: 'Ein Splitter des Ersten Lichts ist erwacht. Besiege 8 Nachtpirscher, die ihn jagen.', a: ['Das Licht bewahren', 'Du hütest den Splitter für die Schwachen.'], b: ['Das Licht entfesseln', 'Du setzt die volle Macht des Splitters frei.'] },
  archer: { title: 'Pfad der Wildnis', intro: 'Wilderer bedrohen die Wälder. Besiege 8 Nachtpirscher in ihrem Gefolge.', a: ['Die Wildnis schützen', 'Du wirst Hüter der Wälder.'], b: ['Die Jagd zum Handwerk machen', 'Du wirst Jäger für den, der am besten zahlt.'] },
  shield_sword: { title: 'Schwur der Klinge', intro: 'Der Orden prüft dich. Besiege 8 Nachtpirscher, die Pilger überfallen.', a: ['Den Orden stärken', 'Du trittst dem Orden bei.'], b: ['Als freier Ritter ziehen', 'Du gehst deinen eigenen Weg.'] },
  dual_sword: { title: 'Zwillingsschwüre', intro: 'Ein Duell-Meister fordert dich. Besiege 8 Nachtpirscher, die seine Schüler jagen.', a: ['Dem Ehrenkodex folgen', 'Du kämpfst offen und ehrlich.'], b: ['Dem Schattenpfad folgen', 'Du gewinnst mit List und Tempo.'] },
  healer: { title: 'Hände, die heilen', intro: 'Eine Seuche zieht durch die Dörfer. Besiege 8 Nachtpirscher, die Vorräte rauben.', a: ['Alle heilen', 'Du heilst jeden, ohne zu fragen.'], b: ['Die Heilkunst bewahren', 'Du hütest das Wissen vor Missbrauch.'] },
  summoner: { title: 'Namen der Tausend', intro: 'Gebundene Geister rufen nach dir. Besiege 8 Nachtpirscher, die sie quälen.', a: ['Die Geister befreien', 'Du löst die Bande der Geister.'], b: ['Die Geister binden', 'Du machst sie zu deinen Verbündeten.'] },
  tank: { title: 'Die letzte Mauer', intro: 'Ein Dorf hält allein gegen Plünderer. Besiege 8 Nachtpirscher an der Mauer.', a: ['Die Schwachen beschützen', 'Du bist ihr Schild.'], b: ['Die Front halten', 'Du hältst die Linie um jeden Preis.'] },
};
for (const c of CLASS_IDS) {
  const st = CLASS_STORY[c], cn = CLASSES[c].name, xp = (l: number) => Math.round(expToNext(l) * .8);
  Q({ id: `cs_${c}_1`, name: `${st.title}: Entscheidung`, type: 'class', cls: c, giver: 'orwin', turnin: 'orwin', lvl: 35, prereq: `c_${c}_2`, chain: `cs_${c}`, offer: `Orwin: „${st.intro}“`, done: 'Orwin: „Nun musst du dich entscheiden.“', goals: [g('kill', 'night_stalker', 8)],
    choice: { text: `Welchen Weg wählst du als ${cn}?`, options: [{ id: 'a', label: st.a[0], response: `Orwin: „${st.a[1]}“`, rep: { rat: 10 } }, { id: 'b', label: st.b[0], response: `Orwin: „${st.b[1]}“`, rep: { syndikat: 10 } }] }, reward: { exp: xp(35), gold: 6000 } });
  for (const [o, mob2, mob3] of [['a', 'bone_knight', 'blade_construct'], ['b', 'thunder_hawk', 'storm_roc']] as const) {
    const lab = o === 'a' ? st.a : st.b;
    Q({ id: `cs_${c}_2${o}`, name: `${st.title}: ${lab[0]}`, type: 'class', cls: c, giver: 'orwin', turnin: 'orwin', lvl: 50, prereq: `cs_${c}_1`, branch: { quest: `cs_${c}_1`, option: o }, chain: `cs_${c}`, offer: `Orwin: „Du hast gewählt: ${lab[0]}. Beweise es – besiege 10 ${MOBS[mob2].name}.“`, done: 'Orwin: „Dein Weg festigt sich.“', goals: [g('kill', mob2, 10)], reward: { exp: xp(50), gold: 15000, items: [{ id: 'gem_topaz_2', qty: 1 }] } });
    Q({ id: `cs_${c}_3${o}`, name: `${st.title}: Finale`, type: 'class', cls: c, giver: 'orwin', turnin: 'orwin', lvl: 70, prereq: `cs_${c}_2${o}`, branch: { quest: `cs_${c}_1`, option: o }, chain: `cs_${c}`, offer: `Orwin: „Das Finale deines Weges. Besiege 12 ${MOBS[mob3].name} – und die Welt wird dich als ${cn} kennen.“`, done: `Orwin: „${lab[1]} Die Chronik nennt dich: ${st.title}.“`, goals: [g('kill', mob3, 12)], reward: { exp: xp(70), gold: 50000, stat: 2, train: 300, items: [{ id: o === 'a' ? 'gem_diamond_3' : 'gem_ruby_3', qty: 1 }] } });
  }
}
// Wochenquests (Montag-Reset, skalieren mit Level)
Q({ id: 'w_hunt', name: 'Wöchentlich: Große Jagd', type: 'weekly', giver: 'orwin', turnin: 'orwin', lvl: 5, repeat: 'weekly', scale: true, mult: 5, desc: 'Besiege 150 beliebige Gegner in dieser Woche.', goals: [g('kill', '*', 150)], reward: { train: 400, items: [{ id: 'reset_stone', qty: 1 }] } });
Q({ id: 'w_gather', name: 'Wöchentlich: Vorratslager', type: 'weekly', giver: 'orwin', turnin: 'orwin', lvl: 5, repeat: 'weekly', scale: true, mult: 4, desc: 'Sammle 80 Ressourcen.', goals: [g('gather', '*', 80)], reward: { train: 400 } });
Q({ id: 'w_craft', name: 'Wöchentlich: Manufaktur', type: 'weekly', giver: 'orwin', turnin: 'orwin', lvl: 5, repeat: 'weekly', scale: true, mult: 4, desc: 'Stelle 25 Gegenstände her.', goals: [g('craft', '*', 25)], reward: { train: 500 } });
Q({ id: 'w_dungeon', name: 'Wöchentlich: Kluftbezwinger', type: 'weekly', giver: 'orwin', turnin: 'orwin', lvl: 30, repeat: 'weekly', scale: true, mult: 6, desc: 'Besiege 3 Bosse in Dungeons.', goals: [g('kill', 'azgoroth', 1), g('kill', 'seraph', 1), g('kill', 'voidheart', 1)], reward: { train: 800, stat: 2 } });
Q({ id: 'w_regional_hunt', name: 'Wöchentlich: Grenzpatrouille', type: 'weekly', giver: 'mira', turnin: 'mira', lvl: 1, repeat: 'weekly', desc: 'Besiege 5 gewöhnliche Gegner im markierten Gebiet deiner Umgebung. Funktioniert an jedem Ort der Welt.', goals: [g('regional_hunt', '*', 5, 'Gegner im Zielgebiet besiegen')], reward: { exp: 400, gold: 350, train: 200 } });
Q({ id: 'w_regional_gather', name: 'Wöchentlich: Lieferkette', type: 'weekly', giver: 'mira', turnin: 'mira', lvl: 1, repeat: 'weekly', desc: 'Sammle 5 Ressourcen im markierten Gebiet. Funktioniert an jedem Ort der Welt.', goals: [g('regional_gather', '*', 5, 'Ressourcen im Zielgebiet sammeln')], reward: { exp: 350, gold: 300, train: 250 } });
// Wiederholbare Hilfsaufträge (sofort erneut annehmbar, kleine Belohnung)
for (const [id, name, npc, item, n] of [['herb', 'Kräuter für die Hexe', 'kraeuterhex', 'm_herb_0', 10], ['ore', 'Erz für den Minenmeister', 'minenmeister', 'm_ore_0', 10], ['wood', 'Holz für den Fäller', 'holzfaeller', 'm_wood_0', 12], ['meat', 'Fleisch für den Koch', 'koch', 'm_meat', 8]] as const)
  Q({ id: `r_${id}`, name: `Hilfe: ${name}`, type: 'side', giver: npc, turnin: npc, lvl: 1, repeat: 'repeat', scale: true, mult: .4, desc: `Liefere ${n} Stück. Jederzeit wiederholbar.`, goals: [g('collect', item, n)], reward: { train: 25 } });
// Story-Ketten
const chain = (cid: string, steps: { name: string; giver: string; turnin: string; lvl: number; offer: string; done: string; goals: Goal[]; reward: Reward }[]) =>
  steps.forEach((s, i) => Q({ id: `${cid}${i + 1}`, name: s.name, type: 'side', giver: s.giver, turnin: s.turnin, lvl: s.lvl, prereq: i ? `${cid}${i}` : undefined, chain: cid, desc: s.offer, done: s.done, goals: s.goals, reward: s.reward }));
chain('k_legend', [
  { name: 'Gerüchte über Fenrir', giver: 'orwin', turnin: 'orwin', lvl: 20, offer: 'Orwin: „Reisende berichten von einem Wolf, der schneller ist als sein Schatten. Besiege 6 Frostfänge, damit sich sein Rudel zeigt.“', done: 'Orwin: „Das Rudel weicht zurück – sein Anführer streift nun offen umher. Halte nach den Legendenmarkern auf der Karte Ausschau.“', goals: [g('kill', 'frost_wolf', 6)], reward: { exp: 20000, gold: 2000, train: 80 } },
  { name: 'Fenrir, der Schattenjäger', giver: 'orwin', turnin: 'orwin', lvl: 25, offer: 'Orwin: „Stelle Fenrir. Er zeigt sich als legendärer Gegner auf der Karte.“', done: 'Orwin: „Du hast es getan. Seine Fangkette gehört dir, wenn das Glück dir hold war.“', goals: [g('kill', 'g_fenrir', 1)], reward: { exp: 80000, gold: 6000, train: 150, items: [{ id: 'gem_ruby_2', qty: 1 }] } },
  { name: 'Asche über dem Land', giver: 'orwin', turnin: 'orwin', lvl: 44, offer: 'Orwin: „Funkenteufel häufen sich – ein Zeichen für Ignis. Vertreibe 12 von ihnen.“', done: 'Orwin: „Die Glut weicht. Ignis selbst wird sich zeigen.“', goals: [g('kill', 'flame_imp', 12)], reward: { exp: 400000, gold: 12000, train: 200 } },
  { name: 'Ignis, der Aschenfürst', giver: 'orwin', turnin: 'orwin', lvl: 50, offer: 'Orwin: „Besiege Ignis. Eis und Wasser schwächen ihn.“', done: 'Orwin: „Ein Aschenfürst weniger. Die Chronik nennt deinen Namen.“', goals: [g('kill', 'g_ignis', 1)], reward: { exp: 1200000, gold: 30000, train: 300, items: [{ id: 'gem_sapphire_3', qty: 1 }] } },
  { name: 'Das Erwachen des Wächters', giver: 'orwin', turnin: 'orwin', lvl: 70, offer: 'Orwin: „Alte Konstrukte erwachen. Zerstöre 10 Klingenkonstrukte, bevor Aegis erscheint.“', done: 'Orwin: „Aegis ist nun allein – und kennt keinen Frieden.“', goals: [g('kill', 'blade_construct', 10)], reward: { exp: 5000000, gold: 60000, train: 400 } },
  { name: 'Aegis und Nyx', giver: 'orwin', turnin: 'orwin', lvl: 90, offer: 'Orwin: „Besiege Aegis und Nyx – die letzten der Legenden. Danach steht dir der Endlosturm offen.“', done: 'Orwin: „Die Legenden sind gefallen. Aurelia dankt dir. Doch die Leere ruht nie: Auf Stufe 100 wartet der Endlosturm.“', goals: [g('kill', 'g_aegis', 1), g('kill', 'g_nyx', 1)], reward: { exp: 25000000, gold: 200000, stat: 3, items: [{ id: 'gem_diamond_4', qty: 1 }] } },
]);
chain('k_lab', [
  { name: 'Verlorene Signale', giver: 'techniker', turnin: 'techniker', lvl: 15, offer: 'Rho: „Aus dem alten Forschungslabor kommen seltsame Funksignale. Räum die Drohnen ab, damit ich ungestört messen kann.“', done: 'Rho: „Das Signal wird klarer. Es stammt aus dem Neonkrater.“', goals: [g('kill', 'welder', 8)], reward: { exp: 6000, gold: 900, train: 60 } },
  { name: 'Der Datenkern', giver: 'techniker', turnin: 'krater_ing', lvl: 26, offer: 'Rho: „Bring 10 Schrottteile zu Dr. Okoye im Neonkrater. Er baut daraus einen Empfänger.“', done: 'Dr. Okoye: „Perfekt! Der Empfänger läuft – und er zeigt eine Warnung.“', goals: [g('collect', 'm_scrap', 10)], reward: { exp: 30000, gold: 2500, rep: { union: 10 } } },
  { name: 'Die Warnung', giver: 'krater_ing', turnin: 'krater_ing', lvl: 30, offer: 'Dr. Okoye: „Die Warnung gilt den Jäger-Drohnen. Schalte 10 von ihnen ab, bevor sie das Lager finden.“', done: 'Dr. Okoye: „Sie sind weg. Hier, ein Teil des Datenkerns – er gehört dir.“', goals: [g('kill', 'hunter', 10)], reward: { exp: 90000, gold: 4000, stat: 1, items: [{ id: 'kit_1', qty: 3 }] } },
]);
chain('k_moor', [
  { name: 'Nebelrufe', giver: 'moor_hexe', turnin: 'moor_hexe', lvl: 44, offer: 'Brigga: „Die Moorphantome rufen mich beim Namen. Bring sie zum Schweigen – 12 sollten genügen.“', done: 'Brigga: „Still. Endlich. Aber hinter ihnen steht jemand.“', goals: [g('kill', 'moor_wraith', 12)], reward: { exp: 250000, gold: 15000 } },
  { name: 'Hexenzirkel', giver: 'moor_hexe', turnin: 'moor_hexe', lvl: 46, offer: 'Brigga: „Der Hexenzirkel nutzt die Phantome. Vertreibe 10 Moorhexen.“', done: 'Brigga: „Der Zirkel ist zerschlagen. Nur ihr Lord bleibt.“', goals: [g('kill', 'moor_witch', 10)], reward: { exp: 300000, gold: 18000, rep: { syndikat: 10 } } },
  { name: 'Schattenlord Mor', giver: 'moor_hexe', turnin: 'moor_hexe', lvl: 50, offer: 'Brigga: „Schattenlord Mor hält das Moor in seiner Hand. Fälle ihn – am besten nicht allein.“', done: 'Brigga: „Das Moor atmet auf. Nimm dies als Dank der Alten.“', goals: [g('kill', 'moor_lord', 1)], reward: { exp: 600000, gold: 40000, stat: 2, items: [{ id: 'reset_stone', qty: 1 }] } },
]);
chain('k_hafen', [
  { name: 'Schmuggelware', giver: 'hafenmeister', turnin: 'syndikat_boss', lvl: 22, offer: 'Dunkan: „Ein Schmugglerring arbeitet im Gebirge. Besiege 8 Schmugglerinnen und bring Raven den Beweis.“', done: 'Raven: „Nicht schlecht. Du verstehst das Geschäft.“', goals: [g('kill', 'smuggler', 8)], reward: { exp: 16000, gold: 3000, rep: { syndikat: 10 } } },
  { name: 'Eine saubere Lieferung', giver: 'syndikat_boss', turnin: 'hafenmeister', lvl: 24, offer: 'Raven: „Der Hafenmeister soll nichts merken. Sammle 12 Essenzen und liefere sie ihm als „Fundgut“.', done: 'Dunkan: „Merkwürdig sauberes Fundgut. Ich frage nicht weiter.“', goals: [g('collect', 'm_ess_2', 12)], reward: { exp: 22000, gold: 4000 } },
]);
chain('k_wald', [
  { name: 'Das Flüstern der Bäume', giver: 'wanderer', turnin: 'wanderer', lvl: 8, offer: 'Finn: „Die Wurzelwächter sind unruhig. Beruhige 6 von ihnen mit Gewalt.“', done: 'Finn: „Es ist ruhiger. Aber eine Spinne beobachtet uns.“', goals: [g('kill', 'treant', 6)], reward: { exp: 1500, gold: 350, train: 40 } },
  { name: 'Spinnennetze', giver: 'wanderer', turnin: 'wanderer', lvl: 9, offer: 'Finn: „Sammle 8 Fasern aus den Netzen der Glimmerspinnen. Ich webe ein Amulett.“', done: 'Finn: „Ein schönes Stück. Trag es mit Stolz.“', goals: [g('kill', 'spider', 8)], reward: { exp: 1800, gold: 400, items: [{ id: 'pot_hp_1', qty: 5 }] } },
]);
// Klassenketten: je Klasse drei weitere Prüfungen
const CLASS_TRIALS: [string, string, number, string, number][] = [['wolf', 'Waldwölfe', 14, 'mtn_wolf', 12], ['imp', 'Ruinen-Imps', 28, 'fiend', 14], ['arc_golem', 'Arkane Golems', 45, 'storm_elem', 14]];
for (const c of CLASS_IDS) CLASS_TRIALS.forEach(([, , lvl, mob, n], i) => Q({ id: `c_${c}_${i + 2}`, name: `${['Aufstieg', 'Meisterprüfung', 'Erbe'][i]}: ${CLASSES[c].name}`, type: 'class', cls: c, giver: 'orwin', turnin: 'orwin', lvl: [20, 40, 65][i], prereq: i ? `c_${c}_${i + 1}` : `c_${c}`, chain: `c_${c}`,
  desc: `Orwin: „Als ${CLASSES[c].name} stehst du vor der nächsten Prüfung: besiege ${n} ${MOBS[mob]?.name ?? mob}.“`, done: `Orwin: „Deine Technik hat sich verfeinert, ${CLASSES[c].name}.“`, goals: [g('kill', mob, n)], reward: { exp: [8000, 120000, 1200000][i], gold: [1500, 9000, 60000][i], stat: 1 + i, train: 150 * (i + 1) } }));
export const questsAt = (npc: string) => Object.values(QUESTS).filter(q => q.giver === npc);

Q({
  id: 'signals_report', name: 'Ein Signal im Rauschen', type: 'side', giver: 'mira', turnin: 'mira', lvl: 1,
  offer: 'Mira: „Man hört es schon hier. Zeichne auf der Karte auf, woher der Puls kommt.“',
  done: 'Mira: „Die Aufzeichnungen reichen. Wen sollen wir mit der Sicherung beauftragen?“',
  goals: [g('survey', '*', 1, 'Örtliches Signal vermessen')],
  choice: { text: 'Wähle Miras nächsten Auftrag.', options: [
    { id: 'protect', label: 'Die Gegend sichern', response: 'Mira: „Dann räumen wir einen Korridor für die Anwohner frei.“', rep: { rat: 5 } },
    { id: 'restore', label: 'Den Empfänger reparieren', response: 'Mira: „Dann sammle Material. Der Empfänger geht vor.“', rep: { union: 5 } },
  ] },
  reward: { exp: 140, gold: 100 },
});
Q({ id: 'signals_protect', name: 'Freier Korridor', type: 'side', giver: 'mira', turnin: 'mira', lvl: 1,
  prereq: 'signals_report', branch: { quest: 'signals_report', option: 'protect' },
  offer: 'Mira: „Vertreibe die Kreaturen aus dem markierten Gebiet.“', goals: [g('regional_hunt', '*', 3)],
  reward: { exp: 220, gold: 180, train: 60 },
});
Q({ id: 'signals_restore', name: 'Teile für den Empfänger', type: 'prof', giver: 'mira', turnin: 'mira', lvl: 1,
  prereq: 'signals_report', branch: { quest: 'signals_report', option: 'restore' },
  offer: 'Mira: „Sammle brauchbare Rohstoffe im markierten Gebiet.“', goals: [g('regional_gather', '*', 3)],
  reward: { exp: 220, gold: 180, train: 60 },
});

// ---- Signalgeschichte: Fortsetzung (verzweigt) ----
Q({ id: 'signals_relay', name: 'Das Relais', type: 'side', giver: 'mira', turnin: 'mira', lvl: 1, prereq: 'signals_restore',
  offer: 'Mira: „Der Empfänger läuft. Bring das Relais zum markierten Ort in deiner Umgebung, damit das Signal klarer wird.“', done: 'Mira: „Das Relais sendet! Ich höre jetzt Stimmen darin.“',
  goals: [g('region', '*', 1, 'Relais am Zielort aufstellen')], reward: { exp: 260, gold: 200, train: 70 } });
Q({ id: 'signals_echo', name: 'Das Echo', type: 'side', giver: 'mira', turnin: 'mira', lvl: 1, prereq: 'signals_relay',
  offer: 'Mira: „Das Echo lockt Kreaturen an. Besiege 4 Ratten, bevor sie die Leitung zernagen.“', done: 'Mira: „Die Leitung ist sicher. Du hast die Signalgeschichte gelöst – auf dem Restore-Pfad.“',
  goals: [g('kill', 'rat', 4)], reward: { exp: 320, gold: 260, train: 90, stat: 1 } });
Q({ id: 'signals_hold', name: 'Die Linie halten', type: 'side', giver: 'mira', turnin: 'mira', lvl: 1, prereq: 'signals_protect',
  offer: 'Mira: „Der freie Korridor wird angegriffen. Besiege 8 beliebige Gegner, um ihn zu halten.“', done: 'Mira: „Der Korridor steht. Du hast die Signalgeschichte gelöst – auf dem Schutz-Pfad.“',
  goals: [g('kill', '*', 8)], reward: { exp: 320, gold: 260, train: 90, stat: 1 } });
Q({ id: 'w_beacon', name: 'Wöchentlich: Leuchtfeuer', type: 'weekly', giver: 'mira', turnin: 'mira', lvl: 100, repeat: 'weekly', scale: true, mult: 8,
  offer: 'Mira: „Entzünde das Leuchtfeuer am markierten Ort und halte die Umgebung frei: 12 Gegner.“', goals: [g('region', '*', 1, 'Leuchtfeuer entzünden'), g('kill', '*', 12)], reward: { train: 1500, stat: 1 } });
// ---- „Das Erbe des Rates“: Entscheidung mit zwei Pfaden und zwei Enden ----
Q({ id: 'erbe_1', name: 'Das Erbe des Rates', type: 'side', giver: 'rat_magier', turnin: 'rat_magier', lvl: 40, prereq: 'm9', chain: 'erbe',
  offer: 'Alessia: „Ein verschollenes Archiv des Rates taucht auf dem Schwarzmarkt auf. Besiege 6 Akademiegeister, die es bewachen – und entscheide dann, wem es gehört.“', goals: [g('kill', 'academy_ghost', 6)],
  choice: { text: 'Wem übergibst du das Archiv?', options: [
    { id: 'rat', label: 'Dem Magierrat', response: 'Alessia: „Der Rat wird es verwahren – und überwachen, wer es liest.“', rep: { rat: 15 } },
    { id: 'schatten', label: 'Dem Schattensyndikat', response: 'Alessia: „Du hast es verkauft. Der Rat wird das nicht vergessen.“', rep: { syndikat: 15, rat: -5 } } ] },
  reward: { exp: 90000, gold: 6000 } });
Q({ id: 'erbe_rat', name: 'Das Archiv sichern', type: 'side', giver: 'rat_magier', turnin: 'rat_magier', lvl: 42, prereq: 'erbe_1', branch: { quest: 'erbe_1', option: 'rat' }, chain: 'erbe',
  offer: 'Alessia: „Das Syndikat will das Archiv zurück. Besiege 10 Arkane Golems, die die Zugänge verteidigen.“', done: 'Alessia: „Das Archiv ist sicher. Der Rat dankt dir mit einem Wissensband.“',
  goals: [g('kill', 'arc_golem', 10)], reward: { exp: 140000, gold: 9000, rep: { rat: 10 }, items: [{ id: 'tome_4', qty: 2 }] } });
Q({ id: 'erbe_schatten', name: 'Schweigegeld', type: 'side', giver: 'rat_magier', turnin: 'rat_magier', lvl: 42, prereq: 'erbe_1', branch: { quest: 'erbe_1', option: 'schatten' }, chain: 'erbe',
  offer: 'Raven (über Alessia): „Der Rat schickt Häscher. Besiege 10 Moorhexen, bevor sie die Übergabe stören.“', done: 'Alessia: „Du hast Mut. Das Syndikat zahlt gut – hier dein Anteil.“',
  goals: [g('kill', 'moor_witch', 10)], reward: { exp: 140000, gold: 22000, rep: { syndikat: 10 } } });

Q({ id: 'exp_root', name: 'Wo das Signal keimt', type: 'side', giver: 'orwin', turnin: 'orwin', lvl: EXPEDITIONS.wurzelhoehle.level,
  offer: 'Orwin: „Unter der Wurzelhöhle leuchtet etwas, das auf unser Relais antwortet. Nimm nach der Falle den Sporenpfad. Thorn versperrt den Rückweg.“',
  done: 'Orwin: „Die Leuchtspore antwortet auf dieselbe Frequenz wie alte Funktechnik. Ich kenne einen Ort, an dem wir das prüfen können.“',
  goals: [g('expedition', 'wurzelhoehle', 1)], reward: { exp: 2400, gold: 650, train: 100 } });
Q({ id: 'exp_forge', name: 'Eine sichere Fassung', type: 'prof', giver: 'schmied', turnin: 'schmied', lvl: 8, prereq: 'exp_root',
  offer: '„Fasse eine Leuchtspore in zwei Alltagsbarren. Eine ruhige Hand schützt dich besser als noch ein dicker Panzer.“',
  done: '„Der Ring bleibt bei dir. Die Fassung schützt auch dann noch, wenn die nächste Expedition ins Stocken gerät.“',
  goals: [g('craft', EXPEDITIONS.wurzelhoehle.ring, 1)], reward: { exp: 1000, train: 120 } });
Q({ id: 'exp_reactor', name: 'Die Stimmen im Kühlkanal', type: 'side', giver: 'orwin', turnin: 'orwin', lvl: EXPEDITIONS.neonkrater.level, prereq: 'exp_root',
  offer: 'Orwin: „Omega hat die alte Kennung im Kühlkanal gespeichert. Wählt den Kanal, bevor ihr Omega-Prime abschaltet.“',
  done: 'Orwin: „Die Spule hat den Namen eines Empfängers gespeichert. Er liegt unter der Kristallgrotte.“',
  goals: [g('expedition', 'neonkrater', 1)], reward: { exp: 45000, gold: 3500, rep: { union: 15 } } });
Q({ id: 'exp_prism', name: 'Der letzte Empfänger', type: 'side', giver: 'orwin', turnin: 'orwin', lvl: EXPEDITIONS.kristallgrotte.level, prereq: 'exp_reactor',
  offer: 'Orwin: „In der Kristallgrotte lenkt ein unteres Prisma die Stimmen um. Finde den Abzweig und stell dich der Königin.“',
  done: 'Orwin: „Es war ein Notsignal. Drei Bruchstücke reichen, um den winzigen Boten wieder zu erwecken.“',
  goals: [g('expedition', 'kristallgrotte', 1)], reward: { exp: 240000, gold: 9500, rep: { rat: 15, union: 15 } } });
Q({ id: 'exp_companion', name: 'Ein Licht für den Heimweg', type: 'prof', giver: 'orwin', turnin: 'orwin', lvl: 50, prereq: 'exp_prism',
  offer: 'Orwin: „Verbinde Leuchtspore, Kühlspule und Prismenkern an einer Tierzuchtstation. Das Relaislicht kann dich dann begleiten.“',
  done: 'Orwin: „Wenn es wieder zu flackern beginnt, folge ihm. Du hast den Boten heimgebracht.“',
  goals: [g('craft', 'egg_relay_wisp', 1)], reward: { exp: 65000, train: 450, items: [{ id: 'petfood_0', qty: 6 }] } });

for (const level of FIELD_LEVELS) {
  const count = 4 + Math.floor(level / 10);
  Q({ id: `field_${level}`, name: `Feldakte ${level}: Sicherer Einsatz`, type: 'bounty', giver: 'orwin', turnin: 'orwin', lvl: level,
    offer: `Orwin: „Sichere die Umgebung. Besiege ${count} Gegner ungefähr auf der Stufe dieser Feldakte.“`,
    done: 'Orwin: „Die Feldakte ist vollständig. Den Rest übernehmen die Patrouillen.“',
    goals: [{ ...g('kill', '*', count, `Besiege ${count} Gegner ab Stufe ${Math.max(1, level - 5)}`), minLevel: Math.max(1, level - 5) }],
    reward: fieldReward(level) });
}
for (const [faction, track] of Object.entries(FACTION_TRACKS)) {
  for (const [index, rank] of FACTION_RANKS.entries()) {
    const id = `faction_${faction}_${index}`;
    const payout = fieldReward(rank.level);
    Q({ id, name: `${track.name}: ${rank.name}`, type: 'side', giver: track.contact, turnin: track.contact, lvl: rank.level,
      prereq: index ? `faction_${faction}_${index - 1}` : undefined,
      reputation: index ? { faction, minimum: rank.rep } : undefined,
      offer: `„${track.deed}. Hilf uns gegen ${MOBS[track.targets[index]].name}.“`,
      done: `„Dein Beitrag steht in unserer Chronik. Dieses Abzeichen gehört dir.“`,
      goals: [g('kill', track.targets[index], 4 + index * 2)],
      reward: { ...payout, rep: { [faction]: [50, 85, 100, 125][index] }, items: [{ id: id + '_badge', qty: 1 }] } });
  }
  Q({ id: `faction_${faction}_weekly`, name: `${track.name}: Wochenauftrag`, type: 'weekly',
    giver: track.contact, turnin: track.contact, lvl: 10, repeat: 'weekly', prereq: `faction_${faction}_0`,
    goals: [g('kill', '*', 18, 'Besiege 18 Gegner ab Stufe 8')].map(goal => ({ ...goal, minLevel: 8 })),
    offer: `„${track.deed}. Bringe die Patrouille sicher durch die Woche.“`,
    reward: { ...fieldReward(15), rep: { [faction]: 35 } } });
}
const MASTERY_TRIALS = {
  dark_mage: ['daemonenkluft', 'himmelsturm'], light_mage: ['himmelsturm', 'kristallgrotte'],
  archer: ['himmelsturm', 'kristallgrotte'], shield_sword: ['daemonenkluft', 'himmelsturm'],
  dual_sword: ['daemonenkluft', 'kristallgrotte'], healer: ['kristallgrotte', 'himmelsturm'],
  summoner: ['kristallgrotte', 'daemonenkluft'], tank: ['himmelsturm', 'daemonenkluft'],
} as const satisfies Record<ClassId, readonly [string, string]>;
for (const cls of CLASS_IDS) {
  for (const path of ['a', 'b'] as const) {
    const story = CLASS_STORY[cls];
    const trial = MASTERY_TRIALS[cls][path === 'a' ? 0 : 1];
    Q({ id: `mastery_${cls}_${path}`, cls, type: 'class', name: `${story.title}: Meisterprüfung`,
      giver: 'orwin', turnin: 'orwin', lvl: 80, prereq: `cs_${cls}_3${path}`, chain: `cs_${cls}`,
      offer: `Orwin: „${story[path][1]} Beweise deinen Weg auf dem Expeditionspfad: ${LOCS[trial].name}.“`,
      done: 'Orwin: „Die Chronik ist vollständig. Deine Meisterfertigkeiten stehen im Fertigkeitsbaum bereit.“',
      goals: [g('expedition', trial, 1)], reward: { ...fieldReward(80), stat: 2 } });
  }
}

for (const [loc, id, npc, name] of [
  ['daemonenkluft', 'watch_ember', 'kluft_waechter', 'Befehl der Aschenwacht'],
  ['himmelsturm', 'watch_storm', 'turm_waechter', 'Das Auge des Sturms'],
  ['voidherz', 'watch_rift', 'leere_seher', 'An der Rissbrücke'],
] as const) {
  const expedition = EXPEDITIONS[loc];
  Q({ id, name, type: 'side', giver: npc, turnin: npc, lvl: expedition.level,
    offer: `„Nehmt den Weg ${expedition.name} und beendet den Lauf. Die geborgenen Fragmente kann eine Schmiede weiterverarbeiten.“`,
    done: '„Die Wache hält. Der Werkstatt steht jetzt ein weiteres Stück des Materials zur Verfügung.“',
    goals: [g('expedition', loc, 1)],
    reward: { ...fieldReward(expedition.level), items: [{ id: expedition.material, qty: 1 }] } });
}
