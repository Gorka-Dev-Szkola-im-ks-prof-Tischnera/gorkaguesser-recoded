#!/usr/bin/env python3
"""
GG Bazgrol: the hand-lettered "aside" face of GórkaGuesser.

A bubbly, outlined, hand-shaded display face generated from Baloo 2
ExtraBold (SIL OFL 1.1). Every glyph comes from Baloo 2 through geometry
alone; no outlines are taken from any other font:

  1. fatten and round the letter (bubble letters),
  2. bend its edge with slow, smooth waves (hand-drawn wobble),
  3. hollow it out, keeping a thick outline,
  4. add short shading strokes along the lower-right inside edge,
  5. tilt and lift each glyph a little (bounce).

Lowercase letters reuse the capitals at 90 %, which gives a small-caps
rhythm. The result is a modified version of Baloo 2, so it is released under
the SIL OFL 1.1 as well, with Baloo 2's copyright kept (OFL-GGBazgrol.txt next
to the font file).

Usage:
  pip install fonttools shapely brotli
  curl -LO "https://raw.githubusercontent.com/google/fonts/main/ofl/baloo2/Baloo2%5Bwght%5D.ttf"
  python3 scripts/fonts/gg-bazgrol.py "Baloo2[wght].ttf" out/ [--ttf]

Writes out/GGBazgrol-Regular.woff2 (Basic Latin, Latin-1, Latin Extended-A,
general punctuation), plus a .ttf with --ttf. Same input, same file: the
randomness is seeded per code point.
"""
import math
import os
import random
import sys

from fontTools import subset
from fontTools.pens.basePen import BasePen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import ttProgram
from fontTools.varLib import instancer
from shapely import affinity
from shapely.geometry import LineString, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import substring, unary_union

FAMILY = "GG Bazgrol"
WEIGHT = 800  # Baloo 2 ExtraBold
SEED = 7

# Sizes in font units for a 1000-unit em (scaled to the base font's em).
S = dict(
    grow=38,        # how much the letter is fattened before anything else
    round=24,       # corner rounding radius
    wave_amp=13,    # slow edge wave: amplitude ...
    wave_len=340,   # ... and wavelength along the edge
    ripple_amp=1.5, # faint second wave on top
    ripple_len=90,
    segment=8,      # edge sampling step for the waves
    smooth=14,      # closes tiny kinks the waves leave behind
    stroke=64,      # outline thickness
    min_hole=26,    # inside channels narrower than this are filled solid
    shade_gap=24,   # distance of the shading strokes from the outline
    shade_w=21,     # shading stroke thickness
    shade_len=105,  # shading stroke length
    shade_dash=16,  # gap when a stroke is split in two
    pad=22,         # added to each side bearing
    bounce_y=28,    # random vertical shift, up to this much
    simplify=1.2,   # outline simplification tolerance
)
SHADE_ROWS = 2
SHADE_DIR = (0.55, -0.85)   # strokes sit on edges whose outward normal points here (lower right)
SHADE_THRESHOLD = 0.45
BOUNCE_DEG = 6
LOWER_SCALE = 0.9

KEEP = (set(range(0x20, 0x7F)) | set(range(0xA0, 0x180)) |
        set(range(0x2010, 0x203B)) | {0x20AC, 0x2122})


class FlattenPen(BasePen):
    """Turns a glyph into polylines (curves sampled at a fixed step)."""

    def __init__(self, glyph_set, steps=10):
        super().__init__(glyph_set)
        self.contours, self.cur, self.steps = [], None, steps

    def _moveTo(self, p):
        self.cur = [p]

    def _lineTo(self, p):
        self.cur.append(p)

    def _qCurveToOne(self, p1, p2):
        p0 = self._getCurrentPoint()
        for i in range(1, self.steps + 1):
            t = i / self.steps
            m = 1 - t
            self.cur.append((m * m * p0[0] + 2 * m * t * p1[0] + t * t * p2[0],
                             m * m * p0[1] + 2 * m * t * p1[1] + t * t * p2[1]))

    def _curveToOne(self, p1, p2, p3):
        p0 = self._getCurrentPoint()
        for i in range(1, self.steps + 1):
            t = i / self.steps
            m = 1 - t
            self.cur.append((m ** 3 * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t ** 3 * p3[0],
                             m ** 3 * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t ** 3 * p3[1]))

    def _closePath(self):
        if self.cur and len(self.cur) >= 3:
            self.contours.append(self.cur)
        self.cur = None

    _endPath = _closePath


