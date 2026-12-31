import attackFrameCounts from "./attack-frames.json";
import battleSpriteData from "./battle-sprites.json";
import eventChildData from "./event-children.json";
import eventSpawnData from "./event-spawn.json";
import npcMotionData from "./npc-motion.json";
import npcNameData from "./npc-names.json";
import npcPaletteData from "./npc-palette.json";
import npcPositionData from "./npc-positions.json";
import shopNpcData from "./shop-npcs.json";
import { installCouponRoom, isCouponRoomLevel } from "./coupon-room";
import { COMPLETION_PALETTES, completionNpcFor } from "./completion-npcs";
import { EXTRA_EQUIPMENT } from "./extra-equipment";
import { patchMissingStoryEvents } from "./missing-events";
import { patchSceneLinks } from "./scene-links";

export interface CharacterData {
  id: number;
  name: string;
  style: string;
  source: string;
  critRate: number;
  critPower: number;
  fixedHp: number;
  weapon: number;
  terrain: number;
  readyX: number;
  stats: number[]; // Hp, Mp, Atk, Def, Str, Ler, Spd
  hpLevel: string | null;
  skills: string[];
  profile: string | null;
  modelTexture: string | null;
}

export interface ModelPalette {
  first: number[];
  second: number[];
  use3?: boolean;
  three?: number[];
  name?: string;
  texture?: string;
}

export interface EquipmentData {
  id: number;
  name: string;
  equipType: number;
  attackCount: number;
  weaponType: number;
  stats: number[];
  description: string;
  price: number;
}

export interface ItemData {
  id: number;
  name: string;
  cost: number;
  costPercent: number;
  damageCoef: number;
  damageType: number;
  valueType: number;
  useScope: number;
  targetScope: number;
  heal: boolean;
  resurrect: boolean;
  text: string;
  description: string;
  price: number;
}

export interface SkillData {
  id: number;
  name: string;
  skillName: string;
  lv: number;
  cost: number;
  hitRate: number;
  damageCoef: number;
  damageType: number;
  valueType: number;
  property: number;
  useScope: number;
  targetScope: number;
  heal: boolean;
  resurrect: boolean;
  text: string;
  normalText: string;
  buffs: unknown[];
}

export interface BattleData {
  name: string;
  type: number;
  terrain: number;
  property: number;
  cityDef: number;
  hasCityDef: boolean;
  money: number;
  exp: number;
  startAttack: number;
  formation: string;
  enemies: string[];
  random: boolean;
  randomNum: number;
  auto: boolean;
  scripts: string[];
}

/** 原版 BattleDialogueInfo：index 0 用 name，正数我方第 N 人，负数敌方第 |N| 人。 */
export interface BattleLine {
  index: number;
  our: boolean;
  name: string;
  text: string;
}

/** 原版 BattleInfo.conditionEvents -> scripts 里的单个 DynamicScript。 */
export interface BattleEventScript {
  kind: "talk" | "dead" | "end" | "addItems" | "addRole" | string;
  lines?: BattleLine[];
  ids?: number[];
  type?: number;
  /** BattleAddItemsDynamicScript：奖励物品名与数量。 */
  slots?: { item: string; count: number }[];
  /** BattleAddRoleDynamicScript：加入队伍的原版角色 ID。 */
  roleIds?: number[];
  class?: string;
}

export interface BattleEvent {
  when: "start" | "end" | "turnStart" | "turnEnd" | string;
  turn: number;
  scripts: BattleEventScript[];
}

/** 战斗附加信息（原版 BattleInfo 的 conditionEvents / 战败处理字段）。 */
export interface BattleExtra {
  failedKeepScene: boolean;
  tempTeam: boolean;
  thirds: number;
  withDrawnRate: number;
  events: BattleEvent[];
}

export interface FormationData {
  id: number;
  name: string;
  formationName: string;
  cost: number;
  useScope: number;
  useTerrain: number;
  positions: { OriginPos: number }[];
  flatMags: { attack: number; getHurt: number; buffs: unknown[] }[];
  nonFlatMags?: unknown;
}

