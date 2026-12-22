"""Generate the shared 25×18 coupon-room map and its collision bitmap.

The old coupon room borrowed the 16×15 weapon-shop map, which had only one
central counter and two narrow side aisles.  The coupon room is now a large
hall (25×18 cells, 800×576 px) with two clearly separated staffed counters at
the top.  Both clerks stand at the counter cells, so the counter front hides
their legs and they read as being inside the counter.

Usage:
    python make_coupon_room_map.py [--apply]

Without --apply it writes a preview to D:\\tmp\\level172-preview.png.
"""
from __future__ import annotations

import base64
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MAPS = os.path.join(ROOT, "public", "game-assets", "kongming", "maps")
SRC = os.path.join(MAPS, "level5.png")
OUT = os.path.join(MAPS, "level172.png")

MAP_X, MAP_Y = -11, -9
MAP_W, MAP_H = 25, 18
SCALE = 32
DOOR_COLS = (11, 12, 13)  # map x = 0, 1, 2 -> centre is x = 1
LEFT_COUNTER = (4, 9)     # col range, inclusive -> x = -7..-2
RIGHT_COUNTER = (15, 20)  # col range, inclusive -> x = 4..9
COUNTER_ROW = 3           # y = 5
LEFT_CLERK = (-5, 5)
RIGHT_CLERK = (7, 5)

# Rows/cols are 0-based from the top-left pixel of the map image.
STONE_TILE = (160, 0, 192, 32)
FLOOR_TILE = (64, 288, 96, 320)
WOOD_TILE = (32, 112, 64, 144)
WOOD_DARK_TILE = (32, 160, 64, 192)
COUNTER_TILE = (200, 200, 232, 216)


def tile(src: Image.Image, box: tuple[int, int, int, int], size=(SCALE, SCALE)) -> Image.Image:
    return src.crop(box).resize(size, Image.Resampling.NEAREST).convert("RGBA")