def signed_area(c):
    return 0.5 * sum(c[i][0] * c[i - 1][1] - c[i - 1][0] * c[i][1] for i in range(len(c)))


def parts(geom):
    """The non-empty polygons of any shapely geometry."""
    if geom.is_empty:
        return []
    if isinstance(geom, Polygon):
        return [geom]
    return [g for g in getattr(geom, "geoms", []) if isinstance(g, Polygon) and not g.is_empty]


def glyph_shape(glyph_set, name):
    """The filled area of a glyph, using nonzero winding.

    Fonts disagree on contour direction, so the direction of the largest
    contour defines 'outer'; contours running the other way are holes."""
    pen = FlattenPen(glyph_set)
    glyph_set[name].draw(pen)
    contours = [(c, signed_area(c)) for c in pen.contours]
    if not contours:
        return Polygon()
    outer_sign = max(contours, key=lambda t: abs(t[1]))[1] > 0
    outer, holes = [], []
    for c, area in contours:
        p = Polygon(c).buffer(0)
        if not p.is_empty:
            (outer if (area > 0) == outer_sign else holes).append(p)
    shape = unary_union(outer) if outer else Polygon()
    return shape.difference(unary_union(holes)) if holes else shape


def wave_ring(coords, rnd):
    """Pushes each edge point along its normal by two sine waves measured in
    arc length, so every glyph wobbles with the same rhythm."""
    pts = list(LineString(coords).segmentize(S["segment"]).coords)[:-1]
    n = len(pts)
    if n < 6:
        return coords
    dist = [0.0]
    for i in range(1, n):
        dist.append(dist[-1] + math.dist(pts[i], pts[i - 1]))
    waves = [(S["wave_amp"], S["wave_len"] * rnd.uniform(0.8, 1.25), rnd.uniform(0, 2 * math.pi)),
             (S["ripple_amp"], S["ripple_len"] * rnd.uniform(0.8, 1.25), rnd.uniform(0, 2 * math.pi))]
    out = []
    for i in range(n):
        (x0, y0), (x1, y1) = pts[i - 1], pts[(i + 1) % n]
        tx, ty = x1 - x0, y1 - y0
        length = math.hypot(tx, ty) or 1.0
        nx, ny = ty / length, -tx / length
        d = sum(a * math.sin(2 * math.pi * dist[i] / lam + ph) for a, lam, ph in waves)
        out.append((pts[i][0] + nx * d, pts[i][1] + ny * d))
    return out


def wobble(shape, rnd):
    result = []
    for p in parts(shape):
        holes = [wave_ring(list(r.coords), rnd) for r in p.interiors]
        result.append(Polygon(wave_ring(list(p.exterior.coords), rnd),
                              [h for h in holes if len(h) >= 4]).buffer(0))
    return unary_union(result) if result else Polygon()