export interface ChapterData {
  id: number;
  order: string;
  name: string;
  hpList: number[];
  str: number;
  ler: number;
  spd: number;
  attack: number;
  defense: number;
  exp: number;
  money: number;
  solidRatio: number;
  changeTo: string;
  stay: string[];
  generals: string[];
}

export interface HpLevelData {
  name: string;
  lv1: number;
  deltas: number[];
}

export interface StartConfig {
  characters: string[];
  npcCharacters: string[];
  alternateCharacters: string[];
  adviserIndex: number;
  lv: number;
  maxMp: number;
  exp: number;
  money: number;
  meetEnemyRatio: number;
  defaultFormation: string;
  inventory: { slots: { item: string; count: number }[] };
  formations: string[];
}

export interface EnemyStat {
  name: string;
  tag: string;
  maxHp: number;
  hp: number;
  maxMp: number;
  atk: number;
  def: number;
  character: string | null;
  model: string | null;
  enemySkills: string | null;
  award: string | null;
  skills: (string | null)[];
  /** 原版 `BattleCharacterData.attackTargets`：Character 优先攻击目标（神秘将军 → 颜良 / 文丑）。 */
  attackTargets?: { id: number; name: string }[];
  /** 黄巾战役等低起点剧情线可指定本场敌军星级（缺省仍按原版规则固定最高星）。 */
  star?: number;
}

export interface EnemySkillData {
  name: string;
  maxMp: number;
  skills: string[];
  formations: string[];
}

export interface Content {
  characters: CharacterData[];
  battles: BattleData[];
  enemyStats?: Record<string, (EnemyStat | null)[]>;
  equipment: EquipmentData[];
  items: ItemData[];
  shops: { name: string; items: string[] }[];
  parameters?: Record<string, Record<string, string[]>>;
  chapters: ChapterData[];
  skills: SkillData[];
  formations: FormationData[];
  exp: { levels: { exp: number; next: number; skills: string[]; formations: string[] }[] };
  hpLevels: HpLevelData[];
  enemySkills?: EnemySkillData[];
  awards: { name: string; money: number; exp: number; items: (string | null)[] }[];
  start: StartConfig;
}

export interface SceneEvent {
  id: string;
  when: number;
  pos: [number, number];
  /** 原版 `QuestEvent.gateway`（TransitionEntrance 入口对象）的世界坐标。 */
  gateway?: [number, number];
  go: number;
  params: number[];
  names: { name: string; profile: string }[];
  show: string;
  hide: string;
  chapter: string | null;
  battles: string[];
  startHide: boolean;
  hideAfter: boolean;
  model?: string | null;
}

export interface Scene {
  level: number;
  id: string;
  name: string;
  /** 原版 `SceneData.backgroundMusic` 的 AudioClip 名；场景切换时按原名播放 OGG。 */
  bgm?: string | null;
  /** `SceneData.sceneName` 的旧名字；改版包里部分场景名被复用过，保留给旧传送点兼容。 */
  legacyName?: string;
  /** `fg` 是原版 `Foreground` 图层单独导出的透明覆盖层，画在角色之上。 */
  map: { src: string; fg?: string; x: number; y: number; w: number; h: number; scale: number } | null;
  blockedMask: string | null;
  boxes: number[][];
  events: SceneEvent[];
  npcs: { pos: [number, number]; name: string; profile: string; model: string | null }[];
  transitions: { pos: [number, number]; type: number; scene: string; tag: string; destTag: number; when: number }[];
  destinations: {
    pos: [number, number];
    tag: string;
    destTag: number;
    /** 原版 SceneTransitionDestination.direction（入场朝向）。 */
    dir?: [number, number];
    /** 原版 SceneTransitionDestination.isPermutation（队伍是否纵向排开）。 */
    perm?: boolean;
  }[];
  chests: { id: string; pos: [number, number]; money: number; items: { name: string; count: number }[]; show: boolean; refresh: boolean }[];
  start: [number, number] | null;
  previous: string;
  isWorld: boolean;
  isCave: boolean;
  terrain: number;
  /** 黄巾战役等自建野外场景：允许触发野外遭遇战（即使不是原版洞窟/大地图）。 */
  wild?: boolean;
  hasBoat: boolean;
}

