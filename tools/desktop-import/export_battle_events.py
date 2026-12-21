"""从原版 resources.assets 导出 BattleInfo 的条件事件脚本（战前对话 / 回合演出 / 强制结束）。

原版结构（Tstd2.Battle.BattleInfo）：
  conditionEvents: List<BattleConditionEvent> { type, intParam, scriptsIndex }
  BattleConditionType: 0 Start / 1 End / 2 TurnStart / 3 TurnEnd
  scripts: List<DynamicScript>，存于 serializationData.SerializedBytes（SerializeReference）

BattleSystem 调度：
  BattleStart  -> ExecuteEvents(Start)
  Executing    -> Turn++ -> ExecuteEvents(TurnStart, Turn) ... ExecuteEvents(TurnEnd, Turn)
  BattleEnd    -> ExecuteEvents(End, result)

脚本种类（Tstd2.Battle.Conditions）里网页战斗需要复刻的：
  BattleDialogueDynamicScript      对话（BattleDialogueInfo: index, isOurSide, name, profile, text）
  BattleCharactersDeadDynamicScript 指定角色立刻阵亡（deadIdList）
  BattleEndDynamicScript           强制结束战斗（type: -2 撤退 / 0 战败 / 1 胜利 / 100 剧情）
其余（改地形 / 增益 / 换队 / 落雷 等）先占位为 unknown，保证 scriptsIndex 不错位。

输出 lib/kongming/battle-events.json。
"""
import json
import os
import struct

import UnityPy
from UnityPy.helpers.TypeTreeGenerator import TypeTreeGenerator

DATA = r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "public", "game-assets", "kongming", "battle-events.json"))
PREFIX = "Tstd2.Battle.Conditions."
WHEN = {0: "start", 1: "end", 2: "turnStart", 3: "turnEnd"}
HANDLED = {
    "BattleDialogueDynamicScript": "talk",
    "BattleCharactersDeadDynamicScript": "dead",
    "BattleEndDynamicScript": "end",
    "BattleAddItemsDynamicScript": "addItems",
    "BattleAddRoleDynamicScript": "addRole",
}


def u32(b, off):
    if off < 0 or off + 4 > len(b):
        return None
    return struct.unpack_from("<i", b, off)[0]


def read_str(b, off):
    for probe in (off, off + 1, off + 2, off + 3):
        ln = u32(b, probe)
        if ln is None or ln < 0 or ln > 2000:
            continue
        end = probe + 4 + ln * 2
        if end > len(b):
            continue
        try:
            s = b[probe + 4:end].decode("utf-16-le")
        except Exception:
            continue
        if any(ord(c) < 32 and c not in "\n\r\t" for c in s):
            continue
        return s
    return None


def tokens(b):
    """宽松扫描字符串 token：返回 [(偏移, 文本, 文本后偏移)]。"""
    out = []
    i = 0
    n = len(b)
    while i + 6 <= n:
        hit = None
        for probe in (i, i + 1, i + 2, i + 3):
            ln = u32(b, probe)
            if ln is None or ln <= 0 or ln > 500:
                continue
            end = probe + 4 + ln * 2
            if end > n:
                continue
            try:
                s = b[probe + 4:end].decode("utf-16-le")
            except Exception:
                continue
            if any(ord(c) < 32 and c not in "\n\r\t" for c in s):
                continue
            hit = (probe, s, end)
            break
        if hit:
            out.append(hit)
            i = hit[2]
        else:
            i += 1
    return out


