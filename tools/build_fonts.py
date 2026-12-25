"""Subset the two OFL fonts to the characters this project uses and bake 3D glyph outlines.

Run again after changing any Chinese text:  python tools/build_fonts.py
Sources (OFL, not committed): tools/.fontsrc/YujiBoku.ttf, tools/.fontsrc/NotoSerifTC.ttf
"""
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pathops
from fontTools import subset
from fontTools.pens.recordingPen import RecordingPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / ".fontsrc"
OUT = ROOT / "public" / "fonts"
ASCII = "".join(chr(c) for c in range(0x20, 0x7F))
TOLERANCE = 1.6  # font units (1000 per em)
CURVE_STEPS = 6


def used_text():
    files = [*ROOT.glob("public/*.html"), *ROOT.glob("public/js/**/*.js")]
    text = "".join(f.read_text(encoding="utf-8") for f in files if f.name != "glyphs.js")
    return "".join(sorted({c for c in text if ord(c) > 0x7F and c.isprintable()}))


def solid_chars():
    """Characters modelled in 3D: every blessing phrase plus the SOLID list in public/js/text.js."""
    phrases = re.findall(r"phrase: '([^']+)'", (ROOT / "public/js/blessings.js").read_text(encoding="utf-8"))
    solid = re.search(r"SOLID = '([^']+)'", (ROOT / "public/js/text.js").read_text(encoding="utf-8")).group(1)
    return sorted(set("".join(phrases) + solid))


def make_subset(font, text, target):
    options = subset.Options(flavor="woff2", layout_features=["kern", "vert"], notdef_outline=True, drop_tables=["DSIG"])
    worker = subset.Subsetter(options)
    worker.populate(text=text)
    worker.subset(font)
    font.flavor = "woff2"
    font.save(target)
    print(f"{target.name}: {target.stat().st_size // 1024} KB")


def simplify(points, tolerance):
    """Douglas-Peucker on a closed ring."""
    def run(a, b):
        (x1, y1), (x2, y2) = points[a], points[b]
        dx, dy = x2 - x1, y2 - y1
        length = (dx * dx + dy * dy) ** 0.5 or 1
        best, at = 0, None
        for i in range(a + 1, b):
            px, py = points[i]
            d = abs(dy * (px - x1) - dx * (py - y1)) / length if (dx or dy) else ((px - x1) ** 2 + (py - y1) ** 2) ** 0.5
            if d > best:
                best, at = d, i
        return run(a, at)[:-1] + run(at, b) if best > tolerance else [points[a], points[b]]

    far = max(range(len(points)), key=lambda i: (points[i][0] - points[0][0]) ** 2 + (points[i][1] - points[0][1]) ** 2)
    points = points + [points[0]]
    return run(0, far)[:-1] + run(far, len(points) - 1)[:-1]


def area(ring):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) / 2


def inside(point, ring):
    x, y = point
    hit = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def rings(glyph_set, name):
    path = pathops.Path()
    glyph_set[name].draw(path.getPen(glyphSet=glyph_set))
    path.simplify(fix_winding=True, keep_starting_points=False)
    pen = RecordingPen()
    path.draw(pen)
    result, ring = [], []
    for op, args in pen.value:
        if op == "moveTo":
            ring = [args[0]]
        elif op == "lineTo":
            ring.append(args[0])
        elif op == "qCurveTo":
            offs, end = list(args[:-1]), args[-1]
            for i, c in enumerate(offs):
                to = end if i == len(offs) - 1 else ((c[0] + offs[i + 1][0]) / 2, (c[1] + offs[i + 1][1]) / 2)
                s = ring[-1]
                ring += [((1 - t) ** 2 * s[0] + 2 * t * (1 - t) * c[0] + t * t * to[0],
                          (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * c[1] + t * t * to[1])
                         for t in (k / CURVE_STEPS for k in range(1, CURVE_STEPS + 1))]
        elif op == "curveTo":
            c1, c2, to = args
            s = ring[-1]
            ring += [tuple((1 - t) ** 3 * s[k] + 3 * t * (1 - t) ** 2 * c1[k] + 3 * t * t * (1 - t) * c2[k] + t ** 3 * to[k] for k in (0, 1))
                     for t in (k / CURVE_STEPS for k in range(1, CURVE_STEPS + 1))]
        elif op in ("closePath", "endPath") and len(ring) > 2:
            if ring[0] == ring[-1]:
                ring = ring[:-1]
            result.append(ring)
    return result


def bake(font, chars):
    cmap, glyph_set = font.getBestCmap(), font.getGlyphSet()
    scale = 1000 / font["head"].unitsPerEm
    baked = {}
    for char in chars:
        clean = []
        for ring in rings(glyph_set, cmap[ord(char)]):
            ring = simplify([(x * scale, y * scale) for x, y in ring], TOLERANCE)
            if len(ring) > 2 and abs(area(ring)) > 60:  # drop ink specks
                clean.append(ring)
        # after simplify() rings never cross, so nesting depth tells outlines from holes
        depth = [sum(inside(r[0], other) for other in clean if other is not r) for r in clean]
        shapes = []
        for i, ring in enumerate(clean):
            if depth[i] % 2 == 0:
                holes = [clean[j] for j in range(len(clean)) if depth[j] == depth[i] + 1 and inside(clean[j][0], ring)]
                shapes.append([ring, *holes])
        baked[char] = [[[round(v) for p in ring for v in p] for ring in shape] for shape in shapes]
    return baked


def brush(text):
    make_subset(TTFont(SRC / "YujiBoku.ttf"), text, OUT / "YujiBoku.woff2")


def serif(text):
    ranged = SRC / "NotoSerifTC-400-900.ttf"  # slow to cut and the same every time, so it is kept
    if not ranged.exists():
        noto = instancer.instantiateVariableFont(TTFont(SRC / "NotoSerifTC.ttf"), {"wght": (400, 900)})
        variations = dict(noto["gvar"].variations)  # the instancer drops glyphs without deltas, the subsetter expects them
        noto["gvar"].variations = {name: variations.get(name, []) for name in noto.getGlyphOrder()}
        noto.save(ranged)
    make_subset(TTFont(ranged), text, OUT / "NotoSerifTC.woff2")


def solids():
    glyphs = bake(TTFont(SRC / "YujiBoku.ttf"), solid_chars())
    target = ROOT / "public/js/glyphs.js"
    body = ",\n".join(f"{json.dumps(c, ensure_ascii=False)}:{json.dumps(s, separators=(',', ':'))}" for c, s in glyphs.items())
    target.write_text(
        "// Generated by tools/build_fonts.py from Yuji Boku (SIL OFL). char -> shapes -> [outline, ...holes] -> x,y,x,y...\n"
        f"export const GLYPHS = {{\n{body}\n}};\n", encoding="utf-8", newline="\n")
    points = sum(len(r) // 2 for s in glyphs.values() for shape in s for r in shape)
    print(f"glyphs.js: {len(glyphs)} characters, {points} points, {target.stat().st_size // 1024} KB")


def main():
    text = ASCII + used_text()
    OUT.mkdir(parents=True, exist_ok=True)
    for name in ("YujiBoku", "NotoSerifTC"):
        missing = [c for c in text if ord(c) not in TTFont(SRC / f"{name}.ttf").getBestCmap()]
        if missing:
            print(f"{name} has no glyph for: {''.join(missing)}")
    with ProcessPoolExecutor(3) as pool:
        for job in [pool.submit(brush, text), pool.submit(serif, text), pool.submit(solids)]:
            job.result()


if __name__ == "__main__":
    main()