export interface GameData {
  content: Content;
  scenes: Scene[];
  lua: Record<string, string>;
  characters: Map<string, CharacterData>;
  palettes: Map<string, ModelPalette>;
  equipment: Map<string, EquipmentData>;
  items: Map<string, ItemData>;
  skills: Map<string, SkillData>;
  formations: Map<string, FormationData>;
  battles: Map<string, BattleData>;
  battleEvents: Map<string, BattleExtra>;
  scenesByName: Map<string, Scene[]>;
  hpLevels: Map<string, HpLevelData>;
  enemySkills: Map<string, EnemySkillData>;
}

let cached: Promise<GameData> | null = null;

const DATA_FETCH_TIMEOUT_MS = 8000;

/** 单个数据文件带超时重试；此前任一 fetch 挂起会让「展开舆图」无限转圈，且失败后缓存的是 rejected Promise，刷新重试也无法恢复。 */
async function fetchJsonAsset<T>(url: string, optional = false): Promise<T> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DATA_FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timer);
    }
  }
  if (optional) return {} as T;
  throw lastError instanceof Error ? lastError : new Error(`资源加载失败：${url}`);
}

interface YtContentPatch {
  characters?: CharacterData[];
  equipment?: EquipmentData[];
  items?: ItemData[];
  battles?: Content["battles"];
  enemyStats?: Record<string, unknown>;
  palettes?: Record<string, ModelPalette>;
}

