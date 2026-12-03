#!/usr/bin/env python3
"""Baut die Audio-Assets (Phase 3) aus CC0-Quellpaketen (Quellen: docs/ASSET_LICENSES.md).
Aufruf: python3 scripts/build-audio.py <Quellverzeichnis mit den entpackten Paketen> [Zielverzeichnis]
Schritte je Clip: Stille trimmen, Mono, Spitzen auf -3 dBFS normalisieren, Fade-out, MP3 (LAME, 56 kbit/s)."""
import re, subprocess, sys, pathlib
SRC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else 'apps/web/public/audio')
R = 'x_80-CC0-RPG-SFX_0/'; C = 'x_80-CC0-creature-SFX_0/'; M = 'x_150gameeffectsounds/04_magic_spells/'; F = 'x_150gameeffectsounds/01_combat_melee/'
K = 'x_RPGsounds_Kenney/OGG/'; U = 'x_UI_SFX_Set/'; S = 'x_footsteps/footsteps/'
sp = lambda p, n: [f'{M}{p} Spell Impact {i}_s0{n}.wav' for i in range(1, 6)]
SFX = {
  'click': [U + f'click{i}.wav' for i in (1, 2, 4, 5)], 'hover': [U + 'rollover2.wav', U + 'rollover3.wav'],
  'error': [U + 'switch36.wav', U + 'switch37.wav'], 'notify': [U + 'switch2.wav', U + 'switch3.wav'],
  'chat': [U + 'switch10.wav', U + 'switch11.wav'], 'equip': [K + 'handleSmallLeather.ogg', K + 'handleSmallLeather2.ogg', K + 'beltHandle2.ogg'],
  'hit': [F + f'impact_punch_medium_00{i}_48kHz_16bit_{d}_{h}.wav' for i, d, h in [(0, '0.36s', 'bd322da3_s02'), (1, '0.35s', 'bfeb7339_s02'), (2, '0.42s', '212c5895_s02'), (3, '0.36s', 'a434f34d_s02')]],
  'crit': [F + f'impact_punch_heavy_00{i}_48kHz_16bit_{d}_{h}.wav' for i, d, h in [(0, '0.65s', '8fb58ba7_s02'), (1, '0.54s', 'fb104b0a_s02'), (2, '0.46s', '565485a1_s02')]],
  'miss': [K + 'drawKnife1.ogg', K + 'drawKnife2.ogg', K + 'drawKnife3.ogg'], 'whoosh': [K + 'drawKnife2.ogg'],
  'block': [R + 'metal_01.ogg', R + 'metal_02.ogg', R + 'metal_03.ogg'], 'blade': [R + 'blade_01.ogg', R + 'blade_02.ogg', R + 'blade_03.ogg'],
  'heal': [M + f'Healing Spell Impact {i}_s08.wav' for i in (1, 3, 5)], 'levelup': [M + f'Healing Spell Impact {i}_s08.wav' for i in (12, 14)],
  'buff': [M + f'Healing Spell Impact {i}_s08.wav' for i in (6, 9)], 'summon': [M + 'Retro Charge Magic 11_s05.wav', M + 'Retro Charge StereoUP 01_s05.wav'],
  'coin': [R + 'item_coins_01.ogg', R + 'item_coins_02.ogg', R + 'item_coins_03.ogg', K + 'handleCoins.ogg'],
  'loot': [R + 'item_gem_01.ogg', R + 'item_gem_03.ogg', R + 'item_gem_04.ogg'],
  'die': [R + 'creature_die_01.ogg'], 'quest': [K + 'bookFlip1.ogg', K + 'bookFlip3.ogg', M + 'Healing Spell Impact 15_s08.wav'],
  'craft': [K + 'metalPot1.ogg', K + 'metalPot3.ogg', R + 'item_wood_01.ogg'], 'gather': [K + 'chop.ogg', R + 'wood_01.ogg', R + 'stones_02.ogg'],
  'travel': [K + 'doorOpen_1.ogg', K + 'doorOpen_2.ogg'], 'step': [S + 'step_lth1.ogg', S + 'step_lth2.ogg', S + 'step_lth4.ogg', K + 'footstep02.ogg', K + 'footstep04.ogg'],
  'cast_shadow': [M + 'EMP_01_s01.wav', M + 'EMP_02_s01.wav'], 'cast_light': sp('Lightning', 6)[:3], 'cast_fire': sp('Fire', 6)[:4],
  'cast_ice': sp('Ice', 6)[:4], 'cast_nature': sp('Plant', 7)[:3], 'cast_arcane': [M + 'Retro Charge 07_s05.wav', M + 'PowerZap_01_s01.wav'],
  'cast_phys': sp('Earth', 7)[:3], 'cast_holy': [M + f'Healing Spell Impact {i}_s08.wav' for i in (2, 4)], 'cast_water': sp('Water', 6)[:3], 'cast_wind': sp('Wind', 7)[:3],
  'boss': [C + 'roar_02.ogg', C + 'scream_01.ogg', R + 'creature_roar_03.ogg'], 'mob_hurt': [C + f'hurt_0{i}.ogg' for i in (1, 2, 3, 5)] + [R + 'creature_hurt_01.ogg'],
  'mob_die': [R + 'creature_die_01.ogg', C + 'monster_06.ogg'], 'mob_roar': [C + 'roar_01.ogg', C + 'roar_03.ogg', C + 'grunt_02.ogg', C + 'troll_03.ogg', R + 'creature_roar_01.ogg'],
  'pet': [C + f'cute_0{i}.ogg' for i in (2, 3, 6, 8, 9)],
}
# Ambiente + Musik (Quelle -> Ziel, Laufzeit-Kürzung in s, Bitrate)
AMB = {'rain': ('amb_rain_loop_1.ogg', 40), 'dungeon': ('dungeon_ambient_1_0.ogg', 45), 'wind': ('park_ambience_wind.wav', 45), 'birds': ('park_ambience_birds.wav', 45)}
MUS = {'explore': ('../mus/explore.mp3', 0), 'meadow': ('../mus/meadow.ogg', 0), 'night': ('../mus/emptycity.ogg', 0), 'dungeon': ('../mus/cave.ogg', 150),
       'dark': ('../mus/cavern.ogg', 0), 'combat': ('../mus/combat.mp3', 0), 'boss': ('../mus/temple.ogg', 0)}
