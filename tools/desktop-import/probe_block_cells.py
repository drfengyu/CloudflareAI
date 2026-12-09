"""查 `Block` tilemap 指定格子上的 tile 资产与 ColliderType。

前端 blockedMask 是按 `CompositeCollider2D` 多边形做格心采样生成的，个别格心
落在多边形边缘外就会漏挡；这里直接看该格 tile 自己的 `m_ColliderType`
（0 None / 1 Sprite / 2 Grid），判断它到底挡不挡。
"""
import os
import sys

import UnityPy
from UnityPy.helpers.TypeTreeGenerator import TypeTreeGenerator

DATA = r"D:\Github\cloudai\..\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"
DATA = r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"
COLLIDER = {0: "None", 1: "Sprite", 2: "Grid"}

gen = TypeTreeGenerator("2022.2.11f1")
gen.load_local_dll_folder(os.path.join(DATA, "Managed"))

level = int(sys.argv[1])
cells = [tuple(int(v) for v in a.strip().strip("()").split(",")) for a in sys.argv[2:]]

env = UnityPy.load(os.path.join(DATA, f"level{level}"))
env.typetree_generator = gen
index = {}
for obj in env.objects:
    if obj.type.name not in ("Tile", "TileBase"):
        continue
    try:
        tile = obj.read()
    except Exception:
        continue
    name = getattr(tile, "m_Name", "") or obj.type.name
    ctype = getattr(tile, "m_ColliderType", None)
    index[obj.path_id] = (name, ctype)
print(f"=== level{level} tile 资产 {len(index)} 个（样例 {list(index.items())[:3]}）")

for obj in env.objects:
    if obj.type.name != "Tilemap":
        continue
    tm = obj.read()
    go = None
    try:
        go = tm.m_GameObject.deref_parse_as_object()
    except Exception:
        pass
    if (getattr(go, "m_Name", "") if go else "") != "Block":
        continue
    for pos, tile in tm.m_Tiles:
        c = (int(pos.x), int(pos.y))
        if c not in cells:
            continue
        pid = getattr(tile, "m_PathID", 0) if tile else 0
        name, ctype = index.get(pid, ("?", None))
        print(f"  cell={c} tile={name!r} colliderType={ctype} ({COLLIDER.get(ctype, ctype)})")