export function loadGameData(): Promise<GameData> {
  if (cached) return cached;
  cached = (async () => {
    const [content, sceneListRaw, luaRaw, palettesRaw, battleEventsRaw, ytScenesRaw, ytLuaRaw, ytPatchRaw, ytBattleEventsRaw] = await Promise.all([
      fetchJsonAsset<Content>("/game-assets/kongming/content.json"),
      fetchJsonAsset<Scene[]>("/game-assets/kongming/scenes.json"),
      fetchJsonAsset<Record<string, string>>("/game-assets/kongming/lua.json"),
      fetchJsonAsset<Record<string, ModelPalette>>("/game-assets/kongming/palettes.json"),
      fetchJsonAsset<Record<string, BattleExtra>>("/game-assets/kongming/battle-events.json", true),
      // 黄巾起义 · 乱世浮沉（真剧情线活动数据，独立目录，不改原版 JSON）
      fetchJsonAsset<Scene[]>("/game-assets/kongming/yt/scenes.json"),
      fetchJsonAsset<Record<string, string>>("/game-assets/kongming/yt/lua.json"),
      fetchJsonAsset<YtContentPatch>("/game-assets/kongming/yt/content-patch.json"),
      fetchJsonAsset<Record<string, BattleExtra>>("/game-assets/kongming/yt/battle-events.json", true),
    ]);
    // 旧「黄巾起义」限时活动（level 900 四幕连战）已下线：场景/脚本/战斗一并移除。
    const sceneList = sceneListRaw.filter((s) => s.level !== 900);
    const lua: Record<string, string> = {};
    for (const [k, v] of Object.entries(luaRaw)) if (!/^9000[1-5]\.lua$/.test(k)) lua[k] = v;
    for (const [k, v] of Object.entries(ytLuaRaw)) lua[k] = v;
    const scenes = patchSceneLinks(installCouponRoom(patchMissingStoryEvents([...sceneList, ...ytScenesRaw])));
    const palettes = new Map(Object.entries(palettesRaw));
    for (const [k, v] of Object.entries(ytPatchRaw.palettes ?? {})) palettes.set(k, v);
    const characters = new Map<string, CharacterData>();
    for (const s of scenes) {
      if (s.map?.src?.startsWith("/kongming/")) {
        s.map.src = s.map.src.replace("/kongming/", "/game-assets/kongming/");
      }
      if (s.map?.fg?.startsWith("/kongming/")) {
        s.map.fg = s.map.fg.replace("/kongming/", "/game-assets/kongming/");
      }
    }
    for (const c of content.characters) if (c.name && !characters.has(c.name)) characters.set(c.name, c);
    // Later entries from sharedassets0 win (they contain the playable leader data).
    for (const c of content.characters) if (c.name) characters.set(c.name, c);
    // 黄巾起义活动补丁：角色 / 装备 / 物品 / 战斗 / 敌军配置。
    for (const c of ytPatchRaw.characters ?? []) {
      content.characters.push(c);
      if (c.name && !characters.has(c.name)) characters.set(c.name, c);
    }
    const equipment = new Map(content.equipment.map((e) => [e.name, e]));
    // 新增部位装备（护腕 / 战靴 / 佩饰）及其暴击、闪避加成。
    // 仅注册进装备表供背包 / 装备 / 打造使用；武器店与商城均不售卖这三个部位。
    content.equipment.push(...EXTRA_EQUIPMENT);
    for (const e of EXTRA_EQUIPMENT) equipment.set(e.name, e);
    for (const e of ytPatchRaw.equipment ?? []) {
      content.equipment.push(e);
      equipment.set(e.name, e);
    }
    const items = new Map(content.items.map((i) => [i.name, i]));
    for (const it of ytPatchRaw.items ?? []) {
      content.items.push(it);
      items.set(it.name, it);
    }
    const skills = new Map(content.skills.map((s) => [s.name, s]));
    const formations = new Map(content.formations.map((f) => [f.name, f]));
    for (const key of Object.keys(content.enemyStats ?? {})) {
      if (/^900[1-4]-/.test(key)) delete (content.enemyStats as Record<string, unknown>)[key];
    }
    content.battles = content.battles.filter((b) => !/^900[1-4]-/.test(b.name));
    for (const b of ytPatchRaw.battles ?? []) content.battles.push(b);
    for (const [k, v] of Object.entries(ytPatchRaw.enemyStats ?? {})) {
      (content.enemyStats as Record<string, unknown>)[k] = v;
    }
    const battles = new Map(content.battles.map((b) => [b.name, b]));
    const battleEvents = new Map<string, BattleExtra>(Object.entries(battleEventsRaw ?? {}));
    for (const [k, v] of Object.entries(ytBattleEventsRaw ?? {})) battleEvents.set(k, v);
    const hpLevels = new Map(content.hpLevels.map((h) => [h.name, h]));
    const enemySkills = new Map((content.enemySkills ?? []).map((e) => [e.name, e]));
    const scenesByName = new Map<string, Scene[]>();
    for (const s of scenes) {
      for (const key of [s.name, s.legacyName]) {
        if (!key) continue;
        // 原版复制场景的旧名形如「徐州#25」「徐州#30」，只是导出时的场景
        // 资产编号，不能截成「徐州」注册成正式别名，否则选「徐州」时会把
        // 宛城/洛阳等几十个场景都当成候选。
        if (key !== s.name && key.includes("#")) continue;
        const base = key.split("#")[0];
        const list = scenesByName.get(base) ?? [];
        if (!list.includes(s)) list.push(s);
        scenesByName.set(base, list);
      }
    }
    return { content, scenes, lua, palettes, characters, equipment, items, skills, formations, battles, battleEvents, scenesByName, hpLevels, enemySkills };
  })().catch((error) => {
    // 清掉失败缓存，页面点「重新加载」时才能真正重新请求。
    cached = null;
    throw error;
  });
  return cached;
}

export const CHAPTER_NAMES = ["第一章", "第二章", "第三章", "第四章", "第五章", "第六章", "第七章", "第八章"];

export function chapterName(id: number) {
  return CHAPTER_NAMES[Math.max(0, Math.min(7, id - 1))] ?? `第${id}章`;
}

