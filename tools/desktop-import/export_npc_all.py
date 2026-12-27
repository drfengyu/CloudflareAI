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
OUT_PALETTE = ROOT / "lib/kongming/npc-palette.json"
SCENES = ASSETS / "scenes.json"
OUT_STRIP.mkdir(parents=True, exist_ok=True)

_PALETTE_CACHE: dict[tuple[int, int], dict | None] = {}


def _color(c) -> list[float] | None:
    if c is None:
        return None
    return [round(float(c.r), 4), round(float(c.g), 4), round(float(c.b), 4), round(float(c.a), 4)]


def _palette_asset(asset) -> dict:
    return {
        "first": _color(getattr(asset, "firstColor", None)),
        "second": _color(getattr(asset, "secondColor", None)),
        "use3": bool(getattr(asset, "isUseThreeColor", False)),
        "three": _color(getattr(asset, "threeColor", None)),
        "name": str(getattr(asset, "m_Name", "") or ""),
    }


def read_palette(obj, env, b: bytes) -> dict | None:
    """NPC.Palette = characterData?.modelPalette ?? palette（见原版 NPC.cs）。"""
    cfid, cpid = struct.unpack_from("<iq", b, 36)
    pfid, ppid = struct.unpack_from("<iq", b, 64)
    for fid, pid, via_char in ((cfid, cpid, True), (pfid, ppid, False)):
        if not pid:
            continue
        key = (int(fid), int(pid))
        if key in _PALETTE_CACHE:
            hit = _PALETTE_CACHE[key]
            if hit:
                return hit
            continue
        result = None
        try:
            holder = env
            if fid > 0:
                holder = load_external(obj.assets_file.externals[fid - 1].path)
            o = env_index(holder).get(pid)
            if o is not None:
                asset = o.read()
                if via_char:
                    pal = getattr(asset, "modelPalette", None)
                    if pal is None:
                        continue
                    asset = pal.deref_parse_as_object()
                result = _palette_asset(asset)
        except Exception:
            result = None
        _PALETTE_CACHE[key] = result
        if result:
            return result
    return None

_EXTERNALS: dict[str, object] = {}
_ENV_INDEX: dict[int, dict[int, object]] = {}


def safe_name(name: str) -> str:
    return re.sub(r"[^0-9A-Za-z\u4e00-\u9fff_-]+", "_", name)


_SCRIPT_CLASS: dict[int, str] = {}


def class_of(o) -> str:
    # ScriptableObject 的 typetree 解析很贵，同一份 dll 里脚本 path_id 固定，
    # 直接按 path_id 缓存类名，省掉每场景上百次重复 deref。
    mb = o.parse_monobehaviour_head()
    pid = mb.m_Script.m_PathID
    hit = _SCRIPT_CLASS.get(pid)
    if hit is not None:
        return hit
    s = mb.m_Script.deref_parse_as_object()
    name = (s.m_Namespace + "." if s.m_Namespace else "") + s.m_ClassName
    _SCRIPT_CLASS[pid] = name
    return name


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
        env = UnityPy.load(str(DATA / path))
        env.typetree_generator = generator()
        _EXTERNALS[path] = env
        # resources.assets 里有上万个对象，按 path_id 建索引后查找才是 O(1)。
        _ENV_INDEX[id(env)] = {o.path_id: o for o in env.objects}
    return _EXTERNALS[path]


def env_index(env):
    idx = _ENV_INDEX.get(id(env))
    if idx is None:
        idx = {o.path_id: o for o in env.objects}
        _ENV_INDEX[id(env)] = idx
    return idx


def export_generic(texture, name: str) -> str | None:
    """320×40 的八帧 NPC 图 → 512×64 标准条带（人物脚底对齐帧内 y=61）。

    每帧是完整的 40×40 格（人物 32px 高位于格内 y=8..39），不能再裁成 32×32，
    否则下半身会被切掉；居中放进 64×64 帧，与主角 / 静态 NPC 同高同脚底。
    """
    if texture.size != (320, 40):
        return None
    strip = Image.new("RGBA", (512, 64), (0, 0, 0, 0))
    for i in range(8):
        frame = texture.crop((40 * i, 0, 40 * i + 40, 40))
        strip.alpha_composite(frame, (i * 64 + 12, 21))
    label = safe_name(name)
    strip.save(OUT_STRIP / f"{label}.png")
    return label


POS_RE = re.compile(r"^NPC\((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\)\s*(.*)$")
NUM_RE = re.compile(r"^(\d{4,5})\b")


def fmt_num(v) -> str:
    """与前端 `${e.pos[0]}` 的字符串化保持一致：整数不带小数点。"""
    f = float(v)
    return str(int(f)) if f.is_integer() else repr(f)


