import type { Scene, SceneEvent } from "./data";
import { COMPLETION_NPCS } from "./completion-npcs";

/**
 * 原版导出时 `QuestEvent` 的 TypeTree 读取失败会被静默跳过，导致第二章
 * 白马坡营寨（魏续 / 乐进）和过五关沿途关卡（孔秀 / 韩福 / 秦琪 /
 * 夏侯惇 / 周仓 / 张飞 / 蔡阳 / 郭图）以及荥阳小屋（王植）的战斗事件
 * 没有进入 scenes.json。这里按原版 level3 / level32 原始字节解析结果补回。
 *
 * 除了 `battles`，`params` / `show` / `hide` / `when` 也必须保留：
 * 21.lua 战斗胜利后会把 `EventParameters()` 里的旗标写进存档，后续关卡
 * 与 12006 神秘将军战都依赖这些旗标。
 */
const CHAPTER_TWO = "第二章";

type StoryEventInit = Omit<SceneEvent, "chapter" | "params" | "names" | "startHide" | "hideAfter"> & {
  params?: Array<string | number>;
  names?: { name: string; profile: string }[];
  startHide?: boolean;
  hideAfter?: boolean;
};

function storyEvent(init: StoryEventInit): SceneEvent {
  return {
    ...init,
    params: (init.params ?? []) as unknown as number[],
    names: init.names ?? [],
    chapter: CHAPTER_TWO,
    startHide: init.startHide ?? true,
    hideAfter: init.hideAfter ?? true,
  };
}

const WORLD_MAP_EVENTS: SceneEvent[] = [
  // 白马坡：渡口登岸后依次经过三道栅栏营寨。
  storyEvent({
    id: "21",
    when: 3,
    pos: [86, 64],
    go: 92001,
    params: ["12001_1"],
    show: "12001",
    hide: "12001_1",
    battles: ["2-魏续战"],
  }),
  storyEvent({
    id: "21",
    when: 3,
    pos: [84, 53],
    go: 92002,
    params: ["12001_2"],
    show: "12001",
    hide: "12001_2",
    battles: ["2-乐进战"],
  }),
  // 关羽过五关：各关隘路口（触发后写入 12050_x 旗标）。
  storyEvent({
    id: "21",
    when: 3,
    pos: [35, 56],
    go: 92003,
    params: ["12050_1"],
    show: "12008",
    hide: "12050_1",
    battles: ["2-孔秀战"],
  }),
  storyEvent({
    id: "21",
    when: 3,
    pos: [37, 41],
    go: 92004,
    params: ["12050_2"],
    show: "12008",
    hide: "12050_2",
    battles: ["2-韩福战"],
  }),
  storyEvent({
    id: "21",
    when: 3,
    pos: [60, 66],
    go: 92005,
    params: ["12050_5"],
    show: "12008",
    hide: "12050_5",
    battles: ["2-秦琪战"],
  }),
  storyEvent({
    id: "21",
    when: 1,
    pos: [70, 102],
    go: 92006,
    params: ["12050_6"],
    show: "12008",
    hide: "12050_6",
    battles: ["2-夏侯惇战"],
  }),
  storyEvent({
    id: "21",
    when: 1,
    pos: [85, 102],
    go: 92007,
    params: ["12050_6"],
    show: "12008",
    hide: "12050_6",
    battles: ["2-夏侯惇战"],
  }),
  storyEvent({
    id: "21",
    when: 3,
    pos: [76, 112],
    go: 92008,
    params: ["12050_7"],
    show: "12008",
    hide: "12050_7",
    battles: ["2-周仓战"],
  }),
  storyEvent({
    id: "21",
    when: 3,
    pos: [133, 125],
    go: 92009,
    params: ["12050_8"],
    show: "12008",
    hide: "12050_8",
    battles: ["2-张飞战"],
  }),
  storyEvent({
    id: "21",
    when: 2,
    pos: [130, 124],
    go: 92010,
    params: ["12101"],
    show: "12050_8",
    hide: "12101",
    battles: ["2-蔡阳战"],
    names: [{ name: "蔡阳", profile: "蔡阳" }],
  }),
  storyEvent({
    id: "21",
    when: 0,
    pos: [99, 140],
    go: 92011,
    params: ["12050_10"],
    show: "12152",
    hide: "12050_10",
    battles: ["2-郭图战"],
  }),
];

const XINGYANG_ROOM_EVENTS: SceneEvent[] = [
  storyEvent({
    id: "12057",
    when: 2,
    pos: [8, 4],
    go: 92012,
    params: ["7"],
    names: [{ name: "武将", profile: "" }],
    show: "12056",
    hide: "",
    battles: ["2-王植战"],
    startHide: false,
    hideAfter: true,
  }),
];

export function patchMissingStoryEvents(scenes: Scene[]): Scene[] {
  const world = scenes.find((s) => s.level === 3);
  if (world) {
    const has = new Set(world.events.map((e) => `${e.id}|${e.when}|${e.pos[0]},${e.pos[1]}|${e.battles[0] ?? ""}`));
    for (const ev of WORLD_MAP_EVENTS) {
      const key = `${ev.id}|${ev.when}|${ev.pos[0]},${ev.pos[1]}|${ev.battles[0] ?? ""}`;
      if (has.has(key)) continue;
      world.events.push({ ...ev, pos: [...ev.pos] as [number, number], params: [...ev.params], battles: [...ev.battles], names: ev.names.map((n) => ({ ...n })) });
    }
  }
  const room = scenes.find((s) => s.level === 32);
  if (room && !room.events.some((e) => e.id === "12057")) {
    for (const ev of XINGYANG_ROOM_EVENTS) {
      room.events.push({ ...ev, pos: [...ev.pos] as [number, number], params: [...ev.params], battles: [...ev.battles], names: ev.names.map((n) => ({ ...n })) });
    }
  }
  // 冀州东南村（第二章村庄，level22）的 5 名村民原版把可见条件写成 show="12008"。
  // 12008 只有在文丑战结束、袁绍把主角送去宛城关羽居时才写入，正常第二章流程里
  // 这些 NPC 一直被隐藏，底图上却保留着无法对话的蓝色/未着色静贴图。这里把 5 名
  // 村民改为常显：由动态 NPC 绘制（原版行走图与配色），并按各自的 514xx.lua 播放原版对话。
  const ch2Village = scenes.find((s) => s.level === 22);
  if (ch2Village) {
    const villageNpcs = new Set(["51401", "51402", "51404", "51405", "51406"]);
    for (const ev of ch2Village.events) {
      if (villageNpcs.has(String(ev.id))) {
        ev.show = "";
        ev.startHide = false;
      }
    }
  }
  // 已擦除底图静态小人的村庄 / 营寨：补回对应的常显动态路人事件。
  for (const [levelText, list] of Object.entries(COMPLETION_NPCS)) {
    const scene = scenes.find((s) => s.level === Number(levelText));
    if (!scene) continue;
    for (const npc of list) {
      if (scene.events.some((e) => String(e.id) === npc.event)) continue;
      scene.events.push({
        id: npc.event,
        when: 2,
        pos: [npc.pos[0], npc.pos[1]],
        go: 0,
        params: [],
        names: [],
        show: "",
        hide: "",
        // 常显路人：不限章节（如 level41 荆州村落在第三章才登场，不能沿用第一事件的 null→第二章兜底）。
        chapter: null,
        battles: [],
        startHide: false,
        hideAfter: false,
      });
    }
  }
  return scenes;
}