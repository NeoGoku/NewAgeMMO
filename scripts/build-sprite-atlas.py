#!/usr/bin/env python3
"""Packt ausgewählte Sprites aus „Dungeon Crawl Stone Soup Tiles“ (CC0, OpenGameArt) in einen Atlas.
Aufruf: python3 scripts/build-sprite-atlas.py "<Ordner Dungeon Crawl Stone Soup Full>"
Ausgabe: apps/web/public/sprites/dcss-atlas.png und apps/web/src/render/sprite-index.ts (Name -> Zelle, 32x32)."""
import os, sys, json
from PIL import Image
src = sys.argv[1]
OUT_PNG = 'apps/web/public/sprites/dcss-atlas.png'; OUT_TS = 'apps/web/src/render/sprite-index.ts'
# Spielerteile: komplette Ordner (nur Dateien der obersten Ebene)
PLAYER = ['hair', 'beard', 'body', 'legs', 'boots', 'gloves', 'head', 'hand_right', 'hand_left', 'cloak']
BASES = ['human_male', 'human_female', 'dwarf_male', 'dwarf_female', 'deep_dwarf_male', 'deep_dwarf_female', 'elf_male', 'elf_female']
# Monster: Name -> relativer Pfad unter monster/
MON = {
 'rat': 'animals/rat', 'rat_orange': 'animals/orange_rat', 'wolf': 'animals/wolf', 'jackal': 'animals/jackal_new', 'raven': 'raven', 'spider': 'animals/spider', 'wolf_spider': 'animals/wolf_spider_new',
 'bear': 'animals/grizzly_bear', 'polar_bear': 'animals/polar_bear', 'black_bear': 'animals/black_bear_new', 'hound': 'animals/hound', 'hell_hound': 'animals/hell_hound_new',
 'wisp': 'nonliving/insubstantial_wisp', 'fire_vortex': 'nonliving/fire_vortex', 'golem_stone': 'nonliving/stone_golem', 'golem_iron': 'nonliving/iron_golem', 'golem_crystal': 'nonliving/crystal_golem', 'golem_electric': 'nonliving/electric_golem', 'golem_wood': 'nonliving/wood_golem',
 'gargoyle': 'nonliving/gargoyle', 'gargoyle_metal': 'nonliving/metal_gargoyle', 'orb_electricity': 'nonliving/orb_of_electricity', 'orb_fire': 'nonliving/orb_of_fire_new', 'orb_ice': 'nonliving/orb_of_ice',
 'elemental_fire': 'nonliving/fire_elemental_new', 'elemental_air': 'nonliving/air_elemental_new', 'elemental_water': 'nonliving/water_elemental_new', 'elemental_earth': 'nonliving/earth_elemental', 'elemental_iron': 'nonliving/iron_elemental',
 'drake_fire': 'fire_drake', 'drake_swamp': 'swamp_drake', 'drake_forest': 'forest_drake', 'drake_death': 'death_drake',
 'dragon': 'dragons/dragon', 'dragon_gold': 'golden_dragon', 'dragon_ice': 'dragons/ice_dragon_new', 'dragon_storm': 'dragons/storm_dragon_new', 'dragon_shadow': 'dragons/shadow_dragon', 'dragon_iron': 'dragons/iron_dragon',
 'imp_quasit': 'quasit', 'imp_shadow': 'shadow_imp', 'imp_white': 'demons/white_imp', 'imp_iron': 'demons/iron_imp_old', 'fiend': 'demons/fiend', 'fiend_ice': 'demons/ice_fiend', 'fiend_pit': 'demons/pit_fiend',
 'demon_orange': 'demons/orange_demon_new', 'demon_shadow': 'demons/shadow_demon', 'demon_smoke': 'demons/smoke_demon_new', 'demon_caco': 'demons/cacodemon',
 'wraith': 'undead/wraith', 'wraith_shadow': 'undead/shadow_wraith', 'wraith_freezing': 'undead/freezing_wraith', 'shadow': 'undead/shadow_new',
 'angel': 'holy/angel_new', 'angel_mace': 'holy/angel_mace', 'titan': 'titan_new', 'giant_stone': 'stone_giant_new', 'giant_frost': 'frost_giant_new', 'giant_fire': 'fire_giant_new',
 'void_brain': 'giant_orange_brain', 'void_starspawn': 'abyss/tentacled_starspawn', 'void_horror': 'abyss/lurking_horror', 'void_mass': 'abyss/starcursed_mass',
 'phoenix': 'phoenix', 'jelly': 'amorphous/jelly', 'ooze': 'amorphous/ooze_new', 'jelly_azure': 'amorphous/azure_jelly_new', 'ooze_brown': 'brown_ooze', 'sentinel': 'vault/vault_sentinel', 'juggernaut': 'juggernaut',
 'bat': 'vault/phase_bat', 'ant': 'animals/soldier_ant_new', 'kobold': 'kobold_new', 'goblin': 'goblin_new', 'orc_warrior': 'orc_warrior_new', 'orc_knight': 'orc_knight_new', 'human': 'human_new',
 'blademaster': 'deep_elf_blademaster', 'elf_soldier': 'deep_elf_soldier', 'knight_hell': 'hell_knight_new', 'necromancer': 'necromancer_new', 'wizard': 'wizard', 'demonologist': 'kobold_demonologist', 'conjurer': 'deep_elf_conjurer', 'summoner': 'deep_elf_summoner', 'tengu': 'tengu_reaver',
 'hog': 'animals/hog_new', 'hog_hell': 'animals/hell_hog_new', 'bat_giant': 'animals/giant_bat', 'frog': 'animals/giant_frog', 'ogre': 'ogre_new', 'troll': 'troll', 'minotaur': 'minotaur', 'harpy': 'harpy', 'griffon': 'griffon', 'cyclops': 'cyclops_new', 'wyvern': 'dragons/wyvern_new',
}
cells = []  # (name, Image)
def load(p):
    return Image.open(p).convert('RGBA')