def read_level(level: int, quests: list[dict]) -> tuple[dict, dict, dict, list[str], dict]:
    f = DATA / f"level{level}"
    if not f.exists():
        return {}, {}, {}, [], {}
    env = UnityPy.load(str(f))
    env.typetree_generator = generator()
    objects = list(env.objects)

    # 先只挑 NPC 的 MonoBehaviour：`parse_monobehaviour_head` 不解 typetree，
    # 大地图这类上千对象的场景也能秒过。GameObject / Transform 只为这些 NPC 解。
    npc_objs: list[tuple[object, bytes, int]] = []
    wanted_go: set[int] = set()
    for obj in objects:
        if obj.type.name != "MonoBehaviour":
            continue
        if not is_npc(obj):
            continue
        b = obj.get_raw_data()
        if len(b) < 128:
            continue
        go_id = struct.unpack_from("<q", b, 4)[0]
        npc_objs.append((obj, b, go_id))
        wanted_go.add(go_id)

    go_names: dict[int, str] = {}
    # GameObject path_id -> transform 位置 / SpriteRenderer 的 sprite
    sprite_of: dict[int, str] = {}
    pos_of: dict[int, tuple[float, float]] = {}
    for obj in objects:
        if obj.type.name != "GameObject" or obj.path_id not in wanted_go:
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

    motion: dict[str, dict] = {}
    positions: dict[str, list[float]] = {}
    names: dict[str, str] = {}
    palettes: dict[str, dict] = {}
    strips: list[str] = []

    quest_by_pos: dict[tuple[int, int], str] = {}
    quest_by_id: dict[str, list[list[float]]] = {}
    for q in quests:
        if int(q.get("when", 0)) != 2:
            continue
        qid = str(q.get("id") or q.get("eventId") or "")
        p = q.get("pos")
        if isinstance(p, list) and len(p) >= 2:
            quest_by_pos[(round(float(p[0])), round(float(p[1])))] = qid
            quest_by_id.setdefault(qid, []).append([float(p[0]), float(p[1])])

    def nearest_quest_pos(event_id: str, pos) -> list[float] | None:
        cands = quest_by_id.get(event_id) or []
        if not cands:
            return None
        if not pos:
            return cands[0]
        return min(cands, key=lambda c: (c[0] - pos[0]) ** 2 + (c[1] - pos[1]) ** 2)

    for obj, b, go_id in npc_objs:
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

        # 实例键与前端 `npcWalkKey` 同构：`eventId@事件格x,事件格y`，同 id 多实例
        # （镇国寺 6 名兵士）各拿自己的调色板，不互相覆盖。
        qpos = nearest_quest_pos(event_id, pos)
        inst_key = f"{event_id}@{fmt_num(qpos[0])},{fmt_num(qpos[1])}" if qpos else event_id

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
                ext_obj = env_index(ext).get(tex_pid)
                if ext_obj is not None and ext_obj.type.name == "Texture2D":
                    texture = ext_obj.read().image
                    tex_label = ext_obj.read_typetree().get("m_Name")
            except Exception:
                pass
        if tex_label and (ASSETS / "units_field_walk" / f"{tex_label}.png").exists():
            model = tex_label
        elif texture is not None and tex_label:
            strip = export_generic(texture, tex_label)

        # 静态 NPC 没有漫步，朝向只能取 SpriteRenderer 上那一帧（`袁绍_3` 的尾号
        # 就是 0/1 下、2/3 上、4/5 左、6/7 右），否则一律朝下。
        face = None
        sp = sprite_of.get(go_id)
        face_m = re.search(r"_([0-7])$", sp or "")
        if face_m:
            face = int(face_m.group(1)) // 2

        if model is None and strip is None:
            # 退回 SpriteRenderer 的静态 Sprite 名（`袁绍_0` → `袁绍`）
            base = re.sub(r"_\d+$", "", sp) if sp else None
            if base:
                cand = safe_name(base)
                if (OUT_STRIP / f"{cand}.png").exists():
                    strip = cand
                elif (ASSETS / "units_field_walk" / f"{cand}.png").exists():
                    model = cand

        item = {"speed": round(speed, 3), "wait": round(wait, 3), "area": area, "dirs": dirs,
                "base": [round(pos[0], 2), round(pos[1], 2)] if pos else [0.0, 0.0]}
        if face is not None and speed <= 0:
            item["face"] = face
        if model:
            item["model"] = model
        if strip:
            item["strip"] = strip
            strips.append(strip)
        # 同 id 多实例各自一份（实例键优先），同时保留 id 键给单实例场景用。
        motion[inst_key] = item
        motion.setdefault(event_id, item)
        if pos:
            positions[event_id] = [round(pos[0], 2), round(pos[1], 2)]
        if display:
            names[event_id] = display
        pal = read_palette(obj, env, b)
        if pal and pal.get("first"):
            palettes[inst_key] = {k: pal[k] for k in ("first", "second", "use3", "three") if pal.get(k) is not None}
    return motion, positions, names, strips, palettes


def main(levels: list[int]) -> None:
    scenes = json.loads(SCENES.read_text(encoding="utf-8"))
    quests_of: dict[int, list[dict]] = {}
    for s in scenes:
        quests_of[int(s["level"])] = s.get("events") or []

    motion = json.loads(OUT_MOTION.read_text(encoding="utf-8")) if OUT_MOTION.exists() else {}
    positions = json.loads(OUT_POS.read_text(encoding="utf-8")) if OUT_POS.exists() else {}
    names = json.loads(OUT_NAME.read_text(encoding="utf-8")) if OUT_NAME.exists() else {}
    palettes = json.loads(OUT_PALETTE.read_text(encoding="utf-8")) if OUT_PALETTE.exists() else {}

    for level in levels:
        mv, ps, nm, strips, pal = read_level(level, quests_of.get(level, []))
        if mv:
            motion[str(level)] = mv
        if ps:
            positions[str(level)] = ps
        if nm:
            names[str(level)] = nm
        if pal:
            palettes[str(level)] = pal
        print(f"level{level}: npc={len(mv)} pos={len(ps)} name={len(nm)} palette={len(pal)} strip={len(set(strips))}")

    if os.environ.get("NPC_STRIPS_ONLY") != "1":
        OUT_MOTION.write_text(json.dumps(motion, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        OUT_POS.write_text(json.dumps(positions, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
        OUT_NAME.write_text(json.dumps(names, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
        OUT_PALETTE.write_text(json.dumps(palettes, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")
    print("written", OUT_MOTION, OUT_POS, OUT_NAME, OUT_PALETTE)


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
