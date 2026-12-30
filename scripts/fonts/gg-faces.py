#!/usr/bin/env python3
"""
GG Titling and GG Text: the two reading faces of the redesign.

The screens were drawn with two commercial fonts that cannot be published with
the code. These stand in for them. Both are open-licence fonts already in this
repository, re-fitted so the layouts keep their measurements:

  GG Titling  from Paytone One            every big word, number, chip and button
  GG Text     from Saira Semi Condensed   running text, tab labels

What changes, by geometry and tables alone (no outline comes from another font):

  1. glyphs are scaled inside the em, so capitals are as tall as the design's,
  2. ascent, descent and line gap are set to the design's, so a line box is as
     tall as it was drawn. Doing it in the file and not with `ascent-override`
     matters: Safari ignores that descriptor, and most players use an iPhone,
  3. GG Titling draws lower case as capitals, because the design's titling face
     has capitals only ("Ramki" is written RAMKI, but read and copied "Ramki"),
  4. the word space of GG Titling is widened to the design's.

The results are modified versions, so they are released under the SIL OFL 1.1
with the original copyright kept (OFL-GGTitling.txt, OFL-GGText.txt) and under
new names, as the reserved font names require.

Usage:
  pip install fonttools brotli
  python3 scripts/fonts/gg-faces.py

Prints the advance widths components/redesign/WordArt.tsx keeps in WIDTH.
"""
import json
import os

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem

FONTS = os.path.join(os.path.dirname(__file__), "..", "..", "public", "gg", "fonts")
EM = 1000
KEEP = (set(range(0x20, 0x7F)) | set(range(0xA0, 0x180)) |
        set(range(0x2010, 0x203B)) | {0x20AC, 0x2122, 0x2190, 0x2191, 0x2192, 0x2193, 0x2212, 0x00D7})

FACES = [
    dict(source="PaytoneOne-Regular.ttf", family="GG Titling", out="GGTitling-Regular.woff2",
         scale=0.90, ascent=892, descent=308, caps=True, space=252),
    dict(source="SairaSemiCondensed-Regular.ttf", family="GG Text", out="GGText-Regular.woff2",
         scale=0.94, ascent=943, descent=257, caps=False, space=None),
]


def rename(font, family):
    """New names everywhere, the original copyright and licence lines stay."""
    name = font["name"]
    for rec in list(name.names):
        if rec.nameID in (3, 4, 16, 17, 21, 22, 25):
            name.removeNames(nameID=rec.nameID)
    ps = family.replace(" ", "") + "-Regular"
    for pid, eid, lid in ((3, 1, 0x409), (1, 0, 0)):
        name.setName(family, 1, pid, eid, lid)
        name.setName("Regular", 2, pid, eid, lid)
        name.setName(f"1.000;{ps}", 3, pid, eid, lid)
        name.setName(f"{family} Regular", 4, pid, eid, lid)
        name.setName("Version 1.000", 5, pid, eid, lid)
        name.setName(ps, 6, pid, eid, lid)
    # The trademark line names the original fonts, which this file is not.
    name.removeNames(nameID=7)


def build(face):
    font = TTFont(os.path.join(FONTS, face["source"]))
    if font["head"].unitsPerEm != EM:
        scale_upem(font, EM)

    # Scale everything (outlines, advances, kerning) to a smaller em, then call that em 1000 again.
    scale_upem(font, round(EM * face["scale"]))
    font["head"].unitsPerEm = EM

    options = subset.Options()
    options.layout_features = ["kern", "mark", "mkmk", "ccmp", "locl", "liga"]
    options.hinting = False
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.notdef_outline = True
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=KEEP)
    cutter.subset(font)

    if face["caps"]:
        best = font.getBestCmap()
        for table in font["cmap"].tables:
            for code in [c for c in table.cmap if chr(c).upper() != chr(c)]:
                up = chr(code).upper()
                if len(up) == 1 and ord(up) in best:
                    table.cmap[code] = best[ord(up)]
        # A ligature of two small letters has nothing left to join.
        if "GSUB" in font:
            del font["GSUB"]
        cutter = subset.Subsetter(options)
        cutter.populate(unicodes=KEEP)
        cutter.subset(font)

    if face["space"]:
        best = font.getBestCmap()
        for code in (0x20, 0xA0):
            glyph = best[code]
            font["hmtx"][glyph] = (face["space"], 0)

    hhea, os2 = font["hhea"], font["OS/2"]
    hhea.ascent, hhea.descent, hhea.lineGap = face["ascent"], -face["descent"], 0
    os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = face["ascent"], -face["descent"], 0
    os2.usWinAscent, os2.usWinDescent = face["ascent"], face["descent"]
    os2.fsSelection |= 1 << 7  # USE_TYPO_METRICS

    rename(font, face["family"])
    font.flavor = "woff2"
    font.recalcTimestamp = False
    path = os.path.join(FONTS, face["out"])
    font.save(path)
    print(f"{face['out']}: {os.path.getsize(path) / 1024:.1f} kB, {len(font.getGlyphOrder())} glyphs")
    return font


if __name__ == "__main__":
    for face in FACES:
        font = build(face)
        if face["caps"]:
            best, hmtx = font.getBestCmap(), font["hmtx"]
            letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZĄĆĘŁŃÓŚŹŻ0123456789!?+-.,:/%&#' "
            print(json.dumps({c: round(hmtx[best[ord(c)]][0] / EM, 3) for c in letters}, ensure_ascii=False))
