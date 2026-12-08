"""导出每个场景 NPC 的视觉、站位与漫步参数（按原版 GameObject 名字格式配对）。

原版 NPC 的 GameObject 名有两种：
  - 数字前缀：`11005 村民`（徐州等早期场景），前缀就是 QuestEvent.eventId
  - 坐标前缀：`NPC(1,-6) 妇女1`（第二章大量使用），只能拿括号里的格子坐标
    去和同场景 when=2 的 QuestEvent.pos 求匹配

输出：
  lib/kongming/npc-motion.json   {level: {eventId: {speed,wait,area,dirs,base,model|strip}}}
  lib/kongming/npc-positions.json{level: {eventId: [x, y]}}
  lib/kongming/npc-names.json    {level: {eventId: name}}
并补齐 public/game-assets/kongming/npc_walk/<名字>.png 条带。
"""
from __future__ import annotations

import json
import os
import re
import struct
import sys
from pathlib import Path

import UnityPy
from PIL import Image
from UnityPy.helpers.TypeTreeGenerator import TypeTreeGenerator

DATA = Path(r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data")
ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "public/game-assets/kongming"
OUT_STRIP = ASSETS / "npc_walk"
OUT_MOTION = ROOT / "lib/kongming/npc-motion.json"
OUT_POS = ROOT / "lib/kongming/npc-positions.json"
OUT_NAME = ROOT / "lib/kongming/npc-names.json"
SCENES = ASSETS / "scenes.json"
OUT_STRIP.mkdir(parents=True, exist_ok=True)

_EXTERNALS: dict[str, object] = {}


def safe_name(name: str) -> str:
    return re.sub(r"[^0-9A-Za-z\u4e00-\u9fff_-]+", "_", name)


def class_of(o) -> str:
    mb = o.parse_monobehaviour_head()
    s = mb.m_Script.deref_parse_as_object()
    return (s.m_Namespace + "." if s.m_Namespace else "") + s.m_ClassName


_GEN = None


def generator():
    global _GEN
    if _GEN is None:
        _GEN = TypeTreeGenerator("2022.2.11f1")
        _GEN.load_local_dll_folder(str(DATA / "Managed"))
    return _GEN


def is_npc(o) -> bool:
    try:
        return class_of(o) in ("NPC", "Tstd2.GamePlay.NPC")
    except Exception:
        return False


def load_external(path: str):
    if path not in _EXTERNALS:
        _EXTERNALS[path] = UnityPy.load(str(DATA / path))
    return _EXTERNALS[path]


def export_generic(texture, name: str) -> str | None:
    """320×40 的八帧 NPC 图 → 512×64 标准条带。"""
    if texture.size != (320, 40):
        return None
    strip = Image.new("RGBA", (512, 64), (0, 0, 0, 0))
    for i in range(8):
        frame = texture.crop((40 * i, 0, 40 * i + 32, 32))
        strip.paste(frame, (i * 64 + 16, 32))
    label = safe_name(name)
    strip.save(OUT_STRIP / f"{label}.png")
    return label


POS_RE = re.compile(r"^NPC\((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\)\s*(.*)$")
NUM_RE = re.compile(r"^(\d{4,5})\b")


def read_level(level: int, quests: list[dict]) -> tuple[dict, dict, dict, list[str]]:
    f = DATA / f"level{level}"
    if not f.exists():
        return {}, {}, {}, []
    env = UnityPy.load(str(f))
    env.typetree_generator = generator()
    objects = list(env.objects)
    go_names: dict[int, str] = {}
    # GameObject path_id -> transform 位置 / SpriteRenderer 的 sprite
    sprite_of: dict[int, str] = {}
    pos_of: dict[int, tuple[float, float]] = {}
    for obj in objects:
        if obj.type.name != "GameObject":
            continue
        try:
            go = obj.read()
        except Exception:
            continue
        go_names[obj.path_id] = str(go.m_Name or "")
        for cp in go.m_Component:
            try:
                c = cp.component.deref_parse_as_object()
            except Exception:
                continue
            t = type(c).__name__
            if t == "Transform":
                lp = c.m_LocalPosition
                pos_of[obj.path_id] = (float(lp.x), float(lp.y))
            elif t == "SpriteRenderer":
                try:
                    if c.m_Sprite:
                        sp = c.m_Sprite.deref_parse_as_object()
                        sprite_of[obj.path_id] = str(sp.m_Name or "")
                except Exception:
                    pass

    # sprite path_id -> texture name（同场景内）
    sprite_tex: dict[int, str] = {}
    for obj in objects:
        if obj.type.name != "Sprite":
            continue
        try:
            d = obj.read_typetree()
            rdr = d.get("m_RD") or {}
            tex = (rdr.get("texture") or {}).get("m_PathID")
            if tex:
                sprite_tex[obj.path_id] = tex
        except Exception:
            pass
    tex_name: dict[int, str] = {}
    for obj in objects:
        if obj.type.name == "Texture2D":
            try:
                tex_name[obj.path_id] = str(obj.read_typetree().get("m_Name") or "")
            except Exception:
                pass

    motion: dict[str, dict] = {}
    positions: dict[str, list[float]] = {}
    names: dict[str, str] = {}
    strips: list[str] = []

    quest_by_pos: dict[tuple[int, int], str] = {}
    for q in quests:
        if int(q.get("when", 0)) != 2:
            continue
        p = q.get("pos")
        if isinstance(p, list) and len(p) >= 2:
            quest_by_pos[(round(float(p[0])), round(float(p[1])))] = str(q.get("id") or q.get("eventId") or "")

    for obj in objects:
        if obj.type.name != "MonoBehaviour":
            continue
        if not is_npc(obj):
            continue
        b = obj.get_raw_data()
        if len(b) < 128:
            continue
        go_id = struct.unpack_from("<q", b, 4)[0]
        go_name = go_names.get(go_id, "")
        event_id = None
        display = None
        m = NUM_RE.match(go_name)
        if m:
            event_id = m.group(1)
            display = go_name[m.end():].strip() or None
        else:
            m = POS_RE.match(go_name)
            if m:
                x, y = round(float(m.group(1))), round(float(m.group(2)))
                display = (m.group(3) or "").strip() or None
                event_id = quest_by_pos.get((x, y))
        pos = pos_of.get(go_id)
        # 名字里的格子可能和真实 Transform 差一格（作者手写），最后统一按
        # Transform 位置再兜一次，把这类 NPC 挂回正确的 QuestEvent。
        if not event_id and pos:
            event_id = quest_by_pos.get((round(pos[0]), round(pos[1])))
            if event_id and not display:
                display = go_name.strip() or None
        if not event_id:
            if os.environ.get("NPC_DEBUG"):
                print("  skip", repr(go_name), "pos", pos)
            continue

        area = [struct.unpack_from("<i", b, 92)[0], struct.unpack_from("<i", b, 96)[0]]
        speed = struct.unpack_from("<f", b, 84)[0]
        wait = struct.unpack_from("<f", b, 88)[0]
        count = struct.unpack_from("<i", b, 104)[0]
        dirs = [struct.unpack_from("<i", b, 108 + 4 * i)[0] for i in range(count)] if 0 < count < 10 else [0, 1, 2, 3]

        # 精灵 → 条带
        model = None
        strip = None
        texture = None
        tex_label = None
        tex_fid, tex_pid = struct.unpack_from("<iq", b, 48)
        if tex_fid > 0:
            try:
                ext_path = obj.assets_file.externals[tex_fid - 1].path
                ext = load_external(ext_path)
                for ext_obj in ext.objects:
                    if ext_obj.path_id == tex_pid and ext_obj.type.name == "Texture2D":
                        texture = ext_obj.read().image
                        tex_label = ext_obj.read_typetree().get("m_Name")
                        break
            except Exception:
                pass
        if tex_label and (ASSETS / "units_field_walk" / f"{tex_label}.png").exists():
            model = tex_label
        elif texture is not None and tex_label:
            strip = export_generic(texture, tex_label)

        if model is None and strip is None:
            # 退回 SpriteRenderer 的静态 Sprite 名（`袁绍_0` → `袁绍`）
            sp = sprite_of.get(go_id)
            base = re.sub(r"_\d+$", "", sp) if sp else None
            if base:
                cand = safe_name(base)
                if (OUT_STRIP / f"{cand}.png").exists():
                    strip = cand
                elif (ASSETS / "units_field_walk" / f"{cand}.png").exists():
                    model = cand

        item = {"speed": round(speed, 3), "wait": round(wait, 3), "area": area, "dirs": dirs,
                "base": [round(pos[0], 2), round(pos[1], 2)] if pos else [0.0, 0.0]}
        if model:
            item["model"] = model
        if strip:
            item["strip"] = strip
            strips.append(strip)
        motion[event_id] = item
        if pos:
            positions[event_id] = [round(pos[0], 2), round(pos[1], 2)]
        if display:
            names[event_id] = display
    return motion, positions, names, strips


def main(levels: list[int]) -> None:
    scenes = json.loads(SCENES.read_text(encoding="utf-8"))
    quests_of: dict[int, list[dict]] = {}
    for s in scenes:
        quests_of[int(s["level"])] = s.get("events") or []

    motion = json.loads(OUT_MOTION.read_text(encoding="utf-8")) if OUT_MOTION.exists() else {}
    positions = json.loads(OUT_POS.read_text(encoding="utf-8")) if OUT_POS.exists() else {}
    names = json.loads(OUT_NAME.read_text(encoding="utf-8")) if OUT_NAME.exists() else {}

    for level in levels:
        mv, ps, nm, strips = read_level(level, quests_of.get(level, []))
        if mv:
            motion[str(level)] = mv
        if ps:
            positions[str(level)] = ps
        if nm:
            names[str(level)] = nm
        print(f"level{level}: npc={len(mv)} pos={len(ps)} name={len(nm)} strip={len(set(strips))}")

    OUT_MOTION.write_text(json.dumps(motion, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    OUT_POS.write_text(json.dumps(positions, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    OUT_NAME.write_text(json.dumps(names, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    print("written", OUT_MOTION, OUT_POS, OUT_NAME)


if __name__ == "__main__":
    lv: list[int] = []
    for a in sys.argv[1:]:
        if a.startswith("--levels="):
            spec = a.split("=", 1)[1]
            for part in spec.split(","):
                if "-" in part:
                    lo, hi = part.split("-")
                    lv.extend(range(int(lo), int(hi) + 1))
                else:
                    lv.append(int(part))
    main(lv or list(range(172)))