for d in PLAYER:
    base = os.path.join(src, 'player', d)
    for f in sorted(os.listdir(base)):
        p = os.path.join(base, f)
        if os.path.isfile(p) and f.endswith('.png'): cells.append((f'{d}/{f[:-4]}', load(p)))
for f in sorted(os.listdir(os.path.join(src, 'player', 'felids'))):
    if f.endswith('.png'): cells.append(('felid/' + f[:-4], load(os.path.join(src, 'player', 'felids', f))))
for b in BASES:
    p = os.path.join(src, 'player', 'base', b + '.png')
    if os.path.isfile(p): cells.append(('base/' + b, load(p)))
for name, rel in MON.items():
    p = os.path.join(src, 'monster', rel + '.png')
    if os.path.isfile(p): cells.append(('m/' + name, load(p)))
    else: print('FEHLT', rel)
cols = 24; rows = (len(cells) + cols - 1) // cols
atlas = Image.new('RGBA', (cols * 32, rows * 32), (0, 0, 0, 0)); index = {}
for i, (name, im) in enumerate(cells):
    if im.size != (32, 32): im = im.crop((0, 0, 32, 32))
    atlas.paste(im, ((i % cols) * 32, (i // cols) * 32)); index[name] = i
os.makedirs(os.path.dirname(OUT_PNG), exist_ok=True); atlas.save(OUT_PNG, optimize=True)
open(OUT_TS, 'w').write('/* Erzeugt von scripts/build-sprite-atlas.py – Quelle: Dungeon Crawl Stone Soup Tiles (CC0, OpenGameArt). */\nexport const ATLAS_COLS = %d;\nexport const SPRITE_INDEX: Record<string, number> = %s;\n' % (cols, json.dumps(index, separators=(',', ':'))))
print(len(cells), 'Sprites', atlas.size, os.path.getsize(OUT_PNG) // 1024, 'KB')
