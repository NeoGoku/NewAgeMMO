import type { ClassId, ItemDef } from '@nam/shared';
import { CLASS_IDS } from '@nam/shared';
import { ITEMS, WEAPON_NAME, TIERS, TIER_COLORS } from './items';
/** Dungeon-Läufe: Raumfolge mit Kämpfen, Fallen, Schatz, Rast und Boss. */
export type RoomKind = 'combat' | 'trap' | 'treasure' | 'rest' | 'boss';
export interface RoomDef { kind: RoomKind; name: string; text: string; mobs?: { mob: string; n: number }[]; trap?: { name: string; dmg: number; el: string }; hazard?: Hazard }
/** Umweltgefahr einer Kammer: wirkt alle 2 Sekunden auf Anwesende (Elementarresistenz mindert den Schaden). */
export interface Hazard { k: 'frost' | 'burn' | 'poison' | 'storm'; name: string; pct: number; el: string; slow?: number }
export const HAZARDS: Record<Hazard['k'], Hazard> = { frost: { k: 'frost', name: 'Eiskalte Luft', pct: .012, el: 'ice', slow: .25 }, burn: { k: 'burn', name: 'Gluthitze', pct: .014, el: 'fire' }, poison: { k: 'poison', name: 'Giftsporen', pct: .012, el: 'nature' }, storm: { k: 'storm', name: 'Entladungen', pct: .015, el: 'arcane' } };
export interface RunDef { loc: string; tier: number; rooms: RoomDef[]; exclusive: string[]; title: string }
export interface DiffDef { id: string; name: string; hp: number; atk: number; rew: number; exclusive: number; rar: number; extra: boolean }
export const DIFFS: Record<string, DiffDef> = {
  normal: { id: 'normal', name: 'Normal', hp: 1, atk: 1, rew: 1, exclusive: .25, rar: 0, extra: false },
  heroic: { id: 'heroic', name: 'Heroisch', hp: 1.8, atk: 1.35, rew: 1.8, exclusive: .5, rar: 1, extra: true },
  mythic: { id: 'mythic', name: 'Mythisch', hp: 3.2, atk: 1.75, rew: 3, exclusive: 1, rar: 2, extra: true },
  apex: { id: 'apex', name: 'Aufstieg', hp: 4.2, atk: 2.05, rew: 3.5, exclusive: 1, rar: 2, extra: true },
};
export const DIFF_IDS = ['normal', 'heroic', 'mythic', 'apex'];
export const RUNS: Record<string, RunDef> = Object.create(null);
const R = (d: RunDef) => { RUNS[d.loc] = d; };
const room = (kind: RoomKind, name: string, text: string, o: Partial<RoomDef> = {}): RoomDef => ({ kind, name, text, ...o });
R({ loc: 'daemonenkluft', tier: 4, title: 'Dämonenkluft', exclusive: ['dx_azg_ring', 'dx_azg_amulet'], rooms: [
  room('combat', 'Aschevorhof', 'Glühende Asche weht durch das Tor. Aschekrieger und Höllenhunde wittern dich.', { mobs: [{ mob: 'fiend', n: 3 }, { mob: 'hellhound', n: 2 }] }),
  room('trap', 'Lavakorridor', 'Der Gang vor dir ist mit Feuerrunen überzogen. Eine falsche Bewegung entzündet ihn.', { trap: { name: 'Feuerrunen', dmg: .3, el: 'fire' } }),
  room('combat', 'Wachsaal', 'Blutritter Varok bewacht die Halle.', { mobs: [{ mob: 'hellhound', n: 3 }, { mob: 'demon_elite', n: 1 }] }),
  room('treasure', 'Kerkerschatz', 'Zwischen Ketten und Knochen glitzert eine Truhe.'),
  room('rest', 'Aschekapelle', 'Ein verlassener Altar spendet schwaches Licht. Hier kannst du rasten.'),
  room('boss', 'Thronsaal Azgoroths', 'Fürst Azgoroth erhebt sich von seinem Thron.', { mobs: [{ mob: 'azgoroth', n: 1 }] }),
] });
R({ loc: 'himmelsturm', tier: 7, title: 'Himmelsturm', exclusive: ['dx_val_ring', 'dx_val_amulet'], rooms: [
  room('combat', 'Windgalerie', 'Sturmelementare tragen dich fast von der Plattform.', { mobs: [{ mob: 'storm_elem', n: 3 }, { mob: 'sky_knight', n: 2 }] }),
  room('trap', 'Blitzbrücke', 'Eine Kristallbrücke lädt sich bei jedem Schritt mit Blitzen auf.', { trap: { name: 'Blitzfeld', dmg: .32, el: 'arcane' } }),
  room('combat', 'Halle der Gefallenen', 'Gefallene Wächter erheben ihre Klingen.', { mobs: [{ mob: 'angel_guard', n: 4 }, { mob: 'sky_knight', n: 2 }] }),
  room('treasure', 'Himmelsreliquiar', 'Ein goldener Schrein leuchtet im Wolkenlicht.'),
  room('combat', 'Drachenhorst', 'Ein Himmelsdrache faucht dich an.', { mobs: [{ mob: 'sky_drake', n: 1 }, { mob: 'storm_elem', n: 2 }] }),
  room('rest', 'Wolkengarten', 'Ein ruhiger Garten über den Wolken. Hier kannst du rasten.'),
  room('boss', 'Spitze des Turms', 'Seraph Valkyr breitet ihre Flügel aus.', { mobs: [{ mob: 'seraph', n: 1 }] }),
] });
R({ loc: 'voidherz', tier: 9, title: 'Void-Herz', exclusive: ['dx_void_ring', 'dx_void_amulet'], rooms: [
  room('combat', 'Schwelle der Leere', 'Leerenbrut quillt aus den Rissen.', { mobs: [{ mob: 'void_spawn', n: 4 }, { mob: 'void_knight', n: 2 }] }),
  room('trap', 'Gravitationsriss', 'Der Boden verliert seine Schwerkraft. Du musst die Leere durchqueren.', { trap: { name: 'Gravitationsriss', dmg: .35, el: 'shadow' } }),
  room('combat', 'Kammer der Ritter', 'Leerenritter bewachen die Kammer.', { mobs: [{ mob: 'void_knight', n: 4 }, { mob: 'void_spawn', n: 2 }] }),
  room('treasure', 'Splitterhort', 'Splitter erstarrter Zeit liegen in einem schwarzen Kelch.'),
  room('combat', 'Titanenhalle', 'Ein Leerentitan versperrt den Weg.', { mobs: [{ mob: 'void_titan', n: 1 }, { mob: 'void_knight', n: 2 }] }),
  room('rest', 'Stille der Leere', 'Ein Moment völliger Ruhe. Hier kannst du rasten.'),
  room('boss', 'Herzkammer', 'Das Void-Herz schlägt – langsam, dann schneller.', { mobs: [{ mob: 'voidheart', n: 1 }] }),
] });
R({ loc: 'neonkrater', tier: 3, title: 'Neonkrater', exclusive: ['dx_omega_ring', 'dx_omega_amulet'], rooms: [
  room('combat', 'Schleuse', 'Kampfroboter sichern den Eingang.', { mobs: [{ mob: 'krater_bot', n: 3 }] }),
  room('trap', 'Laserkorridor', 'Ein Lasergitter sperrt den Wartungsgang.', { trap: { name: 'Lasergitter', dmg: .28, el: 'arcane' } }),
  room('combat', 'Werkhalle', 'Ein Schrottmech bewacht die Fertigung.', { mobs: [{ mob: 'scrap_mech', n: 1 }, { mob: 'laser', n: 2 }] }),
  room('treasure', 'Ersatzteillager', 'Eine versiegelte Frachttruhe steht am Ende des Lagers.'),
  room('rest', 'Wartungsstation', 'Hier kannst du vor der letzten Schleuse rasten.'),
  room('boss', 'Reaktorkammer', 'Omega-Prime fährt seine Waffensysteme hoch.', { mobs: [{ mob: 'omega', n: 1 }] }),
] });
R({ loc: 'wurzelhoehle', tier: 1, title: 'Wurzelhöhle', exclusive: ['dx_thorn_ring', 'dx_thorn_amulet'], rooms: [
  room('combat', 'Sporenhöhle', 'Pilzsporen hängen in der Luft. Spinnen und Kröten lauern zwischen den Wurzeln.', { mobs: [{ mob: 'spider', n: 3 }, { mob: 'bog_toad', n: 2 }], hazard: HAZARDS.poison }),
  room('trap', 'Rankengang', 'Dornenranken sperren den Weg. Das Runenschloss in der Wand öffnet sie.', { trap: { name: 'Dornenranken', dmg: .25, el: 'nature' } }),
  room('combat', 'Halle der Hirsche', 'Der Alte Hirsch wacht über die Wurzelhalle.', { mobs: [{ mob: 'treant', n: 2 }, { mob: 'elder_stag', n: 1 }] }),
  room('treasure', 'Wurzelschatz', 'Zwischen Wurzeln glänzt eine Truhe.'),
  room('rest', 'Moosnische', 'Weiches Moos lädt zur Rast ein.'),
  room('boss', 'Thronwurzel', 'Wurzelkönig Thorn erwacht.', { mobs: [{ mob: 'wurzelkoenig', n: 1 }] }),
] });
R({ loc: 'kristallgrotte', tier: 5, title: 'Kristallgrotte', exclusive: ['dx_prisma_ring', 'dx_prisma_amulet'], rooms: [
  room('combat', 'Frostgang', 'Eisige Luft schneidet in die Lungen. Eisphantome und Kristallgolems ziehen heran.', { mobs: [{ mob: 'ice_wraith', n: 3 }, { mob: 'crystal_golem', n: 1 }], hazard: HAZARDS.frost }),
  room('trap', 'Spiegelkammer', 'Gebrochenes Licht verbrennt jeden Fehltritt. Löse das Runenschloss im Spiegel.', { trap: { name: 'Lichtsplitter', dmg: .3, el: 'arcane' } }),
  room('combat', 'Donnerkaverne', 'Statische Entladungen zucken durch die Höhle.', { mobs: [{ mob: 'thunder_hawk', n: 3 }, { mob: 'storm_elem', n: 2 }], hazard: HAZARDS.storm }),
  room('treasure', 'Geode', 'Eine aufgebrochene Geode birgt eine Kristalltruhe.'),
  room('rest', 'Lichtnische', 'Warmes Kristalllicht – ein sicherer Rastplatz.'),
  room('boss', 'Prismenthron', 'Kristallkönigin Prisma bricht das Licht.', { mobs: [{ mob: 'kristallkoenigin', n: 1 }] }),
] });
export const DUNGEON_GUARDS: Record<string, { name: string; mob: string }> = {
  daemonenkluft: { name: 'Wächter der Aschenkammer', mob: 'demon_elite' }, wurzelhoehle: { name: 'Hüter der Tiefenwurzel', mob: 'elder_stag' }, kristallgrotte: { name: 'Wächter der Geode', mob: 'crystal_golem' },
  neonkrater: { name: 'Prototyp der Nullserie', mob: 'scrap_mech' },
  himmelsturm: { name: 'Wächter des Reliquiars', mob: 'sky_drake' },
  voidherz: { name: 'Hüter der Splitter', mob: 'void_titan' },
};
export const DUNGEON_ROOM_WIDTH = 100;
export const dungeonRoomAt = (x: number) => Math.floor(x / DUNGEON_ROOM_WIDTH);
export const dungeonX = (room: number, x: number) => room * DUNGEON_ROOM_WIDTH + x;
export const dungeonCamera = (x: number, total: number) => Math.max(0, Math.min(dungeonX(total - 1, 0), x - 50));