def script_marks(b):
    """定位每个脚本的类名字符串起点（SerializeReference 中按顺序排列）。

    SerializedBytes 里个别字符串有 1 字节相位偏移，因此同时搜索去掉首字节的模式，
    命中后把起点回退 1 字节。
    """
    names = set(HANDLED) | {
        "TurnEndSkillDynamicScript", "BattleChangeTerrainDynamicScript", "BattleBufferDynamicScript",
        "BattleRoleStatusDynamicScript", "BattleAddBattleTeamDynamicScript", "BattleAddItemsDynamicScript",
        "BattleAddRoleDynamicScript", "BattleRoleActiveDynamicScript", "BattleAddPlayerTeamDynamicScript",
        "PoLuoLeiDynamicScript", "BattleThunderDynamicScript",
    }
    raw = []
    for name in names:
        pat = (PREFIX + name).encode("utf-16-le")
        for shift, probe in ((0, pat), (1, pat[1:])):
            pos = 0
            while True:
                i = b.find(probe, pos)
                if i < 0:
                    break
                raw.append((i - shift, name))
                pos = i + 2
    raw.sort()
    marks = []
    for pos, name in raw:
        if marks and pos - marks[-1][0] <= 2:
            continue
        marks.append((pos, name))
    return marks


def parse_region(b, toks, start, stop, kind, ref_names=None):
    seg = [t for t in toks if start <= t[0] < stop]
    if kind == "talk":
        lines = []
        cur = None
        for off, text, end in seg:
            if text == "index":
                v = u32(b, end)
                cur = {"index": v if v is not None else 0, "our": True, "name": "", "text": ""}
                lines.append(cur)
            elif cur is None:
                continue
            elif text == "isOurSide":
                cur["our"] = bool(b[end]) if end < len(b) else True
            elif text == "name":
                nxt = None
                for t in seg:
                    if t[0] > off:
                        nxt = t[1]
                        break
                cur["name"] = "" if nxt in ("profile", "text") else (read_str(b, end) or "")
            elif text == "text":
                nxt = None
                for t in seg:
                    if t[0] > off:
                        nxt = t[1]
                        break
                if nxt == "index":
                    cur["text"] = ""
                else:
                    cur["text"] = read_str(b, end) or ""
        for line in lines:
            if line["index"] != 0:
                line["our"] = line["index"] > 0
            line.pop("index", None) if False else None
        return {"kind": "talk", "lines": lines}
    if kind == "dead":
        ids = []
        for off, text, end in seg:
            if text != "deadIdList":
                continue
            for probe in (end + 2, end, end + 4, end + 1):
                cnt = u32(b, probe)
                if cnt is None or cnt < 0 or cnt > 64:
                    continue
                if probe + 4 + cnt * 4 > len(b):
                    continue
                vals = [u32(b, probe + 4 + i * 4) for i in range(cnt)]
                if all(v is not None and 0 < v < 100000 for v in vals):
                    ids = vals
                    break
            break
        return {"kind": "dead", "ids": ids}
    if kind == "end":
        for off, text, end in seg:
            if text != "type":
                continue
            for probe in (end, end + 2, end + 1, end + 4):
                v = u32(b, probe)
                if v in (-2, 0, 1, 100):
                    return {"kind": "end", "type": v}
        return {"kind": "end", "type": 100}
    if kind == "addItems":
        # BattleAddItemsDynamicScript.slots: List<ItemSlot>；item 是
        # BattleInfo.serializationData.ReferencedUnityObjects 的索引，count 为数量。
        refs = ref_names or []
        slots = []
        cur = None
        for off, text, end in seg:
            if text == "item":
                idx = u32(b, end)
                item = refs[idx] if idx is not None and 0 <= idx < len(refs) else ""
                cur = {"item": item, "count": 0}
                slots.append(cur)
            elif text == "count" and cur is not None:
                c = u32(b, end)
                if c is not None and 0 < c < 10000:
                    cur["count"] = c
        return {"kind": "addItems", "slots": [s for s in slots if s["item"]]}
    if kind == "addRole":
        # BattleAddRoleDynamicScript.roleIds: List<int>，在泛型类型名之后按
        # 0x18 + int32 的字段 token 取值（如 127 = 周仓）。
        list_end = start
        for off, text, end in seg:
            if text == "roleIds":
                list_end = end
                continue
            if text.startswith("System.Collections.Generic.List") and off >= list_end:
                list_end = end
                break
        ids = []
        for i in range(list_end, max(list_end, stop - 5)):
            if b[i] != 0x18:
                continue
            v = u32(b, i + 1)
            if v is not None and 0 < v < 100000:
                ids.append(v)
        return {"kind": "addRole", "roleIds": ids}
    return {"kind": "unknown", "class": kind}


