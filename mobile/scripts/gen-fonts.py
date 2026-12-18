#!/usr/bin/env python3
import os
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'node_modules', '@fontsource')
OUT = os.path.join(ROOT, 'mobile', 'assets', 'fonts')
FACES = {
    'Poppins': ('poppins', [400, 500, 600, 700]),
    'Geist': ('geist-sans', [400, 500, 600]),
}

os.makedirs(OUT, exist_ok=True)
for family, (pkg, weights) in FACES.items():
    for weight in weights:
        src = os.path.join(SRC, pkg, 'files', f'{pkg}-latin-{weight}-normal.woff2')
        font = TTFont(src)
        font.flavor = None
        dst = os.path.join(OUT, f'{family}-{weight}.ttf')
        font.save(dst)
        print(dst)
