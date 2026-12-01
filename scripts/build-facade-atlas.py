#!/usr/bin/env python3
"""Baut die Fassaden-/Dachtextur-Atlanten aus ambientCG-Materialien (CC0).
Aufruf: build-facade-atlas.py <Ordner mit entpackten Materialien> <Ausgabeordner>
Zellen (4x2, je 256 px): Putz, Backstein, Beton, Holz, Metall, Dachziegel, Schiefer, Glas/Fliese.
Albedo wird je Kanal auf Mittelwert 0,5 normalisiert (Farbton kommt aus OSM/Palette, Struktur aus Textur)."""
import sys, os
from PIL import Image, ImageStat
src, out = sys.argv[1], sys.argv[2]
CELLS = [('Plaster003', 0), ('Bricks059', 0), ('Concrete034', 0), ('Wood098', 0), ('Metal032', 0), ('RoofingTiles006', 0), ('RoofingTiles014A', 0), ('Metal032', 0)]
S = 256
alb = Image.new('RGB', (S * 4, S * 2)); rough = Image.new('L', (S * 4, S * 2))
for i, (name, _) in enumerate(CELLS):
    d = os.path.join(src, name); x, y = (i % 4) * S, (i // 4) * S
    c = Image.open(os.path.join(d, f'{name}_1K-JPG_Color.jpg')).convert('RGB').resize((S, S), Image.LANCZOS)
    m = ImageStat.Stat(c).mean
    ch = [p.point(lambda v, mm=mm: min(255, int(v * 128 / max(mm, 1)))) for p, mm in zip(c.split(), m)]
    alb.paste(Image.merge('RGB', ch), (x, y))
    rough.paste(Image.open(os.path.join(d, f'{name}_1K-JPG_Roughness.jpg')).convert('L').resize((S, S), Image.LANCZOS), (x, y))
alb.save(os.path.join(out, 'facade-atlas.jpg'), quality=82, optimize=True)
rough.save(os.path.join(out, 'facade-rough.jpg'), quality=80, optimize=True)