export const DUNGEON_LAYOUT = {
  chamber: { x: 4, y: 52, w: 80, h: 42 },
  corridor: { x: 84, y: 69, w: 16, h: 12 },
  west: { x: 0, y: 69, w: 4, h: 12 },
  entry: { x: 12, y: 75 },
  door: { x: 94, y: 75 },
  expeditionDoor: { x: 86, y: 79 },
  fixture: { x: 59, y: 70 },
  secret: { x: 20, y: 57 },
} as const;

// Exklusive Beute: je Dungeon zwei Schmuckstücke und eine Klassenwaffe
const NAMES: Record<string, [string, string, string, string]> = {
  wurzelhoehle: ['Dornenring', 'Wurzelherz-Amulett', 'Thorns', '#5ac04a'], kristallgrotte: ['Prismenring', 'Splitter der Königin', 'Prismas', '#a8e8ff'],
  neonkrater: ['Omega-Siegelring', 'Reaktorkern-Amulett', 'Omegas', '#4df3e8'],
  daemonenkluft: ['Azgoroths Siegelring', 'Glutherz-Amulett', 'Azgoroths', '#ff5a3a'], himmelsturm: ['Valkyrs Himmelsring', 'Schwinge der Seraphin', 'Valkyrs', '#ffe27a'], voidherz: ['Leerensplitter-Ring', 'Herz der Leere', 'Leeren-', '#b05cff'] };