/**
 * 桌面版 `HpLevelData.Level(lv)` 的原样实现：
 *
 *     num  = lv1 - deltas[0]
 *     num2 = lv / 10
 *     num3 = lv % 10
 *     for i in 0..num2-1: num += 10 * deltas[i]
 *     return num + num3 * deltas[num2]
 *
 * 不是「每 10 级加一次 delta」的近似版。1 级 = lv1；2–10 级每级涨
 * deltas[0]，11 级起换 deltas[1]，以此类推。没有 `hpLevel` 的角色沿用
 * `Character.fixedHp`（普通敌将为 0，战斗里由章节数值接管）。
 */
export function hpFor(data: CharacterData | undefined, hpLevels: Map<string, HpLevelData>, lv: number) {
  const levelData = hpLevels.get(data?.hpLevel ?? "");
  if (!levelData) return Math.max(0, data?.fixedHp ?? 0);
  const level = Math.max(1, Math.trunc(lv));
  const deltas = levelData.deltas;
  const tens = Math.floor(level / 10);
  let hp = levelData.lv1 - deltas[0];
  for (let i = 0; i < tens; i++) {
    hp += 10 * (deltas[Math.min(i, deltas.length - 1)] ?? 0);
  }
  const rem = level % 10;
  hp += rem * (deltas[Math.min(tens, deltas.length - 1)] ?? 0);
  return Math.max(0, Math.round(hp));
}

export function equipmentSlot(name: string): number {
  if (/盾/.test(name)) return 3;
  if (/马/.test(name)) return 4;
  if (/盔|帽|头带|冠|巾/.test(name)) return 2;
  if (/甲|衣|袍|铠/.test(name)) return 1;
  return 0;
}

export function priceOf(data: GameData, name: string) {
  return data.equipment.get(name)?.price ?? data.items.get(name)?.price ?? 0;
}

export function spriteForModel(model: string | null | undefined) {
  return model ? `/game-assets/kongming/units_field/${model}.png` : null;
}

const battleSpriteSets = battleSpriteData as { ready: string[]; dead: string[] };
const battleReadyModels = new Set(battleSpriteSets.ready);
const battleDeadModels = new Set(battleSpriteSets.dead);

/** 原版 `BattleReadySprite`：`MoveSprites[readyX, 3]`，行 3 朝右，共两帧。 */
export function battleReadyFrameForModel(
  model: string | null | undefined,
  frame: number,
) {
  if (!model || !battleReadyModels.has(model)) return null;
  return `/game-assets/kongming/units_battle/${model}-${frame % 2}.png`;
}

/** 原版 `DeadSprite`：`Rect(360, 0, 64, 64)`，单独导出为 64×64。 */
export function deathSpriteForModel(model: string | null | undefined) {
  if (!model || !battleDeadModels.has(model)) return null;
  return `/game-assets/kongming/units_dead/${model}.png`;
}

/**
 * 按等级累计原版升级表里已习得的计策/阵形。
 * 原版 `Character.LevelUp(lv)` 从 `ExpData.Level(0)` 累加到 `Level(lv)`，
 * 而 `ExpData.Level(lv)` 取的是 `deltas[lv]`（第 0 行是占位），所以
 * Lv 级要取到第 `lv` 行，1 级就带上 `deltas[1]` 的内容。
 */
export function learnedAtLevel(content: Content, level: number) {
  const upto = Math.min(Math.max(0, level), content.exp.levels.length - 1);
  const rows = content.exp.levels.slice(0, upto + 1);
  const skills: string[] = [];
  const formations: string[] = [];
  for (const row of rows) {
    skills.push(...row.skills);
    formations.push(...row.formations);
  }
  return {
    skills: skills.filter((name, i) => skills.indexOf(name) === i),
    formations: formations.filter((name, i) => formations.indexOf(name) === i),
  };
}

/** 阵形菜单只列出已习得阵形；当前正在使用的阵形始终保留。 */
export function learnedFormationsAtLevel(
  content: Content,
  level: number,
  current?: string | null,
) {
  const learned = new Set(learnedAtLevel(content, level).formations);
  if (current) learned.add(current);
  return content.start.formations.filter((name) => learned.has(name));
}

