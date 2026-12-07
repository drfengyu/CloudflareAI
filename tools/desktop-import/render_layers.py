"""按层开关渲染室内场景底图，用于对比 Decorate（半透明阴影）层的影响。

用法: python render_layers.py <level> <out.png> [--no-decorate] [--order export|sorted]
"""
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, r'D:\Github\cloudai\tools\desktop-import')
import rebuild_maps as R

ROOT = Path(r'D:\Github\cloudai')


def main():
    level = int(sys.argv[1])
    out = sys.argv[2]
    skip_decorate = "--no-decorate" in sys.argv
    skip_shadow = "--no-shadow" in sys.argv
    mode = "sorted" if "--order" in sys.argv and sys.argv[sys.argv.index("--order") + 1] == "sorted" else "export"

    e = R.env_for(f"level{level}")
    tms = [o.read() for o in e.objects if o.type.name == "Tilemap"]

    minx = miny = 10 ** 9
    maxx = maxy = -10 ** 9
    for tm in tms:
        for cell, tile in tm.m_Tiles:
            minx = min(minx, cell.x); maxx = max(maxx, cell.x)
            miny = min(miny, cell.y); maxy = max(maxy, cell.y)
    minx -= 1; maxx += 1; miny -= 1; maxy += 1
    wcells = int(maxx - minx + 1); hcells = int(maxy - miny + 1)
    scale = 32 if max(wcells, hcells) <= 80 else (24 if max(wcells, hcells) <= 130 else 16)
    W, H = wcells * scale, hcells * scale

    layers = []
    for tm in tms:
        name, order, layer, enabled = R.tilemap_info(tm)
        if skip_decorate and name == "Background Decorate":
            continue
        if skip_shadow and name == "Shadow":
            continue
        layers.append((name, order, layer, tm))
    if mode == "sorted":
        layers.sort(key=lambda x: (x[2], x[1]))

    img = Image.new("RGBA", (W, H), (10, 12, 16, 255))
    solid_only = "--decorate-solid-only" in sys.argv
    for name, order, layer, tm in layers:
        for cell, tile in tm.m_Tiles:
            try:
                asset = tm.m_TileAssetArray[tile.m_TileIndex].m_Data.deref_parse_as_object()
                if solid_only and name == "Background Decorate":
                    # 只保留有颜色的实体装饰（兵器架等），跳掉纯黑半透明阴影块
                    rgb = R.sprite_image(asset.m_Sprite.deref_parse_as_object())
                    if rgb is None:
                        continue
                    from PIL import ImageStat
                    if sum(ImageStat.Stat(rgb.convert("RGB")).mean) / 3 < 10:
                        continue
                sp = asset.m_Sprite.deref_parse_as_object()
                tile_img = R.sprite_image(sp)
                if tile_img is None:
                    continue
                size = max(1, int(round(scale * tile_img.width / 32))), max(1, int(round(scale * tile_img.height / 32)))
                if size != tile_img.size:
                    tile_img = tile_img.resize(size, Image.LANCZOS)
                pivot = getattr(sp, "m_Pivot", None)
                px = float(pivot.x) if pivot else 0.5
                py = float(pivot.y) if pivot else 0.5
                cx = (float(cell.x) - minx) * scale + scale / 2
                cy = (maxy - float(cell.y)) * scale + scale / 2
                left = int(round(cx - size[0] * px))
                top = int(round(cy - size[1] * (1 - py)))
                img.alpha_composite(tile_img, (left, top))
            except Exception:
                pass
    img.save(out)
    print("写图", out, img.size, "层序", [l[0] for l in layers], "mode", mode)


if __name__ == "__main__":
    main()
