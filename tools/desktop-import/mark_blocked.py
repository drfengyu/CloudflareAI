"""在坐标网格图（make_scene_grid.py 产物）上叠加阻止格标记。

用法: python mark_blocked.py <level> <grid.png> <out.png>
网格图每格 ZOOM*32 像素，格 (gx, gy) 左上角 = (gx - map.x, map.y + map.h - 1 - gy) 的格位。
"""
import base64
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SCENES = ROOT / "public" / "game-assets" / "kongming" / "scenes.json"
ZOOM = 2


def main():
    level = int(sys.argv[1])
    src = sys.argv[2]
    out = sys.argv[3]
    data = json.load(open(SCENES, encoding="utf-8"))
    scenes = data["scenes"] if isinstance(data, dict) else data
    scene = [s for s in scenes if s.get("level") == level][0]
    m = scene["map"]
    raw = base64.b64decode(scene["blockedMask"])
    w, h = m["w"], m["h"]
    blocked = set()
    for idx in range(w * h):
        if raw[idx >> 3] & (1 << (idx & 7)):
            blocked.add((m["x"] + idx % w, m["y"] + h - 1 - idx // w))

    img = Image.open(src).convert("RGBA")
    dr = ImageDraw.Draw(img)
    cell = 32 * ZOOM
    for (gx, gy) in blocked:
        col = gx - m["x"]
        row = m["y"] + h - 1 - gy
        if not (0 <= col < w and 0 <= row < h):
            continue
        x0, y0 = col * cell, row * cell
        dr.rectangle([x0, y0, x0 + cell - 1, y0 + cell - 1], outline=(255, 60, 60, 255), width=2)
    img.save(out)
    print("写图", out, "阻挡格", len(blocked))


if __name__ == "__main__":
    main()