export function walkStripForModel(model: string | null | undefined) {
  return model ? `/game-assets/kongming/units_field_walk/${model}.png` : null;
}

/** 桌面版 `NPC.MoveSprites` 的漫游参数，按场景 + 事件 id 索引。 */
export interface NpcMotion {
  speed: number;
  wait: number;
  area: [number, number];
  dirs: number[];
  base: [number, number];
  /** 具名武将复用 Character 模型条带。 */
  model?: string;
  /** 通用 NPC 的 8 帧条带名（`npc_walk/<strip>.png`）。 */
  strip?: string;
  /** 静态 NPC 的朝向（SpriteRenderer 帧尾号 / 2：0 下 1 上 2 左 3 右）。 */
  face?: number;
}

/** 同一个事件 id 在场景里可能有多个实例（镇国寺 6 名兵士），键用 `id@格x,格y`。 */
function instanceKey(eventId: string, pos?: number[] | null) {
  return pos ? `${eventId}@${pos[0]},${pos[1]}` : null;
}

/** 券房右柜台（99001r…）在原版数据包没有对应条目，按徐州券房 172 的模板补齐。 */
function isCouponClerkEvent(eventId: string | null | undefined) {
  return Boolean(eventId && /^990\d{2}r$/.test(String(eventId)));
}

const COUPON_CLERK_MOTION: NpcMotion = {
  speed: 0,
  wait: 2,
  area: [0, 0],
  dirs: [0, 1, 2, 3],
  base: [6, 2],
  face: 0,
  strip: "中年",
};

const COUPON_CLERK_PALETTE: ModelPalette = {
  first: [1, 0.6275, 0, 1],
  second: [0.1255, 0, 0.6902, 1],
  three: [0, 0, 0, 0],
  use3: false,
};

export function npcMotionFor(
  level: number | null | undefined,
  eventId: string | null | undefined,
  pos?: number[] | null,
): NpcMotion | null {
  if (level == null || !eventId) return null;
  const table = npcMotionData as unknown as Record<string, Record<string, NpcMotion>>;
  const rows = table[String(level)];
  if (rows) {
    const key = instanceKey(eventId, pos);
    const found = (key ? rows[key] : null) ?? rows[eventId] ?? null;
    if (found) return found;
  }
  if (isCouponRoomLevel(level) && isCouponClerkEvent(eventId)) return { ...COUPON_CLERK_MOTION };
  // 底图静态路人擦除后补回的动态路人（会走、会换帧、按配色着色）。
  const completion = completionNpcFor(level, eventId);
  if (completion) {
    return { speed: 6, wait: 2.5, area: [3, 2], dirs: [0, 1, 2, 3], base: [completion.pos[0], completion.pos[1]], strip: completion.strip };
  }
  // 荥阳小屋 12057（武将）原本因导出丢失事件，npc-motion 里也缺这一条。
  if (level === 32 && String(eventId) === "12057") {
    return { speed: 0, wait: 2.5, area: [0, 0], dirs: [0, 1, 2, 3], base: [8, 4], face: 0, strip: "中年" };
  }
  // 黄巾起义真剧情线（901–937）：原版 npc-motion 没有这批自定义事件，
  // 全部补回动态待机/漫步状态（用事件自身 pos 作为活动中心），避免只画条带第 0 帧变成静态贴图。
  if (level >= 901 && level <= 999 && pos) {
    if (YT_SCRIPT_ONLY_EVENTS.has(String(eventId))) return null;
    const stationary = YT_STATIONARY_EVENTS.has(String(eventId));
    return {
      speed: stationary ? 0 : 3.5,
      wait: 2.6,
      area: stationary ? [0, 0] : [1, 1],
      dirs: [0, 1, 2, 3],
      base: [pos[0], pos[1]],
      face: 0,
    };
  }
  return null;
}

