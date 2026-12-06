import type { Scene } from "./data";

/**
 * 修原始 scene 导出里断掉的传送链。
 *
 * 桌面版室内换层（楼上/楼下）的 `m_SceneName` 常常是空串，导出后落到默认值
 * `Title`：人在关定家走上楼梯就被送进标题场景，看起来像“出门异常”。
 * 判定依据是目标场景名不存在、但本场景 `destinations` 里正好有同名 tag
 * ——这就是同场景换层，改回本场景即可；确实没有目标的（测试点 `Test`）直接停用。
 */
export function patchSceneLinks(scenes: Scene[]): Scene[] {
  const names = new Set(scenes.map((s) => s.name));
  for (const scene of scenes) {
    for (const t of scene.transitions) {
      if (!t.scene || names.has(t.scene)) continue;
      const sameSceneTag = (scene.destinations ?? []).some((d) => d.tag && d.tag === t.tag);
      if (sameSceneTag) {
        t.scene = scene.name;
      } else {
        // 目标场景根本不存在（导出遗留的 Test 之类的占位），不能让它把玩家踢出游戏。
        t.when = 0;
      }
    }
  }
  return scenes;
}
