"""按格子清单增删场景碰撞位图（scenes.json -> blockedMask）。

用法：python patch_scene_blocked.py <level> <patch.json> [--dry]
patch.json 形如 {"add": [[x, y], ...], "remove": [[x, y], ...]}
"""
import base64
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCENES = ROOT / "public" / "game-assets" / "kongming" / "scenes.json"


def load():
    data = json.load(open(SCENES, encoding="utf-8"))
    scenes = data["scenes"] if isinstance(data, dict) else data
    return data, scenes


def bits_to_cells(raw, m):
    w, h = m["w"], m["h"]
    cells = set()
    for idx in range(w * h):
        if raw[idx >> 3] & (1 << (idx & 7)):
            ix, iy = idx % w, idx // w
            cells.add((m["x"] + ix, m["y"] + h - 1 - iy))
    return cells


def cells_to_b64(cells, m):
    w, h = m["w"], m["h"]
    raw = bytearray((w * h + 7) // 8)
    for gx, gy in cells:
        ix = gx - m["x"]
        iy = m["y"] + h - 1 - gy
        if 0 <= ix < w and 0 <= iy < h:
            idx = iy * w + ix
            raw[idx >> 3] |= 1 << (idx & 7)
    return base64.b64encode(bytes(raw)).decode("ascii")


def draw(cells, m, mark=()):
    w, h = m["w"], m["h"]
    for gy in range(m["y"] + h - 1, m["y"] - 1, -1):
        row = ""
        for gx in range(m["x"], m["x"] + w):
            if (gx, gy) in mark:
                row += "*"
            else:
                row += "#" if (gx, gy) in cells else "."
        print("%3d %s" % (gy, row))
    print("     " + "".join("%d" % (g % 10) for g in range(m["x"], m["x"] + w)))


def main():
    level = int(sys.argv[1])
    patch = json.load(open(sys.argv[2], encoding="utf-8"))
    dry = "--dry" in sys.argv
    data, scenes = load()
    scene = [s for s in scenes if s.get("level") == level][0]
    m = scene["map"]
    cells = bits_to_cells(base64.b64decode(scene["blockedMask"]), m)
    adds = {tuple(p) for p in patch.get("add", [])}
    rems = {tuple(p) for p in patch.get("remove", [])}
    outside = [p for p in adds | rems if not (m["x"] <= p[0] < m["x"] + m["w"] and m["y"] <= p[1] < m["y"] + m["h"])]
    if outside:
        print("超出地图范围，忽略:", sorted(outside))
    adds = {p for p in adds if p not in outside}
    rems = {p for p in rems if p not in outside}
    changed_add = adds - cells
    changed_rem = rems & cells
    new = (cells | adds) - rems
    print("level %d (%s) 原 %d 格 -> %d 格；新增 %d，解除 %d" % (
        level, scene.get("name"), len(cells), len(new), len(changed_add), len(changed_rem)))
    draw(new, m, mark=changed_add | changed_rem)
    if dry:
        print("dry run，不写回")
        return
    scene["blockedMask"] = cells_to_b64(new, m)
    with open(SCENES, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print("已写回", SCENES)


if __name__ == "__main__":
    main()
