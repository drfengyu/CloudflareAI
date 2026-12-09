"""读 NPC 组件上的 `palette`（CharacterModelPalette）并按实例打印三色。

NPC.cs 字段顺序：colliderLayerMask(0) characterData(4..15) moveSpriteRes(48..59)
moveSpriteOffset(60) palette(64..75) characterAnimSpeed(76) ...
因此 palette 的 PPtr 在 raw 偏移 64（fileID int32）+ 68（pathID int64）。
"""
import os
import struct
import sys

import UnityPy
from UnityPy.helpers.TypeTreeGenerator import TypeTreeGenerator

DATA = r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"
gen = TypeTreeGenerator("2022.2.11f1")
gen.load_local_dll_folder(os.path.join(DATA, "Managed"))

_EXTERNALS = {}


def load_external(env, fid):
    if fid <= 0:
        return env
    path = env.file.externals[fid - 1].path
    if path not in _EXTERNALS:
        e = UnityPy.load(os.path.join(DATA, path))
        e.typetree_generator = gen
        _EXTERNALS[path] = e
    return _EXTERNALS[path]


def palette_of(env, fid, pid):
    target_env = load_external(env, fid)
    for o in target_env.objects:
        if o.path_id != pid:
            continue
        try:
            d = o.read()
        except Exception:
            d = None
        if d is None:
            continue
        def col(name):
            c = getattr(d, name, None)
            if c is None:
                return None
            return [round(float(c.r), 4), round(float(c.g), 4), round(float(c.b), 4), round(float(c.a), 4)]
        return {
            "name": getattr(d, "m_Name", "") or "",
            "first": col("firstColor"),
            "second": col("secondColor"),
            "use3": bool(getattr(d, "isUseThreeColor", False)),
            "three": col("threeColor"),
        }
    return {"error": f"no object {pid} in {getattr(target_env, 'file', None)}"}


for level in [int(x) for x in sys.argv[1:]] or [19]:
    env = UnityPy.load(os.path.join(DATA, f"level{level}"))
    env.typetree_generator = gen
    names = {}
    for o in env.objects:
        if o.type.name != "GameObject":
            continue
        try:
            names[o.path_id] = str(o.read().m_Name or "")
        except Exception:
            pass
    print(f"=== level{level}")
    for o in env.objects:
        if o.type.name != "MonoBehaviour":
            continue
        b = o.get_raw_data()
        if len(b) < 128:
            continue
        try:
            mb = o.parse_monobehaviour_head()
            s = mb.m_Script.deref_parse_as_object()
            cls = (s.m_Namespace + "." if s.m_Namespace else "") + s.m_ClassName
        except Exception:
            continue
        if cls not in ("NPC", "Tstd2.GamePlay.NPC"):
            continue
        go_id = struct.unpack_from("<q", b, 4)[0]
        fid, pid = struct.unpack_from("<iq", b, 64)
        info = palette_of(env, fid, pid) if pid else {"empty": True}
        print(f"  {names.get(go_id, '?')!r:34} fid={fid} pid={pid} -> {info}")
