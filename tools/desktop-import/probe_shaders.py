"""列出原版 Shader 与其源码里是否带 `_FirstColor`，并 dump 命中的 shader。"""
import os
import sys

import UnityPy

DATA = r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"
target = sys.argv[1] if len(sys.argv) > 1 else os.path.join(DATA, "resources.assets")

env = UnityPy.load(target)
found = 0
for obj in env.objects:
    if obj.type.name != "Shader":
        continue
    try:
        sh = obj.read()
    except Exception:
        continue
    name = getattr(sh, "m_Name", "") or ""
    src = getattr(sh, "m_Script", "") or ""
    if not isinstance(src, str):
        continue
    hit = "_FirstColor" in src
    print(f"=== shader {name!r} len={len(src)} 命中={hit} path={obj.path_id}")
    if hit:
        found += 1
        print(src[:4000])
print("命中 shader 数", found)