def shading(inner, rnd):
    """Short strokes that follow the inside edge where it faces SHADE_DIR,
    one or two rows deep, the way bubble letters are shaded by hand."""
    dx, dy = SHADE_DIR
    norm = math.hypot(dx, dy)
    dx, dy = dx / norm, dy / norm
    strokes = []
    for row in range(SHADE_ROWS):
        lane = inner.buffer(-(S["shade_gap"] + row * S["shade_w"] * 1.9))
        for poly in parts(lane):
            ring = LineString(orient(poly, sign=1.0).exterior.coords)  # counter-clockwise
            total = ring.length
            if total < S["shade_len"] * 1.4:
                continue
            step = 5.0
            count = int(total / step)
            pts = [ring.interpolate(i * step) for i in range(count)]
            facing = []
            for i in range(count):
                p0, p1 = pts[i - 1], pts[(i + 1) % count]
                tx, ty = p1.x - p0.x, p1.y - p0.y
                length = math.hypot(tx, ty) or 1.0
                # outward normal of a counter-clockwise ring is (ty, -tx)
                facing.append((ty / length) * dx + (-tx / length) * dy > SHADE_THRESHOLD)
            if all(facing) or not any(facing):
                continue
            first_off = facing.index(False)
            runs, cur = [], None
            for j in range(1, count + 1):
                i = (first_off + j) % count
                if facing[i]:
                    cur = [i, 1] if cur is None else [cur[0], cur[1] + 1]
                elif cur is not None:
                    runs.append(cur)
                    cur = None
            if cur is not None:
                runs.append(cur)
            for start, length_in_steps in runs:
                room = length_in_steps * step
                want = S["shade_len"] * (0.75 if row else 1.0) * rnd.uniform(0.8, 1.15)
                if room < want * 0.6:
                    continue
                a = start * step + max(0.0, (room - want) / 2) + rnd.uniform(-0.15, 0.15) * want
                pieces = 2 if (room > want * 1.6 and row == 0) else 1
                piece = want / pieces
                for q in range(pieces):
                    a0 = a + q * (piece + S["shade_dash"])
                    a1 = a0 + piece - (S["shade_dash"] if pieces > 1 else 0)
                    if a1 <= total:
                        seg = substring(ring, a0, a1)
                    elif a0 >= total:
                        seg = substring(ring, a0 - total, a1 - total)
                    else:
                        continue
                    if seg.length >= 8:
                        strokes.append(seg.buffer(S["shade_w"] / 2, cap_style="round", join_style="round"))
    if not strokes:
        return Polygon()
    return unary_union(strokes).intersection(inner.buffer(-S["shade_w"] * 0.25))


def stylize(shape, rnd):
    if shape.is_empty:
        return shape
    s = shape.buffer(S["grow"], join_style="round")
    s = s.buffer(-S["round"], join_style="round").buffer(S["round"], join_style="round")
    s = wobble(s, rnd)
    s = s.buffer(S["smooth"], join_style="round").buffer(-S["smooth"], join_style="round")
    inner = s.buffer(-S["stroke"], join_style="round")
    inner = inner.buffer(-S["min_hole"] / 2).buffer(S["min_hole"] / 2)
    outline = s.difference(inner)
    marks = shading(inner, rnd)
    return outline if marks.is_empty else unary_union([outline, marks])


def to_glyph(geom):
    """TrueType glyph from polygons: outer rings clockwise, holes counter-clockwise."""
    pen = TTGlyphPen(None)
    for p in parts(geom):
        p = orient(p.simplify(S["simplify"], preserve_topology=True), sign=-1.0)
        for ring in [p.exterior] + list(p.interiors):
            pts = []
            for x, y in list(ring.coords)[:-1]:
                q = (round(x), round(y))
                if not pts or pts[-1] != q:
                    pts.append(q)
            if len(pts) > 1 and pts[0] == pts[-1]:
                pts.pop()
            if len(pts) < 3:
                continue
            pen.moveTo(pts[0])
            for q in pts[1:]:
                pen.lineTo(q)
            pen.closePath()
    return pen.glyph()


