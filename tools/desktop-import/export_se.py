"""把原版 AudioClip 里的战斗/计策音效导出成 wav，供网页端按属性播放。

桌面版 `resources.assets` 里有 Fire / Water / Stone / Heal / Resurrect / Skill
等 SE，原来网页用 WebAudio 合成了一个通用 `cast`，音色和原版完全不同。
"""
from __future__ import annotations

import os
import UnityPy

DATA = r"D:\Github\民间改版学习\Windows64_v1.0.5\Windows_v1.0.5\tstd2_Data"
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "game-assets", "kongming", "se"))

WANTED = {
    "Fire", "Water", "Stone", "Heal", "Resurrect", "Skill", "Thunder",
    "Attack_Player", "Attack_Enemy", "Attack_Crit", "Attack_Miss",
    "Attack_Hurt", "Attack_Crit_Hurt", "Block", "Dead", "Defense",
    "Level_Up", "Money", "Cursor", "Confirm", "Door", "Boat", "Poisonous",
    "Battle_Start", "Battle_Victory", "Battle_Failed", "Important", "Save",
    "Gunpowder1", "Gunpowder2", "Sluice", "太鼓", "宝箱", "ブザー",
}


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    env = UnityPy.load(os.path.join(DATA, "resources.assets"))
    written = []
    for obj in env.objects:
        if obj.type.name != "AudioClip":
            continue
        try:
            clip = obj.read()
            name = str(getattr(clip, "m_Name", "") or "")
        except Exception:
            continue
        if name not in WANTED:
            continue
        samples = getattr(clip, "samples", None) or {}
        for inner, raw in samples.items():
            safe = name
            path = os.path.join(OUT, f"{safe}.wav")
            with open(path, "wb") as fh:
                fh.write(raw)
            written.append((safe, len(raw)))
    print("导出", len(written), "个音效 ->", OUT)
    for name, size in sorted(written):
        print("  ", name, size)


if __name__ == "__main__":
    main()
