"""
Makes the heavy weight of Jersey 20 that the site uses for bold text.

Jersey 20 comes in one weight. A browser asked for bold thickens the letters without moving
them apart, so they run into each other and their holes close up. This draws every letter
again one grid square to the right, merges the two copies and widens the letter's spacing by
the same square: the pixel-art way of making bold. Jersey 20's grid square is 38 units of its
1292-unit em.

The SIL Open Font License allows modified versions, and Jersey 20 reserves no font name. The
result keeps the license (static/fonts/OFL.txt) and gets a name of its own inside the file.

Needs fonttools, brotli and skia-pathops (pip install fonttools brotli skia-pathops).
Usage, from the repository root:
    python scripts/heavy-font.py static/fonts/jersey-20-v4-latin-regular.woff2 \
        static/fonts/jersey-20-v4-farmd-heavy-v1.woff2
"""

import sys

from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from pathops import Path, union

GRID = 38  # one square of the font's pixel grid, in font units
SHIFT = GRID  # how much heavier: one square
NAME = "Jersey 20 FarmD Heavy"


def main(source: str, target: str) -> None:
    font = TTFont(source)
    glyphs = font.getGlyphSet()
    glyf, hmtx = font["glyf"], font["hmtx"]

    for name in font.getGlyphOrder():
        width, lsb = hmtx[name]
        outline = Path()
        glyphs[name].draw(outline.getPen())
        if not list(outline.segments):
            # Spaces get the same extra spacing as letters; zero-width marks stay zero.
            hmtx[name] = (width + SHIFT if width else 0, lsb)
            continue
        moved = Path()
        glyphs[name].draw(TransformPen(moved.getPen(), (1, 0, 0, 1, SHIFT, 0)))
        merged = Path()
        union([outline, moved], merged.getPen())
        pen = TTGlyphPen(None)
        merged.draw(pen)
        glyph = pen.glyph()
        glyph.recalcBounds(glyf)
        glyf[name] = glyph
        hmtx[name] = (width + SHIFT if width else 0, glyph.xMin)

    # The hinting was written for the old outlines.
    for table in ("fpgm", "prep", "cvt ", "hdmx", "LTSH", "VDMX"):
        if table in font:
            del font[table]
    font["maxp"].maxSizeOfInstructions = 0

    font["OS/2"].usWeightClass = 700
    for record in font["name"].names:
        if record.nameID in (1, 4, 16):
            record.string = NAME
        elif record.nameID == 6:
            record.string = NAME.replace(" ", "")
        elif record.nameID in (2, 17):
            record.string = "Regular"

    font.flavor = "woff2"
    font.save(target)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
