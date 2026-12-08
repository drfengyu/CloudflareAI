"""列出场景里所有碰撞体，核对前端 blockedMask 之外还有没有独立的可挡物体。

原版 `TileUtility.CheckColliderInPosition(pos, colliderLayerMask)` 走的是物理查询，
Tilemap 的 TilemapCollider2D/CompositeCollider2D 和场景里单独挂的 BoxCollider2D
都算；前者已经导成 blockedMask，后者要是存在而没导出，玩家就会穿过桌子/木箱。
"""
import os
import sys
from collections import Counter

import UnityPy
from UnityPy.helpers.TypeTreeGenerator import TypeTreeGenerator

DATA = r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"
COLLIDERS = {
    "BoxCollider2D",
    "CircleCollider2D",
    "PolygonCollider2D",
    "EdgeCollider2D",
    "CapsuleCollider2D",
    "TilemapCollider2D",
    "CompositeCollider2D",
}

gen = TypeTreeGenerator("2022.2.11f1")
gen.load_local_dll_folder(os.path.join(DATA, "Managed"))

levels = [int(x) for x in sys.argv[1:]] or [19, 23, 30]
for level in levels:
    path = os.path.join(DATA, f"level{level}")
    if not os.path.exists(path):
        print(f"=== level{level} 不存在")
        continue
    env = UnityPy.load(path)
    env.typetree_generator = gen
    per_go = {}
    hist = Counter()
    for obj in env.objects:
        name = obj.type.name
        if name in COLLIDERS:
            hist[name] += 1
        try:
            parsed = obj.read()
        except Exception:
            continue
        cls = type(parsed).__name__
        if cls not in COLLIDERS:
            continue
        go = getattr(parsed, "m_GameObject", None)
        try:
            go_name = go.deref_parse_as_object().m_Name if go else "?"
        except Exception:
            go_name = "?"
        tr = getattr(parsed, "m_LocalPosition", None)
        try:
            pos = (round(float(tr.x), 2), round(float(tr.y), 2)) if tr else None
        except Exception:
            pos = None
        per_go.setdefault((go_name, cls), []).append(pos)
    print(f"=== level{level}  组件统计 {dict(hist)}")
    for (go_name, cls), poses in sorted(per_go.items()):
        print(f"  {cls:18} go={go_name!r:34} n={len(poses):3} pos={poses[:4]}")
