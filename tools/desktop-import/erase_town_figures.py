"""Erase baked idle villager figures from painted town / village maps.

Most town maps in the desktop port ship the whole painted backdrop as one
layer-0 sprite, and the painter baked a standing villager into the art at many
NPC stand points.  In the web port the live NPC is drawn with a palette-tinted
walk strip on top, so the baked (untinted) copy stays behind and shows up as a
"colourless static sprite" whenever the live NPC walks away.

Detection: locate a figure-coloured cluster near the NPC's base cell, then pick
the clone rectangle + same-phase copy offset that makes the patch border line
up best with its surroundings.  The ground art repeats every 32 px (48 px on
the 24 px-scale maps), so copying a same-phase patch keeps the terrain intact.

Usage:
    python erase_town_figures.py [--apply] [--levels=19,20,...] [--sheet]
"""
import json
import os
import sys

from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MAPS = os.path.join(ROOT, "public", "game-assets", "kongming", "maps")
SCENES = os.path.join(ROOT, "public", "game-assets", "kongming", "scenes.json")
MOTION = os.path.join(ROOT, "lib", "kongming", "npc-motion.json")
SHEET_DIR = os.environ.get("KM_SHEET_DIR", r"C:\Users\Drfen\AppData\Local\Temp\km-shots\baked-sheets")

# 自动优化不理想的手工修正：level -> { "事件键": ((x0,y0,x1,y1), (dx,dy)) }；
# 偏移写 None 表示仍由自动挑选。
OVERRIDES = {
    19: {
        "51003@10,-6": ((834, 640, 884, 694), None),
        "51002@-4,-5": ((384, 614, 432, 680), None),
    },
}


def is_fig(r, g, b):
    if r >= 195 and g >= 148 and b >= 108 and r >= g - 8 and 18 <= r - b <= 145: return True   # skin
    if g >= 185 and b >= 70 and g - r > 30 and b < g - 20: return True                         # green clothes
    if r >= 200 and r - g > 30 and 95 <= g <= 210 and 95 <= b <= 220: return True              # pink clothes
    if b >= 140 and b - r > 50 and b - g > 60 and g < 145: return True                         # blue clothes
    return False


def figcenter(px, W, H, cx, cy):
    pts = [(x, y) for y in range(max(0, cy - 30), min(H, cy + 30))
           for x in range(max(0, cx - 30), min(W, cx + 30)) if is_fig(*px[x, y])]
    if len(pts) < 12: return None, len(pts)
    xs = sorted(q[0] for q in pts); ys = sorted(q[1] for q in pts)
    k = len(xs) // 20
    return ((xs[k] + xs[-1 - k]) // 2, (ys[k] + ys[-1 - k]) // 2), len(pts)


def figcount(px, box):
    x0, y0, x1, y1 = box
    return sum(1 for y in range(y0, y1) for x in range(x0, x1) if is_fig(*px[x, y]))


class FigMap:
    """2D prefix sum of figure-coloured pixels so rectangle counts are O(1)."""
    def __init__(self, px, W, H):
        self.W = W; self.H = H
        acc = [[0] * (W + 1) for _ in range(H + 1)]
        for y in range(H):
            row = acc[y + 1]; prev = acc[y]
            s = 0
            for x in range(W):
                if is_fig(*px[x, y]): s += 1
                row[x + 1] = prev[x + 1] + s
        self.acc = acc

    def count(self, box):
        x0, y0, x1, y1 = box
        x0 = max(0, min(self.W, x0)); x1 = max(0, min(self.W, x1))
        y0 = max(0, min(self.H, y0)); y1 = max(0, min(self.H, y1))
        if x1 <= x0 or y1 <= y0: return 0
        a = self.acc
        return a[y1][x1] - a[y0][x1] - a[y1][x0] + a[y0][x0]


def ring_points(box, W, H, band=2):
    x0, y0, x1, y1 = box
    pts = []
    for y in range(y0 - band, y1 + band, 2):
        for x in range(x0 - band, x1 + band):
            if x0 <= x < x1 and y0 <= y < y1: continue
            if 0 <= x < W and 0 <= y < H: pts.append((x, y))
    for x in range(x0 - band, x1 + band, 2):
        for y in range(y0 - band, y1 + band):
            if x0 <= x < x1 and y0 <= y < y1: continue
            if 0 <= x < W and 0 <= y < H: pts.append((x, y))
    return pts


def box_mismatch(px, W, H, box, dx, dy, band=2):
    x0, y0, x1, y1 = box
    if x0 + dx < 0 or y0 + dy < 0 or x1 + dx > W or y1 + dy > H: return None
    pts = ring_points(box, W, H, band)
    bad = 0
    n = 0
    for x, y in pts:
        if not (0 <= x + dx < W and 0 <= y + dy < H): continue
        n += 1
        a = px[x, y]; b = px[x + dx, y + dy]
        if abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2]) > 40: bad += 1
    return bad / max(1, n)