const SETS: Record<string, Partial<ItemDef['attrs']>[]> = { wurzelhoehle: [{ str: 1, vit: 1 }, { dex: 1, sta: 1 }], kristallgrotte: [{ int: 1, wil: 1 }, { mag: 1, agi: 1 }], neonkrater: [{ dex: 1, agi: 1 }, { sta: 1, vit: 1 }], daemonenkluft: [{ str: 1, int: 1 }, { vit: 1, wil: 1 }], himmelsturm: [{ dex: 1, mag: 1 }, { wil: 1, agi: 1 }], voidherz: [{ str: 1, mag: 1, luk: 1 }, { int: 1, vit: 1, sta: 1 }] };
const EXC_IDS: Record<string, [string, string]> = { wurzelhoehle: ['dx_thorn_ring', 'dx_thorn_amulet'], kristallgrotte: ['dx_prisma_ring', 'dx_prisma_amulet'], neonkrater: ['dx_omega_ring', 'dx_omega_amulet'], daemonenkluft: ['dx_azg_ring', 'dx_azg_amulet'], himmelsturm: ['dx_val_ring', 'dx_val_amulet'], voidherz: ['dx_void_ring', 'dx_void_amulet'] };
for (const run of Object.values(RUNS)) {
  const [rn, an, pre, col] = NAMES[run.loc], L = run.tier * 10, v = Math.round(4 + L * .5), [rid, aid] = EXC_IDS[run.loc];
  const acc = (id: string, name: string, slot: 'ring' | 'amulet', set: Record<string, number>): void => {
    const attrs: Record<string, number> = {}; for (const k in set) attrs[k] = v * 2 + Math.round(L * .15);
    ITEMS[id] = { id, name, type: 'accessory', slot, tier: run.tier, lvl: L, attrs, atk: Math.round(L * .6), hp: Math.round(L * 8), price: 5000 * (run.tier + 1), stack: 1, tradable: true,
      desc: `Exklusive Beute aus dem ${run.title} (Boss-Dungeon).`, icon: { shape: slot, color: col } } as ItemDef;
  };
  acc(rid, rn, 'ring', SETS[run.loc][0] as Record<string, number>); acc(aid, an, 'amulet', SETS[run.loc][1] as Record<string, number>);
  for (const c of CLASS_IDS as ClassId[]) {
    const id = `dw_${c}_${run.loc}`; run.exclusive.push(id);
    ITEMS[id] = { id, name: `${pre} ${WEAPON_NAME[c][0]}`.replace('Leeren- ', 'Leeren-'), type: 'weapon', slot: 'weapon', cls: c, tier: run.tier, lvl: L, atk: Math.round((4 + L * 1.9) * 1.4), hp: Math.round(L * 5),
      attrs: { luk: Math.round(2 + L * .12) }, price: 8000 * (run.tier + 1), stack: 1, tradable: true, desc: `Exklusive Waffe aus dem ${run.title}. ${TIERS[run.tier]}-Qualität, überlegene Werte.`, icon: { shape: WEAPON_NAME[c][1], color: col || TIER_COLORS[run.tier] } } as ItemDef;
  }
}
export const requiredLevel = (loc: string, diff: string, lo: number, hi: number) => diff === 'apex' ? Math.min(100, Math.max(90, hi)) : diff === 'heroic' ? Math.round((lo + hi) / 2) : diff === 'mythic' ? hi : 1;

