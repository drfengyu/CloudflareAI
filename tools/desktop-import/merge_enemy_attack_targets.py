"""把 data/desktop_enemies.json 里敌人 `attackTargets`（原版 BattleCharacterData.attackTargets，
CharacterData 优先攻击目标）并入 content.json 的 enemyStats。

原版 `AttackAI.Select`：`Character.EnemyPriorityAttackTargets` 非空时，先在我方队伍里
找第一个「在列表内且存活」的角色改打他，否则才按默认随机目标。
"""
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
src = os.path.join(ROOT, "data", "desktop_enemies.json")
dst = os.path.join(ROOT, "public", "game-assets", "kongming", "content.json")

with open(src, encoding="utf-8") as f:
    enemies = json.load(f)
with open(dst, encoding="utf-8") as f:
    content = json.load(f)

hit = 0
for battle, rows in content.get("enemyStats", {}).items():
    desk = enemies.get(battle) or []
    for i, row in enumerate(rows):
        if not row or i >= len(desk):
            continue
        tg = (desk[i] or {}).get("attackTargets")
        if tg:
            row["attackTargets"] = tg
            hit += 1

with open(dst, "w", encoding="utf-8") as f:
    json.dump(content, f, ensure_ascii=False, separators=(",", ":"))
print("patched enemies:", hit)