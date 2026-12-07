"""把 D:\\tmp-shadowless 里已渲好的无阴影底图落盘：仅替换 tilemap 渲染的室内场景，
跳过用 layer0 大图（Map/全地图）出图的室外场景。"""
import json
import os
import shutil
import sys

sys.path.insert(0, r"D:\Github\cloudai\tools\desktop-import")
from rebuild_maps_sprites import is_full_art

ROOT = r"D:\Github\cloudai"
MAPS = os.path.join(ROOT, "public", "game-assets", "kongming", "maps")
TMP = r"D:\tmp-shadowless"
art = {int(k): v for k, v in json.load(open(os.path.join(ROOT, "data", "desktop_scene_art.json"), encoding="utf-8")).items()}

applied, skipped = [], []
for name in sorted(os.listdir(TMP)):
    if not name.endswith(".png"):
        continue
    lv = int(name.replace("level", "").replace(".png", ""))
    src = os.path.join(TMP, name)
    if is_full_art(art.get(lv)):
        skipped.append(lv)
        continue
    shutil.copyfile(src, os.path.join(MAPS, name))
    applied.append(lv)

print("applied", len(applied), applied)
print("skipped(室外大图)", len(skipped), skipped)
