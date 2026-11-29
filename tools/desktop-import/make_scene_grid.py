"""给场景底图叠一层格子坐标，方便对照原版指认有问题的格。

用法:
    python make_scene_grid.py 12 D:\\grid-palace.png
    python make_scene_grid.py 11 D:\\grid-xuzhou.png

坐标口径与网页端一致：gx 为列（map.x 起），gy 为行（自地图上沿递减，
同 kongming-game.tsx 的 sy()）。图上红框 = 传送门，绿框 = 事件 NPC（带 id 与姓名），
蓝框 = 进场景落点 / 起点。
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SCENES = ROOT / "public" / "game-assets" / "kongming" / "scenes.json"

CELL = 32          # 底图每格像素
ZOOM = 2           # 输出放大倍数
FONT_PATH = r"C:\Windows\Fonts\msyh.ttc"

GRID = (255, 255, 255, 90)
LABEL = (18, 18, 18, 255)
EVENT = (60, 220, 120, 255)
DOOR = (255, 90, 90, 255)
START = (90, 190, 255, 255)


def font(size):
    try:
        return ImageFont.truetype(FONT_PATH, size)
    except Exception:
        return ImageFont.load_default()


def map_path(src):
    # scenes.json 里存的是 /kongming/maps/xxx.png，实际文件在 public/game-assets/kongming/maps
    return ROOT / "public" / "game-assets" / "kongming" / "maps" / Path(src).name


def build(level, out_path):
    scenes = json.load(open(SCENES, encoding="utf-8"))
    if isinstance(scenes, dict):
        scenes = scenes["scenes"]
    scene = [s for s in scenes if s.get("level") == level][0]
    meta = scene["map"]
    base = Image.open(map_path(meta["src"])).convert("RGBA")
    base = base.resize((base.width * ZOOM, base.height * ZOOM), Image.NEAREST)

    grid = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(grid)
    f_coord = font(14)
    f_tag = font(15)
    px = CELL * ZOOM
    w, h = meta["w"], meta["h"]
    x0, y0 = meta["x"], meta["y"]

    for ix in range(w + 1):
        draw.line([(ix * px, 0), (ix * px, h * px)], fill=GRID, width=1)
    for iy in range(h + 1):
        draw.line([(0, iy * px), (w * px, iy * px)], fill=GRID, width=1)

    for iy in range(h):
        for ix in range(w):
            gx = x0 + ix
            gy = y0 + h - 1 - iy
            draw.text((ix * px + 3, iy * px + 2), f"{gx},{gy}", font=f_coord,
                      fill=LABEL, stroke_width=2, stroke_fill=(255, 255, 255, 235))

    def cell_box(gx, gy, pad=1):
        ix = gx - x0
        iy = y0 + h - 1 - gy
        return [ix * px + pad, iy * px + pad, (ix + 1) * px - pad, (iy + 1) * px - pad]

    for t in scene.get("transitions", []):
        box = cell_box(round(t["pos"][0]), round(t["pos"][1]))
        draw.rectangle(box, outline=DOOR, width=3)
        draw.text((box[0] + 3, box[3] - 18), f"门→{t['scene']}", font=f_tag, fill=DOOR,
                  stroke_width=2, stroke_fill=(255, 255, 255, 235))

    for d in scene.get("destinations", []) + ([{"pos": scene["start"]}] if scene.get("start") else []):
        box = cell_box(round(d["pos"][0]), round(d["pos"][1]))
        draw.rectangle(box, outline=START, width=3)

    for e in scene.get("events", []):
        box = cell_box(round(e["pos"][0]), round(e["pos"][1]), pad=4)
        draw.rectangle(box, outline=EVENT, width=2)
        who = e["names"][0]["name"] if e.get("names") else ""
        label = f"{e['id']} {who}".strip()
        draw.text((box[0] + 2, box[1] + 2), label, font=f_tag, fill=EVENT,
                  stroke_width=2, stroke_fill=(0, 0, 0, 220))

    out = Image.alpha_composite(base, grid).convert("RGB")
    out.save(out_path, optimize=True)
    print(f"level {level} ({scene.get('name')}) -> {out_path} {out.size}")


if __name__ == "__main__":
    level = int(sys.argv[1])
    out = sys.argv[2] if len(sys.argv) > 2 else rf"D:\grid-level{level}.png"
    build(level, out)
