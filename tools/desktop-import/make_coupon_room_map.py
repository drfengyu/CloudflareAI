"""Build the compact 16x15 coupon room (level172) from the original weapon shop.

The coupon room now matches the other original shop interiors (512x480, 16x15):
upper half = wooden wall + white-brick ledge with a front counter, lower half =
five rows of purple floor and a bottom doorway.  We start from level5.png and
only:
  * widen the central 4-tile counter to 6 tiles (left/right ends shifted out),
  * widen the row-7 opening to match the counter,
  * clean the baked "武" corner sign and stamp a matching "券" sign in fg.

Run without --apply to write previews to D:\\tmp\\level172-preview.png and
level172-fg-preview.png; with --apply overwrite the map assets.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MAPS = os.path.join(ROOT, "public", "game-assets", "kongming", "maps")
SRC = os.path.join(MAPS, "level5.png")
SRC_FG = os.path.join(MAPS, "level5-fg.png")
OUT = os.path.join(MAPS, "level172.png")
OUT_FG = os.path.join(MAPS, "level172-fg.png")
COLS, ROWS, TILE = 16, 15, 32


def make_sign_tile():
    """Original shop sign frame (from level5-fg) with the 武 glyph replaced by 券."""
    tile = Image.open(SRC_FG).convert("RGB").crop((0, 0, TILE, TILE))
    draw = ImageDraw.Draw(tile)
    # Clear the baked 武 glyph, keeping the original frame / shading intact.
    draw.rectangle([3, 3, 25, 28], fill=(255, 255, 255))
    # SimSun's 12px bitmap glyph upscaled 2x matches the original 2px-stroke look.
    font = ImageFont.truetype(r"C:\Windows\Fonts\simsun.ttc", 12)
    mask = Image.new("1", (16, 16), 0)
    md = ImageDraw.Draw(mask)
    bbox = md.textbbox((0, 0), "券", font=font)
    gw, gh = bbox[2] - bbox[0], bbox[3] - bbox[1]
    md.text(((16 - gw) // 2 - bbox[0], (16 - gh) // 2 - bbox[1]), "券", font=font, fill=1)
    glyph = mask.convert("L").resize((32, 32), Image.Resampling.NEAREST)
    # Glyph bitmap is 2x; paste only dark pixels into the white interior.
    gx = 4
    gy = 2
    for y in range(32):
        for x in range(32):
            if glyph.getpixel((x, y)) > 127 and 3 <= gx + x <= 26 and 3 <= gy + y <= 28:
                tile.putpixel((gx + x, gy + y), (0, 0, 0))
    # Keep the interior pure white where the glyph didn't land.
    return tile


def build_base():
    src = Image.open(SRC).convert("RGB")
    out = src.copy()
    # 1) Clean the baked top-left "武" sign; the "券" sign goes into the fg layer.
    out.paste(src.crop((32, 0, 64, 32)), (0, 0))

    # 2) Counter at row 6 (y 192..224): old cols 6..9 = [left, mid, mid, right].
    #    New cols 5..10 = [left, mid, mid, mid, mid, right].
    left_end = src.crop((6 * TILE, 6 * TILE, 7 * TILE, 7 * TILE))
    middle = src.crop((7 * TILE, 6 * TILE, 8 * TILE, 7 * TILE))
    right_end = src.crop((9 * TILE, 6 * TILE, 10 * TILE, 7 * TILE))
    out.paste(left_end, (5 * TILE, 6 * TILE))
    for c in range(6, 10):
        out.paste(middle, (c * TILE, 6 * TILE))
    out.paste(right_end, (10 * TILE, 6 * TILE))

    # 3) Row 7 opening: widen from cols 6..9 to cols 5..10 using row-8 floor tiles.
    out.paste(src.crop((5 * TILE, 8 * TILE, 6 * TILE, 9 * TILE)), (5 * TILE, 7 * TILE))
    out.paste(src.crop((10 * TILE, 8 * TILE, 11 * TILE, 9 * TILE)), (10 * TILE, 7 * TILE))
    return out


def build_fg():
    fg = Image.new("RGBA", (COLS * TILE, ROWS * TILE), (0, 0, 0, 0))
    fg.paste(make_sign_tile().convert("RGBA"), (0, 0))
    return fg


def main():
    apply = "--apply" in sys.argv
    base = build_base()
    fg = build_fg()
    if apply:
        base.save(OUT, optimize=True)
        fg.save(OUT_FG, optimize=True)
        print("written", OUT, OUT_FG)
    else:
        os.makedirs(r"D:\tmp", exist_ok=True)
        base.save(r"D:\tmp\level172-preview.png")
        fg.save(r"D:\tmp\level172-fg-preview.png")
        # Composite preview for a quick visual check.
        comp = base.convert("RGBA")
        comp.alpha_composite(fg)
        comp.convert("RGB").save(r"D:\tmp\level172-composite-preview.png")
        print("preview written")


if __name__ == "__main__":
    main()