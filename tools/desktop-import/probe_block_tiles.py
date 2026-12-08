"""比对各场景原版 `Block` tilemap 的占用格与前端 blockedMask。

原版移动判定是 `TileUtility.CheckColliderInPosition`（物理查询），地图上真正的
硬阻挡来自名为 `Block` 的 Tilemap（挂 TilemapCollider2D + CompositeCollider2D）。
前端只用导出的 blockedMask 平移，两边若对不上，表现为「明明看着有东西却能穿过去」。
"""
import base64
import json
import os
import sys
from pathlib import Path

import UnityPy
from UnityPy.helpers.TypeTreeGenerator import TypeTreeGenerator

DATA = r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"
ROOT = Path(__file__).resolve().parents[2]
SCENES = ROOT / "public" / "game-assets" / "kongming" / "scenes.json"

gen = TypeTreeGenerator("2022.2.11f1")
gen.load_local_dll_folder(os.path.join(DATA, "Managed"))


def blocked_from_asset(level):
    env = UnityPy.load(os.path.join(DATA, f"level{level}"))
    env.typetree_generator = gen
    cells = set()
    unnamed = 0
    for obj in env.objects:
        if obj.type.name != "Tilemap":
            continue
        tm = obj.read()
        go = None
        try:
            go = tm.m_GameObject.deref_parse_as_object()
        except Exception:
            pass
        name = getattr(go, "m_Name", "") if go else ""
        if name != "Block":
            continue
        for entry in tm.m_Tiles:
            try:
                pos = entry[0]
                tile = entry[1]
                if tile is None:
                    continue
                if getattr(tile, "m_FileID", 1) == 0 and getattr(tile, "m_PathID", 0) == 0:
                    continue
                cells.add((int(pos.x), int(pos.y)))
            except Exception:
                unnamed += 1
    return cells, unnamed


def blocked_from_mask(level):
    data = json.load(open(SCENES, encoding="utf-8"))
    scenes = data["scenes"] if isinstance(data, dict) else data
    scene = [s for s in scenes if s.get("level") == level][0]
    m = scene["map"]
    raw = base64.b64decode(scene["blockedMask"])
    out = set()
    for idx in range(m["w"] * m["h"]):
        if raw[idx >> 3] & (1 << (idx & 7)):
            out.add((m["x"] + idx % m["w"], m["y"] + m["h"] - 1 - idx // m["w"]))
    return out, scene


for level in [int(x) for x in sys.argv[1:]] or [19]:
    if not os.path.exists(os.path.join(DATA, f"level{level}")):
        print("level", level, "不存在")
        continue
    asset, bad = blocked_from_asset(level)
    mask, scene = blocked_from_mask(level)
    m = scene["map"]
    inside = lambda c: m["x"] <= c[0] < m["x"] + m["w"] and m["y"] <= c[1] < m["y"] + m["h"]
    miss = sorted(c for c in (asset - mask) if inside(c))
    extra = sorted(c for c in (mask - asset) if inside(c))
    print(f"=== level{level} {scene['name']}  原版Block格={len(asset)} 前端mask={len(mask)} 解析失败={bad}")
    print(f"  map内：仅原版有（前端可穿）{len(miss)}  仅前端有（多挡）{len(extra)}")
    if miss:
        print("  可穿格样例", miss[:24])
    if extra:
        print("  多挡格样例", extra[:24])
    if asset:
        xs = [c[0] for c in asset]; ys = [c[1] for c in asset]
        print("  原版Block范围", (min(xs), min(ys)), (max(xs), max(ys)))
    print("  map范围", (m["x"], m["y"]), m["w"], m["h"])
