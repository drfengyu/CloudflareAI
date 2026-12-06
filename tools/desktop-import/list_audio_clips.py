from __future__ import annotations
import glob
import os
import UnityPy

DATA = r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"

names = {}
for path in sorted(glob.glob(os.path.join(DATA, "*.assets"))) + sorted(glob.glob(os.path.join(DATA, "*.resource"))):
    try:
        env = UnityPy.load(path)
    except Exception as e:
        print("skip", os.path.basename(path), e)
        continue
    for o in env.objects:
        if o.type.name != "AudioClip":
            continue
        try:
            d = o.read_typetree()
            name = str(d.get("m_Name") or "")
        except Exception:
            name = "?"
        names.setdefault(name, []).append(os.path.basename(path))

print("AudioClip 总数", len(names))
for k in sorted(names):
    print(" ", k, "->", names[k][0])
