"""生成「现有底图 / 去 Shadow / 去 Background Decorate」三列对比图。"""
import os
import subprocess
import sys

from PIL import Image

ROOT = r"D:\Github\cloudai"
PY = sys.executable
TMP = r"D:\tmp-render"
os.makedirs(TMP, exist_ok=True)

levels = [int(x) for x in sys.argv[1:]] or [5]


def render(level, flag, tag):
    out = os.path.join(TMP, f"level{level}-{tag}.png")
    subprocess.run(
        [PY, os.path.join(ROOT, "tools", "desktop-import", "render_layers.py"), str(level), out] + ([flag] if flag else []),
        check=True,
    )
    return out


for level in levels:
    base = os.path.join(ROOT, "public", "game-assets", "kongming", "maps", f"level{level}.png")
    cur = Image.open(base).convert("RGBA")
    w, h = cur.size
    cols = [("现有", cur)]
    for flag, tag in (("--no-shadow", "noshadow"), ("--no-decorate", "nodecorate")):
        p = render(level, flag, tag)
        im = Image.open(p).convert("RGBA")
        pad = ((im.width - w) // 2, (im.height - h) // 2)
        cols.append((flag, im.crop((pad[0], pad[1], pad[0] + w, pad[1] + h))))
    gap = 8
    sheet = Image.new("RGBA", (w * len(cols) + gap * (len(cols) - 1), h), (0, 0, 0, 255))
    for i, (_, im) in enumerate(cols):
        sheet.alpha_composite(im, (i * (w + gap), 0))
    out = rf"D:\tmp-compare-level{level}.png"
    sheet.save(out)
    print("sheet", out, sheet.size, [c[0] for c in cols])
