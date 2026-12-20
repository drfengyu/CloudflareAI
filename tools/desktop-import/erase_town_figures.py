"""Erase baked standing figures from painted town / village maps (v2).

Desktop town maps are one painted SpriteRenderer (`Map`): the artist stamped
standing villager sprites into the backdrop.  The web port draws the live NPC
as a palette-tinted walk strip, so the painted (untinted) copy stays visible.

Erasing works from a hand-reviewed list of figure boxes
(`baked_figures.json`, level -> [[x0,y0,x1,y1], ...]).  Inside a box only the
figure pixels are replaced: the ground texture is periodic, so every pixel is
compared with its same-phase neighbours; pixels that disagree with all of them
are figure pixels, and they are copied from a same-phase donor patch of plain
terrain.  Roofs, trees, signs and anything outside the figure pixels are not
touched.

Usage:
    python erase_town_figures.py [--apply] [--levels=19,22,...] [--tag=af]
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MAPS = os.path.join(ROOT, "public", "game-assets", "kongming", "maps")
BACKUP = r"D:\tmp\map-backup"
SCENES = os.path.join(ROOT, "public", "game-assets", "kongming", "scenes.json")
BOXFILE = os.path.join(ROOT, "tools", "desktop-import", "baked_figures.json")
SHEET_DIR = os.environ.get("KM_SHEET_DIR", r"C:\Users\Drfen\AppData\Local\Temp\km-shots\baked-sheets")
T = 110  # L1 distance (0..765) above which a pixel disagrees with a same-phase neighbour


def axis_period(arr):
    H, W, _ = arr.shape
    out = []
    for axis in (0, 1):
        best = None
        for s in range(12, 65):
            if axis == 1:
                if s >= W - 90: break
                d = np.abs(arr[40:H - 40, 40:W - 40 - s] - arr[40:H - 40, 40 + s:W - 40]).sum(-1)
            else:
                if s >= H - 90: break
                d = np.abs(arr[40:H - 40 - s, 40:W - 40] - arr[40 + s:H - 40, 40:W - 40]).sum(-1)
            med = float(np.median(d))
            if best is None or med < best[0]:
                best = (med, s)
            if med < 18:
                break
        out.append(best[1])
    return out[0], out[1]


def nonperiodic(arr, px, py, T=T):
    """Pixels differing from every same-phase neighbour by more than T."""
    H, W, _ = arr.shape
    best = np.full((H, W), 999, dtype=np.int32)
    for dx, dy in ((px, 0), (-px, 0), (0, py), (0, -py), (px, -py), (-px, py), (px, py), (-px, -py)):
        d = np.full((H, W), 999, dtype=np.int32)
        ys = slice(max(0, -dy), min(H, H - dy)); xs = slice(max(0, -dx), min(W, W - dx))
        yd = slice(max(0, dy), min(H, H + dy)); xd = slice(max(0, dx), min(W, W + dx))
        d[ys, xs] = np.abs(arr[ys, xs] - arr[yd, xd]).sum(-1)
        best = np.minimum(best, d)
    return best > T, best


def dilate(m, r=1):
    out = m.copy()
    for _ in range(r):
        p = out.copy()
        p[1:, :] |= out[:-1, :]; p[:-1, :] |= out[1:, :]
        p[:, 1:] |= out[:, :-1]; p[:, :-1] |= out[:, 1:]
        out = p
    return out


def fill_periodic(orig, fig, px, py, score=None):
    """Fill figure pixels from their own same-phase ground siblings.

    The ground texture repeats with period (px, py); a figure is smaller than
    the period, so a figure pixel has same-phase neighbours in the SAME map
    lying on plain ground.  Taking the per-channel median of the non-figure
    same-phase neighbours reproduces the exact background colour (median also
    filters out stray speckles).  A pixel with no such sibling falls back to
    searching two and three periods away.
    """
    H, W, _ = orig.shape
    out = orig.copy()
    o = orig.astype(np.int32)
    ys, xs = np.nonzero(fig)
    todo = list(zip(ys.tolist(), xs.tolist()))
    unfilled = []
    for y, x in todo:
        vals = []
        for dx, dy in ((px, 0), (-px, 0), (0, py), (0, -py), (px, py), (px, -py), (-px, py), (-px, -py)):
            ax, ay = x + dx, y + dy
            if 0 <= ax < W and 0 <= ay < H and not fig[ay, ax] and (score is None or score[ay, ax] <= 45):
                vals.append(o[ay, ax])
        if not vals:
            unfilled.append((y, x)); continue
        v = np.array(vals)
        out[y, x] = np.median(v, axis=0).astype(np.uint8)
    for y, x in unfilled:
        vals = []
        for k in (2, 3, -2, -3):
            for dx, dy in ((k * px, 0), (0, k * py), (k * px, k * py), (k * px, -k * py)):
                ax, ay = x + dx, y + dy
                if 0 <= ax < W and 0 <= ay < H and not fig[ay, ax] and (score is None or score[ay, ax] <= 45):
                    vals.append(o[ay, ax])
        if vals:
            out[y, x] = np.median(np.array(vals), axis=0).astype(np.uint8)
    return out


def figure_mask(orig, boxes, px, py):
    """Build a pixel mask of figure pixels inside the reviewed boxes.

    Core pixels disagree strongly (>150) with every same-phase neighbour (the
    dark outline, indigo/rose clothes, faces...).  Each sizeable core cluster
    defines a tight bounding box (+2 px); inside that box every pixel that
    still disagrees with its same-phase siblings (>45) counts as figure pixel.
    Anything outside the tight boxes is never touched.
    """
    H, W, _ = orig.shape
    o = orig.astype(np.int32)
    _, score = nonperiodic(o, px, py, T=150)
    core = score > 150
    fig = np.zeros((H, W), dtype=bool)
    for (x0, y0, x1, y1) in boxes:
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
        sub = core[y0:y1, x0:x1]
        ys, xs = np.nonzero(sub)
        if len(ys) < 40:
            continue
        tx0 = max(0, x0 + int(xs.min()) - 3); tx1 = min(W, x0 + int(xs.max()) + 4)
        ty0 = max(0, y0 + int(ys.min()) - 3); ty1 = min(H, y0 + int(ys.max()) + 4)
        fig[ty0:ty1, tx0:tx1] |= score[ty0:ty1, tx0:tx1] > 30
    return fig, score


def bake_erase(orig, boxes, px, py, verbose=True):
    H, W, _ = orig.shape
    fig, score = figure_mask(orig, boxes, px, py)
    out = fill_periodic(orig, fig, px, py, score)
    report = []
    if verbose:
        for bi, box in enumerate(boxes):
            x0, y0, x1, y1 = box
            n = int(fig[max(0, y0):min(H, y1), max(0, x0):min(W, x1)].sum())
            report.append((bi, box, n))
            print('   box', box, 'maskpx', n)
    return out, report, fig


def make_sheet(tag, lv, name, before, after, boxes):
    os.makedirs(SHEET_DIR, exist_ok=True)
    cols = 4; cw, ch = 150, 170
    rows = max(1, (len(boxes) + cols - 1) // cols)
    sh = Image.new('RGB', (cols * cw, rows * ch), (24, 24, 24)); dr = ImageDraw.Draw(sh)
    bi = Image.fromarray(before); ai = Image.fromarray(after)
    for i, box in enumerate(boxes):
        x0, y0, x1, y1 = box
        cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
        bx = (max(0, cx - 36), max(0, cy - 38), min(ai.width, cx + 36), min(ai.height, cy + 38))
        ox = (i % cols) * cw; oy = (i // cols) * ch
        bb = bi.crop(bx).resize((70, 152), Image.NEAREST); aa = ai.crop(bx).resize((70, 152), Image.NEAREST)
        sh.paste(bb, (ox + 3, oy + 16)); sh.paste(aa, (ox + 75, oy + 16))
        dr.text((ox + 2, oy + 2), f"#{i} ({x0},{y0})-({x1},{y1})", fill=(255, 255, 90))
        dr.rectangle((ox + 2, oy + 15, ox + 73, oy + 169), outline=(255, 80, 80))
        dr.rectangle((ox + 74, oy + 15, ox + 146, oy + 169), outline=(80, 255, 120))
    p = os.path.join(SHEET_DIR, f"{tag}{lv}_{name}.png"); sh.save(p); return p


def main():
    args = sys.argv[1:]
    apply = "--apply" in args
    levels_arg = next((a.split("=", 1)[1] for a in args if a.startswith("--levels=")), None)
    tag = next((a.split("=", 1)[1] for a in args if a.startswith("--tag=")), "af" if apply else "pl")
    boxes_by_level = {int(k): v for k, v in json.load(open(BOXFILE, encoding="utf-8")).items() if v}
    scenes = {s["level"]: s for s in json.load(open(SCENES, encoding="utf-8"))}
    levels = [int(x) for x in levels_arg.split(",")] if levels_arg else sorted(boxes_by_level)
    for lv in levels:
        boxes = boxes_by_level.get(lv) or []
        if not boxes:
            print("==", lv, "no boxes"); continue
        meta = scenes.get(lv)
        if not meta or not meta.get("map"):
            continue
        fn = os.path.basename(meta["map"]["src"])
        cur = os.path.join(MAPS, fn)
        src = os.path.join(BACKUP, fn) if os.path.exists(os.path.join(BACKUP, fn)) else cur
        im = Image.open(src).convert("RGB")
        arr = np.asarray(im)
        px, py = axis_period(arr.astype(np.int32))
        out, rep, _fig = bake_erase(arr, boxes, px, py)
        print("==", lv, meta["name"], "period", px, py, "boxes", len(boxes), "apply" if apply else "plan")
        changed = int((out != arr).any(-1).sum())
        print("   changed px", changed)
        if apply:
            Image.fromarray(out).save(cur, optimize=True)
            print("   sheet:", make_sheet(tag, lv, meta["name"], arr, out, boxes))


if __name__ == "__main__":
    main()