export const EXPEDITIONS = {
  wurzelhoehle: {
    level: 8, name: 'Sporenpfad', material: 'exp_spore', materialName: 'Leuchtspore',
    ring: 'exp_spore_ring', ringName: 'Ring der Sporenwacht', color: '#74bb65',
    room: { kind: 'combat', name: 'Sporenpfad', text: 'Giftsporen füllen den Engpass. Pflanzenwächter decken die Spinnen.', hazard: HAZARDS.poison,
      mobs: [{ mob: 'treant', n: 1 }, { mob: 'spider', n: 2 }, { mob: 'bog_toad', n: 2 }] },
  },
  neonkrater: {
    level: 30, name: 'Kühlkanal', material: 'exp_coil', materialName: 'Kühlspule',
    ring: 'exp_coil_ring', ringName: 'Ring der Nullserie', color: '#4df3e8',
    room: { kind: 'combat', name: 'Kühlkanal', text: 'Der abgeschaltete Kühlkreislauf steht unter Spannung. Laser und Drohnen sichern das Ventil.', hazard: HAZARDS.storm,
      mobs: [{ mob: 'laser', n: 3 }, { mob: 'krater_bot', n: 2 }] },
  },
  kristallgrotte: {
    level: 50, name: 'Unteres Prisma', material: 'exp_prism', materialName: 'Prismenkern',
    ring: 'exp_prism_ring', ringName: 'Ring des unteren Prismas', color: '#a8e8ff',
    room: { kind: 'combat', name: 'Unteres Prisma', text: 'Frost sammelt sich in der tiefsten Kammer. Kristallgolems halten den Durchgang.', hazard: HAZARDS.frost,
      mobs: [{ mob: 'crystal_golem', n: 2 }, { mob: 'ice_wraith', n: 2 }] },
  },
  daemonenkluft: {
    level: 36, name: 'Glutstollen', material: 'exp_ember', materialName: 'Glutkern',
    ring: 'exp_ember_ring', ringName: 'Ring der Glutwache', color: '#ff7950',
    room: { kind: 'combat', name: 'Glutstollen', text: 'Glut braust durch die Seitenkammer. Aschekrieger folgen ihrem Hauptmann.', hazard: HAZARDS.burn,
      mobs: [{ mob: 'demon_elite', n: 1 }, { mob: 'fiend', n: 4 }] },
  },
  himmelsturm: {
    level: 70, name: 'Sturmring', material: 'exp_storm', materialName: 'Sturmspindel',
    ring: 'exp_storm_ring', ringName: 'Ring des Sturmkreises', color: '#90caff',
    room: { kind: 'combat', name: 'Sturmring', text: 'Ein offener Ring sammelt Blitze. Himmelsdrachen bewachen den Übergang.', hazard: HAZARDS.storm,
      mobs: [{ mob: 'sky_drake', n: 1 }, { mob: 'storm_elem', n: 4 }] },
  },
  voidherz: {
    level: 90, name: 'Rissbrücke', material: 'exp_rift', materialName: 'Rissfragment',
    ring: 'exp_rift_ring', ringName: 'Ring der Risswache', color: '#b676ff',
    room: { kind: 'combat', name: 'Rissbrücke', text: 'Der Riss pulsiert. Ritter und ein Titan verteidigen die letzte Verbindung.', hazard: HAZARDS.storm,
      mobs: [{ mob: 'void_titan', n: 1 }, { mob: 'void_knight', n: 4 }] },
  },
} satisfies Record<string, { level: number; name: string; material: string; materialName: string; ring: string; ringName: string; color: string; room: RoomDef }>;
export const EXPEDITION_ROOM = 2;
export const expeditionAt = (loc: string) => Object.hasOwn(EXPEDITIONS, loc) ? EXPEDITIONS[loc as keyof typeof EXPEDITIONS] : undefined;