def offsets_for(sc, whole_only=False):
    p = 32 if sc >= 30 else 48
    offs = [(p, 0), (-p, 0), (0, p), (0, -p), (2 * p, 0), (-2 * p, 0), (0, 2 * p), (0, -2 * p),
            (p, p), (p, -p), (-p, p), (-p, -p)]
    if not whole_only:
        offs += [(p // 2, 0), (-p // 2, 0), (0, p // 2), (0, -p // 2)]
    return offs


def optimize(px, W, H, fm, fcx, fcy, sc, nfig0):
    best = None
    for w, h in ((30, 38), (34, 42), (38, 44)):
        for ox in range(-8, 9, 4):
            for oy in range(-8, 9, 4):
                x0 = fcx + ox - w // 2; y0 = fcy + oy - h // 2
                box = (max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + h))
                if fm.count(box) < max(15, nfig0 * 0.55): continue
                for dx, dy in offsets_for(sc):
                    m = box_mismatch(px, W, H, box, dx, dy)
                    if m is None: continue
                    fc = fm.count((box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy))
                    score = m + fc * 0.004
                    if best is None or score < best[0]:
                        best = (score, m, fc, box, dx, dy)
    return best


def refine(px, W, H, fm, box, sc):
    """Expand the box a little and re-pick a whole-period offset for the bigger patch."""
    x0, y0, x1, y1 = box
    box2 = (max(0, x0 - 6), max(0, y0 - 6), min(W, x1 + 6), min(H, y1 + 14))
    best = None
    for dx, dy in offsets_for(sc, whole_only=True):
        m = box_mismatch(px, W, H, box2, dx, dy)
        if m is None: continue
        fc = fm.count((box2[0] + dx, box2[1] + dy, box2[2] + dx, box2[3] + dy))
        score = m + fc * 0.004
        if best is None or score < best[0]:
            best = (score, m, fc, box2, dx, dy)
    return best


def plan_level(level, meta, inst):
    p = os.path.join(MAPS, os.path.basename(meta["map"]["src"]))
    im = Image.open(p).convert("RGB")
    W, H = im.size
    px = im.load()
    fm = FigMap(px, W, H)
    m = meta["map"]; sc = m.get("scale", 32)
    jobs = []
    over = OVERRIDES.get(int(level), {})
    for k, base in inst:
        gx, gy = base
        cx = int((gx - m["x"] + 0.5) * sc)
        cy = int((m["y"] + m["h"] - gy - 0.5) * sc)
        if k in over:
            box, off = over[k]
            box = (max(0, box[0]), max(0, box[1]), min(W, box[2]), min(H, box[3]))
            if off is None:
                cands = offsets_for(sc, whole_only=True)
            else:
                cands = [off]
            best = None
            for dx, dy in cands:
                mm = box_mismatch(px, W, H, box, dx, dy)
                if mm is None: continue
                fc = fm.count((box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy))
                score = mm + fc * 0.004
                if best is None or score < best[0]:
                    best = (score, mm, fc, box, dx, dy)
            if best:
                jobs.append((k, cx, cy, 0, best[4], best[5], best[1], best[2], box))
            continue
        fc, n = figcenter(px, W, H, cx, cy)
        if not fc: continue
        best = optimize(px, W, H, fm, fc[0], fc[1], sc, n)
        if not best: continue
        ref = refine(px, W, H, fm, best[3], sc) or best
        jobs.append((k, cx, cy, n, ref[4], ref[5], ref[1], ref[2], ref[3]))
    return p, im, jobs


def apply_jobs(p, im, jobs):
    for k, cx, cy, n, dx, dy, bad, fc, box in jobs:
        x0, y0, x1, y1 = box
        patch = im.crop((x0 + dx, y0 + dy, x1 + dx, y1 + dy))
        im.paste(patch, (x0, y0))
    im.save(p, optimize=True)


def residual_report(im, jobs):
    """擦除后在原框外圈找残留的“人物色”像素，返回需要人工复核的站点。"""
    px = im.load(); W, H = im.size
    out = []
    boxes = [j[8] for j in jobs]
    for j in jobs:
        k, cx, cy, n, dx, dy, bad, fc, box = j
        x0, y0, x1, y1 = max(0, box[0] - 14), max(0, box[1] - 14), min(W, box[2] + 14), min(H, box[3] + 14)
        left = 0
        for y in range(y0, y1):
            for x in range(x0, x1):
                if any(b[0] - 2 <= x < b[2] + 2 and b[1] - 2 <= y < b[3] + 2 for b in boxes): continue
                if is_fig(*px[x, y]): left += 1
        if left >= 30: out.append((k, left))
    return out


def make_sheet(tag, name, im, jobs):
    os.makedirs(SHEET_DIR, exist_ok=True)
    cols = 4
    rows = max(1, (len(jobs) + cols - 1) // cols)
    sh = Image.new("RGB", (cols * 144, rows * 180), (20, 20, 20))
    dr = ImageDraw.Draw(sh)
    for i, (k, cx, cy, n, dx, dy, bad, fc, box) in enumerate(jobs):
        ox = i % cols * 144; oy = i // cols * 180
        crop = im.crop((cx - 36, cy - 40, cx + 36, cy + 40)).resize((144, 160), Image.NEAREST)
        sh.paste(crop, (ox, oy + 20))
        dr.rectangle((ox, oy, ox + 143, oy + 19), fill=(0, 0, 0))
        dr.text((ox + 2, oy + 1), f"{k} ({dx},{dy}) b{bad:.2f}", fill=(255, 255, 80))
        x0, y0, x1, y1 = box
        dr.rectangle((ox + (x0 - (cx - 36)) * 2, oy + 20 + (y0 - (cy - 40)) * 2,
                      ox + (x1 - (cx - 36)) * 2 - 1, oy + 20 + (y1 - (cy - 40)) * 2 - 1), outline=(255, 60, 60))
    out = os.path.join(SHEET_DIR, f"{tag}{name}.png")
    sh.save(out)
    return out


def main():
    args = sys.argv[1:]
    apply = "--apply" in args
    levels_arg = next((a.split("=", 1)[1] for a in args if a.startswith("--levels=")), None)
    scenes = {s["level"]: s for s in json.load(open(SCENES, encoding="utf-8"))}
    motion = json.load(open(MOTION, encoding="utf-8"))
    levels = [int(x) for x in levels_arg.split(",")] if levels_arg else sorted(int(k) for k in motion)
    for lv in levels:
        meta = scenes.get(lv)
        if not meta or not meta.get("map"): continue
        rows = motion.get(str(lv), {})
        inst = [(k, v["base"]) for k, v in rows.items() if "@" in k and v.get("base")]
        if not inst: continue
        p, im, jobs = plan_level(lv, meta, inst)
        if not jobs: continue
        print("==", lv, meta["name"], len(jobs), "apply" if apply else "plan")
        for j in jobs:
            print("   ", j[0], "n=%d" % j[3], "box=%s sz=%dx%d" % (j[8], j[8][2] - j[8][0], j[8][3] - j[8][1]),
                  "off=(%d,%d) bad=%.2f fc=%d" % (j[4], j[5], j[6], j[7]))
        if apply:
            apply_jobs(p, im, jobs)
            res = residual_report(im, jobs)
            if res:
                print("   !! residual:", res)
        print("   sheet:", make_sheet("af" if apply else "pl", f"{lv}_{meta['name']}", im, jobs))


if __name__ == "__main__":
    main()