def token_marks(b):
    """每个脚本的首字段：dialogueInfos / deadIdList / type（合法值）。"""
    marks = []
    for off, text, end in tokens(b):
        if text == "dialogueInfos":
            marks.append([off, "talk", None])
        elif text == "deadIdList":
            marks.append([off, "dead", None])
        elif text == "type":
            v = u32(b, end)
            if v in (-2, 0, 1, 100):
                marks.append([off, "end", None])
    return marks


def merged_marks(b):
    """token 标记是权威（同类型脚本复用实例时不重复写类名），类名标记只用来补类型和未知脚本。"""
    marks = token_marks(b)
    for pos, name in script_marks(b):
        owner = None
        for m in marks:
            if m[2] is not None:
                continue
            d = m[0] - pos
            if 0 <= d < 400 and (owner is None or d < owner[0]):
                owner = (d, m)
        if owner is not None:
            m = owner[1]
            m[1] = HANDLED.get(name, name)
            m[2] = name
        else:
            marks.append([pos, HANDLED.get(name, name), name])
    marks.sort()
    return [(pos, kind) for pos, kind, _ in marks]


def parse_scripts(b, ref_names=None):
    marks = merged_marks(b)
    toks = tokens(b)
    out = []
    for m, (start, kind) in enumerate(marks):
        stop = marks[m + 1][0] if m + 1 < len(marks) else len(b)
        out.append(parse_region(b, toks, start, stop, kind, ref_names))
    return out


def main():
    env = UnityPy.load(os.path.join(DATA, "resources.assets"))
    gen = TypeTreeGenerator("2022.2.11f1")
    gen.load_local_dll_folder(os.path.join(DATA, "Managed"))
    env.typetree_generator = gen
    out = {}
    problems = []
    for o in env.objects:
        if o.type.name != "MonoBehaviour":
            continue
        try:
            mb = o.parse_monobehaviour_head()
            s = mb.m_Script.deref_parse_as_object()
            if s.m_ClassName != "BattleInfo":
                continue
            d = o.read()
        except Exception:
            continue
        nm = str(getattr(d, "m_Name", ""))
        conds = list(getattr(d, "conditionEvents", []) or [])
        if not conds:
            continue
        b = bytes(d.serializationData.SerializedBytes)
        ref_names = []
        for ref in (getattr(d.serializationData, "ReferencedUnityObjects", []) or []):
            try:
                ref_names.append(str(getattr(ref.deref_parse_as_object(), "m_Name", "")))
            except Exception:
                ref_names.append("")
        scripts = parse_scripts(b, ref_names)
        events = []
        need = 0
        for c in conds:
            t = int(getattr(c, "type", -1))
            turn = int(getattr(c, "intParam", -1))
            idxs = [int(x) for x in (getattr(c, "scriptsIndex", []) or [])]
            need = max([need] + [i + 1 for i in idxs])
            picked = [scripts[i] for i in idxs if 0 <= i < len(scripts)]
            events.append({"when": WHEN.get(t, str(t)), "turn": turn, "scripts": picked})
        if len(scripts) < need:
            problems.append((nm, len(scripts), need))
            # 少解析到的脚本补 unknown 占位，保证 scriptsIndex 与前端取到的位置不错位。
            scripts.extend({"kind": "unknown"} for _ in range(need - len(scripts)))
        for e in events:
            for sc in e["scripts"]:
                if sc["kind"] == "talk" and not any(x["text"] for x in sc["lines"]):
                    problems.append((nm + " 空对白", len(scripts), need))
                    break
        out[nm] = {
            "failedKeepScene": bool(getattr(d, "isFailedNotBackToTitle", 0)),
            "tempTeam": bool(getattr(d, "isTempTeam", 0)),
            "thirds": len(getattr(d, "thirds", []) or []),
            "withDrawnRate": int(getattr(d, "withDrawnRate", 0)),
            "events": events,
        }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1, sort_keys=True)
    print("battles", len(out), "->", OUT)
    print("problems", len(problems))
    for p in problems:
        print("   ", p)


if __name__ == "__main__":
    main()