for (const [loc, expedition] of Object.entries(EXPEDITIONS)) {
  const { level, color, material, materialName, ring, ringName } = expedition;
  const tier = RUNS[loc].tier;
  ITEMS[material] = { id: material, name: materialName, type: 'material', tier, lvl: 1, stack: 50,
    price: 1, tradable: true, npcStock: false, icon: { shape: 'gem', color }, desc: 'Täglicher Fund vom Boss eines Expeditionspfads.' };
  ITEMS[ring] = { id: ring, name: ringName, type: 'accessory', slot: 'ring', tier, lvl: level,
    stack: 1, price: level * 20, tradable: true, npcStock: false, hp: level * 7, attrs: { vit: 4 + Math.floor(level / 2), wil: 3 + Math.floor(level / 3) },
    icon: { shape: 'ring', color }, desc: 'Verarbeitete Expeditionsbeute. Erhöht Leben, Vitalität und Willenskraft.' };
}

export const APEX_BOSSES = {
  wurzelhoehle: 'Thorn, Herr der Sporen',
  neonkrater: 'Omega-Prime, Nullprotokoll',
  daemonenkluft: 'Azgoroth, König der Asche',
  kristallgrotte: 'Prisma, Stimme der Geode',
  himmelsturm: 'Valkyr, Auge des Sturms',
  voidherz: 'Das erwachte Void-Herz',
} as const;
export const APEX_SEAL = 'apex_seal';
ITEMS[APEX_SEAL] = { id: APEX_SEAL, type: 'material', name: 'Aufstiegssiegel', stack: 50, tier: 9, lvl: 1, price: 250,
  npcStock: false, tradable: true, desc: 'Tägliche Beute auf der Schwierigkeit Aufstieg.', icon: { shape: 'gem', color: '#edc8ff' } };