/** 黄巾战役里纯踩格/剧情脚本事件：没有可见主体，不生成漫步状态。 */
const YT_SCRIPT_ONLY_EVENTS = new Set([
  "93006", "93007", "93013", "93063", "93110", "93124", "93125",
  // 第二至第五章开场旁白、关门提示、章节自动旁白（无可见立绘）
  "93201", "93210", "93220", "93222",
  "93301", "93310", "93313", "93320",
  "93401", "93410", "93424",
  "93501", "93510", "93513",
  // 934–937 野外支线开场旁白（无可见立绘）
  "93601", "93611", "93621", "93631",
]);

/** 黄巾战役里应原地待机（播放待机两帧、不四处走）的关键人物 / 守卫；敌方战斗事件不在此列，会巡逻移动。 */
const YT_STATIONARY_EVENTS = new Set([
  "93001", "93003", "93004", "93005", "93064", "93071", "93101", "93102",
  "93120", "93121", "93130",
  "93202", "93230", "93302", "93430", "93520",
]);

/** 原版 NPC GameObject 名尾部的显示名（`NPC(1,-6) 妇女1` → `妇女1`）。 */
export function npcNameFor(
  level: number | null | undefined,
  eventId: string | null | undefined,
  pos?: number[] | null,
): string | null {
  if (level == null || !eventId) return null;
  const completion = completionNpcFor(level, eventId);
  if (completion) return completion.strip;
  const table = npcNameData as unknown as Record<string, Record<string, string>>;
  const rows = table[String(level)];
  if (!rows) return null;
  const key = instanceKey(eventId, pos);
  return (key ? rows[key] : null) ?? rows[eventId] ?? null;
}

/**
 * 原版 `NPC.Palette`（`characterData.modelPalette ?? palette`）的三色配色。
 *
 * 贴图是黑白遮罩：纯白写 `_FirstColor`、纯黑写 `_SecondColor`。之前网页只按
 * 人物名去 `palettes.json` 查，路人 / 兵士没有名字就整块不染色，显示成黑白
 * 剪影；现在按实例导出的配色优先。
 */
export function npcPaletteFor(
  level: number | null | undefined,
  eventId: string | null | undefined,
  pos?: number[] | null,
): ModelPalette | null {
  if (level == null || !eventId) return null;
  const table = npcPaletteData as unknown as Record<string, Record<string, ModelPalette>>;
  const rows = table[String(level)];
  if (rows) {
    const key = instanceKey(eventId, pos);
    const found = (key ? rows[key] : null) ?? null;
    if (found) return found;
  }
  if (isCouponRoomLevel(level) && isCouponClerkEvent(eventId)) return { ...COUPON_CLERK_PALETTE };
  const completion = completionNpcFor(level, eventId);
  if (completion) return { ...COMPLETION_PALETTES[completion.palette] };
  if (level === 32 && String(eventId) === "12057") {
    return { first: [0.4392, 0.8784, 0.4471, 1], second: [0.4706, 0.251, 0, 1], three: [0, 0, 0, 0], use3: false };
  }
  return null;
}

export function npcWalkStripFor(motion: NpcMotion | null): string | null {
  if (!motion) return null;
  if (motion.strip) return `/game-assets/kongming/npc_walk/${motion.strip}.png`;
  return walkStripForModel(motion.model);
}

/**
 * 桌面版场景里 NPC 的 SpriteRenderer 初始坐标。
 *
 * `QuestEvent.pos` 是脚本让 NPC 走过去的格子，不是出场站位；张飞这类角色
 * 开场站在别处、由事件挪过来，网页若直接用 `pos` 会「一开始就站在目标格」。
 */
export function npcStartPos(
  level: number | null | undefined,
  eventId: string | null | undefined,
): [number, number] | null {
  if (level == null || !eventId) return null;
  const table = npcPositionData as unknown as Record<string, Record<string, [number, number]>>;
  const pos = table[String(level)]?.[eventId];
  return pos ? [pos[0], pos[1]] : null;
}

