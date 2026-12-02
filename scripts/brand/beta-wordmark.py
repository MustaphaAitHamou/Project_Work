"""Ajoute la mention BETA (contours vectoriels) sous « Jobs » dans les deux logos de public/brand.

Source graphique unique : le texte est converti en tracés à partir de Plus Jakarta Sans Bold (700),
pour un rendu identique partout (en-tête, pied de page, clair, sombre), sans dépendre d'une police.

    python3 scripts/brand/beta-wordmark.py "chemin/vers/PlusJakartaSans[wght].ttf"

Paramètres retenus (02/12/2026) : capitales « BETA », espacement 0,14 em, corps de 62 unités du
logo (≈ 9,6 px quand le logo mesure 34,8 px de haut), aligné à droite sous « Jobs », 14 unités sous
le mot ; jaune #EAB308 sur fond clair, jaune de la charte #F6C445 sur fond sombre.
Le script est idempotent : il remplace la mention existante.
"""
import re
import sys
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SIZE, GAP, TRACK = 62.0, 14.0, 0.14
RIGHT, JOBS_BOTTOM = 700.4, 65.0  # bord droit et bas du mot « Jobs » (unités du viewBox)
VIEWBOX_OLD, VIEWBOX_NEW = "-12.6 -95 722 207", "-12.6 -95 722 225"
FILES = {"public/brand/wordmark.svg": "#EAB308", "public/brand/wordmark-sombre.svg": "#F6C445"}

font = TTFont(sys.argv[1])
if "fvar" in font:
    font = instancer.instantiateVariableFont(font, {"wght": 700})
glyphs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm
scale = SIZE / upm
baseline = JOBS_BOTTOM + GAP + font["OS/2"].sCapHeight * scale


def outline(x0: float):
    pen = SVGPathPen(glyphs, ntos=lambda v: ("%.2f" % v).rstrip("0").rstrip("."))
    bounds = BoundsPen(glyphs)
    x = x0
    for i, ch in enumerate("BETA"):
        name = cmap[ord(ch)]
        t = (scale, 0, 0, -scale, x, baseline)
        glyphs[name].draw(TransformPen(pen, t))
        glyphs[name].draw(TransformPen(bounds, t))
        x += glyphs[name].width * scale + (TRACK * SIZE if i < 3 else 0)
    return pen.getCommands(), bounds.bounds


_, b = outline(0)
path, _ = outline(RIGHT - b[2])

for file, colour in FILES.items():
    svg = open(file, encoding="utf8").read()
    svg = re.sub(r'<path id="beta"[^>]*/>', "", svg).replace(VIEWBOX_OLD, VIEWBOX_NEW)
    svg = svg.replace('aria-label="Tamurt Jobs"', 'aria-label="Tamurt Jobs BETA"').replace("<title>Tamurt Jobs</title>", "<title>Tamurt Jobs BETA</title>")
    svg = svg.replace("</svg>", f'<path id="beta" fill="{colour}" d="{path}"/></svg>')
    open(file, "w", encoding="utf8").write(svg)
    print("updated", file)