def run(*a): return subprocess.run(a, capture_output=True, text=True)
def peak(p):
    out = run('ffmpeg', '-i', str(p), '-af', 'volumedetect', '-f', 'null', '-').stderr
    m = re.search(r'max_volume: (-?[\d.]+) dB', out); return float(m.group(1)) if m else 0.0
def enc(src, dst, kbps, maxdur=None, mono=True, fade=.08, loop_fade=0):
    dst.parent.mkdir(parents=True, exist_ok=True)
    af = []
    if maxdur is None: af += ['silenceremove=start_periods=1:start_threshold=-55dB', 'areverse', 'silenceremove=start_periods=1:start_threshold=-55dB', 'areverse']
    tmp = dst.with_suffix('.tmp.wav')
    cmd = ['ffmpeg', '-y', '-v', 'error', '-i', str(src)] + (['-t', str(maxdur)] if maxdur else []) + ['-ac', '1' if mono else '2', '-ar', '32000' if mono else '44100'] + (['-af', ','.join(af)] if af else []) + [str(tmp)]
    subprocess.run(cmd, check=True)
    g = -3 - peak(tmp)
    dur = float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(tmp)).stdout)
    f = [f'volume={g:.2f}dB']
    if fade and dur > fade * 2: f.append(f'afade=t=out:st={dur - fade:.3f}:d={fade}')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(tmp), '-af', ','.join(f), '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', str(dst)], check=True)
    tmp.unlink()
for name, files in SFX.items():
    for i, f in enumerate(files):
        p = SRC / f
        if not p.exists(): print('FEHLT', f); continue
        enc(p, OUT / 'sfx' / f'{name}{i + 1}.mp3', 56, fade=.06)
def loop(src, dst, d, x=2):
    # Nahtlose Schleife: die letzten x Sekunden werden über den Anfang geblendet (Equal-Power).
    import numpy as np, wave
    (OUT / 'amb').mkdir(parents=True, exist_ok=True); raw = dst.with_suffix('.raw.wav'); tmp = dst.with_suffix('.tmp.wav')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(src), '-t', str(d + x), '-ac', '1', '-ar', '32000', '-c:a', 'pcm_s16le', str(raw)], check=True)
    with wave.open(str(raw)) as w: a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32)
    n = 32000 * x; head, tail = a[:-n].copy(), a[-n:]
    t = np.linspace(0, np.pi / 2, n, dtype=np.float32)
    head[:n] = head[:n] * np.sin(t) + tail * np.cos(t)
    head *= 10 ** (-6 / 20) / max(1, np.abs(head).max() / 32768)
    with wave.open(str(tmp), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(32000); w.writeframes(head.astype(np.int16).tobytes())
    g = -6 - peak(tmp)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(tmp), '-af', f'volume={g:.2f}dB', '-c:a', 'libmp3lame', '-b:a', '40k', str(dst)], check=True); tmp.unlink(); raw.unlink()
for name, (f, d) in AMB.items(): loop(SRC / f, OUT / 'amb' / f'{name}.mp3', d)
for name, (f, d) in MUS.items(): enc(SRC / f, OUT / 'music' / f'{name}.mp3', 56, maxdur=d or None, mono=False, fade=0)
