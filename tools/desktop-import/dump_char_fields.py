import UnityPy, os, sys
from UnityPy.helpers.TypeTreeGenerator import TypeTreeGenerator

DATA = r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"
fn = sys.argv[1]
name_wanted = sys.argv[2]
env = UnityPy.load(os.path.join(DATA, fn))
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
        cls = cls_of(o)
        if not (cls.endswith("CharacterData") or cls.endswith("LevelData") or cls.endswith("GameConfig")):
            continue
        d = o.read()
    except Exception:
        continue
    try:
        nm = d.m_Name
    except Exception:
        nm = getattr(d, "characterName", "")
    if name_wanted and name_wanted not in str(nm):
        continue
    print("CLASS", cls, "NAME", nm)
    for attr in dir(d):
        if attr.startswith("_"):
            continue
        try:
            v = getattr(d, attr)
        except Exception:
            continue
        if callable(v) or attr in ("m_GameObject", "m_Script"):
            continue
        if attr.startswith("m_") and attr not in ("m_Name",):
            continue
        try:
            print("   ", attr, "=", v)
        except Exception:
            pass
    print()
