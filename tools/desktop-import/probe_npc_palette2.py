"""验第二条路径：NPC.characterData(36) → CharacterData.modelPalette。"""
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


def obj_of(env, fid, pid):
    target = load_external(env, fid)
    for o in target.objects:
        if o.path_id == pid:
            return o
    return None


def color_of(asset):
    def col(name):
        c = getattr(asset, name, None)
        if c is None:
            return None
        return [round(float(c.r), 4), round(float(c.g), 4), round(float(c.b), 4), round(float(c.a), 4)]
    return {"name": getattr(asset, "m_Name", ""), "first": col("firstColor"),
            "second": col("secondColor"), "use3": bool(getattr(asset, "isUseThreeColor", False)),
            "three": col("threeColor")}


for level in [int(x) for x in sys.argv[1:]] or [23]:
    env = UnityPy.load(os.path.join(DATA, f"level{level}"))
    env.typetree_generator = gen
    names = {}
    for o in env.objects:
        if o.type.name == "GameObject":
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
        cfid, cpid = struct.unpack_from("<iq", b, 36)
        pfid, ppid = struct.unpack_from("<iq", b, 64)
        info = None
        if cpid:
            cd = obj_of(env, cfid, cpid)
            if cd is not None:
                try:
                    data = cd.read()
                    pal = getattr(data, "modelPalette", None)
                    if pal is not None:
                        p = pal.deref_parse_as_object()
                        info = color_of(p)
                    else:
                        info = {"note": "CharacterData 无 modelPalette", "name": getattr(data, "m_Name", "")}
                except Exception as exc:
                    info = {"note": f"CharacterData 读取失败 {exc}"}
        if info is None and ppid:
            p = obj_of(env, pfid, ppid)
            if p is not None:
                try:
                    info = color_of(p.read())
                except Exception as exc:
                    info = {"note": f"palette 读取失败 {exc}"}
        print(f"  {names.get(go_id, '?')!r:34} charData={cpid} palette={ppid} -> {info}")