export const EXPEDITION_SETS = [
  { id: 'ember', name: 'Aschenwacht', level: 40, tier: 4, material: EXPEDITIONS.daemonenkluft.material, color: '#ff7950' },
  { id: 'storm', name: 'Sturmwacht', level: 70, tier: 7, material: EXPEDITIONS.himmelsturm.material, color: '#90caff' },
  { id: 'rift', name: 'Risswacht', level: 90, tier: 9, material: EXPEDITIONS.voidherz.material, color: '#b676ff' },
] as const;
export const EXPEDITION_SET_SLOTS = [
  { slot: 'head', name: 'Helm' }, { slot: 'chest', name: 'Brustschutz' }, { slot: 'gloves', name: 'Handschuhe' },
] as const;
for (const set of EXPEDITION_SETS) for (const piece of EXPEDITION_SET_SLOTS) {
  const id = `watch_${set.id}_${piece.slot}`;
  const base = ITEMS[`a_${piece.slot}_plate_${set.tier}`];
  ITEMS[id] = { ...base, id, type: 'armor', slot: piece.slot, name: `${set.name}: ${piece.name}`, set: set.id,
    npcStock: false, desc: `Drei Teile aktivieren den Bonus der ${set.name}.`,
    icon: { ...base.icon, color: set.color } };
}