def build(base_path, out_dir, write_ttf=False):
    font = TTFont(base_path, recalcTimestamp=False)
    if "fvar" in font:
        font = instancer.instantiateVariableFont(font, {"wght": WEIGHT}, inplace=False)
    scale = font["head"].unitsPerEm / 1000
    for key in S:
        S[key] *= scale
    cmap = font.getBestCmap()
    glyph_set = font.getGlyphSet()
    glyf, hmtx = font["glyf"], font["hmtx"]

    new = {}
    for cp in sorted(KEEP):
        if cp not in cmap or cmap[cp] in new:
            continue
        name = cmap[cp]
        ch = chr(cp)
        upper = ch.upper()
        source = name
        if ch.islower() and len(upper) == 1 and ord(upper) in cmap:
            source = cmap[ord(upper)]
        size = LOWER_SCALE if source != name else 1.0
        rnd = random.Random(SEED * 100003 + cp)
        shape = glyph_shape(glyph_set, source)
        advance = hmtx[source][0] * size
        if size != 1.0:
            shape = affinity.scale(shape, size, size, origin=(0, 0))
        geom = stylize(shape, rnd)
        if not geom.is_empty:
            x0, y0, x1, y1 = geom.bounds
            geom = affinity.rotate(geom, rnd.uniform(-BOUNCE_DEG, BOUNCE_DEG), origin=((x0 + x1) / 2, (y0 + y1) / 2))
            geom = affinity.translate(geom, S["pad"], rnd.uniform(-S["bounce_y"], S["bounce_y"]))
        new[name] = (geom, round(advance + 2 * S["pad"]))

    top, bottom = 0, 0
    for name, (geom, advance) in new.items():
        glyph = to_glyph(geom)
        glyf[name] = glyph
        glyph.recalcBounds(glyf)
        hmtx[name] = (advance, glyph.xMin if glyph.numberOfContours else 0)
        if glyph.numberOfContours:
            top, bottom = max(top, glyph.yMax), min(bottom, glyph.yMin)

    # Layout tables, hinting and variation leftovers describe the old outlines.
    for tag in ["GPOS", "GSUB", "GDEF", "kern", "STAT", "MVAR", "HVAR", "avar", "cvar",
                "hdmx", "LTSH", "VDMX", "fpgm", "prep", "cvt ", "gasp"]:
        if tag in font:
            del font[tag]
    empty = ttProgram.Program()
    empty.fromBytecode(b"")
    for name in glyf.keys():
        g = glyf[name]
        if hasattr(g, "program"):
            g.program = empty

    # Vertical metrics from the Latin glyphs we kept (Baloo 2's own are sized
    # for Devanagari and would make every line far too tall).
    asc, desc = top + 10, bottom - 10
    hhea, os2 = font["hhea"], font["OS/2"]
    hhea.ascent, hhea.descent, hhea.lineGap = asc, desc, 0
    os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = asc, desc, 0
    os2.usWinAscent, os2.usWinDescent = asc, -desc
    os2.fsSelection |= 1 << 7  # USE_TYPO_METRICS
    os2.fsType = 0

    names = font["name"]
    base_copyright = (names.getDebugName(0) or "").strip()
    names.names = [n for n in names.names if n.nameID in (0, 1, 2, 3, 4, 5, 6, 13, 14)]
    postscript = FAMILY.replace(" ", "") + "-Regular"
    for name_id, value in {
        0: f"{base_copyright} Copyright 2026 Gorka Dev (GG Bazgrol, a modified version of Baloo 2).",
        1: FAMILY, 2: "Regular", 3: f"1.000;GORKADEV;{postscript}", 4: f"{FAMILY} Regular",
        5: "Version 1.000", 6: postscript,
        13: "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
        14: "https://openfontlicense.org",
    }.items():
        names.setName(value, name_id, 3, 1, 0x409)
        names.setName(value, name_id, 1, 0, 0)
    font["head"].created = font["head"].modified = 3881952000  # 2026-12-19, keeps builds reproducible

    os.makedirs(out_dir, exist_ok=True)
    full = os.path.join(out_dir, postscript + ".full.ttf")
    font.save(full)
    opts = subset.Options()
    opts.hinting, opts.layout_features, opts.name_IDs, opts.notdef_outline = False, [], ["*"], True
    sub = TTFont(full, recalcTimestamp=False)
    subsetter = subset.Subsetter(opts)
    subsetter.populate(unicodes=sorted(KEEP))
    subsetter.subset(sub)
    if write_ttf:
        sub.save(os.path.join(out_dir, postscript + ".ttf"))
    sub.flavor = "woff2"
    sub.save(os.path.join(out_dir, postscript + ".woff2"))
    os.remove(full)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    build(sys.argv[1], sys.argv[2], write_ttf="--ttf" in sys.argv[3:])