/**
 * 事件脚本以 `SetActive(true, 0)` 开头：桌面版进场景时该 NPC 是隐藏的，
 * 由事件把它放出来再走位。这类 NPC 在触发前不绘制。
 */
export function eventSpawnsOnTrigger(
  level: number | null | undefined,
  eventId: string | null | undefined,
): boolean {
  if (level == null || !eventId) return false;
  const table = eventSpawnData as unknown as Record<string, string[]>;
  return (table[String(level)] ?? []).includes(String(eventId));
}

export interface EventChild {
  pos: [number, number];
  sprite: string;
  name: string;
  active: boolean;
  kids?: number;
}

export interface EventChildSet {
  root: [number, number];
  children: EventChild[];
}

/** 原版 QuestEvent 根节点下的子 NPC（用于 MoveTo/SetActive/ChangeDirection 的 childIndex）。 */
export function eventChildrenFor(
  level: number | null | undefined,
  eventId: string | null | undefined,
): EventChildSet | null {
  if (level == null || !eventId) return null;
  const table = eventChildData as unknown as Record<string, Record<string, EventChildSet>>;
  return table[String(level)]?.[String(eventId)] ?? null;
}

export interface ShopNpc {
  image: string;
  pos: [number, number];
  name: string;
  /** 店主对应的场景事件 id；只对该事件绘制店主，避免同场景其他事件被顶替。 */
  event: string;
}

/** 桌面版店铺里独立的店主 GameObject（老板/老板娘），按场景 level 取。 */
export function shopNpcFor(level: number | null | undefined): ShopNpc | null {
  if (level == null) return null;
  const table = shopNpcData as unknown as Record<string, ShopNpc>;
  const found = table[String(level)];
  if (found) return found;
  if (isCouponRoomLevel(level)) {
    return {
      image: "/game-assets/kongming/shopkeepers/clerk-7.png",
      pos: [3, 2],
      name: "券商",
      event: String(99000 + (level - 171)),
    };
  }
  return null;
}

/**
 * 桌面版 `Character.AttackSprites` 的帧序：贴图从 x=424 起每 64px 一帧，
 * 2 帧时按 [1,0] 播放；3 帧时原版逐个 Insert 再 Reverse，实际为 [2,0,1]。
 * 没有攻击帧的模型（48/60px 的小图）退回待机动作。
 */
export function attackSequenceForModel(model: string | null | undefined): number[] {
  if (!model) return [];
  const count = (attackFrameCounts as Record<string, number>)[model] ?? 0;
  if (count <= 0) return [];
  if (count === 1) return [0];
  if (count === 2) return [1, 0];
  const order = [count - 1];
  for (let i = 0; i < count - 1; i++) order.push(i);
  return order;
}

export function attackFrameForModel(
  model: string | null | undefined,
  frame: number,
) {
  return model && frame >= 0
    ? `/game-assets/kongming/units_attack/${model}-${frame}.png`
    : null;
}

/** 桌面版店铺事件自带的 48×48 店主头像，与武将立绘分开导出。 */
const SHOP_FACE_PROFILES = new Set(["蔡", "武器店老板", "费诗", "陈宫（2）", "蒋琬"]);

export function shopFaceForProfile(profile: string | null | undefined) {
  if (!profile || !SHOP_FACE_PROFILES.has(profile)) return null;
  return `/game-assets/kongming/shopfaces/${profile}.png`;
}

export function faceForProfile(profile: string | null | undefined) {
  if (!profile) return null;
  const pinyin: Record<string, string> = {
    刘备: "liubei", 关羽: "guanyu", 张飞: "zhangfei", 诸葛亮: "zhugeliang", 曹操: "caocao",
    赵云: "zhaoyun", 孙权: "sunquan", 周瑜: "zhouyu", 吕布: "lvbu", 董卓: "dongzhuo",
  };
  if (pinyin[profile]) return `/game-assets/kongming/portraits/${pinyin[profile]}.gif`;
  return `/game-assets/kongming/faces/${profile}.png`;
}