def blocked_mask() -> bytes:
    """Bit i = row-major from top-left (matching decode in blockedAt)."""
    w, h = MAP_W, MAP_H
    bits = [0] * (w * h)
    for r in range(h):
        for c in range(w):
            blocked = False
            if r in (0, 1, 2, h - 1):
                blocked = True
                if r == h - 1 and c in DOOR_COLS:
                    blocked = False
            if c in (0, w - 1):
                blocked = True
            if r == COUNTER_ROW and (
                LEFT_COUNTER[0] <= c <= LEFT_COUNTER[1]
                or RIGHT_COUNTER[0] <= c <= RIGHT_COUNTER[1]
            ):
                blocked = True
            bits[r * w + c] = 1 if blocked else 0
    raw = bytearray((len(bits) + 7) // 8)
    for i, b in enumerate(bits):
        if b:
            raw[i >> 3] |= 1 << (i & 7)
    return bytes(raw)


def build_map(src: Image.Image) -> Image.Image:
    W, H = MAP_W * SCALE, MAP_H * SCALE
    stone = tile(src, STONE_TILE)
    floor = tile(src, FLOOR_TILE)
    wood = tile(src, WOOD_TILE)
    wood_dark = tile(src, WOOD_DARK_TILE)
    counter_src = tile(src, COUNTER_TILE, (SCALE, SCALE))

    img = Image.new("RGBA", (W, H), (16, 18, 22, 255))

    # Stone shell + purple carpeted floor.
    for r in range(MAP_H):
        for c in range(MAP_W):
            if r in (0, 1) or r == MAP_H - 1 or c in (0, MAP_W - 1):
                img.paste(stone, (c * SCALE, r * SCALE))
    for r in range(2, MAP_H - 1):
        for c in range(1, MAP_W - 1):
            if r == 2:
                tile_img = wood
            elif r == COUNTER_ROW:
                tile_img = floor
            else:
                tile_img = floor
            img.paste(tile_img, (c * SCALE, r * SCALE))

    # Dark wood skirt under the top wall, deliberately without drop shadows.
    for c in range(1, MAP_W - 1):
        img.paste(wood_dark, (c * SCALE, 2 * SCALE + 20))
        img.paste(wood, (c * SCALE, 2 * SCALE + 26))

    # Two wooden signboards on the back wall with the room's title.
    draw = ImageDraw.Draw(img)
    board_y = 2 * SCALE + 1
    for bx, bw in ((6, 4), (15, 4)):
        x0, x1 = bx * SCALE, (bx + bw) * SCALE
        draw.rectangle((x0, board_y, x1 - 1, board_y + 26), fill=(28, 18, 10, 255), outline=(16, 10, 6, 255), width=2)
        draw.rectangle((x0 + 3, board_y + 3, x1 - 4, board_y + 23), fill=(194, 136, 56, 255), outline=(238, 196, 104, 255), width=1)
    font_path = r"C:\Windows\Fonts\simsun.ttc"
    font = ImageFont.truetype(font_path, 22) if os.path.exists(font_path) else ImageFont.load_default()
    for bx, label in ((6, "券"), (15, "房")):
        cx = bx * SCALE + 2 * SCALE
        cy = board_y + 13
        bbox = draw.textbbox((0, 0), label, font=font)
        draw.text((cx - (bbox[2] - bbox[0]) / 2, cy - (bbox[3] - bbox[1]) / 2 - 1), label, font=font, fill=(74, 32, 8, 255))

    # Bottom doorway: a clean gap in the stone wall with a carpet runner.
    for c in DOOR_COLS:
        img.paste(floor, (c * SCALE, (MAP_H - 1) * SCALE))
        draw.rectangle((c * SCALE, (MAP_H - 1) * SCALE, (c + 1) * SCALE - 1, (MAP_H - 1) * SCALE + 9), fill=(44, 32, 52, 255))
    draw.rectangle((DOOR_COLS[0] * SCALE - 2, (MAP_H - 1) * SCALE, DOOR_COLS[0] * SCALE - 1, H - 1), fill=(226, 226, 226, 255))
    draw.rectangle(((DOOR_COLS[-1] + 1) * SCALE, (MAP_H - 1) * SCALE, (DOOR_COLS[-1] + 1) * SCALE + 1, H - 1), fill=(226, 226, 226, 255))

    # Counters live on the Foreground layer so the front panel covers the
    # clerks' legs and they visually stand inside the counter.
    fg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fdraw = ImageDraw.Draw(fg)
    for lo, hi in (LEFT_COUNTER, RIGHT_COUNTER):
        x0, x1 = lo * SCALE, (hi + 1) * SCALE
        y0 = COUNTER_ROW * SCALE
        for c in range(lo, hi + 1):
            fg.paste(counter_src, (c * SCALE, y0))
        fdraw.rectangle((x0, y0 + 20, x1 - 1, y0 + SCALE - 1), fill=(146, 82, 24, 255))
        fdraw.rectangle((x0, y0 + 20, x1 - 1, y0 + 23), fill=(242, 186, 78, 255))
        fdraw.line((x0, y0 + 20, x1 - 1, y0 + 20), fill=(92, 44, 12, 255), width=1)
        fdraw.line((x0, y0 + SCALE - 1, x1 - 1, y0 + SCALE - 1), fill=(74, 38, 12, 255), width=1)
        for c in range(lo, hi + 1):
            px = c * SCALE + 15
            fdraw.line((px, y0 + 22, px, y0 + SCALE - 2), fill=(110, 56, 16, 255), width=1)

    # No casts shadows anywhere; the foreground layer contains only counters.
    return img, fg


def main() -> None:
    apply = "--apply" in sys.argv
    if not os.path.exists(SRC):
        raise SystemExit(f"missing source map: {SRC}")
    src = Image.open(SRC).convert("RGBA")
    out, fg = build_map(src)
    target = OUT if apply else r"D:\tmp\level172-preview.png"
    fg_target = os.path.join(MAPS, "level172-fg.png") if apply else r"D:\tmp\level172-fg-preview.png"
    os.makedirs(os.path.dirname(target), exist_ok=True)
    out.save(target, optimize=True)
    fg.save(fg_target, optimize=True)
    mask = base64.b64encode(blocked_mask()).decode()
    print("wrote", target, out.size, "and", fg_target)
    print("blockedMask", mask)
    # Keep the scene constants in sync when applying.
    if apply:
        print("left clerk", LEFT_CLERK, "right clerk", RIGHT_CLERK, "door", (1, -8.99))


if __name__ == "__main__":
    main()