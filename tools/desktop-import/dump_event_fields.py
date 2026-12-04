import UnityPy, os, sys
from UnityPy.helpers.TypeTreeGenerator import TypeTreeGenerator

DATA = r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"
level = int(sys.argv[1])
wanted = set(sys.argv[2].split(","))
env = UnityPy.load(os.path.join(DATA, f"level{level}"))
gen = TypeTreeGenerator("2022.2.11f1")
gen.load_local_dll_folder(os.path.join(DATA, "Managed"))
env.typetree_generator = gen


def cls_of(o):
    mb = o.parse_monobehaviour_head()
    s = mb.m_Script.deref_parse_as_object()
    return (s.m_Namespace + "." if s.m_Namespace else "") + s.m_ClassName


for o in env.objects:
    if o.type.name != "MonoBehaviour":
        continue
    try:
        if cls_of(o) != "Tstd2.Lua.QuestEvent":
            continue
        d = o.read()
    except Exception as e:
        continue
    eid = str(getattr(d, "eventId", "")).strip()
    if eid not in wanted:
        continue
    try:
        go = d.m_GameObject.deref_parse_as_object()
        gname = go.m_Name
    except Exception:
        gname = "?"
    print("EVENT", eid, "GO", gname)
    for attr in ("when", "transitionWhen", "showCondition", "hideCondition",
                 "IsStartHide", "IsHideAfterFinish", "eventType", "refreshEvents",
                 "talkRadius", "triggerRadius", "radius"):
        try:
            print("    ", attr, "=", getattr(d, attr))
        except Exception:
            pass
    print()
