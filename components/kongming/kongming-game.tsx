"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import effectsMetaJson from "../../public/game-assets/kongming/effects.json";
import {
  CHAPTER_NAMES,
  attackFrameForModel,
  attackSequenceForModel,
  battleReadyFrameForModel,
  chapterName,
  deathSpriteForModel,
  equipmentSlot,
  eventChildrenFor,
  eventSpawnsOnTrigger,
  faceForProfile,
  hpFor,
  learnedAtLevel,
  learnedFormationsAtLevel,
  loadGameData,
  npcMotionFor,
  npcNameFor,
  npcPaletteFor,
  npcStartPos,
  npcWalkStripFor,
  shopFaceForProfile,
  shopNpcFor,
  spriteForModel,
  walkStripForModel,
  type ChapterData,
  type CharacterData,
  type Content,
  type EnemyStat,
  type EnemySkillData,
  type EquipmentData,
  type EventChild,
  type FormationData,
  type GameData,
  type ItemData,
  type ModelPalette,
  type Scene,
  type SceneEvent,
  type SkillData,
} from "@/lib/kongming/data";
import { LuaRuntime } from "@/lib/kongming/lua";
import { isCouponEventId } from "@/lib/kongming/coupon-room";
import {
  DEFAULT_KONGMING_GAME_ACTIVITIES,
  kongmingGameActivityClosedText,
  kongmingGameActivityWindow,
  type KongmingCouponGoldOffer,
  type KongmingGameActivities,
  type KongmingGameActivitySchedule,
  type KongmingGoldTcrOffer,
} from "@/lib/kongming/activity-config";
import {
  SEASON_TIERS,
  hanjuSeasonProgressLabel,
  hanjuSeasonTier,
  makeSeasonRecord,
  normalizeSeasonSettled,
  seasonRecordText,
  seasonRewardItemsText,
  seasonSettlementToast,
  towerSeasonTier,
  ytSeasonProgressLabel,
  ytSeasonTier,
  type SeasonSettlementRecord,
  type SeasonSettledMap,
} from "@/lib/kongming/activity-season";
import {
  buyKongmingMallOfferAction,
  exchangeKongmingGoldForTcrAction,
  redeemKongmingGoldAction,
} from "@/app/kongming/actions";
import {
  MALL_FREE_REFRESH_PER_DAY,
  MALL_REFRESH_OFFER_ID,
  MALL_REFRESH_TICKET_COST,
  MALL_SHARD_COST,
  MALL_TAB_DESC,
  MALL_TABS,
  hashSeed,
  mallCouponOfferId,
  mallNextSeed,
  mallShelfFor,
  weaponShopTierOf,
  type MallEquipInfo,
  type MallOffer,
  type MallShelfInput,
  type MallTab,
} from "@/lib/kongming/mall";
import {
  HANJU_CLEAR_ITEMS,
  HANJU_CLEAR_MONEY,
  HANJU_EXCLUDED,
  HANJU_PLAYER,
  createHanjuGame,
  hanjuCityCounts,
  hanjuHashSeed,
  hanjuPlayerGenerals,
  normalizeHanjuState,
  type HanjuChar,
  type HanjuState,
} from "@/lib/kongming/hanju";
import { HanjuStage } from "./hanju-stage";
import {
  YT_ARCS,
  YT_CHAPTERS,
  YT_CHAPTER_MAP,
  YT_IDENTITIES,
  YT_IDENTITY_MAP,
  YT_RANKS,
  normalizeYtCampaign,
  rollYtHeroShardDrop,
  ytCompleteChapter,
  ytCreateCampaign,
  ytGradeOf,
  ytGradeStatus,
  ytHasOpenNext,
  ytHeroCharacterStats,
  ytOpenChaptersDone,
  ytProgressLabel,
  ytRankForKills,
  ytRankIndex,
  ytRankOf,
  ytKillsToNextRank,
  ytRollIdentity,
  ytUniqueRanksFor,
  YT_ENEMY_MAX_STAR,
  YT_ENEMY_MIN_STAR,
  ytWildPoolFor,
  ytWildStarRangeFor,
  type YtCampaignSnapshot,
  type YtCampaignState,
  type YtChapterId,
  type YtIdentityId,
  type YtParkedMain,
  type YtRankId,
} from "@/lib/kongming/yt-campaign";
import { YtCampaignPanel } from "./yt-campaign-panel";
import {
  EXTRA_EQUIP_SLOTS,
  EXTRA_FORGE_GOLD,
  EXTRA_FORGE_PARTS,
  EQUIP_SLOT_COUNT,
  EQUIP_TYPE_LABELS,
  equipCrit,
  equipDodge,
  equipSummary,
} from "@/lib/kongming/extra-equipment";
import {
  addEquipFragment,
  equipFragmentCountOf,
  equipFragmentSynthCount,
  normalizeEquipFragments,
  rollTowerEquipFragment,
  TOWER_EQUIP_FRAGMENT_CHANCE,
} from "@/lib/kongming/equip-fragment";
import type { ActivityCouponView } from "@/lib/activity/coupons";
import { KongmingCouponPanel } from "./kongming-coupon-panel";
import { gameAudio } from "@/lib/game/audio";
import { SoundToggle } from "@/components/activity/sound-toggle";
import {
  Backpack, BookOpen, CalendarCheck, Castle, ChevronLeft, Coins, Compass, Crown, Flame, Gem, LogOut, RefreshCw, Save, ScrollText, Settings, Shield, ShoppingBag, Sparkles, Swords, Tent, Ticket, Users, type LucideIcon,
} from "lucide-react";
import { TintedSprite, TintedSvgSprite } from "./tinted-sprite";
import { tintSprite } from "@/lib/kongming/tint";
import {
  BAG_SIZE,
  DUP_SOUL_GAIN,
  ENEMY_MAX_STAR,
  GACHA_CHARACTER_RATE,
  GACHA_EXCLUDED,
  GACHA_SINGLE_COST,
  GACHA_SOUL_RARITY_WEIGHTS,
  GACHA_SSR_PITY,
  GACHA_STAR_RATES,
  GACHA_STAT_CAP,
  GACHA_TEN_COST,
  HP_MULT,
  MAX_STAR,
  SHOP_SELL_RATIO,
  SOUL_SYNTH_COST,
  STAR_UP_COST,
  TOWER_ENEMY_MAX_STAR,
  WILD_DROP_CHANCE,
  addToBag,
  bagHasRoom,
  clampStar,
  countInBag,
  normalizeBag,
  rarityOfStats,
  removeFromBag,
  scaleByStar,
  starScale,
  starText,
  type BagSlot,
  type Rarity,
} from "@/lib/kongming/progression";
import {
  DEFAULT_SOUL_FRAGMENT_COST,
  addSoulFragment,
  normalizeSoulFragments,
  pickWildSoulFragment,
  rebaseSoulFragments,
  sanitizeSoulFragmentCost,
} from "@/lib/kongming/soul-fragment";
import styles from "./kongming-game.module.css";

type Screen = "loading" | "title" | "prologue" | "field" | "battle" | "gameover";

/**
 * 原版 level3 的 Water Tilemap 有 4 帧。这里只渲染这层水，不和整张大图
 * 一起重绘；网页按 0.8 秒一帧循环，避免 4fps 的机械闪烁。
 */
type WorldBridgePatch = {
  id: string;
  cells: string[];
  x0: number;
  y0: number;
  w: number;
  h: number;
  unlocked: (flags: Record<string, true>, chapter: number) => boolean;
};

/**
 * 世界地图上原版 City And Door 的桥面格子（12px 瓦片）。水面动画层绘制在底图之上，
 * 因此未解锁的桥会被水面盖住；解锁后这里再把桥面瓦片叠回水面之上，并放行碰撞。
 * 新野桥：13005 刘表把新野送给刘备后才出现；荆州西桥：13007/13008 刘表病危、伊籍指路后才出现。
 */
const WORLD_BRIDGES: WorldBridgePatch[] = [
  { id: "xinye", cells: ["20,19", "21,19"], x0: 20, y0: 19, w: 2, h: 1, unlocked: (f, ch) => ch >= 4 || Boolean(f["13005_1"] || f["13005"] || f["13006"]) },
  { id: "west", cells: ["10,-1", "11,-1"], x0: 10, y0: -1, w: 2, h: 1, unlocked: (f, ch) => ch >= 4 || Boolean(f["13007"] || f["13008"] || f["13008SO"]) },
  { id: "dock", cells: ["-95,-9"], x0: -95, y0: -9, w: 1, h: 1, unlocked: () => true },
  { id: "long", cells: ["-103,13", "-102,13", "-101,13", "-100,13", "-99,13", "-98,13", "-97,13", "-96,13", "-95,13"], x0: -103, y0: 13, w: 9, h: 1, unlocked: () => true },
  { id: "south", cells: ["-2,49", "-1,49", "0,49", "1,49"], x0: -2, y0: 49, w: 4, h: 1, unlocked: () => true },
  { id: "north", cells: ["8,71"], x0: 8, y0: 71, w: 1, h: 1, unlocked: () => true },
];

function WaterOverlay({
  src, x, y, width, height, bridges = [],
}: {
  src: string; x: number; y: number; width: number; height: number;
  bridges?: { href: string; x: number; y: number; width: number; height: number }[];
}) {
  const [frame, setFrame] = useState(0);
  const water = src.endsWith("level3.png");
  useEffect(() => {
    if (!water) return;
    const timer = window.setInterval(() => setFrame((prev) => (prev + 1) % 4), 800);
    return () => window.clearInterval(timer);
  }, [water]);
  if (!water) return null;
  return (
    <>
      <image
        href={`${src.slice(0, -4)}-water-${frame}.png`}
        x={x}
        y={y}
        width={width}
        height={height}
        className={styles.pixel}
        preserveAspectRatio="none"
        pointerEvents="none"
      />
      {bridges.map((b) => (
        <image
          key={b.href}
          href={b.href}
          x={b.x}
          y={b.y}
          width={b.width}
          height={b.height}
          className={styles.pixel}
          preserveAspectRatio="none"
          pointerEvents="none"
        />
      ))}
    </>
  );
}

interface Member {
  key: string;
  name: string;
  id: number;
  profile: string;
  model: string | null;
  level: number;
  /** 每名武将独立结算的经验值（与等级分开记录，待机/后备不随战斗胜利获得）。 */
  exp?: number;
  /** 累计对敌方造成最后一击的击杀数：职位评级唯一依据。 */
  kills?: number;
  hp: number;
  maxHp: number;
  equipment: Record<number, string | null>;
  skills: string[];
  dead: boolean;
  /** 星级 1–5：基础属性 = 原版 × 50%，每升 1 星在当前基础上 +10%，初始 1★。 */
  star?: number;
  /** 常驻招募 / 元神合成的武将：剧情需要占位时优先下阵到待命区。 */
  recruited?: boolean;
  /** 每名武将单独的 8 格随身物品栏，同物品累计数量。 */
  bag?: BagSlot[];
}

type InventorySlot = BagSlot;

type PanelKind =
  | "root"
  | "generals"
  | "roster"
  | "party"
  | "inventory"
  | "equipment"
  | "skills"
  | "formations"
  | "souls"
  | "codex"
  | "forge"
  | "mall"
  | "save"
  | "load"
  | "settings"
  | "checkin"
  | "summon"
  | "tower"
  | "yellowturban"
  | "hanju"
  | "story";

/** 军帐根菜单顺序；末尾“返回”不占 PanelKind。 */
const ROOT_ITEMS: PanelKind[] = [
  "generals",
  "equipment",
  "inventory",
  "skills",
  "formations",
  "mall",
  "save",
  "settings",
];
const ROOT_LABELS = ["部将", "装备", "物品", "谋略", "阵形", "商城", "保存", "设置"];
const ROOT_DESCS = [
  "属性 · 编成 · 元神 · 图鉴",
  "武器 · 防具 · 护具",
  "使用 · 转交 · 查看",
  "计策与谋略点",
  "阵形与站位加成",
  "券兑换 · 元神 · 装备",
  "保存当前征程",
  "音效 · 画面 · 操作",
  "返回游戏",
];
/** 每日签到：按自然周周一至周日发放，每格配物品立绘。 */
const CHECKIN_REWARDS: { item: string; count: number; desc: string; image: string }[] = [
  { item: "赤心丹", count: 2, desc: "回复我方一名武将的兵力，出征必备丹药。", image: "/game-assets/kongming/checkin/01-chixindan.jpg" },
  { item: "铜仙丹", count: 1, desc: "回复我方一名武将较多兵力，并可用于战斗中使用。", image: "/game-assets/kongming/checkin/02-tongxiandan.jpg" },
  { item: "招魂丹", count: 1, desc: "招回一名阵亡武将，至多补充 4000 兵力。", image: "/game-assets/kongming/checkin/03-zhaohundan.jpg" },
  { item: "银仙丹", count: 1, desc: "高级回复丹药，一次回复大量兵力。", image: "/game-assets/kongming/checkin/04-yinxiandan.jpg" },
  { item: "野营帐", count: 1, desc: "扎营休整，令全队兵力与 SP 一并回满。", image: "/game-assets/kongming/checkin/05-yeyingzhang.jpg" },
  { item: "智复丹", count: 1, desc: "回复全队谋略点 SP，计策连发不中断。", image: "/game-assets/kongming/checkin/06-zhifudan.jpg" },
  { item: "金仙丹", count: 1, desc: "珍稀回复仙丹，周日签到的大奖。", image: "/game-assets/kongming/checkin/07-jinxiandan.jpg" },
];
const CHECKIN_WEEKDAYS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
function localDateKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function mondayOfWeek(d: Date) {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  out.setDate(out.getDate() - ((out.getDay() + 6) % 7));
  return out;
}
/** 千层塔限时试炼：14 天一期的固定轮换，本期结束自动进入下一期并重置层数。 */
const TOWER_SEASON_DAYS = 14;
const TOWER_SEASON_ANCHOR = new Date(2026, 11, 1, 0, 0, 0, 0).getTime();
const TOWER_DAY_MS = 24 * 60 * 60 * 1000;
/** 千层塔最高层数：本期限定 100 层，敌将等级按层数从 1 级成长到 100 级。 */
const TOWER_MAX_FLOOR = 100;
/** 旧版限时活动「黄巾起义」使用的 level900；新版《乱世浮沉》改用 901+ 场景，保留常量仅用于旧档兼容。 */
const YELLOW_TURBAN_LEVEL = 900;
/** 千层塔敌将起始星级：第 1 层起为 1★，随后随层数提升到试炼上限 15★。 */
const TOWER_MIN_STAR = 1;
function clampTowerFloor(value: unknown) {
  const n = Math.floor(Number(value) || 1);
  return Math.min(TOWER_MAX_FLOOR, Math.max(1, n));
}
function towerSeasonNow(
  now = new Date(),
  schedule: KongmingGameActivitySchedule = DEFAULT_KONGMING_GAME_ACTIVITIES.tower,
) {
  const win = kongmingGameActivityWindow(schedule, now.getTime());
  const startMs = win.startMs ?? now.getTime();
  const endMs = win.endMs && win.endMs > startMs ? win.endMs : startMs;
  const remainingMs = win.status === "active" ? Math.max(0, endMs - now.getTime()) : 0;
  const fm = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
  // 期号按后台配置的开始日期（北京时间）划分，沿用旧版 14 天轮换的日期格式，默认期号与旧存档衔接。
  const id = /^\d{4}-\d{2}-\d{2}/.test(schedule.startAt.trim())
    ? schedule.startAt.trim().slice(0, 10)
    : localDateKey(new Date(startMs));
  return {
    id,
    label: win.status === "active"
      ? `${fm(new Date(startMs))} - ${fm(new Date(endMs - 1))}`
      : `${schedule.startAt.slice(5, 10).replace("-", "/")} - ${schedule.endAt.slice(5, 10).replace("-", "/")}`,
    start: new Date(startMs),
    end: new Date(endMs),
    remainingMs,
    days: Math.floor(remainingMs / TOWER_DAY_MS),
    hours: Math.floor((remainingMs % TOWER_DAY_MS) / (60 * 60 * 1000)),
    status: win.status,
    closedText: kongmingGameActivityClosedText(win.status),
  };
}
function towerFloorInSeason(s: { towerSeason: string; towerFloor: number }, seasonId: string) {
  return s.towerSeason === seasonId ? clampTowerFloor(s.towerFloor) : 1;
}
function towerBestInSeason(s: { towerSeason: string; towerBest: number }, seasonId: string) {
  return s.towerSeason === seasonId ? Math.min(TOWER_MAX_FLOOR, Math.max(0, Math.floor(s.towerBest || 0))) : 0;
}
/** 黄巾起义 · 乱世浮沉（常驻长线真剧情线）：战役态用独立存档 `ytCampaign`，主档冻结进 parked。 */
const YT_HERO_ID = 9801;
const YT_DEFAULT_PALETTE: ModelPalette = {
  first: [1, 1, 1, 1],
  second: [0.8471, 0.251, 0.3765, 1],
  use3: false,
  three: [0, 0, 0, 0],
};

/** 把战役主角（B 级随机武将）注册进当前 GameData 的角色表与调色板表。 */
function registerYtHero(data: GameData, st: Pick<YtCampaignState, "heroName" | "heroPortrait" | "heroModel" | "identity" | "statsRoll" | "rank" | "grade">) {
  const def = YT_IDENTITY_MAP[st.identity];
  data.characters.set(st.heroName, {
    id: YT_HERO_ID,
    name: st.heroName,
    style: "",
    source: "yt",
    critRate: 10,
    critPower: 1.2,
    fixedHp: 0,
    weapon: 1,
    terrain: 0,
    readyX: 1,
    stats: ytHeroCharacterStats(st),
    hpLevel: null,
    skills: def?.skills ?? [],
    profile: st.heroPortrait,
    modelTexture: st.heroModel,
  });
  if (!data.palettes.has(st.heroName)) {
    const src = data.palettes.get(st.heroPortrait) ?? data.palettes.get(st.heroModel) ?? null;
    data.palettes.set(st.heroName, src ? { ...src } : { ...YT_DEFAULT_PALETTE });
  }
}

/** 黄巾起义「符水」：巨鹿道童出身的战役主角施计 SP 消耗 -15%（最低 1 点）。 */
function ytHeroSkillCost(yt: YtCampaignState | null | undefined, unitName: string, base: number) {
  if (yt?.active && yt.identity === "daotong" && unitName && yt.heroName === unitName) {
    return Math.max(1, Math.floor(base * 0.85));
  }
  return base;
}

/** 记录当前运行态（主档或战役共用同一套可变字段），用于借壳冻结/还原。 */
function captureRunFields(
  s: Snap,
  previousScene: { level: number; name: string; tag?: string } | null,
): YtParkedMain {
  return {
    sceneLevel: s.scene?.level ?? 0,
    sceneName: s.scene?.name ?? "",
    previousLevel: s.previousLevel,
    previousScene: previousScene ? { level: previousScene.level, name: previousScene.name, tag: previousScene.tag ?? "" } : null,
    x: s.x,
    y: s.y,
    dir: s.dir,
    chapter: s.chapter,
    party: s.party,
    reserve: s.reserve,
    archived: s.archived,
    money: s.money,
    level: s.level,
    exp: s.exp,
    mp: s.mp,
    maxMp: s.maxMp,
    formation: s.formation,
    adviser: s.adviser,
    flags: s.flags,
    openedChests: s.openedChests,
    speed: s.speed,
    shopTier: s.shopTier,
    souls: s.souls,
    gachaPity: s.gachaPity,
    checkinDates: s.checkinDates,
    soulShards: s.soulShards,
    soulFragments: s.soulFragments,
    equipFragments: s.equipFragments,
    mallDate: s.mallDate,
    mallFreeUsed: s.mallFreeUsed,
    mallPaidCount: s.mallPaidCount,
    mallSeed: s.mallSeed,
    mallBought: s.mallBought,
    towerSeason: s.towerSeason,
    towerFloor: s.towerFloor,
    towerBest: s.towerBest,
    towerResetDate: s.towerResetDate ?? "",
    ytCampaign: s.ytCampaign ?? null,
    ytSeason: s.ytSeason,
    hanju: s.hanju,
    storage: s.storage,
    defeatedEnemies: s.defeatedEnemies,
    activityRechargeGold: s.activityRechargeGold,
    activityConsumeGold: s.activityConsumeGold,
    seasonSettled: s.seasonSettled ?? {},
  };
}
const TOWER_STORY_SOULS = ["刘备", "关羽", "张飞", "赵云", "诸葛亮", "庞统", "黄忠", "马超", "魏延", "姜维", "徐庶", "法正"];
function towerStorySoulForFloor(d: GameData, floor: number): string | null {
  if (floor <= 0 || floor % 10 !== 0) return null;
  const pool = TOWER_STORY_SOULS.filter((n) => d.characters.has(n));
  if (pool.length === 0) return null;
  return pool[(Math.floor(floor / 10) - 1) % pool.length];
}
/** 去掉原版战报里给同名敌将加的「第七章」等章节前缀。 */
function cleanEnemyGeneralName(name: string): string {
  return String(name ?? "").replace(/^第[一二三四五六七八九十]+章/, "").trim();
}
/** 千层塔敌将候选池：收录原版 enemyStats 中有战斗模型的敌方武将；不要求每个都会谋略或拥有阵形，纯武力敌将也可登场。 */
function towerEnemyPool(d: GameData): string[] {
  const names = new Set<string>();
  for (const arr of Object.values(d.content.enemyStats ?? {})) {
    for (const e of arr ?? []) {
      if (!e) continue;
      const name = (e.character ?? cleanEnemyGeneralName(e.name)).trim();
      if (!name || names.has(name) || GENERIC_ENEMY_NAMES.has(name)) continue;
      const c = d.characters.get(name);
      if (!c?.modelTexture) continue;
      names.add(name);
    }
  }
  const list = [...names].sort();
  if (list.length >= 5) return list;
  return [...list, "兵士", "山贼", "海贼", "贼兵", "黄巾兵"].slice(0, Math.max(5, list.length));
}
/** 按姓名找该敌将在原版 enemyStats 里最完整的一条战斗数据（含 atk/def/model/enemySkills）。 */
function towerEnemyStatForName(d: GameData, name: string): EnemyStat | null {
  let best: EnemyStat | null = null;
  let bestScore = -1;
  const target = cleanEnemyGeneralName(name);
  for (const arr of Object.values(d.content.enemyStats ?? {})) {
    for (const e of arr ?? []) {
      if (!e) continue;
      const clean = cleanEnemyGeneralName(e.name);
      const key = (e.character ?? clean).trim();
      if (key !== target && clean !== target && e.name !== name) continue;
      const es = e.enemySkills ? d.enemySkills.get(e.enemySkills) : null;
      const skillCount = es ? es.skills.filter((sk) => d.skills.has(sk)).length : 0;
      const formCount = es ? es.formations.filter((f) => d.formations.has(f)).length : 0;
      const mp = es?.maxMp ?? 0;
      const score = (mp > 0 ? 4 : 0) + (skillCount > 0 ? 4 : 0) + (formCount > 0 ? 4 : 0) + Math.min(3, skillCount) + Math.min(2, formCount);
      if (score > bestScore) {
        best = e;
        bestScore = score;
      }
    }
  }
  return best;
}
function towerLineupForFloor(d: GameData, floor: number): string[] {
  const pool = towerEnemyPool(d);
  let seed = ((floor * 2654435761) ^ 0x9e3779b9) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const copy = [...pool];
  const picked: string[] = [];
  while (picked.length < 5 && copy.length > 0) {
    const idx = Math.floor(rand() * copy.length);
    picked.push(copy.splice(idx, 1)[0]);
  }
  while (picked.length < 5) picked.push("兵士");
  return picked;
}
/**
 * 千层塔按层数给敌方提供的兵力 / 攻防 / 暴击 / 闪避加成。
 * 只做数值倍率叠加，伤害公式本身仍走原版 normal（普攻 / 计策 / 防御减伤不特殊化）。
 */
function towerBonusForFloor(floor: number) {
  const f = Math.max(1, floor);
  const equipLevel = Math.min(10, 1 + Math.floor((f - 1) / 4));
  const hpMul = 1 + Math.min(1, (f - 1) * 0.01);
  const atkMul = 1 + Math.min(0.9, (f - 1) * 0.009) + equipLevel * 0.02;
  const defMul = 1 + Math.min(0.4, (f - 1) * 0.004) + equipLevel * 0.01;
  const crit = Math.min(20, 2 + Math.floor(f * 0.18) + equipLevel * 0.7);
  const dodge = Math.max(0, Math.min(14, Math.floor(f * 0.1 + equipLevel * 0.45)));
  return { equipLevel, hpMul, atkMul, defMul, crit, dodge };
}
/** 千层塔敌方等级：从第 1 层的 1 级开始，每层 +1，最高 100 层 / 100 级。 */
function towerEnemyLevel(floor: number) {
  return clampTowerFloor(floor);
}
/** 千层塔敌将星级：第 1 层从 1★ 起步，每 7 层提升 1★，第 99 层起达到试炼上限 15★。 */
function towerEnemyStarForFloor(floor: number) {
  const f = clampTowerFloor(floor);
  return Math.min(TOWER_ENEMY_MAX_STAR, TOWER_MIN_STAR + Math.floor((f - 1) / 7));
}
/** 千层塔胜利奖励：原公式（金 100 + 层数×45 + 等级×2，经验 25 + 层数×15）统一下调为 1/5，四舍五入取整。 */
function towerRewardForFloor(floor: number, playerLevel: number) {
  const f = clampTowerFloor(floor);
  const money = Math.max(1, Math.round((100 + f * 45 + playerLevel * 2) / 5));
  const exp = Math.max(1, Math.round((25 + f * 15) / 5));
  return { money, exp };
}
/**
 * 原版《吞食天地2》计策成功率：按「施术者智力 − 受术者智力」查 16 分制表，
 * 暗杀计 / 叛离计 / 缚杀计 / 伪退计（数据 hitRate = -0.5）成功率再减半；
 * 回复 / 招魂 / 血路计等 hitRate = 10000 的计策必定成功。
 */
function skillSuccessRate(sk: SkillData, casterLer: number, targetLer: number) {
  if (sk.hitRate >= 10000) return 1;
  const diff = Math.max(1, Math.round(casterLer || 1)) - Math.max(1, Math.round(targetLer || 1));
  let sixteenths: number;
  if (diff >= 120) sixteenths = 16;
  else if (diff >= 50) sixteenths = 12;
  else if (diff >= 15) sixteenths = 10;
  else if (diff >= 0) sixteenths = 7;
  else if (diff >= -14) sixteenths = 6;
  else if (diff >= -59) sixteenths = 4;
  else if (diff >= -99) sixteenths = 2;
  else sixteenths = 1;
  const rate = sixteenths / 16;
  return Math.max(1 / 32, Math.min(1, sk.hitRate === -0.5 ? rate * 0.5 : rate));
}
/** 原版全体计策按「目标数 − 1」分摊（2 人时仍为全额，保留原作特性）。 */
function skillGroupFactor(targetCount: number, allTargets: boolean) {
  if (!allTargets || targetCount <= 1) return 1;
  return 1 / (targetCount - 1);
}
/** 千层塔按等级取基准兵力：对原版全部 hpLevel 成长曲线取平均（未乘 HP_MULT 与星级）。 */
function towerLevelHpBase(d: GameData, level: number) {
  const lv = Math.max(1, Math.floor(level));
  let sum = 0;
  let count = 0;
  for (const h of d.hpLevels.values()) {
    const deltas = h.deltas ?? [];
    if (deltas.length === 0) continue;
    const tens = Math.floor(lv / 10);
    let hp = h.lv1 - deltas[0];
    for (let i = 0; i < tens; i++) hp += 10 * (deltas[Math.min(i, deltas.length - 1)] ?? 0);
    hp += (lv % 10) * (deltas[Math.min(tens, deltas.length - 1)] ?? 0);
    sum += Math.max(0, hp);
    count++;
  }
  return count > 0 ? sum / count : 120 + lv * 12;
}
/**
 * 千层塔敌方按层数适配：以楼层换算出的等级成长曲线为基准，再按该武将在原版敌方表里的
 * 相对定位（高兵力 / 高攻 / 高防）给 0.65~1.35 的个体修正，最后乘星级与层数加成。
 * 这样低层不会直接搬用后期敌将的 9999 兵 / 250 攻防，高层仍随层数稳定变强。
 */
function towerEnemyAdaptedStats(
  d: GameData,
  c: CharacterData | undefined,
  real: EnemyStat | null,
  level: number,
  star: number,
  bonus: ReturnType<typeof towerBonusForFloor>,
) {
  const rawHp = real && real.maxHp > 0 ? real.maxHp : 600;
  const hpFactor = clamp(rawHp / 1500, 0.65, 1.35);
  const rawAtk = real && real.atk >= 0 ? real.atk : (c?.stats?.[4] ? Math.min(250, c.stats[4] * 0.6) : 20);
  const rawDef = real && real.def >= 0 ? real.def : 15;
  const atkFactor = clamp(rawAtk / 120, 0.7, 1.35);
  const defFactor = clamp(rawDef / 100, 0.7, 1.35);
  const hp = Math.max(
    1,
    Math.round(scaleByStar(towerLevelHpBase(d, level) * HP_MULT * hpFactor, star) * 0.55 * bonus.hpMul),
  );
  const atk = Math.max(1, Math.round(scaleByStar(5 + level * 1.15, star) * atkFactor * bonus.atkMul));
  const def = Math.max(4, Math.round(scaleByStar(5 + level * 0.7, star) * defFactor * bonus.defMul));
  return { hp, atk, def };
}
/**
 * 千层塔谋略 / 阵形适配：智力 > 100 的敌将即使原版 `EnemySkills` 没有配表，
 * 也从「我方等级 +5」以内的可习得池中补齐计策与阵形，并按智力给足谋略点。
 */
function towerCasterKit(
  d: GameData,
  c: CharacterData | undefined,
  towerCap: { skills: string[]; formations: string[] } | null,
  enemySkillSet: EnemySkillData | undefined,
  strictCap = false,
) {
  const intel = Math.max(0, Number(c?.stats?.[5] ?? 0));
  const learnedSkills = (towerCap?.skills ?? []).filter((n) => d.skills.has(n));
  const learnedForms = (towerCap?.formations ?? []).filter((n) => d.formations.has(n));
  const baseSkills = (enemySkillSet?.skills ?? []).filter((sk) => d.skills.has(sk) && (!strictCap || !towerCap || learnedSkills.includes(sk)));
  const baseForms = (enemySkillSet?.formations ?? []).filter((f) => d.formations.has(f) && (!strictCap || !towerCap || learnedForms.includes(f)));
  if (intel < 100) {
    return { skills: baseSkills, formations: baseForms, mp: enemySkillSet?.maxMp ?? 0 };
  }
  const limit = intel >= 180 ? 5 : intel >= 130 ? 4 : 3;
  const bestByProperty = new Map<number, SkillData>();
  for (const name of learnedSkills) {
    const sk = d.skills.get(name);
    if (!sk) continue;
    const prev = bestByProperty.get(sk.property);
    if (!prev || sk.lv > prev.lv) bestByProperty.set(sk.property, sk);
  }
  const pickedSkills = [...baseSkills];
  const ranked = [...bestByProperty.values()].sort((a, b) => b.lv - a.lv || b.cost - a.cost);
  for (const sk of ranked) {
    if (pickedSkills.length >= Math.max(limit, baseSkills.length)) break;
    if (!pickedSkills.includes(sk.name)) pickedSkills.push(sk.name);
  }
  const pickedForms = [...baseForms];
  const formSlots = intel >= 180 ? 3 : intel >= 130 ? 2 : 1;
  const advanced = learnedForms
    .filter((f) => f !== "散开阵")
    .sort((a, b) => (d.formations.get(a)?.cost ?? 0) - (d.formations.get(b)?.cost ?? 0));
  for (const f of advanced) {
    if (pickedForms.length >= Math.max(formSlots + 1, baseForms.length)) break;
    if (!pickedForms.includes(f)) pickedForms.push(f);
  }
  const mp = Math.max(enemySkillSet?.maxMp ?? 0, Math.min(255, 40 + Math.round((intel - 100) * 1.2)));
  return { skills: pickedSkills, formations: pickedForms, mp };
}
const GENERIC_ENEMY_NAMES = new Set(["兵士", "山贼", "海贼", "贼兵", "黄巾兵", "黄巾军", "杂兵"]);
/** 合并进「部将」模块的页签：详情 / 上下阵 / 队列顺序 / 元神 / 图鉴。 */
const GENERAL_MODULE_KINDS: PanelKind[] = ["generals", "roster", "party", "equipment", "souls", "codex", "forge"];
const GENERAL_MODULE_TABS: { kind: PanelKind; label: string }[] = [
  { kind: "generals", label: "部将详情" },
  { kind: "roster", label: "武将上下阵" },
  { kind: "party", label: "队列顺序" },
  { kind: "equipment", label: "装备" },
  { kind: "souls", label: "元神" },
  { kind: "codex", label: "图鉴" },
  { kind: "forge", label: "打造" },
];
const ROOT_ICONS: Record<string, LucideIcon> = {
  root: Tent,
  generals: Users,
  roster: Crown,
  party: Swords,
  equipment: Shield,
  inventory: Backpack,
  skills: Flame,
  formations: Compass,
  souls: Sparkles,
  codex: BookOpen,
  checkin: CalendarCheck,
  summon: Sparkles,
  tower: Flame,
  mall: ShoppingBag,
  story: ScrollText,
  save: Save,
  settings: Settings,
  back: ChevronLeft,
};

interface PanelState {
  kind: PanelKind;
  cursor: number;
  member?: number;
  stage?: "member" | "item" | "target" | "transfer";
  /** 物品页选目标阶段：正在使用的道具名。 */
  item?: string | null;
  /** 面板底部提示（如商城兑换结果）。 */
  note?: string | null;
  /** 商城当前分区下标（0 元神 / 1 武器 / 2 防具 / 3 碎片 / 4 其他）。 */
  mallTab?: number;
  /** 编成里正被拿起的武将下标；不为 null 时 W/S 直接移动该武将。 */
  drag?: number | null;
  /** 召唤功能块 / 券房招募共用的抽卡揭晓列表。 */
  rolls?: GachaRoll[] | null;
  reveal?: number;
}

interface DialogueState {
  name: string;
  profile: string | null;
  text: string;
  ask: boolean;
  choice: number;
}

interface BattleUnit {
  key: string;
  side: "player" | "enemy";
  name: string;
  profile: string | null;
  model: string | null;
  hp: number;
  maxHp: number;
  str: number;
  ler: number;
  spd: number;
  atk: number;
  def: number;
  mp: number;
  weaponBits: number;
  terrainBits: number;
  skills: string[];
  defending: boolean;
  attackTimes: number;
  hitRate: number;
  critRate: number;
  critPower: number;
  /** 闪避率（%）：抵消攻击方命中率，基础值 + 装备加成。 */
  dodge?: number;
  /** 千层塔敌方标记：用于塔内敌将计策 / 阵形按我方等级限制等逻辑。 */
  towerFloor?: number;
  /** 千层塔敌方等级（第 1 层为 Lv.1，逐层递增，最高 Lv.100）。 */
  level?: number;
  /** 原版 `BattleCharacterData.enemySkills.formations` → `BattleCharacter.Formations`：敌方 AI 可摆的阵形。 */
  formations?: string[];
  /** 原版 `Character.Id`：优先攻击目标按这个匹配。 */
  charId?: number;
  /** 原版 `Character.EnemyPriorityAttackTargets`（神秘将军 → 颜良 / 文丑）。 */
  priorityTargets?: number[];
  /** 原版 `BattleCharacter.MoveTo(Front)`：选择指令/执行指令时向前迈一格（总攻不动）。 */
  step?: boolean;
  /** 星级 1–5（敌我通用）：基础属性按此折算，敌方每次战斗随机。 */
  star?: number;
  /** 非伤害计策状态（按回合结算，`>= 当前回合` 有效）。 */
  attackSealUntil?: number;
  spellSealUntil?: number;
  spellGuardUntil?: number;
  dodgeBuffUntil?: number;
  dodgeBuff?: number;
  reflectCharges?: number;
  skipUntil?: number;
  poisonImmune?: boolean;
}

interface NpcWalkState {
  x: number;
  y: number;
  dir: [number, number];
  wait: number;
  move?: { tx: number; ty: number; progress: number };
}

interface BattleFx {  /** 正在播放攻击帧的我方 / 敌方单位 key。 */
  actor: string | null;
  /** 本次攻击的目标 key，用来触发受击抖动。 */
  target: string | null;
  /** 当前攻击帧序号，null 表示不在攻击中。 */
  frame: number | null;
  /** 目标被命中的瞬间（伤害结算后）。 */
  hurt: boolean;
  /** 计策演出：原版 AnimEffect 名（Fire1/Water1/…）、当前帧与命中单位。 */
  spell?: { effect: string; frame: number; heal: boolean; name: string; targets: string[] } | null;
}

interface BattleState {

  units: BattleUnit[];
  round: number;
  log: string[];
  pending: string | null;
  menu: "command" | "attack" | "skill" | "item" | "general" | "enemy" | "target";
  cursor: number;
  skill: string | null;
  /** 道具选目标阶段（menu === "target" 且走了物品菜单）正在使用的道具名。 */
  item?: string | null;
  /** 计策选目标时是否打全体（右键切换）。 */
  allTargets?: boolean;
  menuTitle: string;
  intro?: boolean;
  /** 原版 BattleConditionEvent 的剧情对白：显示在战斗对话框，J / 点击 继续。 */
  dialog?: { name: string; text: string } | null;
  terrain?: string;
  /** 敌方阵形（原版 `BattleData.formation`）；野外遭遇与未配置时用默认阵形。 */
  enemyFormation?: string;
  bgm?: string;
  fx?: BattleFx | null;
  result?: "win" | "lose";
  outcome?: {
    kind: "win" | "lose" | "flee";
    title: string;
    money: number;
    exp: number;
    level: number;
    learned: string[];
    /** 野外遭遇战胜利掉落的物品 / 道具名。 */
    drops?: string[];
  } | null;
}

/** 原版 Character.WeaponNames：剑1 刀2 枪4 斧8 弓16 */
function weaponTypeNames(bits: number) {
  return `${bits & 1 ? "剑" : ""}${bits & 2 ? "刀" : ""}${bits & 4 ? "枪" : ""}${bits & 8 ? "斧" : ""}${bits & 16 ? "弓" : ""}` || "--";
}

/** 武器必须匹配武将可用的武器类型（Character.weapon 位掩码），防具/护具/盾牌不限。 */
function canEquipWith(data: GameData, member: Member, equip: EquipmentData) {
  if (equip.equipType !== 0) return true;
  const c = data.characters.get(member.name);
  if (!c || !c.weapon) return false;
  return (c.weapon & equip.weaponType) !== 0;
}

/** 原版 `SceneManager.GetDestination(tag, destinationTag)`：tag 精确匹配，其次 destinationTag，最后唯一的入口。 */
function destinationFor(
  scene: Scene | null | undefined,
  tag?: string | null,
  destTag?: number | null,
) {
  if (!scene) return undefined;
  const wanted = tag?.trim();
  if (wanted) {
    const exact = scene.destinations.find((d) => d.tag === wanted);
    if (exact) return exact;
  }
  if (destTag != null && Number.isFinite(destTag)) {
    const byTag = scene.destinations.find((d) => d.destTag === destTag);
    if (byTag) return byTag;
  }
  if (scene.destinations.length === 1) return scene.destinations[0];
  return undefined;
}

/**
 * 大地图 新野 (13,19) 同时叠加了「新野建成初期 / 后期 / 新野」三个阶段的传送点。
 * 原版由场景物件叠放与脚本推进共同决定当前阶段，这里按章节选对应城市场景：
 * 第 3~4 章新野建成初期，第 5 章新野建成后期，第 6 章起为新野大城。
 */
function stageTransitionAllowed(scene: Scene, targetScene: string, chapter: number) {
  if (scene.level === 3 && /^新野/.test(targetScene)) {
    const wanted = chapter >= 6 ? "新野" : chapter >= 5 ? "新野建成后期" : "新野建成初期";
    return targetScene === wanted;
  }
  return true;
}

/** 场景里 NPC 的实际显示位置：剧情 SetEventPosition 优先于漫步状态，避免脚本移动后仍卡在初始格。 */
function sceneEventPos(
  e: SceneEvent,
  level: number | null | undefined,
  eventPos: Record<string, [number, number]>,
  walk?: { x: number; y: number } | null,
): [number, number] {
  if (e.id && eventPos[e.id]) return eventPos[e.id];
  if (walk) return [walk.x, walk.y];
  return npcMotionFor(level, e.id, e.pos)?.base ?? npcStartPos(level, e.id) ?? e.pos;
}

/** 商城货架的纯数据输入：装备表 + 常驻招募池，交给 lib/kongming/mall.ts 的 mallShelfFor 生成货架。 */
function mallShelfInputOf(data: GameData, shopTier: number, seed: number): MallShelfInput {
  const equipment: MallEquipInfo[] = [];
  for (const e of data.equipment.values()) {
    const price = Number(e?.price) || 0;
    if (!e?.name || price <= 0) continue;
    equipment.push({
      name: e.name,
      equipType: Number(e.equipType) || 0,
      price,
      summary: e.description?.trim() || equipSummary(e),
    });
  }
  const pool = gachaPoolOf(data).map((name) => ({ name, rarity: gachaRarityOfName(data, name) }));
  return { townTier: Math.max(1, Math.floor(Number(shopTier) || 1)), seed, pool, equipment };
}

/** 商城当日货架状态：跨过自然日自动重置免费刷新次数，并换回当天初始货架。 */
function mallDayStateOf(
  s: { mallDate?: string; mallFreeUsed?: number; mallPaidCount?: number; mallSeed?: number; mallBought?: string[] },
  today: string,
) {
  const sameDay = s.mallDate === today;
  const freeUsed = sameDay ? clamp(Math.floor(Number(s.mallFreeUsed) || 0), 0, MALL_FREE_REFRESH_PER_DAY) : 0;
  const paidCount = sameDay ? Math.max(0, Math.floor(Number(s.mallPaidCount) || 0)) : 0;
  const seed = sameDay && s.mallSeed ? (s.mallSeed >>> 0) : hashSeed(`km-mall:${today}`);
  /* 当前货架（日期 + seed 决定）已购商品：每次刷新换 seed 即清空，故每件商品每货架限购一次。 */
  const bought = sameDay && Array.isArray(s.mallBought)
    ? Array.from(new Set(s.mallBought.filter((x): x is string => typeof x === "string" && x.length > 0)))
    : [];
  return { sameDay, freeUsed, paidCount, seed, bought, soldOut: bought, freeLeft: MALL_FREE_REFRESH_PER_DAY - freeUsed };
}

/**
 * 商城发放：把 offer 的奖励写进状态副本，返回提示文案（金购 / 券购共用）。
 * 不改金、不扣券，只负责「获得什么」。
 */
function applyMallReward(
  data: GameData | null,
  prev: Snap,
  offer: MallOffer,
  give: (party: Member[], name: string, count: number) => { party: Member[]; left: number },
): { patch: Partial<Snap>; note: string } {
  if (offer.kind === "soul-random" || offer.kind === "soul-rare" || offer.kind === "soul-fixed") {
    if (!data) return { patch: {}, note: "数据未就绪，未能获得元神" };
    let name = offer.target ?? "";
    if (offer.kind !== "soul-fixed") {
      const all = gachaPoolOf(data);
      const rare = offer.kind === "soul-rare"
        ? all.filter((n) => {
          const r = gachaRarityOfName(data, n);
          return r === "SSR" || r === "Ultra";
        })
        : all;
      const pool = rare.length > 0 ? rare : all;
      if (pool.length === 0) return { patch: {}, note: "招募池为空，未能获得元神" };
      name = pickGachaSoulName(data, pool);
    }
    if (!name) return { patch: {}, note: "未指定元神武将" };
    const rarity = gachaRarityOfName(data, name);
    const after = (prev.souls[name] ?? 0) + offer.amount;
    return {
      patch: { souls: { ...prev.souls, [name]: after } },
      note: `获得「${name}」元神 ×${offer.amount}（${rarity} · 当前 ${after}）`,
    };
  }
  if (offer.kind === "shard") {
    const after = Math.max(0, Math.floor(Number(prev.soulShards) || 0)) + offer.amount;
    return {
      patch: { soulShards: after },
      note: `获得 武将碎片 ×${offer.amount}（当前 ${after}，每 ${MALL_SHARD_COST} 枚可合成元神）`,
    };
  }
  if ((offer.kind === "item" || offer.kind === "equipment") && offer.target) {
    const res = give(prev.party, offer.target, offer.amount);
    const got = offer.amount - res.left;
    return {
      patch: { party: res.party },
      note: res.left > 0
        ? `物品栏已满，${offer.target} ×${got} 已放入随身物品栏`
        : `获得 ${offer.target} ×${offer.amount}，已放入随身物品栏`,
    };
  }
  return { patch: {}, note: "已购买" };
}

/** 所有武将（出战 / 待命 / 暂存）背包里某物品的总数。 */
function countItemInMembers(members: Member[], name: string): number {
  return members.reduce((sum, m) => sum + countInBag(m.bag, name), 0);
}

/** 从多名武将背包里依次扣掉某物品，返回新名册与实际扣掉的数量。 */
function takeItemFromMembers(members: Member[], name: string, count: number): { members: Member[]; taken: number } {
  let left = Math.max(0, Math.floor(count));
  let taken = 0;
  const next = members.map((m) => {
    if (left <= 0) return m;
    const res = removeFromBag(m.bag, name, left);
    if (res.taken <= 0) return m;
    left -= res.taken;
    taken += res.taken;
    return { ...m, bag: res.bag };
  });
  return { members: next, taken };
}

/** 按当日货架种子重新生成货架并查找某件商品（避免拿旧货架的 offer 下单）。 */
function mallOfferOf(data: GameData, s: Snap, offerId: string): MallOffer | null {
  const day = mallDayStateOf(s, localDateKey(new Date()));
  const shelf = mallShelfFor(mallShelfInputOf(data, s.shopTier, day.seed));
  for (const tab of MALL_TABS) {
    const hit = shelf[tab].find((o) => o.id === offerId);
    if (hit) return hit;
  }
  return null;
}

/** 原版 Character.TerrainNames：平2 山4 水8 */
function terrainTypeNames(bits: number) {
  return `${bits & 2 ? "平" : ""}${bits & 4 ? "山" : ""}${bits & 8 ? "水" : ""}` || "--";
}

/** 阵形第一格的原版攻防倍率 + 速度修正，给军帐阵形页做简要说明。 */
function formationEffectText(f: FormationData | null | undefined) {
  if (!f) return "原版阵形";
  const first = f.flatMags[0];
  const atk = first?.attack ?? 1;
  const hurt = first?.getHurt ?? 1;
  const buffs = (first?.buffs ?? []) as { type?: number; value?: number }[];
  const speed = buffs.find((b) => b.type === 5)?.value ?? 0;
  const parts: string[] = [];
  if (Math.abs(atk - 1) > 0.001) parts.push(`攻 ×${atk.toFixed(2)}`);
  if (Math.abs(hurt - 1) > 0.001) parts.push(`承伤 ×${hurt.toFixed(2)}`);
  if (Math.abs(speed) > 0.001) parts.push(`速 ${speed > 0 ? "+" : ""}${Math.round(speed)}`);
  if (f.useTerrain === 2) parts.push("限水边");
  return parts.join(" · ") || "无额外加成";
}

/**
 * 原版 `Skill.animEffect`：sharedassets0 里只有 9 个 AnimEffect
 * （火计1 / 火计2 / 水计1 / 水计2 / 石计1 / 石计2 / 回复 / 招魂 / 连弩），
 * 同级计策共用同一套演出。帧图已按动画剪辑顺序导出到
 * `/game-assets/kongming/effects/<AnimEffect>/NN.png`。
 */
const SPELL_EFFECT_BY_SKILL: Record<string, string> = {
  炼火计: "Fire1", 业火计: "Fire1",
  炎热计: "Fire2", 大热计: "Fire2", 火神计: "Fire2",
  水途计: "Water1", 水星计: "Water1",
  水雷计: "Water2", 洪水计: "Water2", 水龙计: "Water2",
  落木计: "Stone1", 流木计: "Stone1",
  落石计: "Stone2", 投石计: "Stone2", 激石计: "Stone2",
  赤心计: "Heal1", 铜仙计: "Heal1", 银仙计: "Heal1", 完复计: "Heal1", 金仙计: "Heal1",
  招魂计: "Resurrect",
};

/**
 * 原版剪辑时长（`m_MuscleClip.m_StopTime`，60fps）与去重后的帧数；
 * AnimEffect 的 animTime / waitTime 都是 0.8 秒，即播完动画后再结算伤害。
 */
const SPELL_EFFECT_CLIP: Record<string, { frames: number; duration: number }> = {
  Fire1: { frames: 10, duration: 0.6833 },
  Fire2: { frames: 16, duration: 0.8167 },
  Water1: { frames: 18, duration: 0.75 },
  Water2: { frames: 13, duration: 0.6833 },
  Stone1: { frames: 8, duration: 0.6833 },
  Stone2: { frames: 12, duration: 0.8167 },
  Heal1: { frames: 3, duration: 0.6833 },
  Resurrect: { frames: 12, duration: 0.8167 },
};
const SPELL_ANIM_TIME = 800;

/**
 * 原版特效帧尺寸表：同一段动画里各帧可能不是等大的（石计1 有 42×43 与 24×8，
 * 回复 / 水计2 每帧宽高都不同），必须按 effects.json 的帧像素高度换算显示高度，
 * 否则逐帧切换时会上下跳变、底边偏离受术者。
 */
const SPELL_EFFECT_FRAME_SIZES: Record<string, { w: number; h: number }[]> = (() => {
  const out: Record<string, { w: number; h: number }[]> = {};
  const src = effectsMetaJson as unknown as Record<string, { clip?: string; frames?: { w?: number; h?: number }[] }>;
  for (const entry of Object.values(src)) {
    if (!entry?.clip || !Array.isArray(entry.frames)) continue;
    out[entry.clip] = entry.frames.map((f) => ({ w: Number(f.w) || 0, h: Number(f.h) || 0 }));
  }
  return out;
})();

/** 以 16×32 的火焰帧 = 12cqh 为基准，按该帧原始像素高度换算高度。 */
function spellFxFrameHeight(effect: string, frame: number): string {
  const h = SPELL_EFFECT_FRAME_SIZES[effect]?.[frame]?.h;
  return `${(((h && h > 0 ? h : 32) * 12) / 32).toFixed(2)}cqh`;
}

interface BattleAction {
  type: "attack" | "defend" | "skill" | "item" | "flee" | "offensive";
  target?: string;
  skill?: string;
  item?: string;
  /** 计策是否打全体（右键在全体 / 单体之间切换）。 */
  all?: boolean;
}

/** 桌面 TerrainType 位值 -> 原版战斗地形条 */
const BATTLE_TERRAIN_ASSET: Record<number, string> = {
  2: "plain",
  4: "mountain",
  8: "sea",
  16: "forest",
  32: "wasteland",
  64: "stone-array",
  128: "city",
  256: "pass",
  512: "cave",
  1024: "camp",
  2048: "cave-red",
  4096: "tunnel",
  8192: "tomb",
  16384: "canyon",
  32768: "rock",
  65536: "cave-green",
  131072: "cave-red",
  262144: "cave-blue",
  524288: "cave-peach",
  1048576: "cave-yellow",
};

function battleTerrainAsset(value: number | undefined | null): string {
  const key = BATTLE_TERRAIN_ASSET[value ?? 2] ?? "plain";
  return `/trial/tstd2/terrain/${key}.png`;
}

/** 桌面 Battle Character 的五行固定纵坐标：3.6 / 2.45 / 1.3 / 0.15 / -1.0（相机正交 5） */
const BATTLE_ROW_TOP = [18, 28.5, 39, 49.5, 60];

/** 原版 `BattlePosition.Type`：0 Offensive 1.2 / 1 Front 0.1 / 2 Normal -1 / 3 Back -2.1（世界 x）。
 *  `content.formations[].positions[i].OriginPos` 就是这个枚举值，`InitPosition` 原样写进
 *  `Character.Position.OriginPos`，再由 `BattlePosition[Dir.Origin]` 取 `TypeToPosDic`。
 *  以 Normal（散开阵全员所在的那一列）为基准归一：Front +1.1、Back -1.1、Offensive +2.2 格；
 *  战场行距 69px ≈ 1 格，1.1 格换成行宽 1173px 的 5.6%。基准点留出同样幅度，
 *  负向（Back）时精灵正好贴住画面边缘不被裁切。原版血条是固定 UI，只有武将在战场前后错位。 */
const BATTLE_POS_SHIFT: Record<number, number> = { 0: 11.3, 1: 5.6, 2: 0, 3: -5.6 };

/** 取阵形里第 index 个位置的 OriginPos（0 进攻 / 1 前 / 2 普通 / 3 后）。 */
function battleSlotShift(formation: FormationData | undefined | null, index: number) {
  const pos = formation?.positions?.[index]?.OriginPos ?? 2;
  return BATTLE_POS_SHIFT[pos] ?? 0;
}

/** 原版 `BattlePosition[Dir.Front]`：Normal→Front、Front→Offensive、Back→Normal、Offensive 不动。 */
const BATTLE_FRONT_POS: Record<number, number> = { 0: 0, 1: 0, 2: 1, 3: 2 };
function battleFrontShift(formation: FormationData | undefined | null, index: number) {
  const pos = formation?.positions?.[index]?.OriginPos ?? 2;
  return BATTLE_POS_SHIFT[BATTLE_FRONT_POS[pos] ?? 1] ?? 0;
}

/**
 * 原版 `AttackAI.Selects`：行 = 血量档（≥70% 前 3 档 / ≥50% 第 4-5 档 / ≥40% 第 6-7 档 / 其余 4 档），
 * 列固定 4 个阈值 [攻击计策, 回复计策, 变阵, 增益计策]，判定用 `Random.Range(0, 16)`。
 */
const ATTACK_AI_SELECTS: number[][] = [
  [4, 0, 8, 16],
  [6, 0, 8, 16],
  [6, 0, 8, 16],
  [6, 8, 10, 16],
  [6, 8, 10, 16],
  [5, 10, 13, 16],
  [5, 10, 13, 16],
  [4, 10, 14, 16],
  [4, 10, 14, 16],
  [2, 10, 14, 16],
  [2, 10, 14, 16],
  [0, 10, 14, 16],
];

/** 原版 `AttackAI.Select` 里按血量比例取 Selects 行号。 */
function attackAiSelectRow(hp: number, maxHp: number) {
  const ratio = maxHp > 0 ? hp / maxHp : 0;
  if (ratio >= 0.7) return [0, 1, 2];
  if (ratio >= 0.5) return [3, 4];
  if (ratio >= 0.4) return [5, 6];
  return [7, 8, 9, 10, 11];
}

const pickOne = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/**
 * 武将基准兵力（未乘 HP_MULT 与星级）。原版 hpLevel / fixedHp 可直接取；
 * 大量敌将、杂兵没有 hpLevel 且 fixedHp=0，原版 hpFor 会返回 0，
 * 招募后曾被 Math.max(1, ...) 截成 1 兵。这里按等级与武/智给一个稳定保底，
 * 保证招募 / 合成 / 升星 / 读档重算走同一套基准。
 */
function memberBaseHp(c: CharacterData | undefined, data: GameData | null | undefined, level: number): number {
  if (!c || !data) return 1;
  const base = hpFor(c, data.hpLevels, level);
  if (base > 0) return base;
  const stat = Math.max(Number(c.stats?.[4] ?? 0) || 0, Number(c.stats?.[5] ?? 0) || 0, 20);
  return Math.max(100, Math.round(100 + level * 12 + stat));
}

/** 常驻招募池（模块级纯函数）：有战斗模型、原版武/智不超过 255×80%(204) 的常规敌我武将；杂兵也纳入。 */
function gachaPoolOf(d: GameData): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of d.characters.values()) {
    const name = (c.name ?? "").trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    if (!c.modelTexture) continue;
    if (GACHA_EXCLUDED.has(name)) continue;
    if (/\d$/.test(name)) continue;
    const str = Number(c.stats?.[4] ?? 0) || 0;
    const ler = Number(c.stats?.[5] ?? 0) || 0;
    if (str <= 0 && ler <= 0) continue;
    if (Math.max(str, ler) > GACHA_STAT_CAP) continue;
    out.push(name);
  }
  return out.sort();
}

function gachaRarityOfName(d: GameData, name: string): Rarity {
  return rarityOfStats(d.characters.get(name)?.stats);
}

/** 常驻武将图鉴条目：收集状态 + 原版基础属性 + 元神进度。 */
interface CodexEntry {
  name: string;
  rarity: Rarity;
  str: number;
  ler: number;
  spd: number;
  star: number;
  where: "party" | "reserve" | null;
  soulCount: number;
}

const CODEX_RARITY_ORDER: Record<Rarity, number> = { Ultra: 0, SSR: 1, SR: 2, R: 3, A: 4, B: 5 };

/** 图鉴按稀有度 → 原版武智和 → 姓名排序，所有常驻池武将都列出（含未拥有）。 */
function codexEntriesOf(
  d: GameData,
  party: Member[],
  reserve: Member[],
  souls: Record<string, number>,
): CodexEntry[] {
  const ownedParty = new Map(party.map((m) => [m.name, m] as const));
  const ownedReserve = new Map(reserve.map((m) => [m.name, m] as const));
  return gachaPoolOf(d).map((name) => {
    const st = d.characters.get(name)?.stats ?? [];
    const active = ownedParty.get(name);
    const backup = active ? undefined : ownedReserve.get(name);
    const owned = active ?? backup;
    return {
      name,
      rarity: gachaRarityOfName(d, name),
      str: Number(st[4] ?? 0) || 0,
      ler: Number(st[5] ?? 0) || 0,
      spd: Number(st[6] ?? 0) || 0,
      star: owned ? clampStar(owned.star ?? 1) : 0,
      where: active ? "party" : backup ? "reserve" : null,
      soulCount: Math.max(0, Number(souls[name] ?? 0) || 0),
    } satisfies CodexEntry;
  }).sort((a, b) =>
    CODEX_RARITY_ORDER[a.rarity] - CODEX_RARITY_ORDER[b.rarity]
    || (b.str + b.ler) - (a.str + a.ler)
    || a.name.localeCompare(b.name, "zh"));
}

/** 元神抽取：按稀有度阶梯权重递减（Ultra 最低、B 最高），再从该稀有度池中随机一名。 */
function pickGachaSoulName(d: GameData, pool: string[]): string {
  const total = GACHA_SOUL_RARITY_WEIGHTS.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  let rarity: Rarity = GACHA_SOUL_RARITY_WEIGHTS[GACHA_SOUL_RARITY_WEIGHTS.length - 1][0];
  for (const [tier, weight] of GACHA_SOUL_RARITY_WEIGHTS) {
    r -= weight;
    if (r < 0) { rarity = tier; break; }
  }
  const tiered = pool.filter((name) => gachaRarityOfName(d, name) === rarity);
  return pickOne(tiered.length > 0 ? tiered : pool);
}

/**
 * 道具效果分类（供军帐与战斗共用）：
 * - camp：野营帐，全队兵力与 SP 回满
 * - sp：智复丹（damageType 1），恢复全队谋略点
 * - revive：招魂丹，复活阵亡武将并回满兵力
 * - heal：赤心丹 / 铜仙丹 / 银仙丹 / 金仙丹（damageType 0），按 damageCoef 回复兵力
 * 护身烟等 damageType 2 的辅助类道具不在军帐 / 战斗回复菜单里直接当药使用。
 */
function itemEffectKind(item: ItemData | undefined | null): "camp" | "sp" | "revive" | "heal" | null {
  if (!item || !item.heal) return null;
  if (item.name === "野营帐") return "camp";
  if (item.damageType === 2) return null;
  if (item.damageType === 1) return "sp";
  if (item.resurrect || item.name.includes("招魂")) return "revive";
  return "heal";
}

/** 原版 targetScope 带 Single(2) 的道具需要先选择对应武将。 */
function itemNeedsSingleTarget(item: ItemData): boolean {
  return (item.targetScope & 2) !== 0 && itemEffectKind(item) !== null;
}

/** 可行目标：招魂丹只列阵亡武将；回复药只列存活武将。 */
function itemTargetsOf(party: Member[], item: ItemData): number[] {
  const kind = itemEffectKind(item);
  const out: number[] = [];
  party.forEach((m, i) => {
    if (kind === "revive" ? m.dead : !m.dead) out.push(i);
  });
  return out;
}

/** 元神殿列表：持有元神 > 0 的优先，同时列出已拥有但元神为 0 的武将，便于查看升星需求。 */
function soulEntriesOf(
  party: Member[],
  reserve: Member[],
  souls: Record<string, number>,
): Array<{ name: string; count: number; owned?: Member; star: number }> {
  const ownedMap = new Map<string, Member>();
  for (const m of [...party, ...reserve]) if (!ownedMap.has(m.name)) ownedMap.set(m.name, m);
  const entries: Array<{ name: string; count: number; owned?: Member; star: number }> = [];
  for (const [name, count] of Object.entries(souls)) {
    if (count <= 0) continue;
    const owned = ownedMap.get(name);
    entries.push({ name, count, owned, star: owned ? clampStar(owned.star ?? 1) : 0 });
  }
  for (const [name, owned] of ownedMap) {
    if ((souls[name] ?? 0) > 0) continue;
    entries.push({ name, count: 0, owned, star: clampStar(owned.star ?? 1) });
  }
  return entries.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh"));
}

/** 武将星级抽取（绝对概率：5★1% / 4★2% / 3★5% / 2★10% / 1★30%；未命中返回 0 表示本次为元神）。 */
function rollGachaStar(): number {
  let r = Math.random();
  for (const [star, rate] of GACHA_STAR_RATES) {
    if (r < rate) return star;
    r -= rate;
  }
  return 0;
}

/** 保底强制出 SSR+ 武将时，在「武将结果」内部按相对比例抽 1–5★（保持 5:4:3:2:1 的原概率比例）。 */
function rollGachaStarForCharacter(): number {
  const total = GACHA_STAR_RATES.reduce((s, [, rate]) => s + rate, 0);
  let r = Math.random() * total;
  for (const [star, rate] of GACHA_STAR_RATES) {
    r -= rate;
    if (r < 0) return star;
  }
  return 1;
}

function storageAdd(list: BagSlot[], name: string, count: number, cap = 40): { list: BagSlot[]; left: number } {
  const next = list.map((s) => ({ ...s }));
  const same = next.find((s) => s.name === name);
  if (same) { same.count += count; return { list: next, left: 0 }; }
  if (next.length < cap) { next.push({ name, count }); return { list: next, left: 0 }; }
  return { list: next, left: count };
}

function storageRemove(list: BagSlot[], index: number, count = 1): { list: BagSlot[]; name: string | null } {
  const hit = list[index];
  if (!hit) return { list, name: null };
  const next = list.map((s, i) => (i === index ? { ...s, count: s.count - count } : s)).filter((s) => s.count > 0);
  return { list: next, name: hit.name };
}

/** 战败回皇宫时直接复活（满血）的关键人物；其余阵亡武将需使用「招魂」类道具复活。 */
const DEFEAT_REVIVE_NAMES = new Set([
  "刘备", "关羽", "张飞", "赵云", "诸葛亮", "庞统", "姜维",
  "黄忠", "马超", "魏延", "关兴", "张苞", "关索", "徐庶",
]);
/** 无法按地名匹配时，按章节回退到对应区域皇宫。 */
const PALACE_BY_CHAPTER: Record<number, number> = {
  1: 12, 2: 24, 3: 54, 4: 40, 5: 40, 6: 129, 7: 135, 8: 165,
};

/** 战败后要回的「当前区域皇宫」：先按当前场景名匹配同区域宫殿，再按章节回退。 */
function palaceForDefeat(data: GameData | null, scene: Scene | null, chapter: number): Scene | null {
  if (!data) return null;
  const palaces = data.scenes.filter((s) => s.map && /宫殿|皇宫/.test(s.name));
  if (scene && palaces.some((p) => p.level === scene.level)) return scene;
  if (scene) {
    const name = scene.name;
    const matched = palaces.find((p) => {
      const region = p.name.replace(/宫殿.*$/, "").replace(/建成初期|建成后期/g, "");
      return region.length >= 2 && (name.startsWith(region) || name.includes(region));
    });
    if (matched) return matched;
  }
  const byChapter = data.scenes.find((s) => s.level === PALACE_BY_CHAPTER[chapter]);
  if (byChapter) return byChapter;
  return palaces[0] ?? null;
}

/** 野外遭遇战掉落物品 / 道具的价格上限（按 1→8 章递增）。 */
const WILD_DROP_PRICE_CAP = [400, 1500, 4000, 8000, 15000, 30000, 60000, 200000];

/** 野外遭遇战胜利时按概率掉一件物品或道具（消耗品权重 3、装备权重 1，按章节限价）。 */
function rollWildDrop(d: GameData, chapter: number): string | null {
  if (Math.random() >= WILD_DROP_CHANCE) return null;
  const cap = WILD_DROP_PRICE_CAP[clamp(Math.round(chapter) - 1, 0, WILD_DROP_PRICE_CAP.length - 1)];
  const pool: { name: string; weight: number }[] = [];
  for (const it of d.content.items) {
    if (it.price > 0 && it.price <= cap) pool.push({ name: it.name, weight: 3 });
  }
  for (const eq of d.equipment.values()) {
    if (eq.price > 0 && eq.price <= cap) pool.push({ name: eq.name, weight: 1 });
  }
  if (pool.length === 0) return null;
  const total = pool.reduce((sum, p) => sum + p.weight, 0);
  let r = Math.random() * total;
  for (const p of pool) {
    r -= p.weight;
    if (r < 0) return p.name;
  }
  return pool[pool.length - 1].name;
}

interface ShopState {
  title: string;
  items: { name: string; price: number; kind: "equipment" | "item" }[];
  cursor: number;
  /** 商店分「购买 / 出售」两页，A/D 切换；出售页卖的是武将随身物品（原价 30%）。 */
  mode?: "buy" | "sell";
  sellCursor?: number;
  note?: string | null;
}

interface GachaRoll {
  kind: "char" | "soul" | "upgrade" | "dup";
  name: string;
  star: number;
  /** 按原版基础属性评定的稀有度。 */
  rarity: Rarity;
  /** 元神数量（抽到元神 / 重复转化时）。 */
  souls?: number;
  image: string | null;
  desc: string;
}

/** 券房右柜台：只做物品寄存/取出；常驻武将招募统一在顶部「召唤」面板。 */
interface RoomCounterState {
  storageMode: "deposit" | "withdraw";
  cursor: number;
  /** 存物时选中的武将下标。 */
  member: number;
  note: string | null;
}

interface SaveSouls {
  [name: string]: number;
}

interface CouponVendorState {
  tab: "coupon" | "tcr";
  tickets: number;
  gold: number;
  busy: boolean;
  note: string | null;
  dailyGoldLeft: number;
}

interface YtReturnPoint {
  level: number;
  x: number;
  y: number;
  dir: [number, number];
}

interface SavePayload {
  version: 1;
  savedAt: number;
  sceneLevel: number;
  sceneName: string;
  previousLevel: number;
  /** 进入当前场景前的上一场景（level + 进入时踩的门 tag），读档后从民房 / 券房出门仍能回到原城镇门口。 */
  previousScene?: { level: number; name: string; tag: string } | null;
  x: number;
  y: number;
  dir: [number, number];
  party: Member[];
  /** 待命武将（招募获得 / 编外武将），最多可随时与队伍互换。 */
  reserve?: Member[];
  /** 因剧情离队 / 换阵而暂时不在队中的武将，保留等级、星级、装备和随身物品，再入队时原样恢复。 */
  archived?: Member[];
  /** 已进入过的武器店进度（按可售最高武器档位计），限制商城装备最多领先一级。 */
  shopTier?: number;
  /** 各武将的元神数量（抽卡重复转化 / 抽到元神）。 */
  souls?: SaveSouls;
  /** 常驻招募累计次数（距上次抽出 SSR+ 武将）；满 300 次下一抽必出 SSR 以上武将。 */
  gachaPity?: number;
  /** 已签到日期（YYYY-MM-DD，按本地自然日记录）。 */
  checkinDates?: string[];
  /** 武将碎片：商城「碎片」分区购入，每 10 枚可在元神页合成 1 个随机常驻武将元神。 */
  soulShards?: number;
  /** 元神碎片：野外遭遇战概率掉落的指定敌将（含杂兵）碎片余数，每 5 枚自动合成 1 个对应元神。 */
  soulFragments?: Record<string, number>;
  /** 护腕 / 战靴 / 佩饰 1 档碎片：千层塔胜利概率掉落，按元神碎片合成数量门槛自动合成 1 档装备。 */
  equipFragments?: Record<string, number>;
  /** 商城货架：所属自然日（YYYY-MM-DD）、当日已用免费刷新次数、已用券刷新次数、当前货架种子。 */
  mallDate?: string;
  mallFreeUsed?: number;
  mallPaidCount?: number;
  mallSeed?: number;
  mallBought?: string[];
  /** 野外已战胜过的敌将名（提高再次遭遇概率）。 */
  defeatedEnemies?: string[];
  /** 千层塔限时试炼：期号、当前层（下一层待挑战）、历史最高通过层。 */
  towerSeason?: string;
  towerFloor?: number;
  towerBest?: number;
  /** 千层塔每日重置日期（YYYY-MM-DD，每日一次，仅重置层数不结算赛季奖励）。 */
  towerResetDate?: string;
  /** 黄巾起义 · 乱世浮沉：战役态（统一赛季：到期结算按章节发档位奖励并清空，新赛季重开）。 */
  ytCampaign?: YtCampaignState | null;
  /** 最近进入活动时的期号（统一赛季结算时用于识别旧期并防重复结算）。 */
  ytSeason?: string;
  /** 进入黄巾起义前的主线返回点（读档 / 刷新后仍能原样返回）。 */
  ytReturn?: YtReturnPoint | null;
  /** 限时活动「半熟英雄」当前对局（含期号，统一赛季到期结算后清空）。 */
  hanju?: HanjuState | null;
  /** 三个限时活动的上期赛季结算记录（按活动 id 记），同时作为“该期已结算”的防重复标记。 */
  seasonSettled?: SeasonSettledMap;
  /** 券房寄存处的物品。 */
  storage?: BagSlot[];
  money: number;
  activityRechargeGold?: number;
  activityConsumeGold?: number;
  mp: number;
  maxMp: number;
  /** 原版 SaveData.adviserIndex：出任军师的武将 id，null 表示未设军师。 */
  adviser?: number | null;
  level: number;
  exp: number;
  /** 旧档的共享背包；读档时迁移到各武将随身物品栏。 */
  inventory?: InventorySlot[];
  flags: Record<string, true>;
  openedChests: Record<string, true>;
  formation: string;
  chapter: number;
}

interface Snap {
  ready: boolean;
  screen: Screen;
  titleCursor: number;
  prologuePage: number;
  scene: Scene | null;
  sceneEpoch: number;
  previousLevel: number;
  x: number;
  y: number;
  dir: [number, number];
  party: Member[];
  reserve: Member[];
  archived: Member[];
  /** 已进入过的最高档武器店级别（1 起），用于商城装备解锁。 */
  shopTier: number;
  souls: Record<string, number>;
  /** 武将碎片：商城「碎片」分区购入，每 10 枚可在元神页合成 1 个随机常驻武将元神。 */
  soulShards: number;
  /** 元神碎片：野外遭遇战概率掉落的指定敌将（含杂兵）碎片余数，每 5 枚自动合成 1 个对应元神。 */
  soulFragments: Record<string, number>;
  /** 护腕 / 战靴 / 佩饰 1 档碎片：千层塔胜利概率掉落，按元神碎片合成数量门槛自动合成 1 档装备。 */
  equipFragments: Record<string, number>;
  gachaPity: number;
  checkinDates: string[];
  /** 商城货架：所属自然日（YYYY-MM-DD）、当日已用免费刷新次数、已用券刷新次数、当前货架种子。 */
  mallDate: string;
  mallFreeUsed: number;
  mallPaidCount: number;
  mallSeed: number;
  mallBought: string[];
  defeatedEnemies: string[];
  towerSeason: string;
  towerFloor: number;
  towerBest: number;
  towerResetDate: string;
  ytCampaign: YtCampaignState | null;
  ytSeason: string;
  hanju: HanjuState | null;
  /** 限时活动统一赛季：最近一次被结算的期号与档位奖励记录（防重复发奖 + 面板展示）。 */
  seasonSettled: SeasonSettledMap;
  /** 半熟英雄地图场景是否打开（不写存档；打开时屏蔽大地图键盘/操作）。 */
  hanjuScene: boolean;
  storage: BagSlot[];
  money: number;
  /** 本档通过活动券等站外货币换得的金，计入「游戏充值活动」。 */
  activityRechargeGold?: number;
  /** 本档在游戏内花掉的金，计入「游戏消费活动」。 */
  activityConsumeGold?: number;
  mp: number;
  maxMp: number;
  /** 出任军师的武将 id（原版 TeamManager.Adviser）；null 表示未设军师。 */
  adviser: number | null;
  level: number;
  exp: number;
  flags: Record<string, true>;
  openedChests: Record<string, true>;
  formation: string;
  chapter: number;
  meetStep: number;
  /** 坐船演出：原版 `TeamMove` 的船 NPC（`visible`）与 `IsBoating`（`active`，队伍隐藏）。 */
  boat: { x: number; y: number; active: boolean; visible: boolean; dirX?: number; dirY?: number } | null;
  eventPos: Record<string, [number, number]>;
  /** 多子 NPC 剧情演出：键为 `${事件id}#${子序号}`，保存脚本移动/转向/显隐后的状态。 */
  eventActors: Record<string, { x?: number; y?: number; dir?: [number, number]; active?: boolean; moving?: boolean }>;
  dialogue: DialogueState | null;
  panel: PanelState | null;
  shop: ShopState | null;
  coupon: CouponVendorState | null;
  room: RoomCounterState | null;
  battle: BattleState | null;
  banner: string | null;
  toast: string | null;
  faded: boolean;
  shake: boolean;
  speed: number;
  log: string[];
  gameoverReason: string;
}

interface Saves {
  [slot: number]: SavePayload | null;
}

/** 旧版所有账号共用的存档键；现在按登录用户分前缀，读到旧档时顺手迁移一次。 */
const LEGACY_SAVE_PREFIX = "kongming.save.";
/** 队伍 7 人：前 5 人为战斗位，后 2 人为待机位。 */
const PARTY_LIMIT = 7;
const BATTLE_LIMIT = 5;
/** 剧情临时客将：朱灵、路昭，袁术战后即回城缴令，不应占住后续入队名额。 */
const GUEST_ROLE_IDS = [129, 130];
/** 杀车胄后入队的陈登。 */
const CHENDENG_ID = 128;
/** 未开局时先兑换的金暂存键；下一次开局 / 读档并入存档。 */
const PENDING_GOLD_KEY = "kongming.pendingGold";
const ARROW_TO_KEY: Record<string, string> = {
  ArrowUp: "KeyW",
  ArrowDown: "KeyS",
  ArrowLeft: "KeyA",
  ArrowRight: "KeyD",
};
const DIR_KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
const PROLOGUE = [
  "话说天下大势  分久必合  合久必分\n东汉末年  持续了二百年之久的太平盛世终于纷乱了\n大贤良师张角率领黄巾军在各地起事\n一时间  生灵涂炭  怨声载道\n汉王朝已无力平乱\n\n值此乱世  涌现出了三位英雄  立志兴复汉室\n他们是\n中山靖王刘胜的后裔  刘备  刘玄德\n文武双全的美髯公  关羽  关云长\n有万夫不当之勇的  张飞 张翼德\n",
  "不求同年同月同日生  但求同年同月同日死 \n桃园结义的兄弟三人  招募义军  讨伐黄巾\n",
  "曹操等人也加入了讨伐黄巾军的战斗\n他们协力激战  终于战胜了张角 黄巾军被镇压了\n但是  乱世并未结束\n",
  "在平乱中按兵不动保存实力的西凉太守  董卓\n借机进入都城洛阳  专政弄权  无恶不作\n刘备等人又举兵声讨  终于消灭了董卓\n天下似乎又太平了\n\n然而......\n乱世还刚刚开始\n奸雄曹操乘乱势逐步扩大力量想一统天下\n淮南袁术无视汉王朝  妄自称帝\n\n还有......\n乱世还在继续......",
];

// 原版“序”是三页：第一页纯叙述；第二页上句 + 桃园结义 CG + 下句；第三页纯叙述。
const PROLOGUE_PAGES: { text?: string; top?: string; image?: string; bottom?: string }[] = [
  { text: PROLOGUE[0] },
  { top: PROLOGUE[1], image: "/game-assets/kongming/ui/Story2.png", bottom: PROLOGUE[2] },
  { text: PROLOGUE[3] },
];
const SCENE_ALIAS: Record<string, string> = {
  世界地图: "大地图",
  道具店: "道",
  役店: "役",
  民居: "城镇民房",
  徐州城: "徐州",
  冀州城: "冀州",
  荆州城: "荆州",
  新野城: "新野",
  江夏城: "江夏",
  襄阳城: "襄阳",
  洛阳城: "洛阳",
  柴桑城: "柴桑东村",
  长沙城: "长沙小村",
  桂阳城: "桂阳小村",
  武陵城: "武陵小村",
};
const CHAPTER_RANGES: [number, number][] = [
  [1, 23],
  [24, 39],
  [40, 53],
  [54, 79],
  [80, 94],
  [95, 114],
  [115, 145],
  [146, 172],
];

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

/**
 * 基于 rAF 的补间动画，带定时器兜底：页面切后台、移动端 WebView 丢帧或 rAF 不恢复时，
 * 计时器会把进度补到终点并结束 Promise，避免剧情移动 / 训练场走位永久挂住。
 */
function animateRaf(duration: number, onTick: (t: number) => void, fallbackPad = 400): Promise<void> {
  return new Promise<void>((resolve) => {
    const began = performance.now();
    let settled = false;
    let raf = 0;
    let timer = 0;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(raf);
      resolve();
    };
    timer = window.setTimeout(() => {
      if (settled) return;
      try { onTick(1); } catch { /* 兜底补帧失败也不阻塞流程 */ }
      finish();
    }, duration + fallbackPad);
    const tick = (now: number) => {
      if (settled) return;
      const t = Math.min(1, Math.max(0, (now - began) / duration));
      try { onTick(t); } catch { finish(); return; }
      if (t < 1) raf = requestAnimationFrame(tick);
      else finish();
    };
    raf = requestAnimationFrame(tick);
  });
}

function readSaves(prefix: string): Saves {
  const out: Saves = { 0: null, 1: null, 2: null };
  if (typeof window === "undefined") return out;
  for (let i = 0; i < 3; i++) {
    try {
      let raw = localStorage.getItem(prefix + i);
      if (!raw && prefix !== LEGACY_SAVE_PREFIX) {
        // 旧版只有一个共用键，同浏览器换账号会读到别人的档。迁移给第一个
        // 打开游戏的账号，随后删掉旧键，之后各账号只认自己的前缀。
        const legacy = localStorage.getItem(LEGACY_SAVE_PREFIX + i);
        if (legacy) {
          raw = legacy;
          localStorage.setItem(prefix + i, legacy);
          localStorage.removeItem(LEGACY_SAVE_PREFIX + i);
        }
      }
      if (raw) out[i] = JSON.parse(raw) as SavePayload;
    } catch {
      out[i] = null;
    }
  }
  return out;
}

function isSaveLike(value: unknown): value is SavePayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const save = value as Partial<SavePayload>;
  return (
    Number.isFinite(Number(save.savedAt)) &&
    Array.isArray(save.party) &&
    Number.isFinite(Number(save.sceneLevel))
  );
}

/** 把当前探索状态序列化成存档载荷：手动存档与移动端后台快照共用。 */
function makeSavePayload(
  s: Snap,
  previousScene: SavePayload["previousScene"],
  ytReturn: YtReturnPoint | null = null,
): SavePayload | null {
  if (!s.scene) return null;
  return {
    version: 1,
    savedAt: Date.now(),
    sceneLevel: s.scene.level,
    sceneName: s.scene.name,
    previousLevel: s.previousLevel,
    previousScene,
    x: s.x,
    y: s.y,
    dir: s.dir,
    party: s.party,
    reserve: s.reserve,
    archived: s.archived,
    shopTier: s.shopTier,
    souls: s.souls,
    gachaPity: s.gachaPity,
    checkinDates: s.checkinDates,
    soulShards: s.soulShards,
    soulFragments: s.soulFragments,
    equipFragments: s.equipFragments,
    mallDate: s.mallDate,
    mallFreeUsed: s.mallFreeUsed,
    mallPaidCount: s.mallPaidCount,
    mallSeed: s.mallSeed,
    mallBought: s.mallBought,
    defeatedEnemies: s.defeatedEnemies,
    towerSeason: s.towerSeason,
    towerFloor: s.towerFloor,
    towerBest: s.towerBest,
    towerResetDate: s.towerResetDate ?? "",
    ytCampaign: s.ytCampaign ?? null,
    ytSeason: s.ytSeason,
    ...(ytReturn ? { ytReturn } : {}),
    hanju: s.hanju,
    seasonSettled: s.seasonSettled ?? {},
    storage: s.storage,
    money: s.money,
    activityRechargeGold: s.activityRechargeGold ?? 0,
    activityConsumeGold: s.activityConsumeGold ?? 0,
    mp: s.mp,
    maxMp: s.maxMp,
    adviser: s.adviser,
    level: s.level,
    exp: s.exp,
    flags: s.flags,
    openedChests: s.openedChests,
    formation: s.formation,
    chapter: s.chapter,
  };
}

/** 黄巾起义赛季到期且战役仍处于激活态时：用冻结的主档重建顶层存档，再接统一赛季结算。 */
function restoreSaveFromYtParked(base: SavePayload, parked: YtParkedMain): SavePayload {
  const num = (v: unknown, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
  const prev = parked.previousScene && typeof parked.previousScene === "object"
    ? {
        level: num(parked.previousScene.level, 0),
        name: String(parked.previousScene.name ?? ""),
        tag: String(parked.previousScene.tag ?? ""),
      }
    : null;
  return {
    ...base,
    sceneLevel: num(parked.sceneLevel, base.sceneLevel) || base.sceneLevel,
    sceneName: typeof parked.sceneName === "string" && parked.sceneName ? parked.sceneName : base.sceneName,
    previousLevel: num(parked.previousLevel, 0),
    previousScene: prev,
    x: num(parked.x, base.x),
    y: num(parked.y, base.y),
    dir: Array.isArray(parked.dir) && parked.dir.length >= 2
      ? [num(parked.dir[0], 0), num(parked.dir[1], -1)] as [number, number]
      : base.dir,
    chapter: num(parked.chapter, base.chapter) || base.chapter,
    party: Array.isArray(parked.party) ? parked.party as Member[] : base.party,
    reserve: Array.isArray(parked.reserve) ? parked.reserve as Member[] : [],
    archived: Array.isArray(parked.archived) ? parked.archived as Member[] : [],
    money: Math.max(0, num(parked.money, 0)),
    level: Math.max(1, num(parked.level, 1)),
    exp: Math.max(0, num(parked.exp, 0)),
    mp: Math.max(0, num(parked.mp, 10)),
    maxMp: Math.max(1, num(parked.maxMp, 10)),
    formation: typeof parked.formation === "string" && parked.formation ? parked.formation : base.formation,
    adviser: parked.adviser != null && Number.isFinite(Number(parked.adviser)) ? Number(parked.adviser) : null,
    flags: parked.flags && typeof parked.flags === "object" ? parked.flags : {},
    openedChests: parked.openedChests && typeof parked.openedChests === "object" ? parked.openedChests : {},
    shopTier: Math.max(1, num(parked.shopTier, 1)),
    souls: parked.souls && typeof parked.souls === "object" ? parked.souls : {},
    gachaPity: Math.max(0, num(parked.gachaPity, 0)),
    checkinDates: Array.isArray(parked.checkinDates) ? parked.checkinDates as string[] : [],
    soulShards: Math.max(0, num(parked.soulShards, 0)),
    soulFragments: parked.soulFragments && typeof parked.soulFragments === "object" ? parked.soulFragments : {},
    equipFragments: parked.equipFragments && typeof parked.equipFragments === "object" ? parked.equipFragments : {},
    activityRechargeGold: Math.max(0, num(parked.activityRechargeGold, 0)),
    activityConsumeGold: Math.max(0, num(parked.activityConsumeGold, 0)),
    defeatedEnemies: Array.isArray(parked.defeatedEnemies) ? parked.defeatedEnemies as string[] : [],
    mallDate: typeof parked.mallDate === "string" ? parked.mallDate : "",
    mallFreeUsed: Math.max(0, num(parked.mallFreeUsed, 0)),
    mallPaidCount: Math.max(0, num(parked.mallPaidCount, 0)),
    mallSeed: Math.max(0, num(parked.mallSeed, 0)),
    mallBought: Array.isArray(parked.mallBought) ? parked.mallBought as string[] : [],
    towerSeason: typeof parked.towerSeason === "string" ? parked.towerSeason : "",
    towerFloor: clampTowerFloor(parked.towerFloor),
    towerBest: Math.min(TOWER_MAX_FLOOR, Math.max(0, Math.floor(Number(parked.towerBest) || 0))),
    towerResetDate: typeof parked.towerResetDate === "string" ? parked.towerResetDate : "",
    hanju: (parked.hanju as HanjuState | null | undefined) ?? null,
    storage: Array.isArray(parked.storage) ? parked.storage as BagSlot[] : [],
  };
}

/** 校验存档里记录的活动返回点，过滤手改 / 旧数据里的非法值。 */
function normalizeYtReturn(raw: unknown): YtReturnPoint | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<YtReturnPoint>;
  const level = Number(r.level);
  const x = Number(r.x);
  const y = Number(r.y);
  if (!Number.isFinite(level) || !Number.isFinite(x) || !Number.isFinite(y) || level <= 0 || level === YELLOW_TURBAN_LEVEL) return null;
  const dir = Array.isArray(r.dir) && r.dir.length >= 2
    && (Number(r.dir[0]) !== 0 || Number(r.dir[1]) !== 0)
    ? [Number(r.dir[0]) || 0, Number(r.dir[1]) || 0] as [number, number]
    : [0, -1] as [number, number];
  return { level: Math.floor(level), x: Math.round(x), y: Math.round(y), dir };
}

/**
 * 账号云端存档合并：每个槽位独立比较 savedAt，较新的胜出并写回本地；
 * 本地比云端新（或云端缺省）的槽位返回给调用方上传，避免一台设备覆盖另一台的新进度。
 */
function mergeCloudSaves(
  local: Saves,
  remote: Record<string, unknown> | undefined,
): { merged: Saves; uploadSlots: number[] } {
  const merged: Saves = { 0: null, 1: null, 2: null };
  const uploadSlots: number[] = [];
  for (let i = 0; i < 3; i++) {
    const l = local[i] ?? null;
    const rRaw = remote?.[String(i)];
    const r = isSaveLike(rRaw) ? rRaw : null;
    if (r && (!l || Number(r.savedAt) >= Number(l.savedAt))) {
      merged[i] = r;
    } else if (l) {
      merged[i] = l;
      if (!r || Number(l.savedAt) > Number(r.savedAt)) uploadSlots.push(i);
    }
  }
  return { merged, uploadSlots };
}

function saveLabel(save: SavePayload | null) {
  if (!save) return "存档为空";
  const yt = save.ytCampaign?.active ? save.ytCampaign : null;
  const progress = yt ? `黄巾起义 · ${ytProgressLabel(yt)}` : chapterName(save.chapter);
  return `${progress} · Lv${save.level} · ${save.sceneName || "未知场景"}`;
}

function baseName(name: string) {
  return (name || "").split("#")[0];
}

function normalizeSceneName(name: string) {
  return SCENE_ALIAS[name] ?? baseName(name);
}

function dist(ax: number, ay: number, bx: number, by: number) {
  return Math.hypot(ax - bx, ay - by);
}

/** 桌面版 SceneData.backgroundMusic 的 AudioClip 名 → 导出的 OGG。 */
const KONGMING_BGM_FILES: Record<string, string> = {
  Title: "title.ogg",
  GameStart: "game-start.ogg",
  GameEnd: "game-end.ogg",
  World1: "world-1.ogg",
  World2: "world-2.ogg",
  City: "city.ogg",
  Palace: "palace.ogg",
  Store: "store.ogg",
  Village: "village.ogg",
  Temple: "temple.ogg",
  Cave1: "cave-1.ogg",
  Cave2: "cave-2.ogg",
  Forest: "forest.ogg",
  Mount: "mount.ogg",
  Island: "island.ogg",
  Battle2: "battle-2.ogg",
  Battle3: "battle-3.ogg",
  Boss: "boss.ogg",
  吞食天地1英杰之语: "heroes.ogg",
};

const KONGMING_BOSS_BATTLES = [
  "1-袁术战",
  "4-大蛇-山顶",
  "5-吕布终战-零陵",
  "6-刘璋-成都",
  "7-曹操终战-葫芦谷",
  "8-司马懿终战-洛阳",
  "战斗测试",
];

/** 桌面版 BattleInfo.backgroundMusic：121 场中 Boss 7 场、Battle3 1 场。 */
function kongmingBattleBgm(name?: string) {
  if (name === "8-长安英杰之地-训练") return "Battle3";
  return name && KONGMING_BOSS_BATTLES.includes(name) ? "Boss" : "Battle2";
}

function kongmingBgmSrc(clip: string | null | undefined) {
  if (!clip) return null;
  const file = KONGMING_BGM_FILES[clip];
  return file ? `/game-assets/kongming/bgm/${file}` : null;
}

/**
 * 桌面版行走条带：每帧 64×64，角色本体 32×32 居中，脚底在帧内 y=61。
 * 必须按 64 帧原样绘制，压成 36 会把角色缩成半格、站到门格外。
 */
const WALK_CELL = 64;
/** 帧顶到角色落点的距离：帧顶 = 实体 y - 60，脚底落点 = 实体 y + 1。 */
const WALK_FOOT = 60;

/** 桌面版 Direction：0 下、1 上、2 左、3 右。 */
const DIR_VECTORS: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];

function movementAreaEmpty(area: [number, number]) {
  return area[0] <= 0 && area[1] <= 0;
}

/** 桌面版室内场景的相机底色是纯黑，不能拿城外草地纹理去补边。 */
function isIndoorScene(name: string) {
  const base = baseName(name).trim();
  // “武 / 道 / 宿 / 训 / 役 / 编”是原版店铺的单字场景名，没有“店/房”等后缀。
  if (["武", "道", "宿", "训", "役", "编"].includes(base)) return true;
  return /(宫殿|皇宫|宫|殿|府|宅|屋|寺|观|酒楼|客栈|衙门|民居|房|室|宿|武器店|店|馆)/.test(name);
}

/** 单位贴图是 8 帧横向条带：Direction 顺序为 下、上、左、右，各两帧。 */
function frameForDir(dir: [number, number], phase = 0) {
  const [dx, dy] = dir;
  let base = 0;
  // 条带帧序：0–1 正面（下）、2–3 背面（上）、4–5 左、6–7 右。
  // 世界坐标 y 向上增大：dy < 0 才是向屏幕下方走（正面），dy > 0 是向上走（背面）。
  if (dy < 0) base = 0;
  else if (dy > 0) base = 2;
  else if (dx > 0) base = 6;
  else if (dx < 0) base = 4;
  return base + (phase % 2);
}

/** 子 NPC 名称可能带 `NPC(1,-6)` 前缀或事件编号（`11005 张飞`），解析角色前先剥掉。 */
function cleanEventChildName(name: string) {
  return name.replace(/^NPC\([^)]*\)\s*/, "").replace(/^\d+\s+/, "").trim();
}

/** 两格之间的行进朝向，与 DIR_VECTORS 的「0 下 / 1 上 / 2 左 / 3 右」保持同序。 */
function dirVectorBetween(dx: number, dy: number): [number, number] {
  if (Math.abs(dx) >= Math.abs(dy)) return [dx < 0 ? -1 : 1, 0];
  return [0, dy < 0 ? -1 : 1];
}

/** 原版 QuestEvent 子 NPC：把桌面版 Sprite 名（袁绍_0 / 兵士_0 / 书生_0…）映射回行走条带。 */
function eventChildVisual(child: EventChild, data: GameData): { strip: string | null; sprite: string | null } | null {
  const base = (child.sprite || "").replace(/_\d+$/, "");
  const clean = cleanEventChildName(child.name);
  if (!base || base === "船" || /^(大地图|吞2)/.test(base)) return null;
  // 桌面版给剧情子武将挂的是 `占位_N`，真实外观按子节点名字回角色表取（关羽 / 张飞 / 朱灵 / 路昭）。
  if (base === "占位") {
    const ch = data.characters.get(clean);
    if (!ch) return null;
    return { strip: walkStripForModel(ch.modelTexture), sprite: spriteForModel(ch.modelTexture) };
  }
  if (/^(袁绍|书生|青年|女子|中年|小孩3)$/.test(base)) {
    return {
      strip: `/game-assets/kongming/units_field_walk/npc-${base}.png`,
      sprite: `/game-assets/kongming/units_field/npc-${base}.png`,
    };
  }
  if (base === "妇女2" || base === "女子3") {
    return { strip: `/game-assets/kongming/npc_walk/${base}.png`, sprite: null };
  }
  if (base === "兵士") {
    return { strip: walkStripForModel("52"), sprite: spriteForModel("52") };
  }
  const ch = data.characters.get(clean);
  if (ch) return { strip: walkStripForModel(ch.modelTexture), sprite: spriteForModel(ch.modelTexture) };
  return null;
}

/** Desktop TeamMove keeps every member on the previous head tile, one step behind the leader. */
function seedTeamTrail(
  x: number,
  y: number,
  dir: [number, number],
  count: number,
  perm = true,
) {
  const [dx, dy] = dir;
  // 原版 TeamMove.MoveTo：isPermutation=false 时所有队员叠在入口同一格，只统一朝向。
  if (!perm) return Array.from({ length: Math.max(0, count) }, () => ({ x, y, dir }));
  return Array.from({ length: Math.max(0, count) }, (_, i) => ({
    x: x - dx * (i + 1),
    y: y - dy * (i + 1),
    dir,
  }));
}

/**
 * Desktop QuestEvent show/hide conditions: `Parser` + `WordNode` 只做字面 key 求值，
 * `HasFinishEvent(word)` = `GetEventValue("Event." + word) == 1`。
 * 因此 `12002T` / `12002F` / `16010SO` 都是**独立的旗标名**，不是「12002 的真/假」，
 * 原版 Lua 用 `SetEvent("12002T", 0)` 这种写法分别开关它们。
 */
function evalEventCondition(expr: string, flags: Record<string, true>) {
  const text = expr.trim();
  if (!text) return true;
  return text.split("|").some((part) =>
    part.split("&").every((token) => {
      const word = token.trim().replace(/^\(+|\)+$/g, "");
      if (!word) return true;
      const negate = word.startsWith("!");
      const key = negate ? word.slice(1) : word;
      return negate ? !flags[key] : !!flags[key];
    }),
  );
}

/**
 * Drops flags whose own event chain was never actually reached.
 * Example: `11011 车胄` requires `11009 袁术`, and `11009` itself requires `11008 袁胤`.
 * A stale save may contain `11009` without `11008`; without this check 车胄/陈登 show too early.
 */
function pruneInvalidEventFlags(flags: Record<string, true>, scenes: Scene[]) {
  const byId = new Map<string, SceneEvent>();
  for (const scene of scenes) for (const ev of scene.events) if (ev.id) byId.set(ev.id, ev);
  const memo = new Map<string, boolean>();
  const visiting = new Set<string>();

  function checkExpr(expr: string): boolean {
    return expr
      .trim()
      .split("|")
      .some((part) =>
        part.split("&").every((token) => {
          const raw = token.trim().replace(/^\(+|\)+$/g, "");
          if (!raw) return true;
          const negate = raw.startsWith("!");
          const word = negate ? raw.slice(1) : raw;
          const ok = valid(word);
          return negate ? !ok : ok;
        }),
      );
  }

  function valid(id: string): boolean {
    if (memo.has(id)) return memo.get(id)!;
    if (!flags[id]) return false;
    const ev = byId.get(id);
    if (!ev) return true;
    if (visiting.has(id)) return true;
    visiting.add(id);
    const ok = ev.show ? checkExpr(ev.show) : true;
    visiting.delete(id);
    memo.set(id, ok);
    return ok;
  }

  const next: Record<string, true> = {};
  for (const key of Object.keys(flags ?? {})) {
    const ev = byId.get(key);
    if (!ev || valid(key)) next[key] = true;
  }
  return next;
}

/**
 * 修复 v0.108.28 及以前旧档里提前写入的 `12057`：当时 12056.lua 的
 * `FinishEvents("12056","12057")` 被当成完成旗标，而 12057 是荥阳小屋里
 * 王植战的 hideAfter 事件，导致 NPC 永久隐身、卡关。若存档仍在荥阳关
 * （level31）或荥阳小屋（level32），清掉这个旗标并让 12056 的前置门控
 * 重新显示王植；已经打完王植并切到大地图「荥阳关火烧后」的档不受影响。
 */
function repairStuckXingyangFlag(flags: Record<string, true>, sceneLevel: number) {
  if ((sceneLevel !== 31 && sceneLevel !== 32) || !flags["12057"]) return flags;
  const next = { ...flags };
  delete next["12057"];
  return next;
}

/**
 * 修复旧版周仓战打完却没入队的卡关档：旧版 FinishEvents("12050_7") 已写旗标，
 * 但 BattleAddRoleDynamicScript 没执行导致周仓未入队；关定家要求 HasRole(127)，
 * 而周仓战事件又被 12050_7 隐藏。读档时若旗标存在且队伍/待命都没有周仓，
 * 清除旗标让大地图周仓战重新出现。已有周仓的存档不受影响。
 */
function repairStuckZhoucangSave(save: SavePayload) {
  if (!save.flags?.["12050_7"]) return { save, repaired: false };
  const all = [
    ...(Array.isArray(save.party) ? save.party : []),
    ...(Array.isArray(save.reserve) ? save.reserve : []),
    ...(Array.isArray(save.archived) ? save.archived : []),
  ];
  const hasZhoucang = all.some((m) => m && ((m as { id?: number }).id === 127 || m.name === "周仓"));
  if (hasZhoucang) return { save, repaired: false };
  const flags = { ...save.flags };
  delete flags["12050_7"];
  return { save: { ...save, flags, savedAt: Date.now() }, repaired: true };
}

/** 剧情离队时把完整武将记录放进档案区，保留装备 / 随身物品 / 星级 / 等级。 */
function archiveMembers(archived: Member[], removed: Member[]): Member[] {
  const next = Array.isArray(archived) ? archived.slice() : [];
  for (const m of removed) {
    if (!m) continue;
    const i = next.findIndex((x) => x.name === m.name);
    if (i >= 0) next[i] = m;
    else next.push(m);
  }
  return next;
}

function takeArchivedMember(archived: Member[], name: string): { member: Member | null; archived: Member[] } {
  const i = archived.findIndex((x) => x.name === name);
  if (i < 0) return { member: null, archived };
  return { member: archived[i], archived: archived.filter((_, idx) => idx !== i) };
}

/** All scene events by id, used to validate `show` prerequisite chains on every visibility check. */
let EVENT_INDEX: Map<string, SceneEvent> | null = null;
function indexEventChain(scenes: Scene[]) {
  const map = new Map<string, SceneEvent>();
  for (const scene of scenes) for (const ev of scene.events) if (ev.id) map.set(ev.id, ev);
  EVENT_INDEX = map;
}

function showChainReached(expr: string, flags: Record<string, true>, seen = new Set<string>()): boolean {
  const index = EVENT_INDEX;
  if (!index || !expr.trim()) return true;
  const memo = new Map<string, boolean>();
  const valid = (id: string): boolean => {
    if (!flags[id]) return false;
    const ev = index.get(id);
    if (!ev || !ev.show) return true;
    if (memo.has(id)) return memo.get(id)!;
    if (seen.has(id)) return true;
    seen.add(id);
    const ok = showChainReached(ev.show, flags, seen);
    seen.delete(id);
    memo.set(id, ok);
    return ok;
  };
  return expr
    .trim()
    .split("|")
    .some((part) =>
      part.split("&").every((token) => {
        const raw = token.trim().replace(/^\(+|\)+$/g, "");
        if (!raw) return true;
        return raw.startsWith("!") ? !valid(raw.slice(1)) : valid(raw);
      }),
    );
}

/** Mirrors QuestEvent.Refresh: chapter mismatch, hide condition, show condition, startHide. */
function eventVisible(ev: SceneEvent, flags: Record<string, true>, chapterName?: string) {
  if (ev.chapter) {
    if (!chapterName || ev.chapter.trim() !== chapterName.trim()) return false;
  }
  if (ev.hideAfter && flags[ev.id]) return false;
  if (ev.hide && evalEventCondition(ev.hide, flags)) return false;
  if (ev.show) return evalEventCondition(ev.show, flags) && showChainReached(ev.show, flags);
  return !ev.startHide;
}

function sceneLabel(scene: Scene | null) {
  if (!scene) return "";
  return baseName(scene.name);
}


function flattenArgs(args: unknown[]): unknown[] {
  return args.flatMap((a) => (Array.isArray(a) ? a : [a]));
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/** 原版 TeamManager：初始谋略点 10（GameConfig.maxMp），每级 +4.5、向下取整，封顶 255。 */
const BASE_MAX_MP = 10;
export function maxMpForLevel(level: number) {
  return clamp(Math.floor((level - 1) * 4.5) + BASE_MAX_MP, 0, 255);
}

/** 军师门槛：智力达到 100 即可出任军师并使用 SP。 */
const ADVISER_MIN_LER = 100;

/**
 * 军师按智力把等级上限折算成实际谋略点上限：
 * `clamp((int)(MaxMp * ler / 255), 0, MaxMp)`，智力低于 100 折算为 0。
 * 没有军师时直接返回 MaxMp，所以 ler 传 null。
 */
export function adviserMaxMpFor(maxMp: number, ler: number | null) {
  if (ler == null) return maxMp;
  if (ler < ADVISER_MIN_LER) return 0;
  return clamp(Math.floor((maxMp * ler) / 255), 0, maxMp);
}

const EMPTY_SNAP: Snap = {  ready: false,
  screen: "loading",
  titleCursor: 2,
  prologuePage: 0,
  scene: null,
  sceneEpoch: 0,
  previousLevel: 0,
  x: 0,
  y: 0,
  dir: [0, -1],
  party: [],
  reserve: [],
  archived: [],
  shopTier: 1,
  souls: {},
  soulShards: 0,
  soulFragments: {},
  equipFragments: {},
  gachaPity: 0,
  checkinDates: [],
  mallDate: "",
  mallFreeUsed: 0,
  mallPaidCount: 0,
  mallSeed: 0,
  mallBought: [],
  defeatedEnemies: [],
  towerSeason: "",
  towerFloor: 1,
  towerBest: 0,
  towerResetDate: "",
  ytCampaign: null,
  ytSeason: "",
  hanju: null,
  seasonSettled: {},
  hanjuScene: false,
  storage: [],
  money: 0,
  activityRechargeGold: 0,
  activityConsumeGold: 0,
  mp: 10,
  maxMp: 10,
  adviser: null,
  level: 1,
  exp: 0,
  flags: {},
  openedChests: {},
  formation: "散开阵",
  chapter: 1,
  meetStep: 0,
  boat: null,
  eventPos: {},
  eventActors: {},
  dialogue: null,
  panel: null,
  shop: null,
  coupon: null,
  room: null,
  battle: null,
  banner: null,
  toast: null,
  faded: false,
  shake: false,
  speed: 1,
  log: [],
  gameoverReason: "",
};

/**
 * 原版 `SceneManager.TransitionToBattle` + `SceneFader.battleStartCanvasGroup`：
 * 黑屏闪烁两次后用原版「遇敌动画」8 帧拼块合拢，总时长 1.5s；
 * 切到战斗场景后再盖住 0.5s，然后收幕。帧图与节奏从原版 AnimationClip BattleStart 还原。
 */
function BattleStartWipe({ active }: { active: boolean }) {
  const [visual, setVisual] = useState<{ opacity: number; frame: number | null }>({ opacity: 1, frame: null });
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const t = now - started;
      let opacity = 1;
      const flashStep = 1000 / 6;
      if (t < flashStep * 4) {
        const seg = Math.min(3, Math.floor(t / flashStep));
        const u = (t - seg * flashStep) / flashStep;
        opacity = seg % 2 === 0 ? 1 - u : u;
      }
      let frame: number | null = null;
      if (t >= 750 && t < 4000 / 3) {
        frame = Math.min(6, Math.floor((t - 750) / (1000 / 12)));
      }
      // 遇敌帧播完后不再让纯黑幕一直盖着：1.45s 起渐隐、1.85s 完全透明。
      // 这样即便 active 因慢机/异常没被及时收掉，留下的也只是透明层，不会变成整屏黑屏挡住战斗画面。
      if (t >= 1450) opacity = Math.max(0, 1 - (t - 1450) / 400);
      setVisual((prev) => (prev.opacity === opacity && prev.frame === frame ? prev : { opacity, frame }));
      if (t < 2050) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  if (!active) return null;
  const style: CSSProperties = { opacity: visual.opacity };
  if (visual.frame != null) {
    style.backgroundImage = `url(/game-assets/kongming/effects/BattleStart/${String(visual.frame).padStart(2, "0")}.png)`;
    style.backgroundColor = "transparent";
  } else {
    style.backgroundColor = "#000";
  }
  return <div className={styles.battleStartWipe} style={style} aria-hidden="true" />;
}

/** 交易金额：货币图标代替「金 / 券」文字，后面直接跟金额。 */
function Money({ kind = "gold", amount }: { kind?: "gold" | "coupon"; amount: ReactNode }) {
  return (
    <span className={styles.currencyInline} title={kind === "gold" ? "金" : "券"}>
      {kind === "gold" ? <Coins size="1em" /> : <Ticket size="1em" />}
      <b>{amount}</b>
    </span>
  );
}

/** 交易文本里的「N 金 / N 券」统一渲染为货币图标 + 金额，不再直接显示货币文字。 */
const CURRENCY_TEXT_SPLIT = /(\d[\d,]*(?:\.\d+)?\s*(?:金|券))/g;
function renderCurrencyText(text: string): ReactNode {
  const parts = text.split(CURRENCY_TEXT_SPLIT);
  if (parts.length === 1) return text;
  return parts.map((part, i) => {
    const match = part.match(/^(\d[\d,]*(?:\.\d+)?)\s*(金|券)$/);
    if (!match) return part;
    return <Money key={i} kind={match[2] === "金" ? "gold" : "coupon"} amount={match[1]} />;
  });
}

/**
 * 切场前预载并解码目标场景底图。
 *
 * 过去直接切场景、把新 PNG 交给 SVG `<image href>` 异步加载：网络稍慢时画面长时间
 * 只有底色，输入看着像“假死”。现在先显示“正在进入”遮罩等图片 load + decode（最多
 * 1.8s，超时放行继续后台加载），再一次性切场景，避免空白帧和误判卡死。
 */
/** 切场预载进度：独立小订阅，避免百分比每跳一次就重绘整个游戏组件。 */
let sceneLoadPercent = 0;
const sceneLoadListeners = new Set<(percent: number) => void>();
function publishSceneLoadPercent(percent: number) {
  const next = Math.max(sceneLoadPercent, Math.min(100, Math.round(percent)));
  sceneLoadPercent = next;
  for (const listener of sceneLoadListeners) listener(next);
}
function resetSceneLoadPercent() {
  sceneLoadPercent = 0;
  for (const listener of sceneLoadListeners) listener(0);
}

/** 加载动画至少完整展示这么久，避免底图命中缓存时遮罩一闪而过、看不到武将跑动。 */
const SCENE_LOADING_MIN_MS = 1000;
function waitSceneLoadingAtLeast(startedAt: number, minMs = SCENE_LOADING_MIN_MS) {
  const rest = Math.max(160, minMs - (Date.now() - startedAt));
  return new Promise<void>((resolve) => window.setTimeout(resolve, rest));
}

/** 给进度数字补一句人话，让玩家知道卡在哪一步，而不是只盯着百分比。 */
function sceneLoadingPhaseLabel(percent: number) {
  if (percent >= 100) return "场景资源已就绪，正在摆放人物与队伍";
  if (percent >= 85) return "正在解码场景画面";
  if (percent >= 45) return "正在下载场景地图资源";
  if (percent >= 10) return "正在读取场景数据";
  return "正在准备进入场景";
}

const sceneImagePromises = new Map<string, Promise<void>>();

function preloadSceneMapImage(src: string): Promise<void> {
  const cached = sceneImagePromises.get(src);
  if (cached) {
    publishSceneLoadPercent(100);
    return cached;
  }
  const task = (async () => {
    let simTimer = 0;
    const stopSim = () => { if (simTimer) { window.clearInterval(simTimer); simTimer = 0; } };
    // 硬兜底：iOS Safari 里 img.decode()、流式 reader.read() 在个别情况下会一直 pending（不 resolve 也不 reject）。
    // 以前只要其中一步挂住，“正在解码场景画面”的遮罩就永远不消失、sceneSwitching 锁也一直不放，
    // 表现就是出宿屋 / 出店 / 读档切场卡死。整段预载封顶 4.2s：内部无论哪一步没回来都先放行切场，
    // 底图继续在后台由浏览器加载（场景 <image href> 走同一份 HTTP 缓存）。
    let watchdog = 0;
    const work = (async () => {
      if (typeof window === "undefined") return;
      publishSceneLoadPercent(4);
      // 没有 Content-Length 或等待响应头时按时间缓慢推进，保证百分比始终有反馈。
      let simulated = 4;
      simTimer = window.setInterval(() => {
        simulated = Math.min(90, simulated + 2.2);
        publishSceneLoadPercent(simulated);
      }, 180);
      let decoded = false;
      // 服务端/网络偶发挂起时 fetch 永远不返回；用 AbortController 给响应头和流式读取封顶，
      // 超时后退回普通 Image（同样 1.8s 上限），保证读档 / 切场景永远不会被底图卡死。
      const controller = new AbortController();
      const abortTimer = window.setTimeout(() => controller.abort(), 3200);
      // abort 事件本身也参与竞速：个别 Safari 版本 abort 后，已挂起的 reader.read()/fetch 不会马上 reject。
      const aborted = new Promise<never>((_, reject) => {
        controller.signal.addEventListener("abort", () => reject(new Error("preload aborted")), { once: true });
      });
      aborted.catch(() => {});
      try {
        try {
          const res = await Promise.race([fetch(src, { cache: "force-cache", signal: controller.signal }), aborted]);
          if (res.ok && res.body) {
            const total = Number(res.headers.get("content-length") || 0);
            const reader = res.body.getReader();
            const chunks: BlobPart[] = [];
            let received = 0;
            if (total > 0) stopSim();
            while (!controller.signal.aborted) {
              const { done, value } = await Promise.race([reader.read(), aborted]);
              if (done) break;
              if (value) {
                chunks.push(value);
                received += value.length;
                if (total > 0) publishSceneLoadPercent(6 + (received / total) * 86);
                else simulated = Math.min(90, Math.max(simulated, 6 + received / 4096));
              }
            }
            if (controller.signal.aborted) throw new Error("preload aborted");
            const blob = new Blob(chunks, { type: res.headers.get("content-type") || "image/png" });
            const objectUrl = URL.createObjectURL(blob);
            const bitmap = new Image();
            bitmap.decoding = "async";
            await new Promise<void>((resolve) => {
              let settled = false;
              const done = () => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                resolve();
              };
              const timer = window.setTimeout(done, 1800);
              bitmap.onload = done;
              bitmap.onerror = done;
              bitmap.src = objectUrl;
            });
            if (typeof bitmap.decode === "function") {
              // Safari 对未插入文档的大图调用 decode() 可能永远不 settle：最多等 1.2s，超时直接继续。
              await Promise.race([
                bitmap.decode().catch(() => {}),
                new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
              ]);
            }
            URL.revokeObjectURL(objectUrl);
            decoded = true;
          }
        } catch {
          // 流式读取失败 / 超时中止时退回普通 Image 加载（仍走 HTTP 缓存）。
        } finally {
          window.clearTimeout(abortTimer);
        }
        if (!decoded) {
          const img = new Image();
          img.decoding = "async";
          await new Promise<void>((resolve) => {
            let settled = false;
            const finish = () => {
              if (settled) return;
              settled = true;
              window.clearTimeout(timer);
              resolve();
            };
            const timer = window.setTimeout(finish, 1800);
            img.onload = () => {
              if (typeof img.decode === "function") {
                // decode() 同样限时 0.9s，超时不再等它。
                img.decode().then(finish).catch(finish);
                window.setTimeout(finish, 900);
              } else finish();
            };
            img.onerror = finish;
            img.src = src;
          });
        }
      } catch (error) {
        // 任意意外（Blob/解码/浏览器限制）都不得让缓存 Promise 变成 rejected，否则之后该场景永远切不过去。
        console.warn("底图预加载异常，使用兜底流程", src, error);
      }
    })();
    try {
      await Promise.race([
        work,
        new Promise<void>((resolve) => {
          watchdog = window.setTimeout(() => {
            console.warn("底图预加载超时，先放行切场", src);
            resolve();
          }, 5500);
        }),
      ]);
    } catch (error) {
      console.warn("底图预加载异常，使用兜底流程", src, error);
    } finally {
      window.clearTimeout(watchdog);
      stopSim();
      publishSceneLoadPercent(100);
    }
  })();
  sceneImagePromises.set(src, task);
  return task;
}

/** 通用图片预载缓存：同 URL 只加载一次；失败或超时后移除，让下次进场景 / 战斗还有重试机会。 */
const assetPreloadCache = new Map<string, Promise<boolean>>();
function preloadAssetImage(src: string, timeoutMs = 4000): Promise<boolean> {
  const cached = assetPreloadCache.get(src);
  if (cached) return cached;
  const task = new Promise<boolean>((resolve) => {
    if (typeof window === "undefined" || typeof Image === "undefined") { resolve(true); return; }
    let settled = false;
    let timer = 0;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (!ok) assetPreloadCache.delete(src);
      resolve(ok);
    };
    timer = window.setTimeout(() => finish(false), timeoutMs);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    img.src = src;
  });
  assetPreloadCache.set(src, task);
  return task;
}

type PreloadPhase = { label: string; urls: string[]; weight?: number };

/**
 * 分批预载图片，按完成数量回报百分比与阶段文案（「正在加载武将头像」等）。
 * 批内 6 路并发；到总预算立即停止等待（剩余图片由浏览器后台继续下载），绝不阻塞主流程。
 */
async function preloadAssetPhases(
  phases: PreloadPhase[],
  onProgress: (percent: number, label: string) => void,
  opts?: { budgetMs?: number; perImageMs?: number; concurrency?: number },
): Promise<boolean> {
  const budgetMs = opts?.budgetMs ?? 6000;
  const perImageMs = opts?.perImageMs ?? 3500;
  const concurrency = Math.max(1, opts?.concurrency ?? 6);
  const seen = new Set<string>();
  const plan: { label: string; urls: string[]; weight: number }[] = [];
  let totalWeight = 0;
  for (const phase of phases) {
    const urls: string[] = [];
    for (const url of phase.urls) {
      if (!url || seen.has(url)) continue;
      seen.add(url);
      urls.push(url);
    }
    if (urls.length === 0) continue;
    const weight = phase.weight ?? urls.length;
    plan.push({ label: phase.label, urls, weight });
    totalWeight += weight;
  }
  if (totalWeight <= 0) { onProgress(100, ""); return true; }
  const startedAt = Date.now();
  let doneWeight = 0;
  let timedOut = false;
  for (const phase of plan) {
    if (timedOut) break;
    let index = 0;
    const step = phase.weight / phase.urls.length;
    const worker = async () => {
      for (;;) {
        if (timedOut) return;
        const i = index++;
        if (i >= phase.urls.length) return;
        const elapsed = Date.now() - startedAt;
        if (elapsed >= budgetMs) { timedOut = true; return; }
        await preloadAssetImage(phase.urls[i], Math.min(perImageMs, Math.max(200, budgetMs - elapsed)));
        doneWeight = Math.min(totalWeight, doneWeight + step);
        onProgress(Math.min(99, Math.round((doneWeight / totalWeight) * 100)), phase.label);
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, phase.urls.length) }, () => worker()));
  }
  if (timedOut) return false;
  onProgress(100, "");
  return true;
}

/** 战斗加载进度：与切场进度相同的独立订阅，百分比每跳一次不会重绘整个游戏组件。 */
let battleLoadPercent = 0;
let battleLoadPhase = "";
const battleLoadListeners = new Set<(percent: number, phase: string) => void>();
function publishBattleLoad(percent: number, phase: string) {
  const next = Math.max(0, Math.min(100, Math.round(percent)));
  if (next === battleLoadPercent && phase === battleLoadPhase) return;
  battleLoadPercent = next;
  battleLoadPhase = phase;
  for (const listener of battleLoadListeners) listener(next, phase);
}
function resetBattleLoad() {
  battleLoadPercent = 0;
  battleLoadPhase = "";
  for (const listener of battleLoadListeners) listener(0, "");
}

/** 计策 → 原版 AnimEffect 名（火计1/火计2/水计…），战斗演出与战斗预载共用同一套规则。 */
function spellEffectOfSkill(sk: SkillData): string | undefined {
  return SPELL_EFFECT_BY_SKILL[sk.name]
    ?? (sk.property === 5 ? "Fire2" : sk.property === 2 ? "Water2" : sk.property === 8 ? "Stone2" : sk.property === 16 ? "Heal1" : undefined);
}

/** 计策特效帧图 URL：effects/<AnimEffect>/NN.png。 */
function spellEffectFrames(effect: string): string[] {
  const clip = SPELL_EFFECT_CLIP[effect];
  if (!clip) return [];
  return Array.from({ length: clip.frames }, (_, frame) => `/game-assets/kongming/effects/${effect}/${String(frame).padStart(2, "0")}.png`);
}

/**
 * 一场战斗会用到的全部图片：战场地面 / 地形 / 血条 / 目标光标、遇敌动画帧、
 * 敌我立绘（待机·阵亡·战场精灵 → 头像 → 攻击动作帧）、计策特效帧。
 * 立绘按「双方先到齐待机 / 阵亡 / 战场精灵，再排攻击帧」的顺序预载：
 * 慢网下预算耗尽时也不会出现「我方半套立绘、敌方一张都没有、血条背景还没开始下载」。
 */
function battleAssetPhases(args: {
  units: BattleUnit[];
  terrainSrc?: string | null;
  skillNames: string[];
  data: GameData | null;
}): PreloadPhase[] {
  const { units, terrainSrc, skillNames, data } = args;
  const stage: string[] = [
    "/game-assets/kongming/ui/battle_ground.png",
    // 血条与目标光标是 CSS background，不进预载的话要等战斗屏挂载后才发请求。
    "/game-assets/kongming/ui/hpbar-pink.png",
    "/game-assets/kongming/ui/hpbar-blue.png",
    "/game-assets/kongming/ui/Cursor.png",
  ];
  if (terrainSrc) stage.push(terrainSrc);
  for (let f = 0; f <= 6; f++) stage.push(`/game-assets/kongming/effects/BattleStart/${String(f).padStart(2, "0")}.png`);
  const baseSprites: string[] = [];
  const attackSprites: string[] = [];
  const faces: string[] = [];
  for (const u of units) {
    const sprite = spriteForModel(u.model);
    if (sprite) baseSprites.push(sprite);
    const dead = deathSpriteForModel(u.model);
    if (dead) baseSprites.push(dead);
    for (const f of [0, 1]) {
      const ready = battleReadyFrameForModel(u.model, f);
      if (ready) baseSprites.push(ready);
    }
  }
  for (const u of units) {
    const face = faceForProfile(u.profile);
    if (face) faces.push(face);
    for (const f of attackSequenceForModel(u.model)) {
      const frame = attackFrameForModel(u.model, f);
      if (frame) attackSprites.push(frame);
    }
  }
  const effects = new Set<string>();
  for (const name of skillNames) {
    const sk = data?.skills.get(name);
    if (!sk) continue;
    const effect = spellEffectOfSkill(sk);
    if (effect && SPELL_EFFECT_CLIP[effect]) effects.add(effect);
  }
  const spellFrames: string[] = [];
  for (const effect of [...effects].slice(0, 4)) spellFrames.push(...spellEffectFrames(effect));
  return [
    { label: "正在加载战场画面", urls: stage, weight: 3 },
    { label: "正在加载武将战斗立绘", urls: baseSprites },
    { label: "正在加载武将头像", urls: faces },
    { label: "正在加载战斗动作帧", urls: attackSprites },
    { label: "正在加载计策特效", urls: spellFrames },
  ];
}

/** 场景底图之外的图片：队伍行走图、可见事件人物（NPC / 剧情武将）的行走图、精灵与头像。 */
function sceneExtraAssetPhases(
  scene: Scene,
  d: GameData,
  sn: { party: Member[]; flags: Record<string, true>; chapter: number },
): PreloadPhase[] {
  const chapter = chapterName(sn.chapter);
  const strips = new Set<string>();
  const faces = new Set<string>();
  const addVisual = (strip?: string | null, sprite?: string | null) => {
    if (strip) strips.add(strip);
    if (sprite) strips.add(sprite);
  };
  const addFace = (profile?: string | null, name?: string | null) => {
    const ch = name ? d.characters.get(name.trim()) : undefined;
    const prof = profile || ch?.profile || "";
    const face = prof ? faceForProfile(prof) : null;
    if (face) faces.add(face);
    const shopFace = shopFaceForProfile(profile);
    if (shopFace) faces.add(shopFace);
  };
  for (const m of sn.party) {
    addVisual(walkStripForModel(m.model), spriteForModel(m.model));
    addFace(m.profile, m.name);
  }
  for (const e of scene.events ?? []) {
    if (!e.id || !eventVisible(e, sn.flags, chapter)) continue;
    const name = e.names[0]?.name?.trim() || npcNameFor(scene.level, e.id, e.pos) || "";
    for (const nm of e.names ?? []) addFace(nm.profile, nm.name?.trim());
    addFace(e.names[0]?.profile ?? null, name);
    const ch = d.characters.get(name) ?? d.characters.get(e.names[0]?.profile ?? "");
    const motion = npcMotionFor(scene.level, e.id, e.pos);
    addVisual(npcWalkStripFor(motion) ?? walkStripForModel(ch?.modelTexture ?? e.model), spriteForModel(e.model ?? ch?.modelTexture));
    for (const child of eventChildrenFor(scene.level, e.id)?.children ?? []) {
      const visual = eventChildVisual(child, d);
      if (visual) addVisual(visual.strip, visual.sprite);
    }
  }
  return [
    { label: "正在加载人物行走图", urls: [...strips], weight: 3 },
    { label: "正在加载人物头像", urls: [...faces], weight: 1 },
  ];
}

/** 切场加载动画：随机武将攻击帧 + 向右行进 + 百分比文案。 */
function SceneLoadingOverlay({
  sceneName,
  heroName,
  profile,
  model,
}: {
  sceneName: string;
  heroName: string;
  profile: string;
  model: string | null;
}) {
  const sequence = attackSequenceForModel(model);
  const hasAttackFrames = sequence.length > 0;
  const readyFrames = hasAttackFrames
    ? []
    : [0, 1].map((f) => battleReadyFrameForModel(model, f)).filter((src): src is string => Boolean(src));
  const fallbackSrc = faceForProfile(profile) ?? faceForProfile(heroName);
  const frames = Array.from(new Set(
    hasAttackFrames
      ? sequence.map((f) => attackFrameForModel(model, f)).filter((src): src is string => Boolean(src))
      : readyFrames.length > 0
        ? readyFrames
        : fallbackSrc ? [fallbackSrc] : [],
  ));
  const [frameIndex, setFrameIndex] = useState(0);
  const [percent, setPercent] = useState(sceneLoadPercent);
  useEffect(() => {
    const listener = (value: number) => setPercent(value);
    sceneLoadListeners.add(listener);
    listener(sceneLoadPercent);
    return () => { sceneLoadListeners.delete(listener); };
  }, []);
  useEffect(() => {
    // 170ms/帧让攻击动作看得清，和放慢后的前进速度更协调。
    const timer = window.setInterval(() => setFrameIndex((value) => value + 1), 170);
    return () => window.clearInterval(timer);
  }, []);
  const activeFrame = frames.length > 0 ? frameIndex % frames.length : 0;
  const phaseLabel = sceneLoadingPhaseLabel(percent);
  return (
    <div className={styles.sceneLoadingOverlay} role="status" aria-live="polite">
      <div className={styles.sceneLoadingCard}>
        <div className={styles.sceneLoadingStage} aria-hidden="true">
          <span className={styles.sceneLoadingGround} />
          {frames.length > 0 && (
            // 跑动动画挂在不重挂载的容器上：逐帧换图不会把「向右前进」重置回起点。
            <div className={styles.sceneLoadingRunner}>
              {frames.map((frameSrc, i) => (
                <img
                  key={frameSrc}
                  className={`${styles.sceneLoadingHero} ${i === activeFrame ? styles.sceneLoadingHeroOn : ""}`}
                  src={frameSrc}
                  alt=""
                  draggable={false}
                />
              ))}
            </div>
          )}
        </div>
        <strong>{heroName}正在加载中，已完成{percent}%…</strong>
        <small className={styles.sceneLoadingPhase}>{phaseLabel}</small>
        <small>正在进入 {sceneName}</small>
        <div className={styles.sceneLoadingBar} aria-label={`加载进度 ${percent}%`}>
          <i style={{ width: `${percent}%` }} />
        </div>
      </div>
    </div>
  );
}

/** 战斗资源加载卡：与切场遮罩同一套视觉，写清当前加载阶段与百分比，不让玩家对着纯黑幕干等。 */
function BattleLoadingOverlay({
  heroName,
  profile,
  model,
  enemyName,
  enemyCount,
}: {
  heroName: string;
  profile: string;
  model: string | null;
  enemyName: string;
  enemyCount: number;
}) {
  const sequence = attackSequenceForModel(model);
  const hasAttackFrames = sequence.length > 0;
  const readyFrames = hasAttackFrames
    ? []
    : [0, 1].map((f) => battleReadyFrameForModel(model, f)).filter((src): src is string => Boolean(src));
  const fallbackSrc = faceForProfile(profile) ?? faceForProfile(heroName);
  const frames = Array.from(new Set(
    hasAttackFrames
      ? sequence.map((f) => attackFrameForModel(model, f)).filter((src): src is string => Boolean(src))
      : readyFrames.length > 0
        ? readyFrames
        : fallbackSrc ? [fallbackSrc] : [],
  ));
  const [frameIndex, setFrameIndex] = useState(0);
  const [load, setLoad] = useState<{ percent: number; phase: string }>({ percent: battleLoadPercent, phase: battleLoadPhase });
  useEffect(() => {
    const listener = (percent: number, phase: string) => setLoad({ percent, phase });
    battleLoadListeners.add(listener);
    listener(battleLoadPercent, battleLoadPhase);
    return () => { battleLoadListeners.delete(listener); };
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setFrameIndex((value) => value + 1), 170);
    return () => window.clearInterval(timer);
  }, []);
  const activeFrame = frames.length > 0 ? frameIndex % frames.length : 0;
  return (
    <div className={styles.sceneLoadingOverlay} role="status" aria-live="polite">
      <div className={styles.sceneLoadingCard}>
        <div className={styles.sceneLoadingStage} aria-hidden="true">
          <span className={styles.sceneLoadingGround} />
          {frames.length > 0 && (
            <div className={styles.sceneLoadingRunner}>
              {frames.map((frameSrc, i) => (
                <img
                  key={frameSrc}
                  className={`${styles.sceneLoadingHero} ${i === activeFrame ? styles.sceneLoadingHeroOn : ""}`}
                  src={frameSrc}
                  alt=""
                  draggable={false}
                />
              ))}
            </div>
          )}
        </div>
        <strong>{heroName}正在备战，已完成{load.percent}%…</strong>
        <small className={styles.sceneLoadingPhase}>{load.phase || "正在准备战场"}</small>
        <small>即将迎战 {enemyName}{enemyCount > 1 ? ` 等 ${enemyCount} 名敌将` : ""}</small>
        <div className={styles.sceneLoadingBar} aria-label={`加载进度 ${load.percent}%`}>
          <i style={{ width: `${load.percent}%` }} />
        </div>
      </div>
    </div>
  );
}

/** 头像图片：缺图 / 404 时不显示破图，退回姓名首字（素材库里有少数敌将没有头像图）。 */
function FaceImage({ src, name }: { src: string | null; name?: string | null }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) return <span>{(name ?? "敌").trim()[0] ?? "敌"}</span>;
  return <img src={src} alt="" onError={() => setFailedSrc(src)} />;
}

/**
 * 战斗待机两帧（朝右行进 0/1 帧）：两帧常驻叠在同一格，按 `frame` 只切显隐。
 * 以前每 0.5s 改一次 `<img src>`：React 换 src 会让浏览器重新请求并重新着色，
 * 慢网 / iOS 上两帧互相顶掉请求，立绘迟迟不显示且不停闪回未着色状态。
 */
function BattleReadyPair({
  frames,
  palette,
  frame,
}: {
  frames: string[];
  palette: ModelPalette | null;
  frame: number;
}) {
  const active = frames.length > 0 ? ((frame % frames.length) + frames.length) % frames.length : 0;
  return (
    <div className={styles.battleReadyPair}>
      {frames.map((src, i) => (
        <TintedSprite
          key={src}
          className={i === active ? undefined : styles.battleReadyHidden}
          src={src}
          palette={palette}
          alt=""
        />
      ))}
    </div>
  );
}

/**
 * 旧版存档可能只记了后置事件完成旗标（例如 11008 袁胤战）而缺前置旗标（11007 纪灵战），
 * `show` 链校验会把后续的袁术战 11009 一并隐藏。对单一 id 的 show 链做向后补齐：
 * 已有后置完成旗标，就补上它依赖的前置完成旗标；不碰 `|` / `&` / `!` 复合条件，避免多放事件。
 */
function repairShowPrerequisiteFlags(flags: Record<string, true>): Record<string, true> {
  const index = EVENT_INDEX;
  if (!index) return flags;
  const next = { ...flags };
  let changed = true;
  while (changed) {
    changed = false;
    for (const [id, ev] of index) {
      if (!next[id] || !ev.show) continue;
      const dep = ev.show.trim();
      if (!/^[A-Za-z0-9_]+$/.test(dep)) continue;
      if (index.has(dep) && !next[dep]) {
        next[dep] = true;
        changed = true;
      }
    }
  }
  return next;
}

export default function KongmingGame({
  userId = null,
  activity = null,
  gameActivities = DEFAULT_KONGMING_GAME_ACTIVITIES,
  soulFragmentCost = DEFAULT_SOUL_FRAGMENT_COST,
  couponGoldOffers = [
    { tickets: 1, gold: 100 },
    { tickets: 5, gold: 500 },
    { tickets: 25, gold: 2500 },
  ],
  goldPerTcr = 100,
  goldTcrOffers = [
    { gold: 100, tcr: 1 },
    { gold: 500, tcr: 5 },
    { gold: 2500, tcr: 25 },
  ],
  maxGoldPerTcrDaily = 2500,
  tcrValidDays = 30,
}: {
  /** 登录用户 id；存档键按它隔离，未登录落到 guest 前缀。 */
  userId?: string | null;
  /** 已登录时的孔明券视图；未登录 / 活动关闭时为 null，不显示兑换面板。 */
  activity?: ActivityCouponView | null;
  /** 游戏内限时活动（千层塔 / 黄巾起义 / 半熟英雄）各自的开停与起止时间。 */
  gameActivities?: KongmingGameActivities;
  /** 野外遭遇战元神碎片集满多少枚自动合成 1 个对应元神（网页管理端设定，默认 10）。 */
  soulFragmentCost?: number;
  couponGoldOffers?: KongmingCouponGoldOffer[];
  goldPerTcr?: number;
  goldTcrOffers?: KongmingGoldTcrOffer[];
  maxGoldPerTcrDaily?: number;
  tcrValidDays?: number;
} = {}) {
  /** 存档键前缀：按登录用户隔离，保证各账号存档互不覆盖。 */
  const savePrefix = `${LEGACY_SAVE_PREFIX}${userId ?? "guest"}.`;
  /** 当前标签页的游戏画面快照：移动端切后台被系统回收后重载，可回到切走前的探索画面。 */
  const liveKey = `${savePrefix}live`;
  const gameActivitiesRef = useRef(gameActivities);
  gameActivitiesRef.current = gameActivities;
  const soulFragmentCostRef = useRef(sanitizeSoulFragmentCost(soulFragmentCost));
  soulFragmentCostRef.current = sanitizeSoulFragmentCost(soulFragmentCost);
  const activitySeasonNow = useCallback(
    (kind: keyof KongmingGameActivities = "tower", now = new Date()) => towerSeasonNow(now, gameActivitiesRef.current[kind]),
    [],
  );
  const [snap, setSnap] = useState<Snap>(EMPTY_SNAP);
  const frameWrapRef = useRef<HTMLDivElement | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  /** iOS / 不支持 Element Fullscreen 的移动浏览器用固定层铺满视口兜底。 */
  const [pseudoFullscreen, setPseudoFullscreen] = useState(false);
  const fullscreenView = fullscreen || pseudoFullscreen;
  useEffect(() => {
    const sync = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const active = document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
      setFullscreen(active === frameWrapRef.current);
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);
  useEffect(() => {
    if (!pseudoFullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPseudoFullscreen(false);
    };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", escape);
    };
  }, [pseudoFullscreen]);
  const toggleFullscreen = useCallback(async () => {
    const wrap = frameWrapRef.current;
    if (!wrap) return;
    if (pseudoFullscreen) {
      setPseudoFullscreen(false);
      return;
    }
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (document.fullscreenElement === wrap || doc.webkitFullscreenElement === wrap) {
      try {
        (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
        if (document.fullscreenElement) await document.exitFullscreen();
        else await doc.webkitExitFullscreen?.();
      } catch {
        // 浏览器拒绝退出时保持当前全屏状态。
      }
      return;
    }
    const legacy = wrap as HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void };
    try {
      let entered = false;
      if (typeof wrap.requestFullscreen === "function") {
        await wrap.requestFullscreen({ navigationUI: "hide" });
        entered = true;
      } else if (typeof legacy.webkitRequestFullscreen === "function") {
        await legacy.webkitRequestFullscreen();
        entered = true;
      }
      if (!entered) {
        setPseudoFullscreen(true);
        return;
      }
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        await orientation?.lock?.("landscape");
      } catch {
        // 横屏锁定多数移动浏览器会拒绝，保留已进入的全屏即可。
      }
    } catch {
      // iPhone Safari 等没有元素全屏能力时，用固定铺满兜底，至少能横屏游玩。
      setPseudoFullscreen(true);
    }
  }, [pseudoFullscreen]);
  const [couponTickets, setCouponTickets] = useState(activity?.tickets ?? 0);
  /**
   * `npcWalk` 的键。同一个 eventId 在场景里可能有多份实例（镇国寺 6 个 50001
   * 兵士、冀州 4 个 12153），只按 id 存会互相覆盖、全部叠在同一个点上；
   * 用事件自己的原始格区分实例，位置仍可各自取 `event.pos`。
   */
  const npcWalkKey = (e: { id: string; pos: number[] }) => `${e.id}@${e.pos[0]},${e.pos[1]}`;
  const [npcWalk, setNpcWalk] = useState<Record<string, NpcWalkState>>({});
  const npcWalkRef = useRef<Record<string, NpcWalkState>>({});
  const npcWaitAccRef = useRef<Record<string, number>>({});
  const npcTickRef = useRef(0);
  const [npcClock, setNpcClock] = useState(0);
  const [sceneLoading, setSceneLoading] = useState<{ name: string; heroName: string; profile: string; model: string | null } | null>(null);
  /** 战斗资源预载超过遇敌动画时长时显示的进度卡（1.5s 内加载完则保持原版节奏，不出现这张卡）。 */
  const [battleLoading, setBattleLoading] = useState<{ heroName: string; profile: string; model: string | null; enemyName: string; enemyCount: number } | null>(null);
  const sceneSwitchingRef = useRef(false);
  const [battleAnimFrame, setBattleAnimFrame] = useState(0);
  const [battleStartWipe, setBattleStartWipe] = useState(false);
  const snapRef = useRef<Snap>(EMPTY_SNAP);
  /** 进室内 / 洞窟前在场景中的落脚点；type 3 出口按原版回到这扇门口。 */
  const returnPosRef = useRef<{ level: number; x: number; y: number; dir: [number, number] } | null>(null);
  /** 黄巾起义面板当前预览的随机入世武将（键盘 J 直接开局时取用，保证与面板预览一致）。 */
  const ytDraftRef = useRef<YtCampaignState | null>(null);
  /**
   * 原版 `SceneManager.PreviousSceneName / PreviousSceneTag`：每次转场前把
   * 「离开的场景名 + 本次用的入口门 tag」记下来，`transitionType=3`（原版
   * `TransitionType.PreviousScene`）就靠这两个值回门，而不是靠场景资产里
   * 那个占位用的 `newSceneName`/`tag`（宿、武器店都写「大地图」「宿」）。
   */
  const prevSceneRef = useRef<{ level: number; name: string; tag: string } | null>(null);
  /** 旧版限时活动退出返回点（兼容 900 旧档；新版战役用 ytCampaign.snapshot）。 */
  const ytReturnRef = useRef<{ level: number; x: number; y: number; dir: [number, number] } | null>(null);
  /** 统一赛季结算锁 + 供早于回调定义的活动入口触发的引用。 */
  const seasonSettlingRef = useRef(false);
  const seasonSettleRef = useRef<(() => void) | null>(null);
  /** 刚进入场景时落在门口，先压住这道门的回程触发，离开范围后再恢复。 */
  const arrivalGuardRef = useRef<{ level: number; x: number; y: number; radius: number } | null>(null);
  const [data, setData] = useState<GameData | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [touchMode, setTouchMode] = useState(false);
  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (coarse || navigator.maxTouchPoints > 0) setTouchMode(true);
    const enable = (event: Event) => {
      if (event instanceof PointerEvent && event.pointerType !== "touch") return;
      setTouchMode(true);
    };
    window.addEventListener("touchstart", enable, { passive: true });
    window.addEventListener("pointerdown", enable);
    return () => {
      window.removeEventListener("touchstart", enable);
      window.removeEventListener("pointerdown", enable);
    };
  }, []);
  // 切场安全阀：任何原因（底图/场景资源预载的 Promise 异常挂起等）让「正在加载中」遮罩
  // 连续 12s 没撤，就强制释放切场锁与输入锁、收起遮罩，绝不允许永久卡在加载画面。
  useEffect(() => {
    if (!sceneLoading) return;
    const timer = window.setTimeout(() => {
      console.warn("切场超时，强制解除加载遮罩", sceneLoading.name);
      sceneSwitchingRef.current = false;
      locked.current = false;
      setSceneLoading(null);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [sceneLoading]);
  const dataRef = useRef<GameData | null>(null);
  const savesRef = useRef<Saves>({ 0: null, 1: null, 2: null });
  const activeSlotRef = useRef(0);
  const [, setSavesRev] = useState(0);
  const dialogResolve = useRef<((value: boolean) => void) | null>(null);
  const battleResolve = useRef<((value: BattleAction) => void) | null>(null);
  const battleEndResolve = useRef<(() => void) | null>(null);
  const battleLineResolve = useRef<(() => void) | null>(null);
  const shopResolve = useRef<(() => void) | null>(null);
  const battleLoopResolve = useRef<((result: number) => void) | null>(null);
  const runEventRef = useRef<((ev: SceneEvent) => Promise<boolean>) | null>(null);
  const openShopRef = useRef<(() => Promise<void>) | null>(null);
  const openCouponRef = useRef<(() => void) | null>(null);
  const locked = useRef(false);
  const panelTransitionRef = useRef(false);
  /** 战斗入场过渡期间防止连点/键盘重复触发 runBattle，导致两套战斗循环同时挂起。 */
  const battleStarting = useRef(false);
  const activeEvent = useRef<SceneEvent | null>(null);
  const currentSceneToken = useRef(0);
  const maskCache = useRef<Map<number, Uint8Array>>(new Map());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoEventToken = useRef(0);
  /** 已成功播过的进场景自动事件（`${level}:${id}`）与正在播的自动事件，两条触发路径共用。 */
  const autoEventDone = useRef<Set<string>>(new Set());
  const autoEventRunning = useRef<Set<string>>(new Set());
  /** 触屏自动寻路令牌：每次新目标 / 方向键 / 读档都会自增，让旧寻路循环立刻退出。 */
  const navToken = useRef(0);
  const moving = useRef(false);
  const moveRef = useRef<((dx: number, dy: number) => void) | null>(null);
  /** Lua TeamMoveTo：整队（all=true）或只领队沿直线走到脚本指定格，走完才继续脚本。 */
  const scriptedMoveRef = useRef<((tx: number, ty: number, all: boolean) => Promise<void>) | null>(null);
  const heldKeys = useRef<Set<string>>(new Set());
  const trailRef = useRef<{ x: number; y: number; dir: [number, number] }[]>([]);
  const followPosRef = useRef<{ x: number; y: number; dir: [number, number] }[]>([]);
  const storyViewRef = useRef<HTMLDivElement | null>(null);
  const fieldViewRef = useRef<HTMLDivElement | null>(null);
  // 逻辑分辨率固定 800×450（原版 Camera.orthographicSize=7 的 25×14 格视野）。
  // 只能用整数倍放大 + 整像素定位，否则瓦片会被浏览器重采样，烘焙阴影边缘出现半像素断层。
  const [viewScale, setViewScale] = useState(1);
  const [viewOffset, setViewOffset] = useState({ x: 0, y: 0 });
  // 移动端切到其他 App 再回来时，WebView 可能保留旧的合成层或 0 尺寸测量结果；
  // 用 epoch 触发重新测量与一帧重绘，避免整页停留在空白画面。
  const [resumeEpoch, setResumeEpoch] = useState(0);
  // 坐标网格：按 G 切换，给场景坐标对表用（每格左上角写 gx,gy）。
  const [gridOn, setGridOn] = useState(false);
  const suppressInteractUntil = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("grid") === "1") setGridOn(true);
  }, []);

  useEffect(() => {
    const el = fieldViewRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const fit = Math.min(rect.width / 800, rect.height / 450);
      // 够 1 倍就只用整数倍放大，瓦片才不会重采样；不足 1 倍（小屏）才按比例缩。
      const integer = fit >= 1;
      const next = integer ? Math.floor(fit + 0.0001) : fit;
      // 整数倍时把画面左上角对齐到整像素，地图像素才能和屏幕像素 1:1。
      const dx = integer ? Math.round(rect.left + (rect.width - 800 * next) / 2) - rect.left : (rect.width - 800 * next) / 2;
      const dy = integer ? Math.round(rect.top + (rect.height - 450 * next) / 2) - rect.top : (rect.height - 450 * next) / 2;
      setViewScale((prev) => (prev === next ? prev : next));
      setViewOffset((prev) => (prev.x === dx && prev.y === dy ? prev : { x: dx, y: dy }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [snap.screen, resumeEpoch]);

  const mutate = useCallback((fn: (prev: Snap) => Snap) => {
    const next = fn(snapRef.current);
    snapRef.current = next;
    setSnap(next);
    return next;
  }, []);

  const toast = useCallback((text: string) => {
    mutate((s) => ({ ...s, toast: text }));
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => mutate((s) => ({ ...s, toast: null })), 2200);
  }, [mutate]);

  const banner = useCallback((text: string) => {
    mutate((s) => ({ ...s, banner: text }));
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => mutate((s) => ({ ...s, banner: null })), 2600);
  }, [mutate]);

  /** 登录账号写入云端槽位；失败时保留本地存档，后续合并会重试上传。 */
  const pushCloudSave = useCallback(async (slot: number, payload: SavePayload, quiet = false): Promise<boolean> => {
    if (!userId) return true;
    try {
      const res = await fetch("/api/kongming/saves", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot, save: payload }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return true;
    } catch (error) {
      console.warn("[kongming] cloud save sync failed", error);
      if (!quiet) toast(`已保存到本地存档 ${slot + 1}，云端同步失败`);
      return false;
    }
  }, [toast, userId]);

  /**
   * 活动券兑来的金：已在游戏里就直接入账；还在封面 / 加载页就先落
   * localStorage，等「初出茅庐」或「匡扶汉室」把金并进存档。
   */
  const receiveGold = useCallback((gold: number) => {
    if (gold <= 0) return;
    const current = snapRef.current;
    if (current.screen === "title" || current.screen === "loading") {
      const pending = Number(localStorage.getItem(PENDING_GOLD_KEY) ?? 0) || 0;
      localStorage.setItem(PENDING_GOLD_KEY, String(pending + gold));
      toast(`军资 ${gold} 金已寄存，开局后并入存档`);
      return;
    }
    mutate((s) => ({
      ...s,
      money: Math.min(9_999_999, s.money + gold),
      activityRechargeGold: (s.activityRechargeGold ?? 0) + gold,
    }));
    toast(`军资到账：+${gold} 金`);
  }, [mutate, toast]);

  const applyPendingGold = useCallback(() => {
    const pending = Number(localStorage.getItem(PENDING_GOLD_KEY) ?? 0) || 0;
    if (pending <= 0) return;
    localStorage.removeItem(PENDING_GOLD_KEY);
    mutate((s) => ({
      ...s,
      money: Math.min(9_999_999, s.money + pending),
      activityRechargeGold: (s.activityRechargeGold ?? 0) + pending,
    }));
    toast(`活动军资到账：+${pending} 金`);
  }, [mutate, toast]);

  useEffect(() => {
    if (snap.screen !== "title" && snap.screen !== "loading") applyPendingGold();
  }, [snap.screen, applyPendingGold]);

  /* ------------------------------------------------------------------ */
  /* Map preload                                                         */
  /* ------------------------------------------------------------------ */

  // 原版换场是即时的：进新场景前地图纹理已经采样完成。
  // 这里在当前场景停留时预热所有可去的相邻地图，避免出城后先黑屏再等大图解码。
  const sceneLevel = snap.scene?.level ?? 0;
  useEffect(() => {
    if (!data || !sceneLevel || typeof window === "undefined") return;
    const scene = data.scenes.find((s) => s.level === sceneLevel);
    if (!scene) return;
    // 大地图有 118 个出口，一次性预热所有城镇会瞬间发出上百张 PNG 请求，把首屏和切场
    // 网络堵死；大地图不做相邻预载，只在进入具体场景后按需拉下一张图。
    if (scene.isWorld) return;
    const urls: string[] = [];
    const push = (url: string | undefined | null) => {
      if (url && !urls.includes(url)) urls.push(url);
    };
    for (const t of scene.transitions) {
      const candidates = data.scenesByName.get(baseName(t.scene)) ?? [];
      for (const c of candidates) {
        if (c.map?.src) push(c.map.src);
        if (c.map?.fg) push(c.map.fg);
        if (c.map?.src?.endsWith("level3.png")) {
          for (let i = 0; i < 4; i++) push(`${c.map.src.slice(0, -4)}-water-${i}.png`);
        }
      }
    }
    // 最多预热 6 张（3 个相邻场景的地图 + 前景），隔 180ms 逐张解码，避免与当前场景渲染抢带宽 / 主线程。
    const limited = urls.slice(0, 6);
    const imgs: HTMLImageElement[] = [];
    let cancelled = false;
    let index = 0;
    let timer = 0;
    const next = () => {
      if (cancelled || index >= limited.length) return;
      const img = new Image();
      img.decoding = "async";
      img.src = limited[index++];
      imgs.push(img);
      timer = window.setTimeout(next, 180);
    };
    timer = window.setTimeout(next, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      for (const img of imgs) img.src = "";
    };
  }, [data, sceneLevel]);

  useEffect(() => {
    if (snap.screen === "loading") return;
    // 孔明传全部改用桌面版 SceneData.backgroundMusic 对应 OGG；合成主题只留给工坊。
    gameAudio.setTheme(null);
    let track: string | null = null;
    if (snap.screen === "title") track = "Title";
    else if (snap.screen === "prologue") track = "GameStart";
    else if (snap.screen === "battle") track = snap.battle?.bgm ?? "Battle2";
    else if (snap.screen === "gameover") track = "GameEnd";
    else if (snap.screen === "field") {
      // 第五章起世界地图使用章节背景 World2；原版前四章留 SceneData 的 World1。
      track = snap.scene?.isWorld && snap.chapter >= 5 ? "World2" : snap.scene?.bgm ?? null;
    }
    gameAudio.setBgm(kongmingBgmSrc(track));
    gameAudio.unlockOnGesture();
  }, [snap.screen, snap.scene?.level, snap.scene?.bgm, snap.scene?.isWorld, snap.chapter, snap.battle?.bgm]);

  useEffect(() => () => {
    gameAudio.setBgm(null);
    gameAudio.setTheme(null);
  }, []);

  useEffect(() => {
    let alive = true;
    setLoadError(null);
    loadGameData()
      .then((d) => {
        if (!alive) return;
        dataRef.current = d;
        setData(d);
        indexEventChain(d.scenes);
        savesRef.current = readSaves(savePrefix);
        mutate((s) => ({ ...s, ready: true, screen: "title", titleCursor: 2 }));
      })
      .catch((e) => {
        if (!alive) return;
        console.error("孔明传数据加载失败", e);
        setLoadError(e instanceof Error ? e.message : "网络异常或资源加载超时");
        toast("游戏数据加载失败，请重试");
      });
    return () => { alive = false; };
  }, [mutate, toast, savePrefix, loadAttempt]);

  const currentData = useCallback(() => {
    const d = dataRef.current;
    if (!d) throw new Error("游戏数据尚未加载");
    return d;
  }, []);

  const makeMember = useCallback((name: string, level: number, dataOverride?: GameData, star = 1): Member | null => {
    const d = dataOverride ?? dataRef.current;
    if (!d) return null;
    const c = d.characters.get(name);
    if (!c) return null;
    const st = clampStar(star);
    // 兵力先按全局倍率（原版 ×10），再按星级折算基础属性；无 hpLevel 的敌将 / 杂兵走 memberBaseHp 保底。
    const maxHp = Math.max(1, scaleByStar(memberBaseHp(c, d, level) * HP_MULT, st));
    const learned = new Set(learnedAtLevel(d.content, level).skills);
    return {
      key: `c${c.id}-${name}`,
      name,
      id: c.id,
      profile: c.profile ?? name,
      model: c.modelTexture,
      level,
      exp: 0,
      kills: 0,
      hp: maxHp,
      maxHp,
      equipment: {},
      skills: c.skills.filter((sk) => learned.has(sk)),
      dead: false,
      star: st,
      bag: [],
    };
  }, []);

  const memberSkillsAtLevel = useCallback((m: Member, level = m.level) => {
    const d = dataRef.current;
    if (!d) return [];
    const learned = new Set(learnedAtLevel(d.content, level).skills);
    const list = (d.characters.get(m.name)?.skills ?? []).filter((name) => learned.has(name));
    // 原版 Character.LevelUp：学到新计时执行
    // `Skills.RemoveAll(s => s.property == skill.property && s.lv < skill.lv)`，
    // 同一系（火 / 水 / 木 / 回复 / 特殊）只保留最高等级，最后按 id 排序。
    const best = new Map<number, SkillData>();
    for (const name of list) {
      const sk = d.skills.get(name);
      if (!sk) continue;
      const prev = best.get(sk.property);
      if (!prev || sk.lv > prev.lv) best.set(sk.property, sk);
    }
    return [...best.values()].sort((a, b) => a.id - b.id).map((sk) => sk.name);
  }, []);

  const recalcHp = useCallback((m: Member, level = m.level): Member => {
    const d = dataRef.current;
    if (!d) return m;
    const c = d.characters.get(m.name);
    // 兵力：原版 ×10 后再按星级折算基础属性（1★ 50%，每星在当前基础上 +10%）。
    const max = Math.max(1, scaleByStar(memberBaseHp(c, d, level) * HP_MULT, m.star ?? 1));
    // 原版 `Character.LevelUp` 只抬高 `MaxHp`，当前 `Hp` 原样保留；
    // 升级不回血，也不会按百分比把残血放大。
    const hp = Math.min(max, Math.max(0, m.hp));
    return { ...m, level, maxHp: max, hp, dead: hp <= 0, star: clampStar(m.star ?? 1), bag: normalizeBag(m.bag) };
  }, []);

  const equipmentStats = useCallback((m: Member) => {
    const d = dataRef.current;
    const out = { atk: 0, def: 0, str: 0, ler: 0, spd: 0, crit: 0, dodge: 0 };
    if (!d) return out;
    for (const slot of Object.keys(m.equipment)) {
      const name = m.equipment[Number(slot)];
      const e = name ? d.equipment.get(name) : null;
      if (!e) continue;
      out.atk += e.stats[2] ?? 0;
      out.def += e.stats[3] ?? 0;
      out.str += e.stats[4] ?? 0;
      out.ler += e.stats[5] ?? 0;
      out.spd += e.stats[6] ?? 0;
      out.crit += equipCrit(e);
      out.dodge += equipDodge(e);
    }
    return out;
  }, []);

  /** 基础属性 = 原版 × 星级（1★ 50%，每星在当前基础上 +10%），兵力另乘全局 ×10；装备加成另算不吃星级折扣。 */
  const memberCombatStats = useCallback((m: Member, level = m.level, rankOverride?: YtRankId) => {
    const d = dataRef.current;
    const c = d?.characters.get(m.name);
    const eq = equipmentStats(m);
    const st = m.star ?? 1;
    const baseSpd = c?.stats[6] ?? 50;
    // 职位加成按该武将累计对敌最后一击击杀数计算，并按「同一职位仅一人」的任命结果生效；
    // 黄巾主角的职位加成已固化进角色数据，避免重复叠加。
    const isYtHero = m.id === YT_HERO_ID || (!!snapRef.current.ytCampaign && snapRef.current.ytCampaign.heroName === m.name);
    const positionBonus = isYtHero ? 0 : ytRankOf(rankOverride ?? ytRankForKills(m.kills)).bonus;
    return {
      maxHp: Math.max(1, scaleByStar(memberBaseHp(c, d, level) * HP_MULT, st)),
      atk: scaleByStar(c?.stats[2] ?? 0, st) + eq.atk + positionBonus,
      def: scaleByStar(c?.stats[3] ?? 0, st) + eq.def + positionBonus,
      str: scaleByStar(c?.stats[4] ?? 60, st) + eq.str + positionBonus,
      ler: scaleByStar(c?.stats[5] ?? 40, st) + eq.ler + positionBonus,
      spd: scaleByStar(baseSpd, st) + eq.spd + positionBonus,
      // 暴击率原版默认 10%；闪避基础值随速度成长（5 + 速度/30），装备另加。
      crit: Math.round((c?.critRate ?? 10) + eq.crit),
      dodge: Math.max(0, Math.round(5 + Math.floor(baseSpd / 30) + eq.dodge)),
    };
  }, [equipmentStats]);

  /** 把物品发给队伍里第一个能装下的武将（同物品叠加，每将 8 格），返回剩余装不下的数量。 */
  const giveItemToParty = useCallback((party: Member[], name: string, count: number): { party: Member[]; left: number } => {
    let left = count;
    const next = party.map((m) => {
      if (left <= 0) return m;
      const bag = normalizeBag(m.bag);
      if (!bagHasRoom(bag, name)) return m;
      const res = addToBag(bag, name, left);
      left = res.left;
      return { ...m, bag: res.bag };
    });
    return { party: next, left };
  }, []);

  /** 赛季结算奖励入账：金直接并入主档；物品优先随身物品栏，其次寄存处，都满则按每件 100 金折算。 */
  const deliverSeasonRewards = useCallback((party: Member[], storage: BagSlot[], records: SeasonSettlementRecord[]) => {
    let nextParty = party;
    let nextStorage = normalizeBag(storage);
    let gold = 0;
    const overflowNotes: string[] = [];
    for (const rec of records) {
      gold += Math.max(0, rec.money);
      for (const it of rec.items) {
        const res = giveItemToParty(nextParty, it.name, it.count);
        nextParty = res.party;
        let left = res.left;
        if (left > 0) {
          const added = storageAdd(nextStorage, it.name, left);
          nextStorage = added.list;
          left = added.left;
        }
        if (left > 0) {
          const comp = left * 100;
          gold += comp;
          overflowNotes.push(`${it.name}×${left} 物品栏与寄存处已满，折算金+${comp}`);
        }
      }
    }
    return { party: nextParty, storage: nextStorage, gold, overflowNotes };
  }, [giveItemToParty]);

  /** 队伍里某物品的总数（每将背包合计）。 */
  const partyItemCount = useCallback((party: Member[], name: string): number =>
    party.reduce((sum, m) => sum + countInBag(m.bag, name), 0), []);

  /** 从队伍里扣掉某物品（按队伍顺序扣），返回新队伍与实际扣掉的数量。 */
  const takeItemFromParty = useCallback((party: Member[], name: string, count: number): { party: Member[]; taken: number } => {
    let left = count;
    let taken = 0;
    const next = party.map((m) => {
      if (left <= 0) return m;
      const res = removeFromBag(m.bag, name, left);
      left -= res.taken;
      taken += res.taken;
      return { ...m, bag: res.bag };
    });
    return { party: next, taken };
  }, []);

  /** 原版 TeamManager.Adviser：按 id 认人，队里没有此人就当没设军师。 */
  const adviserMemberOf = useCallback((party: Member[], adviser: number | null) =>
    (adviser == null ? null : party.find((m) => m.id === adviser) ?? null), []);

  /**
   * 原版 TeamManager.AdviserMaxMp：有军师时按军师智力折算 SP 上限，
   * 没有军师时退回等级上限。
   */
  /** 黄巾战役进行中：主角无论智力是否满 100，都由本人自动担任军师并享有完整 SP 上限。 */
  const isYtHeroAdviser = useCallback((snap: Snap, m: Member | null | undefined) =>
    !!m && !!snap.ytCampaign?.active && snap.ytCampaign.heroName === m.name, []);

  const adviserMaxMpOf = useCallback((party: Member[], adviser: number | null, maxMp: number) => {
    const m = adviserMemberOf(party, adviser);
    if (m && isYtHeroAdviser(snapRef.current, m)) return maxMp;
    return adviserMaxMpFor(maxMp, m ? memberCombatStats(m).ler : null);
  }, [adviserMemberOf, isYtHeroAdviser, memberCombatStats]);

  /**
   * 原版谋略入口的统一判定：未设军师 / 军师已战死都不许用计。
   * 军帐里原版提示「军师已战死」，战场上提示「军师战死」，所以战死文案由调用方给。
   */
  const adviserProblemOf = useCallback((snap: Snap, deadText: string) => {
    const m = adviserMemberOf(snap.party, snap.adviser);
    if (!m) return "未设置军师，无法使用谋略";
    if (m.dead || m.hp <= 0) return deadText;
    return null;
  }, [adviserMemberOf]);

  /**
   * 原版 SelectGeneralListView.AdviserHandler：智力够格的武将点一下就任军师，
   * 已是军师再点则卸任。任命/卸任都按 MpRatio 重算当前 SP（TeamManager.Adviser setter）。
   */
  const appointAdviser = useCallback((member: Member) => {
    if (isYtHeroAdviser(snapRef.current, member)) {
      toast(`${member.name} 是黄巾战役主角，已自动担任军师`);
      return;
    }
    if (memberCombatStats(member).ler < ADVISER_MIN_LER) {
      toast(`${member.name}无法成为军师`);
      return;
    }
    mutate((prev) => {
      const oldMax = adviserMaxMpOf(prev.party, prev.adviser, prev.maxMp);
      const ratio = oldMax > 0 ? prev.mp / oldMax : 1;
      const nextAdviser = prev.adviser === member.id ? null : member.id;
      const nextMax = adviserMaxMpOf(prev.party, nextAdviser, prev.maxMp);
      return { ...prev, adviser: nextAdviser, mp: clamp(Math.trunc(nextMax * ratio), 0, nextMax) };
    });
  }, [adviserMaxMpOf, isYtHeroAdviser, memberCombatStats, mutate, toast]);

  /** 开局 / 读旧档未设军师时，自动从存活武将里选智力最高且达到门槛者担任军师，保证谋略可用。 */
  const pickDefaultAdviser = useCallback((party: Member[]): number | null => {
    let bestId: number | null = null;
    let bestLer = -1;
    for (const m of party) {
      if (m.dead || m.hp <= 0) continue;
      const ler = memberCombatStats(m).ler;
      if (ler >= ADVISER_MIN_LER && ler > bestLer) {
        bestId = m.id;
        bestLer = ler;
      }
    }
    return bestId;
  }, [memberCombatStats]);

  const autoEquip = useCallback((party: Member[], onlyLeader = false, targetIds?: Set<number>) => {
    const d = dataRef.current;
    if (!d) return { party };
    let members: Member[] = party.map((m) => ({ ...m, equipment: { ...m.equipment }, bag: normalizeBag(m.bag) }));
    const targets = targetIds ? members.filter((m) => targetIds.has(m.id)) : onlyLeader ? members.slice(0, 1) : members;
    for (const m of targets) {
      for (let slot = 0; slot < EQUIP_SLOT_COUNT; slot++) {
        if (m.equipment[slot]) continue;
        let found: { mi: number; si: number; name: string } | null = null;
        for (let mi = 0; mi < members.length && !found; mi++) {
          const bag = members[mi].bag ?? [];
          for (let si = 0; si < bag.length; si++) {
            const s = bag[si];
            const e = d.equipment.get(s.name);
            if (s.count > 0 && e && e.equipType === slot && canEquipWith(d, m, e)) {
              found = { mi, si, name: s.name };
              break;
            }
          }
        }
        if (!found) continue;
        m.equipment[slot] = found.name;
        const bag = members[found.mi].bag ?? [];
        bag[found.si] = { ...bag[found.si], count: bag[found.si].count - 1 };
        members[found.mi] = { ...members[found.mi], bag: bag.filter((s) => s.count > 0) };
      }
      m.hp = m.maxHp;
    }
    members = members.map((m) => recalcHp(m));
    return { party: members };
  }, [recalcHp]);

  /**
   * 剧情队伍调度：
   * - AddRole：剧情需要的武将自动上阵占位；满员时优先把常驻招募的武将移入待命区，
   *   仍满员再按队尾顺序把非本次剧情武将下阵到待命区，绝不丢人；已在待命区的同名武将
   *   直接补进出战，避免重复造人。
   * - TeamInitRoles / TeamInitCurrentCharacters：按脚本把剧情武将排到出战；原出战成员
   *   按原顺序整体转入待命区（含招募武将），待命区里被脚本点名的武将则重新上阵。
   */
  const arrangeStoryParty = useCallback((prev: Pick<Snap, "party" | "reserve" | "archived" | "level">, ids: number[], data: GameData, mode: "add" | "reset") => {
    const wanted: { name: string; id: number }[] = [];
    const seen = new Set<string>();
    for (const id of ids) {
      const c = [...data.characters.values()].find((x) => x.id === id);
      if (!c || seen.has(c.name)) continue;
      seen.add(c.name);
      wanted.push({ name: c.name, id: c.id });
    }
    if (wanted.length === 0) return { party: prev.party, reserve: prev.reserve, archived: prev.archived, changed: false };
    const wantedNames = new Set(wanted.map((w) => w.name));

    if (mode === "reset") {
      const nextParty: Member[] = [];
      let availableReserve = [...prev.reserve];
      let archived = [...prev.archived];
      for (const w of wanted) {
        let m: Member | undefined = prev.party.find((x) => x.name === w.name);
        if (!m) {
          const ri = availableReserve.findIndex((x) => x.name === w.name);
          if (ri >= 0) {
            m = availableReserve[ri];
            availableReserve = availableReserve.filter((_, i) => i !== ri);
          }
        }
        if (!m) {
          const restored = takeArchivedMember(archived, w.name);
          if (restored.member) { m = restored.member; archived = restored.archived; }
        }
        if (!m) m = makeMember(w.name, prev.level, data) ?? undefined;
        if (m) nextParty.push({ ...m, recruited: false });
      }
      const nextNames = new Set(nextParty.map((m) => m.name));
      // 被剧情换下的出战成员（包括招募来的）按原顺序进待命区，不丢失任何培养/物品。
      const displaced = prev.party.filter((m) => !nextNames.has(m.name));
      const keptReserve = availableReserve.filter((m) => !nextNames.has(m.name));
      return {
        party: nextParty,
        reserve: [...displaced, ...keptReserve].filter((m) => m && !nextParty.some((p) => p.name === m.name)),
        archived: archiveMembers(archived, []).filter((m) => !nextParty.some((p) => p.name === m.name)),
        changed: true,
      };
    }

    const party = prev.party.map((m) => ({ ...m }));
    let reserve = [...prev.reserve];
    let archived = [...prev.archived];
    const benched: Member[] = [];
    const benchOne = (): boolean => {
      if (party.length < PARTY_LIMIT) return true;
      let idx = -1;
      // 优先让常驻招募武将下阵待命，剧情武将尽量保留在场上。
      for (let i = party.length - 1; i >= 0; i--) {
        if (!wantedNames.has(party[i].name) && party[i].recruited) { idx = i; break; }
      }
      if (idx < 0) {
        for (let i = party.length - 1; i >= 0; i--) {
          if (!wantedNames.has(party[i].name)) { idx = i; break; }
        }
      }
      if (idx < 0) return false;
      const [m] = party.splice(idx, 1);
      benched.unshift(m);
      return true;
    };

    for (const w of wanted) {
      const pi = party.findIndex((m) => m.name === w.name);
      if (pi >= 0) {
        party[pi] = { ...party[pi], recruited: false };
        continue;
      }
      let member: Member | null = null;
      const ri = reserve.findIndex((m) => m.name === w.name);
      if (ri >= 0) {
        member = { ...reserve[ri], recruited: false };
        reserve = reserve.filter((_, i) => i !== ri);
      } else {
        const restored = takeArchivedMember(archived, w.name);
        if (restored.member) {
          member = { ...restored.member, recruited: false };
          archived = restored.archived;
        } else {
          const made = makeMember(w.name, prev.level, data);
          if (made) member = { ...made, recruited: false };
        }
      }
      if (!member) continue;
      while (party.length >= PARTY_LIMIT) {
        if (!benchOne()) break;
      }
      if (party.length < PARTY_LIMIT) party.push(member);
      else reserve = [...reserve, member];
    }
    if (benched.length) reserve = [...benched, ...reserve];
    return { party, reserve, archived, changed: true };
  }, [makeMember]);

  const addExp = useCallback((amount: number, level: number, exp: number) => {
    const d = dataRef.current;
    if (!d) return { level, exp, skills: [] as string[], formations: [] as string[] };
    const rows = d.content.exp.levels;
    let lv = level;
    let cur = exp + amount;
    const learnedSkills: string[] = [];
    const learnedFormations: string[] = [];
    // 桌面版 `TeamManager.AddExp` 在 `ExpData.Level(lv)` 取不到更高级行时
    // 仍返回最后一行的 next，因此 52 级以后每级继续按最后一行经验升级；
    // 角色等级上限 99。这里同样不把 0 当停止条件，只有真正没有经验表才停。
    // 桌面版 `TeamManager.AddExp`：`NextExp = ExpData.Level(Lv).next`，
    // 而 `ExpData.Level(lv)` 取的是 `deltas[lv]` —— 第 0 行是占位，
    // 1 级升 2 级用的是第 1 行的 20 经验。此前按 `lv - 1` 取，1 级拿到
    // 占位行的 `next = 0` 就 break，导致初始等级永远刷不上去。
    for (let guard = 0; guard < 120; guard++) {
      const row = rows[Math.min(lv, rows.length - 1)];
      const next = row?.next ?? 0;
      if (!next || lv >= 99 || cur < next) break;
      cur -= next;
      lv++;
      const newRow = rows[Math.min(lv, rows.length - 1)];
      if (newRow) {
        learnedSkills.push(...newRow.skills);
        learnedFormations.push(...newRow.formations);
      }
    }
    return { level: lv, exp: cur, skills: learnedSkills, formations: learnedFormations };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Scene movement and collision                                        */
  /* ------------------------------------------------------------------ */

  const decodeMask = useCallback((scene: Scene) => {
    const cached = maskCache.current.get(scene.level);
    if (cached) return cached;
    if (!scene.blockedMask) return null;
    const raw = atob(scene.blockedMask);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    maskCache.current.set(scene.level, bytes);
    return bytes;
  }, []);

  const blockedAt = useCallback((scene: Scene, x: number, y: number, ctx?: { flags?: Record<string, true>; chapter?: number }) => {
    if (!scene.map) return false;
    const map = scene.map;
const curFlags = ctx?.flags ?? snapRef.current.flags;
    const curChapter = ctx?.chapter ?? snapRef.current.chapter;
    // 城门在原版 TilemapCollider 里仍是整排墙；只要贴着通往大地图的出口，
    // 就放行这一格，让玩家能从任意一个门走出去再触发切场景。
    // 裁边后城门触发点常在地图边界外 0.4~0.5 格，必须放在 bounds 判定之前，
    // 否则站在边界内侧的玩家再走一步会先被地图边界挡住，永远踩不到传送点。
    // 室内出口同理：原版门格常被 TilemapCollider 标成实心，或被裁到边界上；
    // 只放行传送点附近的门格，避免整面墙变可穿。世界地图仍只放行“大地图”
    // 出口，避免把 [0,0] 这类未启用的占位传送点变成可踩的洞。
    const door = scene.transitions.find((t) => {
      if (t.when !== 1) return false;
      if (scene.isWorld && t.scene !== "大地图") return false;
      const radius = t.scene === "大地图" ? 1.6 : 0.8;
      return dist(t.pos[0], t.pos[1], x, y) < radius;
    });
    if (door) return false;
    // 事件触发的桥：未解锁时仍由水面挡住，解锁后才放行桥面格。
    if (scene.level === 3) {
      const bridge = WORLD_BRIDGES.find((b) => b.cells.includes(`${x},${y}`));
if (bridge) return !bridge.unlocked(curFlags, curChapter);
    }
    if (x < map.x || x > map.x + map.w - 1 || y < map.y || y > map.y + map.h - 1) return true;
    for (const box of scene.boxes) {
      const [cx, cy, w, h] = box;
      if (Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2) return true;
    }
    const bytes = decodeMask(scene);
    if (!bytes) return false;
    // 渡口：原版 when=3 事件正好压在不可通行的水面格上，岸边最后一格在
    // TilemapCollider 里也常被整片水面标成实心。放行事件格及其四邻，
    // 玩家才能从岸边走到渡口、触发上船脚本（其它水面不受影响）。
    // 事件 `Refresh()` 关掉（章节不符 / hide / show 条件未满足）后 GameObject 不激活，
    // 原版那里仍是纯水面；放行也必须跟着可见性走，否则会出现「能站上去却没有船」。
    if (scene.events.some((e) => e.id && e.when === 3
&& eventVisible(e, curFlags, chapterName(curChapter))
      && Math.abs(e.pos[0] - x) + Math.abs(e.pos[1] - y) <= 1.05)) return false;
    // 徐州宫殿御座前的台阶在原始 TilemapCollider 中被整排标成实心，
    // 但原版可以从中央台阶走下。这里对这段台阶做通行修正。
    if (scene.level === 12 && y >= -2 && y <= -1 && x >= -8 && x <= 0) return false;
    const ix = Math.round(x - map.x);
    const iy = Math.round(map.y + map.h - 1 - y);
    if (ix < 0 || iy < 0 || ix >= map.w || iy >= map.h) return true;
    const bit = iy * map.w + ix;
    return !!(bytes[bit >> 3] & (1 << (bit & 7)));
  }, [decodeMask]);

  /**
   * 场景切换 / 读档后给队伍尾段排一条可见的跟随列：原版从门洞出来时
   * `perm=false` 会把 4 名队员全叠在队长同一格，领队精灵又最后绘制，
   * 画面上就只剩一个人（像队伍凭空消失）。这里优先沿朝向在身后排成一列，
   * 只有身后格子不可通行时才退回叠放，避免把队员画进墙体或屋顶。
   */
  const seedVisiblePartyTrail = useCallback((scene: Scene, x: number, y: number, dir: [number, number], count: number) => {
    if (count <= 0) return [];
    const map = scene.map;
    const inMap = (px: number, py: number) => !map
      || (px >= map.x && px <= map.x + map.w - 1 && py >= map.y && py <= map.y + map.h - 1);
    const dx = dir[0] || 0;
    const dy = dir[1] || 0;
    const ex = dx === 0 && dy === 0 ? 0 : dx;
    const ey = dx === 0 && dy === 0 ? 1 : dy;
    const line = Array.from({ length: count }, (_, i) => ({
      x: x - ex * (i + 1),
      y: y - ey * (i + 1),
      dir,
    }));
    if (line.every((p) => inMap(p.x, p.y) && !blockedAt(scene, p.x, p.y))) return line;
    // 门口正后方往往就是宫墙 / 屋檐（从宫殿出来时整列都不可通行），改从落点周围
    // 一圈圈找空地排队员；实在找不到才把剩余队员叠在队长格（至少不会丢进墙里）。
    const used = new Set<string>([`${x},${y}`]);
    const picks: { x: number; y: number; dir: [number, number] }[] = [];
    for (let r = 1; r <= 4 && picks.length < count; r += 1) {
      for (let oy = -r; oy <= r; oy += 1) {
        for (let ox = -r; ox <= r; ox += 1) {
          if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
          const px = x + ox;
          const py = y + oy;
          const k = `${px},${py}`;
          if (used.has(k)) continue;
          if (!inMap(px, py) || blockedAt(scene, px, py)) continue;
          used.add(k);
          picks.push({ x: px, y: py, dir });
          if (picks.length >= count) break;
        }
        if (picks.length >= count) break;
      }
    }
    return Array.from({ length: count }, (_, i) => picks[i] ?? { x, y, dir });
  }, [blockedAt]);

  useEffect(() => {
    npcWalkRef.current = npcWalk;
  }, [npcWalk]);

  /** 进入新场景时，把 NPC 放回事件的落点，按桌面版 dirs 选初始朝向。 */
  useEffect(() => {
    npcWaitAccRef.current = {};
    const scene = snapRef.current.scene;
    if (!scene || snap.screen !== "field") {
      setNpcWalk({});
      return;
    }
    const initial: Record<string, NpcWalkState> = {};
    for (const event of scene.events) {
      if (!event.id) continue;
      const motion = npcMotionFor(scene.level, event.id, event.pos);
      if (!motion) continue;
      // 同一个 id 在场景里有多份时，Transform 只有一条，只能各自站在
      // QuestEvent 给的格子上，否则会全部叠到一个点（镇国寺 6 兵士）。
      const multi = scene.events.filter((e) => e.id === event.id && e.when === 2).length > 1;
      // NPC.Move 的漫步以 GameObject 自己的 transform 为起点（`_border` 也按它算），
      // `QuestEvent.pos` 是脚本让 NPC 走过去的格子，不能拿来当出生点。
      const born = (multi ? null : npcStartPos(scene.level, event.id))
        ?? (multi ? null : (Math.abs(motion.base[0]) + Math.abs(motion.base[1]) > 0 ? motion.base as [number, number] : null))
        ?? event.pos;
      initial[npcWalkKey(event)] = {
        x: born[0],
        y: born[1],
        dir: DIR_VECTORS[motion.dirs[0]] ?? [0, -1],
        wait: Math.max(0.2, motion.wait + (Math.random() * 1.6 - 0.8)),
      };
    }
    setNpcWalk(initial);
  }, [snap.scene?.level, snap.screen, snap.sceneEpoch]);

  /**
   * 桌面版 NPC.Move：随机方向走一格，约 1±0.8 秒后再走；活动范围 5×3。
   * 原来 NPC 行走 100ms 与待机帧 150ms 两个定时器各自触发整页重绘（约 16 次/秒），
   * 现合并到同一个 150ms tick，并用真实经过时间推进，React 18 自动合并为一次重绘。
   */
  useEffect(() => {
    if (snap.screen !== "field") return;
    const scene = snapRef.current.scene;
    if (!scene) return;
    if (!scene.events.some((e) => e.id && npcMotionFor(scene.level, e.id, e.pos))) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(300, Math.max(50, now - last));
      last = now;
      npcTickRef.current += 1;
      const current = snapRef.current;
      if (current.dialogue || current.panel || current.shop || current.battle) return;
      // 每 150ms tick 恒定推进动画帧时钟：行走帧按 150ms 切换，原地待机按 /4 约 600ms
      // 翻两帧。此前只在有 NPC 移动或每 4 个 tick 才 +1，再叠加 /4 会让原地敌人 2.4 秒
      // 才动一下，看起来像静态贴图。
      setNpcClock((value) => value + 1);
      setNpcWalk((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const event of scene.events) {
          if (!event.id) continue;
          const motion = npcMotionFor(scene.level, event.id, event.pos);
          if (!motion || motion.speed <= 0 || movementAreaEmpty(motion.area)) continue;
          if (current.eventPos?.[event.id]) continue;
          const key = npcWalkKey(event);
          const state = prev[key];
          if (!state) continue;

          if (state.move) {
            const duration = Math.max(150, 1000 / motion.speed);
            const progress = Math.min(1, state.move.progress + dt / duration);
            if (progress >= 1) {
              next[key] = {
                ...state,
                x: state.move.tx,
                y: state.move.ty,
                move: undefined,
                wait: Math.max(0.2, motion.wait + (Math.random() * 1.6 - 0.8)),
              };
            } else {
              next[key] = {
                ...state,
                x: state.x + (state.move.tx - state.x) * progress,
                y: state.y + (state.move.ty - state.y) * progress,
                move: { ...state.move, progress },
              };
            }
            changed = true;
            continue;
          }

          if (state.wait > 0) {
            const acc = (npcWaitAccRef.current[key] ?? 0) + dt / 1000;
            if (acc >= state.wait) {
              npcWaitAccRef.current[key] = 0;
              next[key] = { ...state, wait: 0 };
              changed = true;
            } else {
              npcWaitAccRef.current[key] = acc;
            }
            continue;
          }

          const dirIndex = motion.dirs[Math.floor(Math.random() * motion.dirs.length)] ?? 0;
          const [dx, dy] = DIR_VECTORS[dirIndex] ?? [0, -1];
          const tx = state.x + dx;
          const ty = state.y + dy;
          // 同 id 多实例时 `motion.base` 只记了其中一个实例，活动范围按各自
          // 的初始格算，否则第二个兵士会被限制在第一个兵士的范围里。
          const multi = scene.events.filter((e) => e.id === event.id && e.when === 2).length > 1;
          const bx = multi ? event.pos[0] : motion.base[0];
          const by = multi ? event.pos[1] : motion.base[1];
          const inside =
            Math.abs(tx - bx) <= motion.area[0] &&
            Math.abs(ty - by) <= motion.area[1];
          const occupied = Object.entries(prev).some(([otherKey, other]) =>
            otherKey !== key && Math.abs(other.x - tx) < 0.7 && Math.abs(other.y - ty) < 0.7,
          );
          // 原版 NPC 没有“玩家在旁边就停下”的分支，它是撞到玩家碰撞体后
          // 当场重选方向（NPC.cs 里被挡时不更新 _moveData，下一帧继续随机）。
          // 这里把玩家格当成碰撞格，被挡就只转向、很快再试。
          const playerHere = Math.abs(current.x - tx) < 0.7 && Math.abs(current.y - ty) < 0.7;
          if (inside && !blockedAt(scene, tx, ty) && !occupied && !playerHere) {
            next[key] = {
              ...state,
              dir: [dx, dy],
              move: { tx, ty, progress: 0 },
              wait: 0,
            };
          } else {
            next[key] = { ...state, dir: [dx, dy], wait: 0.1 };
          }
          changed = true;
        }
        return changed ? next : prev;
      });
    }, 150);
    return () => window.clearInterval(timer);
  }, [snap.screen, snap.scene?.level, blockedAt]);

  const spawnFor = useCallback((scene: Scene, tag?: string, destTag?: number | null) => {
    const fallbackDir: [number, number] = scene.level === 12 ? [0, 1] : [0, -1];
    const dest = destinationFor(scene, tag, destTag);
    let raw = (() => {
      if (dest) return { x: dest.pos[0], y: dest.pos[1] };
      if (scene.start) return { x: scene.start[0], y: scene.start[1] };
      const first = scene.destinations[0];
      if (first) return { x: first.pos[0], y: first.pos[1] };
      if (scene.map) {
        return { x: scene.map.x + Math.floor(scene.map.w / 2), y: scene.map.y + Math.floor(scene.map.h / 2) };
      }
      return { x: 0, y: 0 };
    })();
    // 入口落点与出口对齐：原先只对店铺做了「落到出口正内侧一格」的修正（例如宿屋入口在
    // x=6、出口触发格在 x=7），其余民房 / 密室 / 洞窟 / 城门入口仍按原版 destination
    // 坐标落点：贴着地图边界的出口常与落点错开半格到一格，或被夹边到 map.y+0.2，
    // 进门后朝出口走一步踩不到传送点，必须先按左/右才能出去。这里统一校验：
    // 若离入口最近的普通出口（楼梯 type=2 是原地换层，不算门）贴着地图边界、而落点朝出口
    // 方向走两步内踩不到它，就把落点改到出口正内侧一格，朝出口方向走一步即可触发传送。
    if (dest && scene.map) {
      const map = scene.map;
      const inMap = (px: number, py: number) => px >= map.x && px <= map.x + map.w - 1 && py >= map.y && py <= map.y + map.h - 1;
      const clampToMap = (px: number, py: number) => ({
        x: Math.min(Math.max(px, map.x + 0.2), map.x + map.w - 1.2),
        y: Math.min(Math.max(py, map.y + 0.2), map.y + map.h - 1.2),
      });
      const nearest = scene.transitions
        .filter((t) => t.when === 1 && t.type !== 2)
        .map((t) => ({ t, d: Math.hypot(t.pos[0] - dest.pos[0], t.pos[1] - dest.pos[1]) }))
        .sort((a, b) => a.d - b.d)[0];
      if (nearest && nearest.d <= 3.5) {
        const exitPos = nearest.t.pos;
        // 出口到四条边的距离；最小的是它所在的边界，以及「从内侧朝外走」的方向。
        const edges: [number, [number, number]][] = [
          [exitPos[1] - map.y, [0, -1]],
          [map.y + map.h - 1 - exitPos[1], [0, 1]],
          [exitPos[0] - map.x, [-1, 0]],
          [map.x + map.w - 1 - exitPos[0], [1, 0]],
        ];
        edges.sort((a, b) => a[0] - b[0]);
        const [edgeMargin, step] = edges[0];
        if (edgeMargin <= 1.2) {
          let exitsOk = false;
          let walk = clampToMap(raw.x, raw.y);
          for (let k = 0; k < 2 && !exitsOk; k += 1) {
            const nx = walk.x + step[0];
            const ny = walk.y + step[1];
            if (blockedAt(scene, nx, ny)) break;
            walk = { x: nx, y: ny };
            exitsOk = Math.hypot(walk.x - exitPos[0], walk.y - exitPos[1]) < 0.8;
          }
          if (!exitsOk) {
            const tries: { x: number; y: number }[] = [];
            if (step[0] === 0) {
              const y = Math.round(exitPos[1]) - step[1];
              const xs = [Math.floor(exitPos[0]), Math.ceil(exitPos[0]), Math.round(exitPos[0])]
                .sort((a, b) => Math.abs(a - exitPos[0]) - Math.abs(b - exitPos[0]));
              for (const x of Array.from(new Set(xs))) tries.push({ x, y });
            } else {
              const xs = [Math.floor(exitPos[0]) - step[0], Math.ceil(exitPos[0]) - step[0], Math.round(exitPos[0]) - step[0]];
              const ys = [Math.floor(exitPos[1]), Math.ceil(exitPos[1]), Math.round(exitPos[1])]
                .sort((a, b) => Math.abs(a - exitPos[1]) - Math.abs(b - exitPos[1]));
              for (const x of Array.from(new Set(xs))) for (const y of Array.from(new Set(ys))) tries.push({ x, y });
            }
            let bestIn: { x: number; y: number } | null = null;
            let bestScore = -1;
            for (const p of tries) {
              if (!inMap(p.x, p.y)) continue;
              const c = clampToMap(p.x, p.y);
              if (blockedAt(scene, c.x, c.y)) continue;
              const fx = c.x + step[0];
              const fy = c.y + step[1];
              if (blockedAt(scene, fx, fy)) continue;
              if (Math.hypot(fx - exitPos[0], fy - exitPos[1]) >= 0.8) continue;
              // 优先让「朝出口走的那一步」也落在图内、落点不被夹边。
              const score = (inMap(fx, fy) ? 4 : 0) + (Math.abs(c.x - p.x) < 1e-6 && Math.abs(c.y - p.y) < 1e-6 ? 2 : 0);
              if (score > bestScore) {
                bestScore = score;
                bestIn = p;
              }
            }
            if (bestIn) raw = bestIn;
          }
        }
      }
    }
    const dir: [number, number] = (() => {
      const d = dest?.dir;
      if (d && (d[0] !== 0 || d[1] !== 0)) return [d[0], d[1]];
      return fallbackDir;
    })();
    const perm = dest?.perm ?? true;
    // 入口点可能来自原版里未启用的旧坐标，裁边后会落到图外十几格；
    // 先夹回地图边界内，再向外找最近的可走格，避免读档 / 切场景后角色
    // 站在黑底里，连传送点都踩不到。
    const base = scene.map
      ? {
          x: Math.min(Math.max(raw.x, scene.map.x + 0.2), scene.map.x + scene.map.w - 1.2),
          y: Math.min(Math.max(raw.y, scene.map.y + 0.2), scene.map.y + scene.map.h - 1.2),
        }
      : raw;
    if (!blockedAt(scene, base.x, base.y)) return { ...base, dir, perm };
    let best: { x: number; y: number } | null = null;
    let bestScore = -Infinity;
    for (let r = 1; r <= 8; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = base.x + dx;
          const y = base.y + dy;
          if (blockedAt(scene, x, y)) continue;
          const exits = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .filter(([ox, oy]) => !blockedAt(scene, x + ox, y + oy)).length;
          const score = exits * 100 - Math.hypot(dx, dy);
          if (score > bestScore) {
            bestScore = score;
            best = { x, y };
          }
        }
      }
      const found = best as unknown as { x: number; y: number } | null;
      if (found) return { x: found.x, y: found.y, dir, perm };
    }
    return { ...base, dir, perm };
  }, [blockedAt]);

  /**
   * 第二章主线锚点：旧版「黄巾起义」没把返回点写进存档，读档后再退出时找不到
   * 进入前坐标，第二章会被丢到大地图默认起点 (5,71)（长安旁），且无法回到冀州
   * 主线。这里按第二章当前进度返回正确位置：
   * - 还没和袁绍对话（12001）→ 冀州宫殿（level 24）；
   * - 去白马坡/回冀州阶段按主线顺序优先取大地图当前可见的事件：
   *   12002 去白马坡的船 → 12006 颜良/文丑战 → 12003 回冀州的船，
   *   不再按“战斗数最多”排序（否则会跳过 12002 船直接把人丢到河对岸 12006）；
   * - 颜良战毕需先回冀州宫殿复命（12006_1T），文丑战毕需回宫殿完成 12008；
   * - 其余阶段取当前可见的第二章事件（12100 船、21 张飞战、13000 关定村），
   *   找不到时兜底回冀州宫殿，避免继续滞留在长安/石阵附近。
   */
  const chapter2ReturnTarget = useCallback((chapter: number, flags: Record<string, true>): YtReturnPoint | null => {
    if (chapter !== 2) return null;
    const d = currentData();
    if (!d) return null;
    const palace = d.scenes.find((sc) => sc.level === 24 && sc.map);
    const palacePoint = (): YtReturnPoint | null => {
      if (!palace) return null;
      const sp = spawnFor(palace);
      return { level: palace.level, x: Math.round(sp.x), y: Math.round(sp.y), dir: sp.dir };
    };
    if (!flags["12001"] || (flags["12006_1"] && !flags["12006_1T"])) return palacePoint();
    const world = d.scenes.find((sc) => sc.level === 3);
    if (!world) return palacePoint();
    const mainlineRank = (e: SceneEvent): number => {
      if (e.id === "12002") return 0; // 去白马坡的船
      const battle = (e.battles ?? []).join(" ");
      if (battle.includes("魏续")) return 10;
      if (battle.includes("乐进")) return 11;
      if (e.id === "12006") return 12; // 颜良 / 文丑战
      if (e.id === "12003") return 13; // 回冀州的船
      if (battle.includes("孔秀")) return 20;
      if (battle.includes("韩福")) return 21;
      if (battle.includes("秦琪")) return 22;
      if (e.id === "12100") return 23; // 过五关后回冀州的船
      if (battle.includes("夏侯惇")) return 24;
      if (battle.includes("周仓")) return 25;
      if (battle.includes("张飞") && !battle.includes("蔡阳")) return 26;
      if (battle.includes("蔡阳")) return 27;
      if (battle.includes("郭图")) return 30;
      if (e.id === "13000") return 40;
      return 35;
    };
    const goal = world.events
      .filter((e) => e.id && e.when === 3 && e.chapter === "第二章"
        && eventVisible(e, flags, "第二章")
        && !blockedAt(world, e.pos[0], e.pos[1], { flags, chapter: 2 }))
      .sort((a, b) => mainlineRank(a) - mainlineRank(b) || (b.battles?.length ?? 0) - (a.battles?.length ?? 0))[0];
    if (goal) return { level: 3, x: Math.round(goal.pos[0]), y: Math.round(goal.pos[1]), dir: [0, -1] };
    return palacePoint();
  }, [blockedAt, currentData, spawnFor]);

  const legacyYtChapter2Return = useCallback((state: Snap, flags: Record<string, true> = state.flags): YtReturnPoint | null => (
    chapter2ReturnTarget(state.chapter, flags)
  ), [chapter2ReturnTarget]);

  const chooseScene = useCallback((name: string, tag?: string, preferredLevel?: number, previousLevel?: number) => {
    const d = currentData();
    const wanted = normalizeSceneName(name);
    const all = d.scenesByName.get(wanted) ?? d.scenesByName.get(baseName(name)) ?? [];
    // 正式场景名优先；旧名 alias（例如「武器店」）只有在没有正式同名场景时才参与匹配。
    const exact = all.filter((c) => baseName(c.name) === wanted);
    const candidates = exact.length > 0 ? exact : all;
    if (candidates.length === 0) return null;
    const current = snapRef.current;
    const chapter = chapterName(current.chapter);
    const currentLevel = current.scene?.level ?? 0;
    const range = CHAPTER_RANGES[current.chapter - 1] ?? [1, 172];
    let best = candidates[0];
    let bestScore = -Infinity;
    for (const c of candidates) {
      let score = 0;
      if (c.name === name || baseName(c.name) === wanted) score += 4;
      if (c.events.some((e) => e.chapter === chapter)) score += 90;
      if (c.previous === baseName(current.scene?.name ?? "")) score += 14;
      if (preferredLevel === c.level) score += 100;
      if (previousLevel === c.level) score += 60;
      if (wanted === "世界地图" && c.isWorld) score += 30;
      const inRange = c.level >= range[0] && c.level <= range[1];
      score += inRange ? 24 : -Math.min(30, Math.abs(c.level - range[0]));
      if (tag && c.destinations.some((dd) => dd.tag === tag)) score += 10;
      score -= Math.abs(c.level - currentLevel) / 200;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    return best;
  }, [currentData]);

  const runAutoEvents = useCallback((scene: Scene, spawn: { x: number; y: number }, token: number) => {
    if (token !== currentSceneToken.current) return;
    const cur = snapRef.current;
    // 只在探索画面调度；已回到标题 / 切场中 / 对话或面板打开时不能抢跑。
    if (cur.screen !== "field" || sceneSwitchingRef.current) return;
    const chapter = chapterName(cur.chapter);
    const flags = cur.flags;
    const events = scene.events.filter((e) => {
      if (!e.id) return false;
      if (e.when !== 0 && e.when !== 5) return false;
      // Auto 事件进场景即触发；TransitionEntrance(5) 只在其原版 gateway 入口对象上触发，
      // 入口对象位置可能与事件摆放位置不同（如荆州村子·二 13003 入口 (-2,-16)、何仪站位 (-2,-11)）。
      if (e.when === 5) {
        const gate = e.gateway ?? e.pos;
        if (dist(gate[0], gate[1], spawn.x, spawn.y) > 1.6) return false;
      }
      if (flags[e.id]) return false;
      return eventVisible(e, flags, chapter);
    });
    if (events.length > 0) {
      const ev = events[0];
      const id = ev.id as string;
      const key = `${scene.level}:${id}`;
      const fire = (attempt: number) => {
        if (token !== currentSceneToken.current) return;
        const now = snapRef.current;
        // 延迟期间可能已经读档 / 切场 / 回到标题，或玩家正开着面板、正在对话/战斗：
        // 此时不抢跑，稍后重试（最多约 12 秒，覆盖战斗资源预载可能多等的几秒），避免旧场景的自动事件盖掉刚读入的存档画面。
        if (now.screen !== "field" || sceneSwitchingRef.current) return;
        if (now.dialogue || now.battle || now.panel || locked.current) {
          if (attempt < 40) setTimeout(() => fire(attempt + 1), 300);
          return;
        }
        if (now.flags[id]) return;
        if (autoEventRunning.current.has(key) || autoEventDone.current.has(key)) return;
        autoEventRunning.current.add(key);
        // 与下面 auto-event effect 共用完成/运行记录：成功才记 done，失败会重试。
        void (runEventRef.current?.(ev) ?? Promise.resolve(false)).then(
          (ok) => {
            autoEventRunning.current.delete(key);
            if (ok) autoEventDone.current.add(key);
          },
          () => { autoEventRunning.current.delete(key); },
        );
      };
      setTimeout(() => fire(0), 420);
    }
  }, []);

  /**
   * 旧存档的自愈：v0.108.x 之前「朱灵 路昭离队」被城门传送抢先吞掉，
   * 队伍会一直满 5 人，陈登只能触发对话却进不了队。这里按已完成的剧情旗标
   * 把客将清出、补回陈登，避免老档继续卡在「徐州曹操战」循环里。
   */
  const repairStoryParty = useCallback((party: Member[], archivedIn: Member[] | undefined, flags: Record<string, true>, level: number, data: GameData) => {
    let next = party;
    let archived = Array.isArray(archivedIn) ? archivedIn : [];
    const retire = (list: Member[]) => {
      const removed = list.filter((m) => GUEST_ROLE_IDS.includes(m.id));
      if (removed.length) archived = archiveMembers(archived, removed);
      return list.filter((m) => !GUEST_ROLE_IDS.includes(m.id));
    };
    if (flags["11010"] || flags["11012"] || flags["11013"]) {
      next = retire(next);
    }
    if (flags["11012"] && !next.some((m) => m.id === CHENDENG_ID)) {
      next = retire(next);
      if (next.length >= PARTY_LIMIT) return { party: next, archived };
      // 陈登若曾待命 / 进过档案区，仍沿用原记录，不重新造人覆盖装备。
      let m: Member | null = archived.find((x) => x.id === CHENDENG_ID) ?? null;
      if (m) archived = archived.filter((x) => x.id !== CHENDENG_ID);
      else {
        const c = [...data.characters.values()].find((x) => x.id === CHENDENG_ID);
        m = c ? makeMember(c.name, level, data) : null;
      }
      if (m) next = [...next, m];
    }
    return { party: next, archived };
  }, [makeMember]);

  const loadScene = useCallback(async (level: number, tag?: string, keepPrevious = true, at?: { x: number; y: number; dir: [number, number] } | null, destTag?: number | null) => {
    arrivalGuardRef.current = null;
    // 若上一次切场还在加载底图，不能静默 return：调用方（进活动/出门/传送/读档）已经关闭了面板或
    // 锁住输入，静默放弃会把玩家留在旧场景（例如点开始黄巾起义却仍显示大地图）。
    // 这里等待上一段切场收尾（最多 12s，超时强制收尾），再接着切到本次目标场景，后一次请求生效。
    if (sceneSwitchingRef.current) {
      const waitStart = Date.now();
      while (sceneSwitchingRef.current && Date.now() - waitStart < 12000) await sleep(60);
      if (sceneSwitchingRef.current) {
        sceneSwitchingRef.current = false;
        setSceneLoading(null);
      }
    }
    const d = currentData();
    const scene = d.scenes.find((s) => s.level === level) ?? d.scenes[0];
    if (!scene) return;
    const mapSrc = scene.map?.src;
    // 场景相关资源（队伍行走图、可见 NPC / 剧情武将的行走图与头像）和底图一起预载：进图后不再先空白再逐个冒出。
    const preScene = snapRef.current;
    const extraTask = preloadAssetPhases(
      sceneExtraAssetPhases(scene, d, { party: preScene.party ?? [], flags: preScene.flags ?? {}, chapter: preScene.chapter }),
      () => {},
      { budgetMs: 2600, perImageMs: 2400, concurrency: 6 },
    );
    if (mapSrc && !sceneImagePromises.has(mapSrc)) {
      // 随机挑一名带攻击帧的武将做加载动画；队伍、待命都没有时从全部武将数据里抽。
      const current = snapRef.current;
      const memberPool = [...(current.party ?? []), ...(current.reserve ?? []), ...(current.archived ?? [])]
        .filter((m) => Boolean(m.model) && attackSequenceForModel(m.model).length > 0);
      const charPool = [...d.characters.values()]
        .filter((c) => Boolean(c.modelTexture) && attackSequenceForModel(c.modelTexture).length > 0)
        .map((c) => ({ name: c.name, profile: c.profile ?? c.name, model: c.modelTexture }));
      const heroPool: { name: string; profile: string; model: string | null }[] = memberPool.length > 0 ? memberPool : charPool;
      const picked = heroPool[Math.floor(Math.random() * heroPool.length)]
        ?? { name: current.party?.[0]?.name ?? "刘备", profile: current.party?.[0]?.profile ?? "刘备", model: null };
      const loadingStartedAt = Date.now();
      resetSceneLoadPercent();
      setSceneLoading({ name: scene.name, heroName: picked.name, profile: picked.profile, model: picked.model });
      sceneSwitchingRef.current = true;
      try {
        try {
          // 再套一层总超时：底图/场景资源预载内部的任意 Promise 意外挂起（iOS Safari 的
          // decode()、流式读取等），也不能把 sceneSwitching 锁和加载遮罩永远留在屏幕上。
          await Promise.race([
            Promise.all([
              // 底图加载失败也不能吞掉整个切场：仍进入目标场景，由 SVG 兜底底纹先撑住画面。
              preloadSceneMapImage(mapSrc).catch((error) => {
                console.warn("场景底图加载失败，使用兜底画面继续切场", mapSrc, error);
              }),
              extraTask.catch(() => {}),
            ]).catch((error) => {
              console.warn("场景相关资源预加载失败，继续切场", error);
            }),
            sleep(7500),
          ]);
        } catch (error) {
          console.warn("场景相关资源预加载失败，继续切场", error);
        }
        // 让武将在进度条上完整跑一段，同时把 100% 进度条至少停留一瞬，避免加载完成瞬间遮罩就消失。
        await waitSceneLoadingAtLeast(loadingStartedAt);
      } finally {
        sceneSwitchingRef.current = false;
        setSceneLoading(null);
      }
    } else if (mapSrc) {
      void extraTask;
      try {
        await Promise.race([
          preloadSceneMapImage(mapSrc).catch((error) => {
            console.warn("场景底图预加载失败，继续切场", mapSrc, error);
          }),
          sleep(2500),
        ]);
      } catch (error) {
        console.warn("场景底图预加载失败，继续切场", mapSrc, error);
      }
    }
    const prev = snapRef.current;
    if (prev.scene && prev.scene.level !== level) {
      returnPosRef.current = { level: prev.scene.level, x: prev.x, y: prev.y, dir: prev.dir };
      // 原版 SceneManager.Transition 在 LoadSceneAsync 之前写：
      // PreviousSceneName = 当前场景名，PreviousSceneTag = 本次目标门 tag。
      prevSceneRef.current = {
        level: prev.scene.level,
        name: prev.scene.name.split("#")[0],
        tag: (tag ?? "").trim(),
      };
    }
    const placed = at
      ? {
          x: at.x,
          y: at.y,
          dir: (at.dir[0] !== 0 || at.dir[1] !== 0)
            ? at.dir
            : ([scene.level === 12 ? 0 : 0, scene.level === 12 ? 1 : -1] as [number, number]),
          perm: true,
        }
      : spawnFor(scene, tag, destTag);
    const spawn = { x: placed.x, y: placed.y };
    const faceDir: [number, number] = placed.dir;
    const token = ++currentSceneToken.current;
    autoEventToken.current = token;
    // 原版进场景后 `IsCanTriggerDoor=false`，但第一次 Move 完成即恢复，所以这里不再用
    // 围绕入口的大范围静默区（它会把小房间的出口永远盖住）；传送点触发半径收窄到一格。
    arrivalGuardRef.current = null;
    trailRef.current = seedVisiblePartyTrail(scene, spawn.x, spawn.y, faceDir, Math.max(0, prev.party.length - 1));
    followPosRef.current = trailRef.current.map((p) => ({ ...p }));
    // 换场景立即清掉旧场景的 NPC 漫步表，避免首帧按旧坐标画出“初始位置残留”。
    setNpcWalk({});
    npcWalkRef.current = {};
    mutate((s) => {
      const flags = repairStuckXingyangFlag(pruneInvalidEventFlags(s.flags, d.scenes), level);
      const storyParty = repairStoryParty(s.party, s.archived, flags, s.level, d);
      return {
      ...s,
      screen: "field",
      scene,
      sceneEpoch: s.sceneEpoch + 1,
      previousLevel: keepPrevious && s.scene && s.scene.level !== level ? s.scene.level : s.previousLevel,
      x: spawn.x,
      y: spawn.y,
      dir: faceDir,
      meetStep: 0,
      boat: null,
      eventPos: {},
      eventActors: {},
      flags,
      party: storyParty.party,
      archived: storyParty.archived,
      dialogue: null,
      panel: null,
      shop: null,
      coupon: null,
      room: null,
      battle: null,
      prologuePage: s.prologuePage,
      toast: null,
      };
    });
    setTimeout(() => runAutoEvents(scene, spawn, token), 520);
    if (scene.events.some((e) => e.chapter === chapterName(prev.chapter))) {
      // chapter is already correct; no forced jump.
    }
  }, [blockedAt, currentData, mutate, runAutoEvents, seedVisiblePartyTrail, spawnFor]);

  const loadSceneByName = useCallback(async (name: string, tag: string | undefined, type: number, destTag?: number | null) => {
    const current = snapRef.current;
    if (type === 2) {
      // 原版 TransitionPoint.TransitionType.SameScene（=2）：不换场景，只在当前场景里按 tag
      // 找 SceneTransitionDestination 再 `TeamMove.MoveTo` 过去。12006 战败回「冀州门前」
      // 走的就是这条（大地图 (99,139) 的那个传送点）。
      const dest = destinationFor(current.scene, tag, destTag);
      if (!dest) {
        toast(`找不到传送点：${tag ?? ""}`);
        return;
      }
      const faceDir: [number, number] = dest.dir && (dest.dir[0] !== 0 || dest.dir[1] !== 0) ? dest.dir : [0, -1];
      if (current.scene) trailRef.current = seedVisiblePartyTrail(current.scene, dest.pos[0], dest.pos[1], faceDir, Math.max(0, current.party.length - 1));
      followPosRef.current = trailRef.current.map((p) => ({ ...p }));
      mutate((s) => ({ ...s, x: dest.pos[0], y: dest.pos[1], dir: faceDir, meetStep: 0, boat: null, toast: null }));
      return;
    }
    if (type === 3) {
      // 原版 `TransitionPoint.TransitionType.PreviousScene`（=3）：
      //   sceneName = SceneManager.PreviousSceneName（离开的那个场景）
      //   tag       = SceneManager.PreviousSceneTag（进本场景时踩的那道门）
      // 场景资产里的 `newSceneName`（宿/武写「大地图」）和 `tag`（写「宿」「徐州」）
      // 都是占位，原版根本不读；按资产 tag 找门会落到城里「徐州」那道大地图出口，
      // 看起来就是「武店出门跑到宿/大地图」。
      const prev = prevSceneRef.current;
      const prevName = (prev?.name || current.scene?.previous || "").trim();
      const prevTag = (prev?.tag ?? "").trim();
      const d = currentData();
      // 离开的那个场景 level 是确定的，直接按 level 找回，避免同名旧场景
      // （徐州#25 宛城、徐州#30 洛阳……）在打分时盖过真正的徐州/民房。
      const exact = prev?.level != null ? d.scenes.find((s) => s.level === prev.level) : null;
      const target = exact ?? (prevName ? chooseScene(prevName, prevTag || undefined, undefined, prev?.level ?? current.previousLevel) : null);
      const back = returnPosRef.current;
      const level = target?.level ?? back?.level ?? current.previousLevel;
      if (!level) {
        toast(`找不到场景：${prevName || "上一场景"}`);
        return;
      }
      // 有对应入口门（含唯一入口兜底）就用门格，否则退回离开时的坐标。
      const hasGate = !!destinationFor(target, prevTag || undefined);
      await loadScene(
        level,
        prevTag || undefined,
        true,
        !hasGate && back && back.level === level ? { x: back.x, y: back.y, dir: back.dir } : null,
      );
      returnPosRef.current = null;
      return;
    }
    const target = chooseScene(name, tag);
    if (!target) {
      toast(`找不到场景：${name}`);
      return;
    }
    await loadScene(target.level, tag, true, null, destTag);
  }, [chooseScene, currentData, loadScene, seedVisiblePartyTrail, toast]);

  /* ------------------------------------------------------------------ */
  /* Dialogue                                                            */
  /* ------------------------------------------------------------------ */

  const talk = useCallback(async (name: string, profile: string | null, text: string, ask = false) => {
    return new Promise<boolean>((resolve) => {
      dialogResolve.current = resolve;
      mutate((s) => ({ ...s, dialogue: { name, profile, text, ask, choice: 0 } }));
    });
  }, [mutate]);

  const finishDialogue = useCallback((value: boolean) => {
    const resolve = dialogResolve.current;
    dialogResolve.current = null;
    // 关闭对话的那一次确认键不应立刻又去调查旁边的 NPC / 事件。
    suppressInteractUntil.current = performance.now() + 150;
    mutate((s) => ({ ...s, dialogue: null }));
    resolve?.(value);
  }, [mutate]);

  const dialogueRole = useCallback((roleId: number, ev: SceneEvent | null) => {
    const leader = snapRef.current.party[0];
    if (roleId === -1) return { name: leader?.name ?? "刘备", profile: leader?.profile ?? "刘备" };
    if (roleId === -100) return { name: "话外音", profile: null };
    // 空名 NPC（路人/兵士）用 NPC GameObject 上的名字，避免对话框标题空白。
    const fallbackName = npcNameFor(snapRef.current.scene?.level, ev?.id, ev?.pos) ?? null;
    if (ev && roleId >= 0 && roleId < ev.names.length) {
      const role = ev.names[roleId];
      return { name: role.name?.trim() || fallbackName || (leader?.name ?? "刘备"), profile: role.profile ?? null };
    }
    if (ev && ev.names.length > 0) {
      const role = ev.names[0];
      return { name: role.name?.trim() || fallbackName || (leader?.name ?? "刘备"), profile: role.profile ?? null };
    }
    return { name: fallbackName ?? leader?.name ?? "刘备", profile: leader?.profile ?? null };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Battle                                                              */
  /* ------------------------------------------------------------------ */

  const makeBattleUnits = useCallback((configEnemies: string[], formation: string, battleName?: string, wild = false, towerFloor = 0) => {
    const d = currentData();
    const s = snapRef.current;
    const ch = d.content.chapters.find((c) => c.id === s.chapter) ?? d.content.chapters[0];
    const battleStats = battleName ? d.content.enemyStats?.[battleName] : undefined;
    const ytRankPerk = s.ytCampaign?.active ? ytRankOf(s.ytCampaign.rank) : null;
    const rosterRanks = ytUniqueRanksFor([...s.party, ...s.reserve]);
    // 只有前 5 个战斗位参战；后 2 个待机位不上场，也不参与战斗胜利经验结算。
    const players: BattleUnit[] = s.party.slice(0, BATTLE_LIMIT).filter((m) => !m.dead).map((m, index) => {
      const st = memberCombatStats(m, m.level, rosterRanks[m.key]);
      const c = d.characters.get(m.name);
      const weapon = m.equipment[0] ? d.equipment.get(m.equipment[0]) : null;
      const weaponType = weapon?.weaponType ?? c?.weapon ?? 1;
      const skills = memberSkillsAtLevel(m, m.level);
      const ytTalent = s.ytCampaign?.active && s.ytCampaign.heroName === m.name ? s.ytCampaign.identity : null;
      return {
        key: `p${index}`,
        side: "player",
        name: m.name,
        charId: c?.id ?? m.id,
        profile: m.profile,
        // 原版战斗角色贴图取 `Character.modelTexture`；队伍项没带时按名字回填。
        model: m.model ?? d.characters.get(m.name)?.modelTexture ?? null,
        hp: m.hp,
        maxHp: m.maxHp,
        str: st.str,
        ler: st.ler,
        spd: ytTalent === "youxia" ? Math.round(st.spd * 1.05) : st.spd,
        atk: ytRankPerk && ytRankPerk.partyAtkPct > 0 ? Math.round(st.atk * (1 + ytRankPerk.partyAtkPct / 100)) : st.atk,
        def: ytRankPerk && ytRankPerk.partyDefPct > 0 ? Math.round(st.def * (1 + ytRankPerk.partyDefPct / 100)) : st.def,
        mp: c?.stats[1] ?? 0,
        weaponBits: c?.weapon ?? 0,
        terrainBits: c?.terrain ?? 0,
        skills,
        defending: false,
        attackTimes: weapon?.attackCount ?? ((weaponType & 16) !== 0 ? 2 : 1),
        hitRate: 92,
        critRate: st.crit,
        critPower: c?.critPower ?? 1.2,
        dodge: st.dodge,
        star: clampStar(m.star ?? 1),
      };
    });
    // 千层塔敌方等级从 Lv.1 开始逐层递增（最高 Lv.100），星级从 5★ 起步随层数提升，
    // 兵力 / 攻防由等级成长曲线 × 武将个体修正 × 星级 × 层数加成得到，伤害公式保持正常。
    const towerBonus = towerFloor > 0 ? towerBonusForFloor(towerFloor) : null;
    const towerLevel = towerFloor > 0 ? towerEnemyLevel(towerFloor) : null;
    // 计策与阵形适配：所有战斗里智力 ≥100 的智将都会按「我方等级 +5」以内的
    // 可习得池补齐谋略与阵形（千层塔额外限制原版敌将配表也不超过该池）。
    const casterCap = learnedAtLevel(d.content, s.level + 5);
    const enemies: BattleUnit[] = configEnemies.map((name, index) => {
      const storyReal = battleStats?.[index] ?? null;
      // 千层塔没有 battleName，按姓名回查原版 enemyStats，补齐敌将攻防、模型、谋略点、计策与可摆阵形。
      const towerReal = towerFloor > 0 ? towerEnemyStatForName(d, name) : null;
      const real = storyReal ?? towerReal;
      const characterName = real?.character ?? cleanEnemyGeneralName(name);
      const c = d.characters.get(characterName) ?? d.characters.get(name);
      const hpList = ch?.hpList ?? [];
      const chapterHp = hpList.length > 1
        ? hpList[Math.floor(Math.random() * (hpList.length - 1))]
        : (hpList[0] ?? 180);
      // 敌方部将星级：野外遭遇随机 1–ENEMY_MAX_STAR；
      // 黄巾战役敌将统一 5★ 起步、最高 12★（剧情战按 enemyStats.star，野外按章节区间 5–12★）；
      // 其余非野外剧情战固定当前最高星级；千层塔从 1★ 起步，随层数提升至 15★。
      const ytCampaignStar = !!s.ytCampaign?.active && !towerFloor;
      const enemyMinStar = ytCampaignStar ? YT_ENEMY_MIN_STAR : 1;
      const enemyMaxStar = ytCampaignStar ? YT_ENEMY_MAX_STAR : ENEMY_MAX_STAR;
      const storyStar = !wild && !towerFloor && storyReal && Number.isFinite(Number(storyReal.star))
        ? Math.max(enemyMinStar, Math.min(enemyMaxStar, Math.round(Number(storyReal.star))))
        : 0;
      const ytWildRange = wild && s.ytCampaign?.active ? ytWildStarRangeFor(s.ytCampaign.chapter) : null;
      const star = towerFloor > 0
        ? towerEnemyStarForFloor(towerFloor)
        : storyStar > 0
          ? storyStar
          : !wild
            ? enemyMaxStar
            : ytWildRange
              ? ytWildRange[0] + Math.floor(Math.random() * (ytWildRange[1] - ytWildRange[0] + 1))
              : enemyMinStar + Math.floor(Math.random() * (enemyMaxStar - enemyMinStar + 1));
      // 原版敌方谋略不是从角色可学表里挑的：BattleCharacterData.enemySkills 指向
      // EnemySkills 资产（含该敌将的谋略点与火 / 水 / 木 / 回复计策）。没有配表的
      // 杂兵才退回角色自身可学计策里等级最低的几手；千层塔智力 >100 的敌将统一走适配。
      const enemySkillSet = real?.enemySkills ? d.enemySkills.get(real.enemySkills) : undefined;
      const intel = Math.max(0, Number(c?.stats?.[5] ?? 0));
      const baseEnemySkills = enemySkillSet
        ? enemySkillSet.skills.filter((sk) => d.skills.has(sk))
        : (c?.skills ?? []).filter((sk) => (d.skills.get(sk)?.lv ?? 99) <= 3).slice(0, 4);
      const baseEnemyForms = (enemySkillSet?.formations ?? (real as { formations?: string[] } | null)?.formations ?? [])
        .filter((f) => d.formations.has(f));
      let skillNames: string[];
      let enemyForms: string[];
      let enemyMp: number;
      if (towerFloor > 0) {
        const kit = towerCasterKit(d, c, casterCap, enemySkillSet, true);
        skillNames = kit.skills;
        enemyForms = kit.formations;
        enemyMp = skillNames.length > 0 ? kit.mp : 0;
      } else if (intel >= 100) {
        // 智将适配不再局限于千层塔：所有战斗中智力 ≥100 的敌将都按等级池补齐计策与阵形，
        // 并保留原版 EnemySkills 配表里已有的谋略（不被等级上限裁掉）。
        const kit = towerCasterKit(d, c, casterCap, {
          name: enemySkillSet?.name ?? characterName,
          maxMp: enemySkillSet?.maxMp ?? (c?.stats[1] ?? 0),
          skills: baseEnemySkills,
          formations: baseEnemyForms,
        });
        skillNames = kit.skills;
        enemyForms = kit.formations;
        enemyMp = skillNames.length > 0 ? kit.mp : 0;
      } else {
        skillNames = baseEnemySkills;
        enemyForms = baseEnemyForms;
        enemyMp = skillNames.length > 0 ? (enemySkillSet?.maxMp ?? (c?.stats[1] ?? 0)) : 0;
      }
      const str = scaleByStar(c?.stats[4] ?? ch?.str ?? 55, star);
      const ler = scaleByStar(c?.stats[5] ?? ch?.ler ?? 30, star);
      const spd = scaleByStar(c?.stats[6] ?? ch?.spd ?? 30, star);
      // 剧情 / 野外沿用原版 enemyStats 或章节兜底：兵力先 ×10 再乘星级，攻防只乘星级。
      // 千层塔改用 towerEnemyAdaptedStats：按敌方等级 + 武将个体定位计算后再叠层数加成。
      const towerStats = towerBonus && towerLevel ? towerEnemyAdaptedStats(d, c, real, towerLevel, star, towerBonus) : null;
      const baseHp = real && real.maxHp >= 0 ? real.maxHp : (real ? chapterHp : Math.max(chapterHp, hpFor(c, d.hpLevels, s.level)));
      const maxHp = towerStats
        ? towerStats.hp
        : Math.max(1, Math.round(scaleByStar(baseHp * HP_MULT, star)));
      const baseAtk = Math.round(scaleByStar(real && real.atk >= 0 ? real.atk : (c?.stats[2] || ch?.attack || 15), star));
      const atkVal = towerStats ? towerStats.atk : Math.max(1, Math.round(baseAtk));
      const baseDef = Math.round(scaleByStar(real && real.def >= 0 ? real.def : (c?.stats[3] || ch?.defense || 10), star));
      const defVal = towerStats ? towerStats.def : Math.max(4, Math.round(baseDef));
      return {
        key: `e${index}`,
        side: "enemy",
        name: towerFloor > 0 ? (c?.name ?? characterName ?? name ?? "兵士") : (real?.name ?? cleanEnemyGeneralName(name) ?? "兵士"),
        profile: c?.profile ?? characterName,
        model: real?.model ?? c?.modelTexture ?? null,
        star,
        hp: maxHp,
        maxHp,
        str,
        ler,
        spd,
        atk: atkVal,
        def: defVal,
        mp: enemyMp,
        weaponBits: c?.weapon ?? 0,
        terrainBits: c?.terrain ?? 0,
        skills: skillNames,
        defending: false,
        attackTimes: ((c?.weapon ?? 0) & 16) !== 0 ? 2 : 1,
        hitRate: 92,
        critRate: towerFloor > 0
          ? Math.min(36, (c?.critRate ?? 10) + (towerBonus?.crit ?? 0))
          : Math.min(60, (c?.critRate ?? 10) + (towerBonus?.crit ?? 0)),
        critPower: c?.critPower ?? 1.2,
        dodge: towerFloor > 0
          ? Math.min(30, Math.max(0, Math.round(5 + Math.floor((c?.stats[6] ?? 30) / 30) + (towerBonus?.dodge ?? 0))))
          : Math.min(50, Math.max(0, Math.round(5 + Math.floor((c?.stats[6] ?? 30) / 30) + (towerBonus?.dodge ?? 0)))),
        towerFloor: towerFloor > 0 ? towerFloor : undefined,
        level: towerLevel ?? undefined,
        // 原版 `BattleCharacterData.cs:66`：EnemyFormations 优先取 enemySkills.formations，
        // 没有配表才退回 BattleCharacterData.formations。AI 的随机变阵就从这里挑。
        formations: enemyForms,
        // 原版 `BattleCharacterData.ConvertToCharacter`：EnemyPriorityAttackTargets = attackTargets 的 CharacterData.id。
        priorityTargets: (real?.attackTargets ?? []).map((t) => t.id).filter((id) => Number.isFinite(id)),
      };
    });
    return { players, enemies, formation };
  }, [currentData, memberCombatStats, memberSkillsAtLevel]);

  const battlePrompt = useCallback((unit: BattleUnit, menu: BattleState["menu"] = "command", skill: string | null = null) => {
    // 原版 StartCommand：轮到选择指令时当前武将 MoveTo(Front) 前进一格。
    if (menu === "command" && unit.hp > 0) unit.step = true;
    return new Promise<BattleAction>((resolve) => {
      battleResolve.current = resolve;
      mutate((s) => {
        if (!s.battle) return s;
        const aliveEnemies = s.battle.units.filter((u) => u.side === "enemy" && u.hp > 0).length;
        const alivePlayers = s.battle.units.filter((u) => u.side === "player" && u.hp > 0).length;
        let title = `${unit.name} 的行动`;
        if (menu === "attack") title = `攻击目标（敌 ${aliveEnemies}）`;
        if (menu === "skill") title = `${unit.name} 的计策`;
        if (menu === "item") title = "使用物品";
        if (menu === "general") title = "武将";
        if (menu === "target") title = "选择目标";
        // 原版 StartCommand：轮到选择指令时当前武将 MoveTo(Front) 前进一格。
        const units = menu === "command"
          ? s.battle.units.map((x) => (x.key === unit.key && x.hp > 0 ? { ...x, step: true } : x))
          : s.battle.units;
        return {
          ...s,
          battle: { ...s.battle, units, pending: unit.key, menu, cursor: 0, skill, item: null, menuTitle: title, log: [`${unit.name} 待命`, ...s.battle.log].slice(0, 8) },
        };
      });
    });
  }, [mutate]);

  const aliveCountsRef = useRef({ players: 0, enemies: 0 });
  /** 调试：记录战斗循环当前停在哪个阶段，供 `__kmState().battleStage` 排查「回合中途卡死」。 */
  const battleStageRef = useRef({ stage: "idle", detail: "", since: 0 });
  const setBattleStage = useCallback((stage: string, detail = "") => {
    battleStageRef.current = { stage, detail, since: Date.now() };
  }, []);

  const finishBattle = useCallback((result: number) => {
    battleLoopResolve.current?.(result);
    battleLoopResolve.current = null;
  }, []);

  /** 战斗结算卡：键盘 J/K 与鼠标点击走同一条关闭路径。 */
  const continueBattleOutcome = useCallback(() => {
    const resolve = battleEndResolve.current;
    battleEndResolve.current = null;
    resolve?.();
  }, []);

  /** 剧情战对白：原版 BattleDialogueDynamicScript 逐条等玩家按键。 */
  const continueBattleDialog = useCallback(() => {
    const resolve = battleLineResolve.current;
    battleLineResolve.current = null;
    resolve?.();
  }, []);

  /** 全军覆没卡：回到标题并清掉本场残留，键盘与点击都可离开。 */
  const leaveGameOver = useCallback(() => {
    try { sessionStorage.removeItem(`${savePrefix}live`); } catch { /* ignore */ }
    locked.current = false;
    moving.current = false;
    luaBusy.current = false;
    battleStarting.current = false;
    sceneSwitchingRef.current = false;
    navToken.current += 1;
    setBattleStartWipe(false);
    setSceneLoading(null);
    setBattleLoading(null);
    mutate((prev) => ({
      ...prev,
      screen: "title",
      scene: null,
      party: [],
      battle: null,
      gameoverReason: "",
      dialogue: null,
      panel: null,
      faded: false,
      boat: null,
      banner: null,
      shake: false,
    }));
  }, [mutate, savePrefix]);

  const consumeInventory = useCallback((name: string, count = 1) => {
    mutate((prev) => {
      const res = takeItemFromParty(prev.party, name, count);
      if (!res.taken) return prev;
      return { ...prev, party: res.party };
    });
  }, [mutate, takeItemFromParty]);

  const runBattle = useCallback(async (enemyNames: string[], config?: { money?: number; exp?: number; name?: string; wild?: boolean; towerFloor?: number }) => {
    const s = snapRef.current;
    if (battleStarting.current || s.battle) return;
    // 记录进场时的场景纪元：遇敌过渡的 1.5s 里若已读档 / 切场（sceneEpoch 变化），
    // 这次旧的遭遇战必须作废，绝不能醒来后把刚读入的存档画面顶回战斗场景。
    const startEpoch = s.sceneEpoch;
    battleStarting.current = true;
    try {
    const battleNames = enemyNames.length ? enemyNames : ["兵士", "兵士"];
    setBattleStage("preload", battleNames.join(","));
    const towerFloor = config?.towerFloor ?? 0;
    const { players, enemies } = makeBattleUnits(battleNames, s.formation, config?.name, !!config?.wild, towerFloor);
    const units = [...players, ...enemies];
    const battleDef = config?.name
      ? (dataRef.current?.content.battles.find((b) => b.name === config.name) as
          | { terrain?: number; formation?: string; property?: number }
          | undefined)
      : undefined;
    locked.current = true;
    // 原版 SceneManager.TransitionToBattle：先播 Battle_Start 环境音并显示遇敌动画 1.5s，
    // 再切到战斗场景，黑幕继续盖 0.5s 后收幕。
    gameAudio.playSe("/game-assets/kongming/se/Battle_Start.wav");
    setBattleStartWipe(true);
    // 本场战斗用到的图片（战场底纹、遇敌帧、敌我四态立绘、头像、计策特效帧）在遇敌动画这 1.5s 里并行预载：
    // 1.5s 内到齐就照原版节奏直接进战斗；没到齐则先收掉黑幕、改显示带阶段与百分比的战斗加载卡继续等，
    // 避免切到战斗屏后一片纯黑、图片迟迟不出现（冷缓存 / 慢网络时容易被当成黑屏卡死）。
    const battleAdviser = s.adviser == null ? null : s.party.find((m) => m.id === s.adviser) ?? null;
    const battleSkillNames = [
      ...(battleAdviser ? memberSkillsAtLevel(battleAdviser, s.level) : []),
      ...enemies.flatMap((u) => u.skills ?? []),
    ];
    resetBattleLoad();
    let preloadDone = false;
    // 立绘调色板染色也放进预载：进战斗屏前先把敌我待机两帧与战场精灵染好色（写入 tint 缓存），
    // 这样加载卡收掉后武将直接是着色状态，不会出现「加载动画结束了武将还是黑白未着色」。
    // 着色失败 / 超时都只是退回原图，不影响进战斗。
    const tintTask = (async () => {
      const palettes = dataRef.current?.palettes;
      if (!palettes) return;
      const jobs: Promise<unknown>[] = [];
      for (const u of units) {
        const palette = palettes.get(u.name) ?? palettes.get(u.profile ?? "") ?? null;
        if (!palette) continue;
        for (const src of [battleReadyFrameForModel(u.model, 0), battleReadyFrameForModel(u.model, 1), spriteForModel(u.model)]) {
          if (src) jobs.push(tintSprite(src, palette));
        }
      }
      await Promise.all(jobs);
    })().catch(() => undefined);
    const preloadTask = Promise.all([
      preloadAssetPhases(
        battleAssetPhases({
          units,
          terrainSrc: battleTerrainAsset(battleDef?.terrain),
          skillNames: battleSkillNames,
          data: dataRef.current,
        }),
        (percent, label) => publishBattleLoad(percent, label),
        { budgetMs: 5200, perImageMs: 3200, concurrency: 6 },
      ),
      Promise.race([tintTask, sleep(3200)]),
    ]).then(() => { preloadDone = true; });
    await sleep(1500);
    // 开场过渡期间被读档 / 切场 / 回标题打断：直接放弃这次战斗，不再切换 screen。
    if (!battleStarting.current || snapRef.current.sceneEpoch !== startEpoch || snapRef.current.screen !== "field") {
      setBattleStartWipe(false);
      return undefined;
    }
    if (!preloadDone) {
      setBattleStartWipe(false);
      setBattleLoading({
        heroName: players[0]?.name ?? s.party[0]?.name ?? "刘备",
        profile: players[0]?.profile ?? s.party[0]?.profile ?? "刘备",
        model: players[0]?.model ?? s.party[0]?.model ?? null,
        enemyName: battleNames[0] ?? "敌将",
        enemyCount: battleNames.length,
      });
      // 预载总超时兜底：预载流程异常 / 意外挂起时也照常进入战斗，不把玩家留在战斗加载卡上。
      await Promise.race([preloadTask.catch(() => {}), sleep(9000)]);
      // 预载期间同样可能被读档 / 切场 / 回标题打断。
      if (!battleStarting.current || snapRef.current.sceneEpoch !== startEpoch || snapRef.current.screen !== "field") {
        setBattleLoading(null);
        return undefined;
      }
      setBattleLoading(null);
    }
    mutate((prev) => ({
      ...prev,
      screen: "battle",
      battle: {
        units: units.map((u) => ({ ...u })),
        round: 1,
        log: [`${battleNames[0]} 出现了`],
        pending: null,
        menu: "command",
        cursor: 0,
        skill: null,
        menuTitle: "",
        intro: true,
        terrain: battleTerrainAsset(battleDef?.terrain),
        enemyFormation: battleDef?.formation ?? dataRef.current?.content.start.defaultFormation ?? "散开阵",
        bgm: kongmingBattleBgm(config?.name),
        fx: null,
      },
    }));
    await sleep(500);
    setBattleStartWipe(false);
    battleStarting.current = false;
    setBattleStage("intro", battleNames[0] ?? "");

    for (const name of [...new Set(battleNames)]) {
      mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, log: [`${name} 出现了`] } } : prev);
      await sleep(420);
    }
    await sleep(260);
    // 原版 BattleStart 只逐条显示「××出现了」后收起对话框，没有「战斗开始」这一句。
    mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, intro: false } } : prev);
    await sleep(240);

    // 原版 BattleInfo.conditionEvents：Start / TurnStart / TurnEnd 三段剧情脚本。
    const extra = config?.name ? dataRef.current?.battleEvents.get(config.name) : undefined;
    const resultPromise = new Promise<number>((resolve) => { battleLoopResolve.current = resolve; });
    const formation = dataRef.current?.formations.get(s.formation);
    let round = 1;
    let finished = false;
    let fled = false;
    let allOut = false;
    // 本场战斗每次「我方对敌方造成最后一击」记到出手武将名下，结算时累计进 Member.kills 用于职位评级。
    const killCounts = new Map<string, number>();
    const creditKill = (attacker: BattleUnit, target: BattleUnit, hpBefore: number) => {
      if (attacker.side !== "player" || target.side !== "enemy") return;
      if (hpBefore <= 0 || target.hp > 0) return;
      killCounts.set(attacker.name, (killCounts.get(attacker.name) ?? 0) + 1);
    };

    const updateUnits = (nextUnits: BattleUnit[]) => {
      aliveCountsRef.current = {
        players: nextUnits.filter((u) => u.side === "player" && u.hp > 0).length,
        enemies: nextUnits.filter((u) => u.side === "enemy" && u.hp > 0).length,
      };
      mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, units: nextUnits.map((u) => ({ ...u })), round } } : prev);
    };

    const addLog = (line: string) => {
      mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, log: [line, ...prev.battle.log].slice(0, 8) } } : prev);
    };

    /**
     * 原版 BattleDialogueInfo：index 0 用自定义 name，正数取我方第 N 人，负数取敌方第 |N| 人。
     * index 0 且 name 为空时用「——」占位（原版是旁白，不显示名字）。
     */
    const speakerOf = (line: { index: number; name: string }) => {
      if (line.index > 0) return units.filter((u) => u.side === "player")[line.index - 1]?.name ?? line.name;
      if (line.index < 0) return units.filter((u) => u.side === "enemy")[Math.abs(line.index) - 1]?.name ?? line.name;
      return line.name;
    };

    const showBattleLine = async (line: { index: number; name: string; text: string }) => {
      const done = new Promise<void>((resolve) => { battleLineResolve.current = resolve; });
      mutate((prev) => prev.battle
        ? { ...prev, battle: { ...prev.battle, dialog: { name: speakerOf(line) || "——", text: line.text } } }
        : prev);
      await done;
      mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, dialog: null } } : prev);
      await sleep(60);
    };

    /** 已由 BattleEndDynamicScript 强制给出的结果码；非 null 时不走胜负结算。 */
    let forced: number | null = null;

    /** 原版 BattleSystem.ExecuteEvents：按 type + turn 取出脚本，逐条执行。 */
    const runConditionEvents = async (when: string, turn: number) => {
      if (!extra) return;
      for (const ev of extra.events) {
        if (ev.when !== when) continue;
        if ((when === "turnStart" || when === "turnEnd") && ev.turn !== turn) continue;
        for (const sc of ev.scripts) {
          if (forced !== null) return;
          if (sc.kind === "talk") {
            for (const line of sc.lines ?? []) if (line.text) await showBattleLine(line);
          } else if (sc.kind === "dead") {
            const ids = sc.ids ?? [];
            if (!ids.length) continue;
            const d = dataRef.current;
            let hit = false;
            for (const u of units) {
              const cid = d?.characters.get(u.name)?.id;
              if (cid != null && ids.includes(cid) && u.hp > 0) {
                Object.assign(u, hpAfter(u, 0));
                hit = true;
              }
            }
            if (hit) {
              updateUnits(units);
              await sleep(300);
            }
          } else if (sc.kind === "addItems") {
            // 原版 BattleAddItemsDynamicScript：直接按 ItemSlot 放进队伍随身物品栏。
            const slots = sc.slots ?? [];
            if (!slots.length) continue;
            const missed: string[] = [];
            const d = dataRef.current;
            mutate((prev) => {
              let party = prev.party;
              for (const slot of slots) {
                if (!slot.item || slot.count <= 0) continue;
                const res = giveItemToParty(party, slot.item, slot.count);
                party = res.party;
                if (res.left > 0) missed.push(`${slot.item}×${res.left}`);
              }
              return { ...prev, party };
            });
            if (missed.length) toast(`随身物品栏已满，${missed.join("、")} 未能携带`);
            for (const slot of slots) if (d && slot.item) addLog(`获得 ${slot.item}×${slot.count}`);
          } else if (sc.kind === "addRole") {
            // 原版 BattleAddRoleDynamicScript：剧情战胜利演出中让指定武将入队。
            const ids = sc.roleIds ?? [];
            if (!ids.length) continue;
            const d = dataRef.current;
            if (!d) continue;
            const names = ids
              .map((id) => [...d.characters.values()].find((c) => c.id === id)?.name)
              .filter((n): n is string => Boolean(n));
            let changed = false;
            mutate((prev) => {
              const res = arrangeStoryParty(prev, ids, d, "add");
              if (!res.changed) return prev;
              changed = true;
              // 原版 TeamManager.JoinTeam 只对新入队武将 AutoEquip，不抢走其他队员随身物品栏里的奖励装备。
              const newIds = new Set(ids.filter((id) => !prev.party.some((m) => m.id === id)));
              const equipped = autoEquip(res.party, false, newIds);
              return { ...prev, party: equipped.party, reserve: res.reserve, archived: res.archived };
            });
            if (changed && names.length) {
              addLog(`${names.join("、")} 加入了队伍`);
              toast(`${names.join("、")} 加入了队伍`);
            }
            await sleep(220);
          } else if (sc.kind === "end") {
            forced = sc.type ?? 100;
            return;
          }
        }
      }
    };

    /**
     * 原版 SceneManager.TransitionFromBattle：结果码不作 0 时回原场景（Lua 的 Battle() 拿到该值），
     * 不播胜败结算卡。`failedKeepScene` 的战败还要把阵亡者 HP 置 1（原版 DeadCharacters.Hp = 1）。
     */
    const endForcedBattle = async (result: number) => {
      setBattleStage("forced", String(result));
      const keepHp = result === 100 && !!extra?.failedKeepScene;
      const partyAfter = snapRef.current.party
        .map((m) => {
          const u = units.find((x) => x.side === "player" && x.name === m.name);
          if (!u) return m;
          return { ...m, hp: u.hp, maxHp: u.maxHp, dead: u.hp <= 0 };
        })
        .map((m) => (keepHp && m.dead ? { ...m, hp: 1, dead: false } : m));
      mutate((prev) => ({ ...prev, party: partyAfter, battle: null, screen: "field", gameoverReason: "", toast: "" }));
      await sleep(360);
      locked.current = false;
      finishBattle(result);
      return result;
    };


    const unitIndex = (u: BattleUnit) => {
      const n = Number(u.key.slice(1));
      return Number.isFinite(n) ? n : 0;
    };
    const formationMag = (u: BattleUnit) => {
      // 原版 `BattleFormation.InitBuffs` 对双方都按 `Formation.Magnifications` 逐个武将加成；
      // 敌方阵形是 `BattleData.formation`（网页里是 battle.enemyFormation），战斗中途会被 AI 换掉。
      const name = u.side === "player"
        ? formation?.name ?? null
        : snapRef.current.battle?.enemyFormation ?? dataRef.current?.content.start.defaultFormation ?? null;
      const f = name ? dataRef.current?.formations.get(name) : null;
      const mag = f?.flatMags?.[unitIndex(u)];
      return { attack: mag?.attack ?? 1, getHurt: mag?.getHurt ?? 1 };
    };

    /** 黄巾起义「守土」天赋：乡土少年为护乡里而战，战役主角受伤 -5%。 */
    const applyYtGuard = (defender: BattleUnit, dmg: number) => {
      const yt = snapRef.current.ytCampaign;
      if (yt?.active && yt.identity === "xiangyong" && defender.side === "player" && defender.name === yt.heroName) {
        return Math.max(1, Math.floor(dmg * 0.95));
      }
      return dmg;
    };

    /** 原版 Hit.AttackDamage：离散 0.8/0.9/1.0/1.1/1.2，暴击倍率，防御减半。 */
    const damageOf = (attacker: BattleUnit, defender: BattleUnit, opts?: { crit?: boolean; hitIndex?: number }) => {
      const level = snapRef.current.level;
      const atk = Math.max(1, attacker.atk);
      const str = Math.max(1, attacker.str);
      const hp = Math.max(0, attacker.hp); // 兵力已整体 ×10，不能再按原版 16 位上限 65535 截断
      const def = Math.max(4, defender.def);
      const variance = [0.8, 0.9, 1.0, 1.1, 1.2][Math.floor(Math.random() * 5)] ?? 1;
      const critPower = opts?.crit ? attacker.critPower * ((opts.hitIndex ?? 0) % 2 === 0 ? 1.2 : 1.0) : 1;
      const guard = defender.defending ? 0.5 : 1;
      const attackMag = formationMag(attacker).attack;
      const hurtMag = formationMag(defender).getHurt;
      const base = attacker.side === "player"
        ? (atk * str * hp) * 20 / def * (1 + level / 100)
        : (atk * str * hp) * 10 / (def + level);
      return applyYtGuard(defender, Math.max(1, Math.floor((base * variance * critPower * attackMag * hurtMag * guard) / 10000)));
    };

    const skillDamage = (attacker: BattleUnit, defender: BattleUnit, sk: SkillData, groupFactor = 1) => {
      if (sk.damageCoef > 0) {
        // 兵力已整体 ×10；普攻公式随攻击者兵力同比放大，计策伤害也同比放大以保持比例。
        // 全体计策按「目标数 − 1」分摊，单体为全额。
        const raw = (sk.damageCoef * attacker.ler * HP_MULT) / 3200 * groupFactor;
        let dmg = raw * (0.85 + Math.random() * 0.3) * (1 + attacker.hp / Math.max(1, attacker.maxHp));
        // 千层塔与剧情 / 野外一致：计策伤害按正常公式结算，通过限制可用计策等级控制强度。
        return applyYtGuard(defender, Math.max(1, Math.round(dmg)));
      }
      return damageOf(attacker, defender, { crit: false });
    };
    /** 回复计策按施术者「武力与智力较高的一项」计算，全体按目标数分摊；保底 40×HP_MULT。 */
    const skillHeal = (attacker: BattleUnit, sk: SkillData, groupFactor = 1) => {
      const power = Math.max(attacker.str, attacker.ler);
      const base = Math.max(40 * HP_MULT, Math.round((sk.damageCoef || 800) * power / 2400) * HP_MULT);
      return Math.max(1, Math.round(base * groupFactor));
    };

    const hpAfter = (u: BattleUnit, nextHp: number): BattleUnit => ({ ...u, hp: clamp(Math.round(nextHp), 0, u.maxHp) });

    /**
     * 桌面版 `BattleCharacterMono.AttackAction`：按 `AttackSprites` 顺序每帧
     * 停 0.15s，播完恢复待机。这里把帧号挂到 battle.fx，由渲染层换图。
     */
    const setBattleFx = (fx: BattleFx | null) => {
      mutate((prev) => (prev.battle ? { ...prev, battle: { ...prev.battle, fx } } : prev));
    };

    const playAttackFx = async (actor: BattleUnit, target: BattleUnit) => {
      const sequence = attackSequenceForModel(actor.model);
      if (sequence.length === 0) return;
      const speed = Math.max(0.5, snapRef.current.speed);
      setBattleFx({ actor: actor.key, target: null, frame: null, hurt: false });
      for (const frame of sequence) {
        setBattleFx({ actor: actor.key, target: target.key, frame, hurt: false });
        await sleep(150 / speed);
      }
      setBattleFx(null);
    };

    /** 原版 `GetHurtShake`：受击方 +0.05 → -0.05 → 回正，共 9 帧。 */
    const playHurtFx = async (target: BattleUnit) => {
      const speed = Math.max(0.5, snapRef.current.speed);
      setBattleFx({ actor: null, target: target.key, frame: null, hurt: true });
      await sleep(150 / speed);
      setBattleFx(null);
    };

    /**
     * 原版 `BattleCharacterMono.GetHurt(AnimEffect, se)`：把 `effect.effectModel`
     * 挂到受术者身上播换帧动画，`animTime` 后销毁，再 `waitTime`（0.8s）结算。
     * 这里直接播从原版剪辑里导出的帧图。
     */
    const playSpellFx = async (targets: BattleUnit[], sk: SkillData) => {
      if (targets.length === 0) return;
      const speed = Math.max(0.5, snapRef.current.speed);
      // 原版按 Skill.animEffect 选特效；名字对不上时退回按属性（火/水/石/回复）兜底，
      // 保证任何汉化写法下攻击类计策都有演出（与战斗资源预载共用 spellEffectOfSkill）。
      const effect = spellEffectOfSkill(sk);
      const clip = effect ? SPELL_EFFECT_CLIP[effect] : undefined;
      // 原版 AnimEffect 的音效按法术属性走：火=Fire、水=Water、石=Stone，
      // 恢复/复活分别是 Heal / Resurrect，其它（嘲骂、策反）用 Skill。
      const isHealSpell = sk.property === 16 && !sk.resurrect;
      const se = sk.resurrect ? "Resurrect"
        : isHealSpell ? "Heal"
          : effect?.startsWith("Fire") ? "Fire"
            : effect?.startsWith("Water") ? "Water"
              : effect?.startsWith("Stone") ? "Stone"
                : sk.property === 5 ? "Fire"
                  : sk.property === 2 ? "Water"
                    : sk.property === 8 ? "Stone"
                      : "Skill";
      gameAudio.playSe(`/game-assets/kongming/se/${se}.wav`);
      if (!effect || !clip) {
        await sleep(SPELL_ANIM_TIME / speed);
        return;
      }
      const keys = targets.map((t) => t.key);
      const step = clip.duration * 1000 / clip.frames / speed;
      for (let frame = 0; frame < clip.frames; frame++) {
        setBattleFx({
          actor: null,
          target: targets[0].key,
          frame: null,
          hurt: false,
          spell: { effect, frame, heal: isHealSpell || !!sk.resurrect, name: sk.name, targets: keys },
        });
        await sleep(step);
      }
      const rest = SPELL_ANIM_TIME - clip.duration * 1000;
      if (rest > 0) await sleep(rest / speed);
      setBattleFx(null);
    };

    /**
     * 全体伤害计策：逐个目标播放计策动画帧、逐次延时结算战况（命中/抵抗/减伤/策返/伤害），
     * 前一个目标结算并更新血条后再播下一个。
     */
    const resolveSpellDamageSequentially = async (caster: BattleUnit, targets: BattleUnit[], sk: SkillData, groupFactor: number) => {
      const speed = Math.max(0.5, snapRef.current.speed);
      for (const t of targets) {
        if (t.hp <= 0 || caster.hp <= 0) continue;
        await playSpellFx([t], sk);
        if (Math.random() >= skillSuccessRate(sk, caster.ler, t.ler)) {
          addLog(`${caster.name} 施放 ${sk.name}，${t.name} 抵抗，计策落空`);
          updateUnits(units);
        } else {
          let dmg = skillDamage(caster, t, sk, groupFactor);
          // 减策计：2 回合内受到攻击类计策伤害减半。
          if ((t.spellGuardUntil ?? 0) >= round) dmg = Math.max(1, Math.round(dmg * 0.5));
          // 策返计：反弹一次攻击计策并消耗一次反弹次数。
          if ((t.reflectCharges ?? 0) > 0) {
            t.reflectCharges = (t.reflectCharges ?? 1) - 1;
            const real = Math.min(caster.hp, dmg);
            Object.assign(caster, hpAfter(caster, caster.hp - dmg));
            addLog(`${t.name} 的策返计反弹 ${sk.name}，${caster.name} 损失 ${real}`);
          } else {
            const hpBefore = t.hp;
            Object.assign(t, hpAfter(t, t.hp - dmg));
            creditKill(caster, t, hpBefore);
            addLog(`${caster.name} 施放 ${sk.name}，${t.name} 损失 ${dmg}`);
            if (hpBefore > 0 && t.hp <= 0) addLog(`${caster.name} 击杀 ${t.name}`);
          }
          updateUnits(units);
        }
        await sleep(260 / speed);
      }
    };

    /** 非伤害类计策的实际效果与持续回合（状态挂在 BattleUnit 上，避免只写战报不生效）。 */
    const applyAuxSkill = async (caster: BattleUnit, targets: BattleUnit[], sk: SkillData) => {
      const speed = Math.max(0.5, snapRef.current.speed);
      const defFormation = dataRef.current?.content.start.defaultFormation ?? "散开阵";
      const name = sk.name;
      for (const t of targets) {
        if (t.hp <= 0) continue;
        if (sk.hitRate < 10000 && Math.random() >= skillSuccessRate(sk, caster.ler, t.ler)) {
          addLog(`${caster.name} 使用 ${name}，${t.name} 抵抗，计策落空`);
          continue;
        }
        switch (name) {
          case "免击计": {
            t.attackSealUntil = Math.max(t.attackSealUntil ?? 0, round + 1);
            addLog(`${caster.name} 使用 免击计，${t.name} 的攻击 1 回合内无法奏效`);
            break;
          }
          case "免策计": {
            t.spellSealUntil = Math.max(t.spellSealUntil ?? 0, round + 1);
            addLog(`${caster.name} 使用 免策计，${t.name} 的计策 1 回合内无法奏效`);
            break;
          }
          case "减策计": {
            t.spellGuardUntil = Math.max(t.spellGuardUntil ?? 0, round + 2);
            addLog(`${caster.name} 使用 减策计，${t.name} 2 回合内受攻击计策伤害减半`);
            break;
          }
          case "烟遁计": {
            t.dodgeBuff = Math.max(t.dodgeBuff ?? 0, 20);
            t.dodgeBuffUntil = Math.max(t.dodgeBuffUntil ?? 0, round + 2);
            addLog(`${caster.name} 使用 烟遁计，${t.name} 2 回合内闪避 +20`);
            break;
          }
          case "策返计": {
            t.reflectCharges = (t.reflectCharges ?? 0) + 1;
            addLog(`${caster.name} 使用 策返计，${t.name} 可反弹 1 次攻击类计策`);
            break;
          }
          case "杀毒计": {
            t.poisonImmune = true;
            addLog(`${caster.name} 使用 杀毒计，${t.name} 获得百毒不侵`);
            break;
          }
          case "解策计":
          case "血路计": {
            t.attackSealUntil = 0;
            t.spellSealUntil = 0;
            t.skipUntil = 0;
            addLog(`${caster.name} 使用 ${name}，${t.name} 所中计策已解除`);
            break;
          }
          case "缩地计": {
            t.dodgeBuff = Math.max(t.dodgeBuff ?? 0, 30);
            t.dodgeBuffUntil = Math.max(t.dodgeBuffUntil ?? 0, round + 1);
            addLog(`${caster.name} 使用 缩地计，${t.name} 1 回合内闪避 +30`);
            break;
          }
          case "伪退计": {
            t.skipUntil = Math.max(t.skipUntil ?? 0, round + 1);
            addLog(`${caster.name} 使用 伪退计，${t.name} 被引诱出城，1 回合无法行动`);
            break;
          }
          case "叛离计": {
            creditKill(caster, t, t.hp);
            Object.assign(t, hpAfter(t, 0));
            addLog(`${caster.name} 使用 叛离计，${t.name} 已叛离出队伍`);
            break;
          }
          case "嘲骂计": {
            t.skipUntil = Math.max(t.skipUntil ?? 0, round + 1);
            addLog(`${caster.name} 使用 嘲骂计，${t.name} 被激怒冲出，1 回合无法行动`);
            break;
          }
          case "心乱计": {
            const lost = Math.min(t.mp, Math.max(0, Math.round(sk.damageCoef)));
            t.mp = Math.max(0, t.mp - lost);
            addLog(`${caster.name} 使用 心乱计，${t.name} 谋略点下降 ${lost}`);
            break;
          }
          case "暗杀计": {
            creditKill(caster, t, t.hp);
            Object.assign(t, hpAfter(t, 0));
            addLog(`${caster.name} 使用 暗杀计，${t.name} 被暗杀`);
            break;
          }
          case "疑心计": {
            t.skipUntil = Math.max(t.skipUntil ?? 0, round + 1);
            addLog(`${caster.name} 使用 疑心计，${t.name} 起疑，1 回合无法行动`);
            break;
          }
          case "离间计": {
            t.skipUntil = Math.max(t.skipUntil ?? 0, round + 1);
            addLog(`${caster.name} 使用 离间计，${t.name} 被离间，1 回合无法行动`);
            break;
          }
          case "缚杀计": {
            t.skipUntil = Math.max(t.skipUntil ?? 0, round + 1);
            addLog(`${caster.name} 使用 缚杀计，${t.name} 被束缚，1 回合无法行动`);
            break;
          }
          case "解阵计": {
            if (t.side === "enemy") {
              mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, enemyFormation: defFormation } } : prev);
            } else {
              mutate((prev) => ({ ...prev, formation: defFormation }));
            }
            addLog(`${caster.name} 使用 解阵计，${t.side === "enemy" ? "敌方" : "我方"}阵形被解除，退回${defFormation}`);
            break;
          }
          default: {
            // 其余辅助计策（含未在数据表中列出的状态）至少写入实际战报，不再只显示「受到效果」。
            addLog(`${caster.name} 使用 ${name}，${t.name} 受到效果`);
            break;
          }
        }
      }
      updateUnits(units);
      await sleep(260 / speed);
    };

    /** 原版 AttackExecuteCommand：按武器 AttackTimes 连击，92% 命中、暴击、防御减半。 */
    const performAttack = async (attacker: BattleUnit, target: BattleUnit) => {
      const speed = Math.max(0.5, snapRef.current.speed);
      if ((attacker.attackSealUntil ?? 0) >= round) {
        addLog(`${attacker.name} 受免击计影响，攻击无法奏效`);
        await sleep(220 / speed);
        return;
      }
      const attackTimes = Math.max(1, attacker.attackTimes);
      for (let hitIndex = 0; hitIndex < attackTimes; hitIndex++) {
        if (finished || !target || target.hp <= 0) break;
        await playAttackFx(attacker, target);
        const dodge = (target.dodge ?? 0) + ((target.dodgeBuffUntil ?? 0) >= round ? (target.dodgeBuff ?? 0) : 0);
        const isMiss = Math.random() * 100 >= Math.max(20, attacker.hitRate - dodge);
        if (isMiss) {
          gameAudio.play("miss");
          addLog(`${attacker.name} 攻击 ${target.name}，${(target.dodge ?? 0) > 0 ? `${target.name}闪避` : "失败"}`);
          await sleep(180 / Math.max(0.5, snapRef.current.speed));
          continue;
        }
        const isCrit = Math.random() * 100 < attacker.critRate;
        const dmg = damageOf(attacker, target, { crit: isCrit, hitIndex });
        const real = Math.min(dmg, target.hp);
        const hpBefore = target.hp;
        Object.assign(target, hpAfter(target, target.hp - dmg));
        creditKill(attacker, target, hpBefore);
        gameAudio.play(isCrit ? "crit" : "hit");
        if (target.hp <= 0) gameAudio.play("down");
        updateUnits(units);
        await playHurtFx(target);
        addLog(`${attacker.name}${isCrit ? (attacker.side === "player" ? "奋战" : "苦战") : ""} 攻击 ${target.name}，歼敌 ${real}`);
        if (hpBefore > 0 && target.hp <= 0) addLog(`${attacker.name} 击杀 ${target.name}`);
        updateUnits(units);
        await sleep(220 / Math.max(0.5, snapRef.current.speed));
      }
    };


    // 原版 BattleStart：打完「××出现了」后跑 Start 脚本；脚本给了 BattleEnd 就直接收场。
    setBattleStage("startEvent");
    await runConditionEvents("start", -1);
    if (forced !== null) return await endForcedBattle(forced);

    while (!finished) {
      // 兜底：任何回合开始前若已有一方全灭，立刻收场，绝不能带着全灭单位继续选择指令/空转。
      if (
        !units.some((u) => u.side === "player" && u.hp > 0)
        || !units.some((u) => u.side === "enemy" && u.hp > 0)
      ) {
        finished = true;
        break;
      }
      round;
      allOut = false;
      // 原版 BattleSystem.Executing：Turn++ 后先跑 TurnStart 脚本。
      setBattleStage("turnStart", `R${round}`);
      await runConditionEvents("turnStart", round);
      if (forced !== null) break;
      const commands = new Map<string, BattleAction>();
      let retreatAttempted = false;
      for (const u of units) u.defending = false;

      // 原版 SelectPlayerCommands：全队按队伍顺序选完指令，之后才统一结算。
      if (!allOut) {
        const selectable = units.filter((u) => u.side === "player" && u.hp > 0);
        for (const current of selectable) {
          if (finished) break;
          updateUnits(units);
          if ((current.skipUntil ?? 0) >= round) {
            addLog(`${current.name} 受计策影响，1 回合无法行动`);
            commands.set(current.key, { type: "defend" });
            continue;
          }
          setBattleStage("select", `${current.name} R${round}`);
          const action = await battlePrompt(current, "command");
          if (action.type === "offensive") {
            // 原版 IsOffensive 为真时 MoveTo 不生效：总攻前后全队都不前移。
            for (const u of units) u.step = false;
            updateUnits(units);
            allOut = true;
            break;
          }
          if (action.type === "flee") {
            retreatAttempted = true;
            if (Math.random() < 0.35) {
              gameAudio.play("flee");
              addLog("全军撤退成功");
              fled = true;
              finished = true;
            } else {
              gameAudio.play("lose");
              addLog("撤退失败");
            }
            break;
          }
          commands.set(current.key, action);
        }
      }

      if (finished) break;

      setBattleStage("execute", `R${round}`);
      // 原版 ExecuteCommands：TurnSpd = 速度 + [-15,16]，统一降序执行。
      const order = units
        .filter((u) => u.hp > 0)
        .map((u) => ({ u, turnSpd: u.spd + Math.floor(Math.random() * 31) - 15 }))
        .sort((a, b) => b.turnSpd - a.turnSpd);

      for (const { u: acting } of order) {
        if (finished) break;
        const current = units.find((u) => u.key === acting.key);
        if (!current || current.hp <= 0) continue;
        setBattleStage(current.side === "player" ? "playerAction" : "enemyAction", `${current.name} R${round}`);
        if (current.side === "player") {
          if (retreatAttempted) continue;
          const action: BattleAction | undefined = allOut ? { type: "attack" } : commands.get(current.key);
          if (!action) continue;
          if ((current.skipUntil ?? 0) >= round) {
            addLog(`${current.name} 无法行动`);
            updateUnits(units);
            await sleep(220 / Math.max(0.5, snapRef.current.speed));
            continue;
          }
          // 原版 ExecuteCommand.MoveToFront：非总攻执行指令前也先站到 Front。
          if (!allOut && current.hp > 0 && !current.step) {
            current.step = true;
            updateUnits(units);
            await sleep(120 / Math.max(0.5, snapRef.current.speed));
          }
          if (action.type === "attack") {
            const chosen = units.find((u) => u.key === action.target && u.side === "enemy" && u.hp > 0);
            const target = chosen ?? units.filter((u) => u.side === "enemy" && u.hp > 0)[0];
            if (target) await performAttack(current, target);
          } else if (action.type === "defend") {
            current.defending = true;
            gameAudio.play("guard");
            updateUnits(units);
            addLog(`${current.name} 防御`);
          } else if (action.type === "skill" && action.skill) {
            const sk = dataRef.current?.skills.get(action.skill);
            if (sk) {
              const ytNow = snapRef.current.ytCampaign;
              // 黄巾起义「符水」天赋：道童出身的战役主角施计 SP 消耗 -15%。
              const cost = ytHeroSkillCost(ytNow, current.name, sk.cost);
              if ((current.spellSealUntil ?? 0) >= round) {
                addLog(`${current.name} 的计策被免策计封印，无法施展`);
              } else if (snapRef.current.mp >= cost) {
                mutate((prev) => ({ ...prev, mp: prev.mp - cost }));
                const ourSide = !!(sk.heal || sk.resurrect);
                const isResurrect = !!sk.resurrect;
                const isHealSpell = sk.property === 16 && !isResurrect;
                // 免击 / 免策 / 心乱 / 暗杀 / 缚杀 / 解阵等也属于 property=32；
                // 陷阱计虽同为 32 但是伤害计策，仍走伤害公式与逐目标演出。
                const isAuxSpell = sk.property === 32 && !isResurrect && sk.name !== "陷阱计";
                const pool = units.filter((u) => {
                  if (isResurrect) return u.side === "player" && u.hp <= 0;
                  return u.side === (ourSide ? "player" : "enemy") && u.hp > 0;
                });
                const targets = action.all
                  ? pool
                  : [units.find((u) => u.key === action.target)].filter(Boolean) as BattleUnit[];
                const groupFactor = skillGroupFactor(targets.length, !!action.all);
                if (isAuxSpell) {
                  await playSpellFx(targets, sk);
                  await applyAuxSkill(current, targets, sk);
                } else if (isHealSpell || isResurrect) {
                  await playSpellFx(targets, sk);
                  const heal = skillHeal(current, sk, groupFactor);
                  for (const t of targets) {
                    if (Math.random() >= skillSuccessRate(sk, current.ler, t.ler)) {
                      addLog(`${current.name} 使用 ${sk.name}，${t.name} 抵抗，计策落空`);
                      updateUnits(units);
                      continue;
                    }
                    const amount = Math.min(heal, t.maxHp - t.hp);
                    Object.assign(t, hpAfter(t, isResurrect ? t.maxHp : t.hp + heal));
                    addLog(isResurrect
                      ? `${current.name} 使用 ${sk.name}，${t.name} 复归`
                      : `${current.name} 使用 ${sk.name}，${t.name} 恢复 ${Math.max(0, amount)}`);
                    updateUnits(units);
                  }
                } else {
                  await resolveSpellDamageSequentially(current, targets, sk, groupFactor);
                }
                updateUnits(units);
              } else {
                addLog("SP 不足，行动取消");
              }
            }
          } else if (action.type === "item" && action.item) {
            const itemName = action.item;
            const it = dataRef.current?.items.get(itemName);
            const kind = itemEffectKind(it);
            const players = units.filter((u) => u.side === "player");
            if (kind === "camp") {
              // 野营帐：全队存活武将兵力回满，并把共享 SP 回满。
              for (const p of players) {
                if (p.hp > 0) Object.assign(p, hpAfter(p, p.maxHp));
              }
              const maxMp = adviserMaxMpOf(snapRef.current.party, snapRef.current.adviser, snapRef.current.maxMp);
              mutate((prev) => ({ ...prev, mp: Math.max(maxMp, prev.maxMp) }));
              addLog(`${current.name} 使用 ${itemName}，全队兵力与 SP 已恢复`);
              consumeInventory(itemName);
            } else if (kind === "sp") {
              const maxMp = adviserMaxMpOf(snapRef.current.party, snapRef.current.adviser, snapRef.current.maxMp);
              const gain = Math.max(1, it?.damageCoef || 30);
              const before = snapRef.current.mp;
              const after = Math.min(Math.max(maxMp, snapRef.current.maxMp), before + gain);
              mutate((prev) => ({ ...prev, mp: Math.max(prev.mp, after) }));
              addLog(`${current.name} 使用 ${itemName}，全队恢复 ${Math.max(0, after - before)} 谋略点`);
              consumeInventory(itemName);
            } else {
              const chosen = units.find((u) => u.key === action.target && u.side === "player");
              if (chosen && kind !== "revive" && chosen.hp <= 0) {
                addLog(`${chosen.name} 已阵亡，只有招魂丹可以复活阵亡武将`);
              } else {
                const target = kind === "revive"
                  ? (chosen ?? players.find((u) => u.hp <= 0))
                  : (chosen && chosen.hp > 0 ? chosen : chosen ? undefined : players.find((u) => u.hp > 0));
                if (target) {
                  const revives = kind === "revive";
                  const before = target.hp;
                  if (revives && target.hp > 0) {
                    addLog(`${target.name} 尚未阵亡，无需招魂`);
                  } else if (!revives && target.hp >= target.maxHp) {
                    addLog(`${target.name} 兵力已满，无需使用`);
                  } else if (!revives && target.hp <= 0) {
                    addLog(`${target.name} 已阵亡，只有招魂丹可以复活阵亡武将`);
                  } else {
                    const heal = revives
                      ? target.maxHp
                      : Math.max(1, it && it.damageCoef > 0 ? it.damageCoef : 90 + snapRef.current.level * 12) * HP_MULT;
                    // 招魂丹最多复活并补充 4000 兵力；其他丹药/回复计策只作用存活武将。
                    const revivedHp = Math.min(target.maxHp, 4000);
                    Object.assign(target, hpAfter(target, revives ? revivedHp : target.hp + heal));
                    addLog(revives
                      ? `${current.name} 使用 ${itemName}，${target.name} 复归！兵力 ${target.hp}`
                      : `${current.name} 使用 ${itemName}，${target.name} 恢复 ${Math.max(0, target.hp - before)} 士兵`);
                    consumeInventory(itemName);
                  }
                }
              }
            }
            updateUnits(units);
          }
        } else {
          // 敌方行动同样先前进一格（原版 StartCommand / MoveToFront 对所有角色生效）。
          current.step = true;
          updateUnits(units);
          await sleep(240 / Math.max(0.5, snapRef.current.speed));
          const alivePlayers = units.filter((u) => u.side === "player" && u.hp > 0);
          if (alivePlayers.length === 0) {
            // 这里只是结束本回合的行动队列；必须同时标记 finished，否则会跳过战后死亡检查，
            // 下一回合对着一队 0 血单位无限空转，表现为「战斗胜利 / 战斗触发后卡死」。
            finished = true;
            break;
          }
          if ((current.skipUntil ?? 0) >= round) {
            addLog(`${current.name} 受计策影响，1 回合无法行动`);
            current.step = false;
            updateUnits(units);
            await sleep(240 / Math.max(0.5, snapRef.current.speed));
            continue;
          }
          // 原版 `AttackAI.Select`：`Character.EnemyPriorityAttackTargets` 非空时，先在
          // `playerTeamData.Characters` 里找第一个「在列表内且没阵亡」的，改打他
          // （神秘将军的 attackTargets = 颜良 / 文丑，所以只会打颜良 / 文丑）；
          // 找不到才回到默认的随机目标。
          let target = alivePlayers[Math.floor(Math.random() * alivePlayers.length)];
          if (current.priorityTargets && current.priorityTargets.length > 0) {
            const forced = alivePlayers.find((p) => p.charId != null && current.priorityTargets!.includes(p.charId));
            if (forced) target = forced;
          }
          // 原版 `AttackAI.Select`：谋略点为 0 或「力量决定普攻」命中时直接普攻；否则按血量档
          // 抽一次 `Random.Range(0, 16)`，落到哪一档就出哪一类行动（攻击计策 / 回复计策 /
          // 变阵 / 增益计策）。变阵要求全队 5 人存活且当前还是默认阵形。
          const data = dataRef.current;
          const aliveEnemyCount = units.filter((u) => u.side === "enemy" && u.hp > 0).length;
          const defaultFormation = data?.content.start.defaultFormation ?? "散开阵";
          let chosenSkill: string | null = null;
          let chosenFormation: string | null = null;
          if (current.mp > 0 && (current.spellSealUntil ?? 0) < round && Math.random() * (current.str + current.ler) >= current.str) {
            const affordable = (name: string) => (data?.skills.get(name)?.cost ?? 999) <= current.mp;
            const formations = (current.formations ?? [])
              .filter((f) => (data?.formations.get(f)?.cost ?? 999) <= current.mp);
            const attackSkills = current.skills.filter((name) => {
              const sk = data?.skills.get(name);
              return Boolean(sk) && affordable(name) && ((sk as SkillData).property & 14) !== 0;
            });
            const enemyHasInjured = units.some((u) => u.side === "enemy" && u.hp > 0 && u.hp < u.maxHp);
            const healSkills = current.skills.filter((name) => {
              const sk = data?.skills.get(name);
              return Boolean(sk) && affordable(name) && ((sk as SkillData).property & 16) !== 0 && enemyHasInjured;
            });
            const buffSkills = current.skills.filter((name) => {
              const sk = data?.skills.get(name);
              return Boolean(sk) && affordable(name) && ((sk as SkillData).property & 32) !== 0;
            });
            if (formations.length || attackSkills.length || healSkills.length || buffSkills.length) {
              const odds = ATTACK_AI_SELECTS[pickOne(attackAiSelectRow(current.hp, current.maxHp))]
                ?? ATTACK_AI_SELECTS[0];
              const roll = Math.floor(Math.random() * 16);
              if (roll < odds[0]) {
                chosenSkill = attackSkills.length ? pickOne(attackSkills) : null;
              } else if (roll < odds[1]) {
                chosenSkill = healSkills.length ? pickOne(healSkills) : null;
              } else if (roll < odds[2]) {
                const nowFormation = snapRef.current.battle?.enemyFormation ?? defaultFormation;
                if (formations.length && aliveEnemyCount === 5 && nowFormation === defaultFormation) {
                  chosenFormation = pickOne(formations);
                }
              } else {
                chosenSkill = buffSkills.length ? pickOne(buffSkills) : null;
              }
            }
          }
          if (chosenFormation) {
            // 原版 `FormationExecuteCommand.Execute`：先报「×× 摆起了 ××阵」，
            // 再让 `BattleFormation.InitPosition` 把全队挪到新阵位（网页按 enemyFormation 换列）。
            const f = data?.formations.get(chosenFormation);
            if (f) {
              // 原版 `FormationExecuteCommand`：`useTerrainProperty` 与战场 `TerrainProperty`
              // 不相交时摆阵失败，只报一句「该阵型不能在该地方使用」。
              const terrainOk = !f.useTerrain || ((battleDef?.property ?? 0) & f.useTerrain) !== 0;
              if (!terrainOk) {
                addLog(`${current.name} 摆阵失败 该阵型不能在该地方使用`);
                await sleep(760 / Math.max(0.5, snapRef.current.speed));
              } else {
                addLog(`${current.name} 摆起了 ${f.formationName || f.name}`);
                mutate((prev) => prev.battle
                  ? { ...prev, battle: { ...prev.battle, enemyFormation: f.name } }
                  : prev);
                updateUnits(units);
                await sleep(760 / Math.max(0.5, snapRef.current.speed));
              }
            }
          } else if (chosenSkill) {
            const sk = data?.skills.get(chosenSkill);
            if (sk) {
              if ((current.spellSealUntil ?? 0) >= round) {
                addLog(`${current.name} 的计策被免策计封印，无法施展`);
              } else {
                current.mp = Math.max(0, current.mp - sk.cost);
                updateUnits(units);
                if (sk.property === 16 && !sk.resurrect) {
                  const livingAllies = units.filter((u) => u.side === "enemy" && u.hp > 0);
                  const injured = livingAllies.filter((u) => u.hp < u.maxHp);
                  const pool = injured.length > 0 ? injured : livingAllies;
                  const lowest = pool.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
                  const healTargets = ((sk.targetScope & 1) !== 0 && pool.length > 1)
                    ? pool
                    : (lowest ? [lowest] : []);
                  if (healTargets.length > 0) {
                    const groupFactor = skillGroupFactor(healTargets.length, healTargets.length > 1);
                    await playSpellFx(healTargets, sk);
                    const heal = skillHeal(current, sk, groupFactor);
                    for (const enemy of healTargets) {
                      if (Math.random() >= skillSuccessRate(sk, current.ler, enemy.ler)) {
                        addLog(`${current.name} 施放 ${sk.name}，${enemy.name} 抵抗，计策落空`);
                        continue;
                      }
                      const amount = Math.min(heal, enemy.maxHp - enemy.hp);
                      Object.assign(enemy, hpAfter(enemy, enemy.hp + heal));
                      addLog(`${current.name} 使用 ${sk.name}，${enemy.name} 恢复 ${Math.max(0, amount)}`);
                      updateUnits(units);
                    }
                  }
                } else if (sk.property === 32 && sk.name !== "陷阱计") {
                  // 敌方辅助 / 控制计策：heal 标记表示作用在己方（增益），否则作用在我方（封印/减益）。
                  const auxOnAlly = !!sk.heal;
                  const rawPool = auxOnAlly
                    ? units.filter((u) => u.side === "enemy" && u.hp > 0)
                    : alivePlayers;
                  const allShape = sk.name === "解阵计" || sk.name === "伪退计" || (sk.targetScope & 1) !== 0;
                  const auxTargets = (allShape && rawPool.length > 1)
                    ? rawPool
                    : [auxOnAlly ? (rawPool[0] ?? current) : target];
                  await playSpellFx(auxTargets, sk);
                  await applyAuxSkill(current, auxTargets, sk);
                } else {
                  const groupTargets = ((sk.targetScope & 1) !== 0 && alivePlayers.length > 1)
                    ? alivePlayers
                    : [target];
                  const groupFactor = skillGroupFactor(groupTargets.length, groupTargets.length > 1);
                  await resolveSpellDamageSequentially(current, groupTargets, sk, groupFactor);
                }
              }
            }
          } else {
            await performAttack(current, target);
          }
        }
        // 原版 ExecuteCommand.MoveToOrigin：行动结束后退回原位。
        if (current.step) current.step = false;
        updateUnits(units);
        await sleep(allOut ? 180 / Math.max(0.5, snapRef.current.speed) : 300 / Math.max(0.5, snapRef.current.speed));
        const alivePlayers = units.filter((u) => u.side === "player" && u.hp > 0).length;
        const aliveEnemies = units.filter((u) => u.side === "enemy" && u.hp > 0).length;
                if (alivePlayers === 0 || aliveEnemies === 0) {
          finished = true;
          break;
        }
      }
      // 行动队列里若有 break / continue 跳过了逐次死亡检查，这里再统一确认一次胜负。
      if (
        !units.some((u) => u.side === "player" && u.hp > 0)
        || !units.some((u) => u.side === "enemy" && u.hp > 0)
      ) {
        finished = true;
      }
            // 原版 TurnEnd 在行动结算之后、下一回合之前执行；即使本回合已全灭也要跑
      // （2-神秘将军 就是靠第 1 回合的 TurnEnd 让颜良战强制撤退）。
      setBattleStage("turnEnd", `R${round}`);
      await runConditionEvents("turnEnd", round);
      if (forced !== null) break;
      if (finished) break;
      round++;
      for (const u of units) u.defending = false;
      updateUnits(units);
    }

    setBattleStage("outcome");
    if (forced !== null) return await endForcedBattle(forced);

        const win = units.some((u) => u.side === "player" && u.hp > 0) && !units.some((u) => u.side === "enemy" && u.hp > 0);
    const won = !fled && win;
    const escaped = fled;
    // 原版 isFailedNotBackToTitle：剧情战战败不改标题，结果码给 100 并回原场景。
    if (!won && !escaped && extra?.failedKeepScene) return await endForcedBattle(100);
    gameAudio.play(escaped ? "flee" : won ? "win" : "lose");
    const partyAfter = snapRef.current.party.map((m) => {
      const u = units.find((x) => x.side === "player" && x.name === m.name);
      const gainedKills = killCounts.get(m.name) ?? 0;
      const withKills = gainedKills > 0 ? { ...m, kills: (m.kills ?? 0) + gainedKills } : m;
      if (!u) return withKills;
      return { ...withKills, hp: u.hp, maxHp: u.maxHp, dead: u.hp <= 0 };
    });
    const towerReward = towerFloor > 0 ? towerRewardForFloor(towerFloor, snapRef.current.level) : null;
    const ytWin = snapRef.current.ytCampaign?.active ? snapRef.current.ytCampaign : null;
    // 黄巾主角职位只看其对敌方造成最后一击的累计击杀数，并按「同一职位仅一人」的任命结果同步；
    // 本场击杀入账后立即重算全队职位。
    const ranksBefore = ytWin ? ytUniqueRanksFor([...snapRef.current.party, ...snapRef.current.reserve]) : {};
    const ranksAfter = ytWin ? ytUniqueRanksFor([...partyAfter, ...snapRef.current.reserve]) : {};
    const ytHeroMember = ytWin ? partyAfter.find((m) => m.name === ytWin.heroName) : undefined;
    const ytRankNext = ytWin && ytHeroMember
      ? (ranksAfter[ytHeroMember.key] ?? ytRankForKills(ytHeroMember.kills ?? 0))
      : undefined;
    const ytRankWin = ytWin ? ytRankOf(ytRankNext ?? ytWin.rank) : null;
    const ytRankUp = !!(ytWin && ytRankNext && ytRankNext !== ytWin.rank && ytRankIndex(ytRankNext) > ytRankIndex(ytWin.rank));
    const rewardMoneyBase = won ? (towerReward
      ? towerReward.money
      : Math.max(20, (config?.money && config.money > 0 ? config.money : 0) + 30 + snapRef.current.level * 4)) : 0;
    const rewardExpBase = won ? (towerReward
      ? towerReward.exp
      : Math.max(12, config?.exp && config.exp > 0 ? config.exp : 8 + snapRef.current.level * 2)) : 0;
    // 黄巾起义职位特权：按位阶提高胜利金与经验（面板可见的军饷加成）。
    const rewardMoney = ytRankWin && ytRankWin.victoryGoldPct > 0
      ? Math.round(rewardMoneyBase * (1 + ytRankWin.victoryGoldPct / 100))
      : rewardMoneyBase;
    const rewardExp = ytRankWin && ytRankWin.victoryExpPct > 0
      ? Math.round(rewardExpBase * (1 + ytRankWin.victoryExpPct / 100))
      : rewardExpBase;
    // 各武将经验独立结算：只有前 5 个战斗位在胜利时获得经验并升级；第 6/7 位待机位及后备不升级。
    const expResults: { member: Member; learned: string[] }[] = partyAfter.map((m, idx) => {
      if (!(won && rewardExp > 0) || idx >= BATTLE_LIMIT) {
        return { member: { ...m, exp: m.exp ?? 0 }, learned: [] as string[] };
      }
      const res = addExp(rewardExp, m.level, m.exp ?? 0);
      const leveledMember = recalcHp(m, res.level);
      return {
        member: {
          ...leveledMember,
          level: res.level,
          exp: res.exp,
          skills: memberSkillsAtLevel(leveledMember, res.level),
        },
        learned: [...res.skills, ...res.formations],
      };
    });
    const learned = expResults
      .flatMap((r) => r.learned)
      .filter((name, i, all) => all.indexOf(name) === i);
    const partyLevel = expResults.map((r) => r.member);
    const leaderAfter = partyLevel[0];
    const leveled = {
      level: leaderAfter?.level ?? snapRef.current.level,
      exp: leaderAfter?.exp ?? snapRef.current.exp,
      skills: [] as string[],
      formations: [] as string[],
    };
    // 千层塔胜利：层数前进、记录本期最高层、每 5 层掉金仙丹、每 10 层掉剧情武将元神 ×5，并概率掉护腕 / 战靴 / 佩饰 1 档碎片。
    let soulsAfter = snapRef.current.souls;
    let soulFragmentsAfter = snapRef.current.soulFragments ?? {};
    let equipFragmentsAfter = snapRef.current.equipFragments ?? {};
    // 野外遭遇战胜利有概率掉落一件物品 / 道具，直接放进队伍随身物品栏（全队满格则不掉落）。
    let partyFinal = partyLevel;
    const drops: string[] = [];
    const d = dataRef.current;
    // 记录已战胜过的敌将，供野外遭遇提高再次遇到他们的概率。
    const defeatedNames = won
      ? Array.from(new Set(enemies.map((e) => cleanEnemyGeneralName(e.name)).filter((n) => n && !GENERIC_ENEMY_NAMES.has(n))))
      : [];
    if (won && config?.wild) {
      const drop = d ? rollWildDrop(d, snapRef.current.chapter) : null;
      if (drop) {
        const res = giveItemToParty(partyLevel, drop, 1);
        if (res.left === 0) {
          partyFinal = res.party;
          drops.push(drop);
        }
      }
      // 独立概率掉落 1 枚随机参战敌方（含杂兵）的元神碎片；同将集满 5 枚自动合成 1 个对应元神。
      const fragName = d
        ? pickWildSoulFragment(enemies.map((e) => e.name), (name) => d.characters.has(name))
        : null;
      if (fragName) {
        const fragCost = soulFragmentCostRef.current;
        const res = addSoulFragment(soulFragmentsAfter, soulsAfter, fragName, 1, fragCost);
        soulFragmentsAfter = res.fragments;
        if (res.gained > 0) {
          soulsAfter = res.souls;
          drops.push(`${fragName}元神碎片 ×1 → 合成「${fragName}」元神 ×${res.gained}`);
        } else {
          drops.push(`${fragName}元神碎片 ×1（${res.after}/${fragCost}）`);
        }
      }
    }
    let towerSeasonId = snapRef.current.towerSeason;
    let towerFloorNext = snapRef.current.towerFloor;
    let towerBestNext = snapRef.current.towerBest;
    if (won && towerFloor > 0 && d) {
      const season = towerSeasonNow(new Date(), gameActivitiesRef.current.tower);
      towerSeasonId = season.id;
      towerFloorNext = Math.min(TOWER_MAX_FLOOR, towerFloor + 1);
      towerBestNext = Math.min(TOWER_MAX_FLOOR, Math.max(towerFloor, towerBestInSeason(snapRef.current, season.id)));
      if (towerFloor % 5 === 0) {
        const res = giveItemToParty(partyFinal, "金仙丹", 1);
        if (res.left === 0) {
          partyFinal = res.party;
          drops.push("金仙丹 ×1");
        } else {
          drops.push("金仙丹（随身物品栏已满未发放）");
        }
      }
      const soulName = towerStorySoulForFloor(d, towerFloor);
      if (soulName) {
        soulsAfter = { ...soulsAfter, [soulName]: (soulsAfter[soulName] ?? 0) + 5 };
        drops.push(`${soulName}元神 ×5`);
      }
      // 千层塔概率掉落护腕 / 战靴 / 佩饰 1 档碎片（随机 1–5 个）；集满元神碎片合成门槛（共用）自动合成对应 1 档装备。
      const fragDrop = rollTowerEquipFragment();
      if (fragDrop) {
        const fragCost = sanitizeSoulFragmentCost(soulFragmentCostRef.current);
        const fragRes = addEquipFragment(equipFragmentsAfter, fragDrop.key, fragDrop.count, fragCost);
        equipFragmentsAfter = fragRes.fragments;
        let given = 0;
        for (let i = 0; i < fragRes.gained; i++) {
          const res = giveItemToParty(partyFinal, fragDrop.itemName, 1);
          if (res.left > 0) break;
          partyFinal = res.party;
          given += 1;
        }
        const kept = fragRes.after + (fragRes.gained - given) * fragCost;
        if (kept > 0) equipFragmentsAfter = { ...equipFragmentsAfter, [fragDrop.key]: kept };
        if (given > 0) {
          drops.push(`${fragDrop.fragmentName} ×${fragDrop.count} → 合成 ${fragDrop.itemName} ×${given}`);
        } else if (fragRes.gained > 0) {
          drops.push(`${fragDrop.fragmentName} ×${fragDrop.count}（物品栏已满，碎片 ${kept}/${fragCost} 暂存）`);
        } else {
          drops.push(`${fragDrop.fragmentName} ×${fragDrop.count}（${fragRes.after}/${fragCost}）`);
        }
      }
    }
    // 黄巾起义：胜利后「识途」天赋与职位特权叠加回复存活武将兵力；并概率掉落主角碎片（章节首领保底 2 片）。
    let ytHeroShardGain = 0;
    if (won && ytWin) {
      const healPct = (ytWin.identity === "liumin" ? 0.05 : 0) + (ytRankWin?.postHealPct ?? 0);
      if (healPct > 0) {
        partyFinal = partyFinal.map((m) => (
          !m.dead && m.hp > 0 ? { ...m, hp: Math.min(m.maxHp, m.hp + Math.ceil(m.maxHp * healPct)) } : m
        ));
      }
      ytHeroShardGain = rollYtHeroShardDrop(config?.name, Math.random);
      if (ytHeroShardGain > 0) {
        drops.push(`主角碎片 ×${ytHeroShardGain}（现 ${(ytWin.heroShards ?? 0) + ytHeroShardGain}）`);
      }
    }
    const outcomeTitle = towerFloor > 0
      ? `千层塔 · 第 ${towerFloor} 层`
      : config?.name?.replace(/^\d+-/, "") || "遭遇战";
    if (ytRankUp && ytRankNext) {
      drops.push(`职位晋升「${ytRankOf(ytRankNext).name}」（对敌最后一击 ${ytHeroMember?.kills ?? 0}）`);
    }
    if (won && ytWin) {
      for (const m of partyFinal) {
        if (m.name === ytWin.heroName) continue;
        const before = ranksBefore[m.key] ?? ytRankForKills(m.kills);
        const after = ranksAfter[m.key] ?? ytRankForKills(m.kills);
        if (ytRankIndex(after) > ytRankIndex(before)) {
          drops.push(`${m.name} 职位晋升「${ytRankOf(after).name}」（对敌最后一击 ${m.kills ?? 0}）`);
        }
      }
    }
    const ended = new Promise<void>((resolve) => { battleEndResolve.current = resolve; });
        mutate((prev) => ({
      ...prev,
      party: partyFinal,
      level: leveled.level,
      exp: leveled.exp,
      // 原版 TeamManager.LevelTo：升级重算等级上限，再按 MpRatio 抬当前谋略点，
      // 落到实际 SP 上限时仍受军师智力折算（MP setter 会夹到 AdviserMaxMp）。
      ...(() => {
        const nextLevelMax = maxMpForLevel(leveled.level);
        const oldMax = adviserMaxMpOf(prev.party, prev.adviser, prev.maxMp);
        const nextMax = adviserMaxMpOf(prev.party, prev.adviser, nextLevelMax);
        if (nextLevelMax === prev.maxMp) return { maxMp: prev.maxMp, mp: clamp(prev.mp, 0, nextMax) };
        const ratio = oldMax > 0 ? prev.mp / oldMax : 1;
        return { maxMp: nextLevelMax, mp: clamp(Math.round(nextMax * ratio), 0, nextMax) };
      })(),
      money: prev.money + rewardMoney,
      ...(ytWin && prev.ytCampaign
        ? {
            ytCampaign: {
              ...prev.ytCampaign,
              rank: (ytRankNext ?? prev.ytCampaign.rank) as YtCampaignState["rank"],
              heroShards: (prev.ytCampaign.heroShards ?? 0) + ytHeroShardGain,
            },
          }
        : {}),
      souls: soulsAfter,
      soulFragments: soulFragmentsAfter,
      equipFragments: equipFragmentsAfter,
      towerSeason: towerSeasonId,
      towerFloor: towerFloorNext,
      towerBest: towerBestNext,
      ...(defeatedNames.length > 0 ? { defeatedEnemies: Array.from(new Set([...(prev.defeatedEnemies ?? []), ...defeatedNames])).slice(-80) } : {}),
      battle: prev.battle ? {
        ...prev.battle,
        pending: null,
        menu: "command",
        result: won ? "win" : "lose",
        outcome: { kind: escaped ? "flee" : won ? "win" : "lose", title: outcomeTitle, money: rewardMoney, exp: rewardExp, level: leveled.level, learned, drops },
      } : null,
      log: [...prev.log, `${outcomeTitle}${escaped ? "撤退" : won ? "胜利" : "失败"}`].slice(-30),
    }));
    if (ytWin && ytRankNext && ytRankNext !== ytWin.rank && d) {
      registerYtHero(d, { ...ytWin, rank: ytRankNext });
    }
    if (ytRankUp && ytWin && ytRankNext) {
      toast(`职位晋升「${ytRankOf(ytRankNext).name}」 · 对敌最后一击 ${ytHeroMember?.kills ?? 0}`);
    }
    await ended;
    // 原版 BattleSystem.BattleEnd：胜利 1、撤退成功 -2、战败 0；
    // Lua 里常用 `if Battle() ~= 0 then`（如 11013 徐州失散），撤退也算非 0。
    const result = escaped ? -2 : won ? 1 : 0;
    if (result === 0) {
      // 黄巾起义战役战败：全员兵力回满、原地重来，战役进度（旗标/章节/队伍）完整保留。
      if (snapRef.current.ytCampaign?.active) {
        const st = snapRef.current;
        const retryLevel = st.scene?.level ?? 910;
        const retryTag = retryLevel === 914 ? "tent" : undefined;
        mutate((prev) => ({
          ...prev,
          screen: "field",
          battle: null,
          gameoverReason: "",
          party: prev.party.map((m) => ({ ...m, hp: m.maxHp, dead: false })),
          toast: null,
        }));
        await sleep(200);
        await loadScene(retryLevel, retryTag, false);
        prevSceneRef.current = null;
        returnPosRef.current = null;
        mutate((prev) => ({
          ...prev,
          toast: "兵败！兵力已回复，可重新挑战——战役进度保留",
        }));
        await sleep(300);
        locked.current = false;
        finishBattle(result);
        return result;
      }
      // 普通主线战败：回到当前区域皇宫休整。刘备等关键人物直接复活满血；
      // 其余阵亡武将保持阵亡状态，需在军帐中使用「招魂」类道具复活。
      mutate((prev) => ({
        ...prev,
        screen: "field",
        battle: null,
        gameoverReason: "",
        party: prev.party.map((m) => (m.dead ? (DEFEAT_REVIVE_NAMES.has(m.name) ? { ...m, hp: m.maxHp, dead: false } : m) : m)),
      }));
      const st = snapRef.current;
      const inYellowTurban = st.scene?.level === YELLOW_TURBAN_LEVEL;
      if (inYellowTurban) {
        // 活动战斗战败：退回进入活动前的场景休整（避免退回入口后开场自动事件立刻重复触发），
        // 活动内已平定的幕次旗标保留，可从活动面板重新进入继续挑战。
        const back = ytReturnRef.current ?? legacyYtChapter2Return(st);
        const targetLevel = back && back.level !== YELLOW_TURBAN_LEVEL
          ? back.level
          : st.previousLevel && st.previousLevel !== YELLOW_TURBAN_LEVEL
            ? st.previousLevel
            : 11;
        const targetScene = dataRef.current?.scenes.find((sc) => sc.level === targetLevel);
        const at = back && back.level === targetLevel ? { x: back.x, y: back.y, dir: back.dir } : undefined;
        ytReturnRef.current = null;
        await loadScene(targetLevel, undefined, false, at);
        mutate((prev) => ({
          ...prev,
          toast: `兵败！退回${targetScene?.name ?? "原场景"}休整——当前活动进度保留`,
        }));
      } else {
        const palace = palaceForDefeat(dataRef.current, st.scene, st.chapter);
        if (palace) {
          // 必须等宫殿底图与加载动画走完再结束战斗：否则剧情战会带着旧场景继续执行后续脚本，
          // 遮罩也会在切场中途被后续状态改动打断，表现为战败回宫加载异常。
          await loadScene(palace.level, undefined, false);
          mutate((prev) => ({
            ...prev,
            toast: `兵败！退回${palace.name}休整——刘备等关键武将已复位，其余阵亡武将需用「招魂」复活`,
          }));
        } else {
          mutate((prev) => ({ ...prev, toast: "兵败！" }));
        }
      }
      await sleep(300);
      locked.current = false;
      finishBattle(result);
      return result;
    }
    mutate((prev) => ({
      ...prev,
      screen: "field",
      battle: null,
      gameoverReason: "",
      // 结算卡的奖励已经写明，回城不再叠一条 toast，免得「战斗胜利 获得…」在行军画面停 2 秒。
      toast: "",
    }));
    await sleep(300);
    locked.current = false;
    finishBattle(result);
    return result;
    } catch (error) {
      // 战斗流程中途任何异常都不能把输入锁 / 开战锁 / 等待中的结算 Promise 永久挂起，
      // 否则后续移动、触发事件与新战斗会全部失灵，表现就是“触发战斗后卡死”。
      console.error("战斗流程异常，已恢复行军画面", error);
      setBattleStage("error", String(error).slice(0, 160));
      battleStarting.current = false;
      battleResolve.current = null;
      battleEndResolve.current = null;
      battleLineResolve.current = null;
      battleLoopResolve.current = null;
      heldKeys.current.clear();
      setBattleStartWipe(false);
      setBattleLoading(null);
      locked.current = false;
      mutate((prev) => ({
        ...prev,
        screen: "field",
        battle: null,
        dialogue: null,
        gameoverReason: "",
        toast: "战斗流程异常，已返回行军画面",
      }));
      return undefined;
    } finally {
      battleStarting.current = false;
      setBattleStartWipe(false);
      setBattleLoading(null);
    }
  }, [addExp, adviserMaxMpOf, arrangeStoryParty, autoEquip, battlePrompt, consumeInventory, finishBattle, giveItemToParty, legacyYtChapter2Return, loadScene, makeBattleUnits, memberSkillsAtLevel, mutate, recalcHp, setBattleStage, toast]);

  /**
   * 原版 TeamMove.CheckMeetEnemy：每走一格 MeetStep++；超过 30 格后按
   * min(MeetStep, MeetEnemyRatio) / 100 的概率遇敌，超过 90 格必遇。
   * Special 格（事件/传送点）不计遇敌。仅野外与洞窟参与。
   */
  const tryEncounter = useCallback((scene: Scene, x: number, y: number) => {
    const s = snapRef.current;
    // 剧情 / 战斗 / 弹窗 / 切场期间绝不能插入野外遭遇，否则会把正在进行的流程顶掉。
    if (s.screen !== "field" || s.dialogue || s.battle || s.panel || s.shop || s.coupon || s.room || locked.current || sceneSwitchingRef.current) return false;
    if (!scene.isWorld && !scene.isCave && !scene.wild) return false;
    const ytActive = s.ytCampaign?.active ? s.ytCampaign : null;
    const step = s.meetStep + 1;
    mutate((prev) => ({ ...prev, meetStep: step }));
    const special =
      scene.events.some((e) => {
        const walk = npcWalkRef.current[npcWalkKey(e)];
        const p = sceneEventPos(e, scene.level, s.eventPos, walk);
        return dist(p[0], p[1], x, y) < 0.8;
      }) ||
      scene.transitions.some((t) => dist(t.pos[0], t.pos[1], x, y) < 0.8);
    if (special) return false;
    if (step > 30 && Math.random() * 100 < Math.min(step, 5)) {
      mutate((prev) => ({ ...prev, meetStep: 0 }));
      const d = currentData();
      const ch = d.content.chapters.find((c) => c.id === s.chapter) ?? d.content.chapters[0];
      const alive = Math.max(1, s.party.slice(0, BATTLE_LIMIT).filter((m) => !m.dead).length);
      const roll = Math.floor(Math.random() * 100);
      let offset = -2;
      if (roll >= 85) offset = 2;
      else if (roll >= 65) offset = 1;
      else if (roll >= 35) offset = 0;
      else if (roll >= 15) offset = -1;
      const count = clamp(alive + offset, 1, 5);
      const chapterPool = (ytActive ? ytWildPoolFor(ytActive.chapter) : [...(ch?.generals ?? [])].map(cleanEnemyGeneralName)).filter(Boolean);
      const defeatedPool = s.defeatedEnemies.filter((n) => d.characters.has(n) && !GENERIC_ENEMY_NAMES.has(n));
      // 当前章节敌将 + 所有已战胜过的敌将（含千层塔里赢过的）都进入野外遭遇池。
      const pool = Array.from(new Set([...chapterPool, ...defeatedPool]));
      const remembered = pool.filter((n) => s.defeatedEnemies.includes(n));
      const picked: string[] = [];
      if (pool.length > 0 && (remembered.length > 0 ? Math.random() < 0.9 : Math.floor(Math.random() * 4) !== 0)) {
        // 已战胜过的敌将在野外再次遭遇的概率大幅提高：优先从记忆名单抽一名，再按加权概率补全。
        if (remembered.length > 0 && picked.length < count && Math.random() < 0.65) {
          const name = remembered[Math.floor(Math.random() * remembered.length)];
          picked.push(name);
          pool.splice(pool.indexOf(name), 1);
        }
        for (let i = 0; i < count && pool.length > 0; i++) {
          const rememberedNow = pool.filter((n) => s.defeatedEnemies.includes(n));
          const chance = rememberedNow.length > 0 ? 0.45 : 0.25;
          if (Math.random() < chance) {
            const source = rememberedNow.length > 0 && Math.random() < 0.7 ? rememberedNow : pool;
            const name = source[Math.floor(Math.random() * source.length)];
            picked.push(name);
            pool.splice(pool.indexOf(name), 1);
          }
        }
      }
      const terrain = scene.terrain ?? 2;
      let generic = terrain & 8 ? "海贼" : terrain & 0x14 ? "山贼" : "兵士";
      if (generic === "兵士" && ch && Math.random() * 100 < (ch.solidRatio ?? 0)) generic = ch.changeTo ?? generic;
      if (ytActive) {
        // 黄巾战役野外遭遇只抽黄巾系敌军，避免把主线徐州/荆州敌将带进战役。
        const ytGeneric: Record<string, string> = { c3: "黄巾符兵", c4: "黄巾祭兵", c5: "黄巾亲卫" };
        generic = ytGeneric[ytActive.chapter] ?? "黄巾斥候";
      }
      const enemies = [...picked];
      while (enemies.length < count) enemies.push(generic);
      void runBattle(enemies, { wild: true });
      return true;
    }
    return false;
  }, [currentData, mutate, runBattle]);

  /* ------------------------------------------------------------------ */
  /* Lua host                                                            */
  /* ------------------------------------------------------------------ */

  const luaBusy = useRef(false);

  // 仅本地调试：Playwright 里 `window.__kmBattle(["兵士","兵士"])` 直接拉一场战斗，
  // 用来核对战斗布局、战报与结算画面。
  useEffect(() => {
    if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
    const w = window as unknown as {
      __kmBattle?: (names: string[], battleName?: string, wild?: boolean, towerFloor?: number) => void;
      __kmTalk?: (name: string, profile: string | null, text: string) => void;
      __kmState?: () => unknown;
      __kmWalkTo?: (x: number, y: number) => Promise<string>;
      __kmNpcs?: () => unknown;
    };
    // battleName 用来拉一场带 `enemyStats` 的剧情战（含敌方谋略点与可摆阵形）。
    w.__kmBattle = (names, battleName, wild, towerFloor) => {
      if (towerFloor && towerFloor > 0) { void runBattle(names, { towerFloor }); return; }
      void runBattle(names, wild ? { wild: true } : battleName ? { name: battleName } : undefined);
    };
    w.__kmTalk = (name, profile, text) => { void talk(name, profile, text); };
    // 场景 NPC 体检：一次列出每个 when=2 事件是否可见、画在哪一格、离玩家多远。
    w.__kmNpcs = () => {
      const s = snapRef.current;
      const scene = s.scene;
      if (!scene) return [];
      const shop = shopNpcFor(scene.level);
      return scene.events
        .filter((e) => e.when === 2)
        .map((e) => {
          const walk = npcWalkRef.current[npcWalkKey(e)];
          const isShop = shop?.event === String(e.id);
          const p = isShop && shop
            ? shop.pos
            : sceneEventPos(e, scene.level, s.eventPos, walk);
          const dx = Math.abs(p[0] - s.x);
          const dy = Math.abs(p[1] - s.y);
          const d = Math.hypot(dx, dy);
          return {
            id: e.id,
            name: e.names[0]?.name ?? "",
            visible: eventVisible(e, s.flags, chapterName(s.chapter)),
            pos: p,
            walk: walk ? [walk.x, walk.y] : null,
            motion: Boolean(npcMotionFor(scene.level, e.id, e.pos)),
            dist: Math.round(d * 100) / 100,
            adjacent: (dx <= 1.05 && dy <= 1.05) || d < 1.1,
            shop: isShop,
          };
        });
    };
    // 渡口排查用：按 blockedAt 做四向 BFS 再逐格走，复现玩家真实走位。
    w.__kmWalkTo = async (tx: number, ty: number) => {
      const s = snapRef.current;
      const scene = s.scene;
      if (!scene) return "no-scene";
      const sx = Math.round(s.x);
      const sy = Math.round(s.y);
      const k = (x: number, y: number) => `${x},${y}`;
      const queue: [number, number][] = [[sx, sy]];
      const prev = new Map<string, [number, number]>();
      const seen = new Set([k(sx, sy)]);
      let found = sx === tx && sy === ty;
      while (queue.length && !found) {
        const [x, y] = queue.shift()!;
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as [number, number][]) {
          const nx = x + dx;
          const ny = y + dy;
          if (seen.has(k(nx, ny)) || blockedAt(scene, nx, ny)) continue;
          seen.add(k(nx, ny));
          prev.set(k(nx, ny), [dx, dy]);
          if (nx === tx && ny === ty) { found = true; break; }
          queue.push([nx, ny]);
        }
      }
      if (!found) return "unreachable";
      const steps: [number, number][] = [];
      let cx = tx;
      let cy = ty;
      while (!(cx === sx && cy === sy)) {
        const step = prev.get(k(cx, cy));
        if (!step) break;
        steps.push(step);
        cx -= step[0];
        cy -= step[1];
      }
      steps.reverse();
      const walkSceneLevel = snapRef.current.scene?.level;
    const walkStart = snapRef.current.screen;
    let stepsDone = 0;
    for (const [dx, dy] of steps) {
      const cur = snapRef.current;
      if (cur.screen !== "field" || cur.scene?.level !== walkSceneLevel || locked.current) break;
      await moveRef.current?.(dx, dy);
      stepsDone += 1;
      await new Promise((r) => setTimeout(r, 240));
      if (snapRef.current.scene?.level !== walkSceneLevel) break;
    }
    return `${snapRef.current.x},${snapRef.current.y} steps=${stepsDone}/${steps.length} start=${walkSceneLevel}/${walkStart}`;
    };
    // 渡口/事件排查用：导出当前章节、坐标与旗标，避免靠截图猜状态。
    w.__kmState = () => {
      const s = snapRef.current;
      const scene = s.scene;
      return {
        screen: s.screen,
        sceneLevel: scene?.level ?? null,
        sceneName: scene?.name ?? null,
        previousLevel: s.previousLevel,
        chapter: s.chapter,
        chapterName: chapterName(s.chapter),
        party: s.party.map((m) => ({
          name: m.name, id: m.id, hp: m.hp, maxHp: m.maxHp, dead: m.dead, star: m.star ?? 1,
          bag: m.bag, equipment: m.equipment, level: m.level, exp: m.exp ?? 0, kills: m.kills ?? 0,
        })),
        reserve: s.reserve.map((m) => ({ name: m.name, star: m.star ?? 1, bag: m.bag, equipment: m.equipment })),
        money: s.money,
        mp: s.mp,
        maxMp: s.maxMp,
        adviser: s.adviser,
        ytCampaign: s.ytCampaign ? {
          identity: s.ytCampaign.identity,
          active: s.ytCampaign.active,
          chapter: s.ytCampaign.chapter,
          heroName: s.ytCampaign.heroName,
          rank: s.ytCampaign.rank,
          grade: s.ytCampaign.grade,
          heroShards: s.ytCampaign.heroShards,
          companions: s.ytCampaign.companions,
          chapterRewards: s.ytCampaign.chapterRewards,
          clearCount: s.ytCampaign.clearCount,
        } : null,
        towerSeason: s.towerSeason,
        towerFloor: s.towerFloor,
        towerBest: s.towerBest,
        towerResetDate: s.towerResetDate ?? "",
        souls: s.souls,
        soulFragments: s.soulFragments ?? {},
        equipFragments: s.equipFragments ?? {},
        soulFragmentCost: soulFragmentCostRef.current,
        ytSeason: s.ytSeason,
        seasonSettled: s.seasonSettled ?? {},
        hanjuScene: s.hanjuScene,
        hanju: s.hanju ? {
          season: s.hanju.season,
          month: s.hanju.month,
          clock: s.hanju.clock,
          status: s.hanju.status,
          rewardClaimed: !!s.hanju.rewardClaimed,
          coins: s.hanju.coins,
          owners: hanjuCityCounts(s.hanju),
          cities: s.hanju.cities.map((c) => ({ id: c.id, owner: c.owner, defense: c.defense, incomeMul: c.incomeMul, recruitLeft: c.recruitLeft })),
          generals: hanjuPlayerGenerals(s.hanju).map((g) => ({ id: g.id, name: g.name, city: g.cityId, status: g.status, hp: g.hp, maxHp: g.maxHp, level: g.level, exp: g.exp, soldiers: g.soldiers, salary: g.salary })),
          marches: s.hanju.marches.map((m) => ({ id: m.id, generalId: m.generalId, faction: m.faction, path: m.path, targetCityId: m.targetCityId })),
          pendingBattle: s.hanju.pendingBattle ? { id: s.hanju.pendingBattle.id, kind: s.hanju.pendingBattle.kind, round: s.hanju.pendingBattle.round, result: s.hanju.pendingBattle.result, units: s.hanju.pendingBattle.units.map((u) => ({ key: u.key, side: u.side, kind: u.kind, name: u.name, level: u.level, hp: u.hp, maxHp: u.maxHp })) } : null,
          lastBattleReward: s.hanju.lastBattleReward ?? null,
          festival: s.hanju.festival ? { month: s.hanju.festival.month, stage: s.hanju.festival.stage, cursor: s.hanju.festival.cursor, events: s.hanju.festival.events.length } : null,
          domestic: s.hanju.domestic ? { month: s.hanju.domestic.month, salaryTotal: s.hanju.domestic.salaryTotal } : null,
        } : null,
        defeatedEnemies: s.defeatedEnemies,
        battleOutcome: s.battle?.outcome ?? null,
        battleUnits: s.battle?.units.map((u) => ({
          side: u.side, name: u.name, star: u.star, hp: u.hp, maxHp: u.maxHp,
          atk: u.atk, def: u.def, str: u.str, mp: u.mp, skills: u.skills, formations: u.formations ?? [],
        })) ?? null,
        shopTier: s.shopTier,
        x: s.x,
        y: s.y,
        dir: s.dir,
        eventActors: s.eventActors ?? {},
        locked: locked.current,
        moving: moving.current,
        sceneSwitching: sceneSwitchingRef.current,
        battleStarting: battleStarting.current,
        luaBusy: luaBusy.current,
        panel: s.panel,
        dialogue: s.dialogue,
        flags: Object.keys(s.flags).sort(),
        arrivalGuard: arrivalGuardRef.current,
        neighbors: scene
          ? [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({
              at: [s.x + dx, s.y + dy],
              blocked: blockedAt(scene, Math.round(s.x + dx), Math.round(s.y + dy)),
            }))
          : [],
        boat: (s as { boat?: unknown }).boat ?? null,
        battleStage: { ...battleStageRef.current, ageMs: battleStageRef.current.since ? Date.now() - battleStageRef.current.since : 0 },
        battle: s.battle ? {
          round: s.battle.round,
          dialog: s.battle.dialog ?? null,
          outcome: s.battle.outcome?.kind ?? null,
          drops: s.battle.outcome?.drops ?? [],
          // 排查「回合中途卡死」用：把等待输入 / 菜单 / 演出状态一起导出。
          pending: s.battle.pending ?? null,
          menu: s.battle.menu,
          cursor: s.battle.cursor,
          skill: s.battle.skill ?? null,
          item: s.battle.item ?? null,
          allTargets: !!s.battle.allTargets,
          intro: !!s.battle.intro,
          fx: s.battle.fx ? { actor: s.battle.fx.actor ?? null, target: s.battle.fx.target ?? null, hurt: !!s.battle.fx.hurt, frame: s.battle.fx.frame ?? null, spell: s.battle.fx.spell ? `${s.battle.fx.spell.effect}#${s.battle.fx.spell.frame}` : null } : null,
          enemyFormation: s.battle.enemyFormation ?? null,
          units: s.battle.units.map((u) => ({ key: u.key, side: u.side, name: u.name, star: u.star, hp: u.hp, maxHp: u.maxHp, str: u.str, atk: u.atk, def: u.def, step: !!u.step })),
          log: s.battle.log.slice(0, 8),
        } : null,
        events: (scene?.events ?? [])
          .filter((e) => e.when === 3 || e.when === 1)
          .map((e) => ({
            id: e.id,
            when: e.when,
            pos: e.pos,
            visible: eventVisible(e, s.flags, chapterName(s.chapter)),
          }))
          .filter((e) => Math.abs(e.pos[0] - s.x) <= 3 && Math.abs(e.pos[1] - s.y) <= 3),
      };
    };
  }, [blockedAt, runBattle, talk]);

  const executeLua = useCallback(async (ev: SceneEvent | null) => {
    const d = currentData();
    if (!ev?.id) return false;
    if (isCouponEventId(ev.id)) {
      if (ev.id.endsWith("r")) {
        await talk("掌柜", "券商", `寄存物品、取回物品，都可在右柜台办理。\n常驻武将招募已移至顶部「召唤」，单抽 ${GACHA_SINGLE_COST} 金 · 十连 ${GACHA_TEN_COST} 金。`);
        mutate((prev) => ({
          ...prev,
          room: { storageMode: "deposit", cursor: 0, member: 0, note: null },
        }));
        return true;
      }
      await talk("券商", "券商", "欢迎光临券房。孔明券、军资换 tcr，都在这里办。");
      openCouponRef.current?.();
      return true;
    }
    const source = d.lua[`${ev.id}.lua`];
    if (!source) {
      if (ev.names.length) {
        const fallbackName = npcNameFor(snapRef.current.scene?.level, ev.id, ev.pos);
        await talk(ev.names[0].name?.trim() || fallbackName || "村民", ev.names[0].profile, "……");
      }
      return false;
    }
    const leader = () => snapRef.current.party[0];
    const addFlag = (key: string) => mutate((prev) => ({ ...prev, flags: { ...prev.flags, [key]: true } }));
    const setEventPosition = (x: number, y: number) => {
      if (!ev?.id) return;
      const level = snapRef.current.scene?.level;
      const childRoot = eventChildrenFor(level, ev.id)?.root ?? null;
      const old: [number, number] = snapRef.current.eventPos[ev.id]
        ?? childRoot
        ?? npcStartPos(level, ev.id)
        ?? [ev.pos[0], ev.pos[1]];
      const dx = x - old[0];
      const dy = y - old[1];
      mutate((prev) => {
        let actors = prev.eventActors ?? {};
        const prefix = `${ev.id}#`;
        if ((dx !== 0 || dy !== 0) && Object.keys(actors).some((k) => k.startsWith(prefix))) {
          const shifted: Snap["eventActors"] = {};
          for (const [k, a] of Object.entries(actors)) {
            if (!k.startsWith(prefix)) { shifted[k] = a; continue; }
            shifted[k] = {
              ...a,
              ...(typeof a.x === "number" ? { x: a.x + dx } : {}),
              ...(typeof a.y === "number" ? { y: a.y + dy } : {}),
            };
          }
          actors = shifted;
        }
        return { ...prev, eventPos: { ...prev.eventPos, [ev.id!]: [x, y] }, eventActors: actors };
      });
    };
    const actorKey = (idx: number) => `${ev?.id ?? ""}#${idx}`;
    const rootActorKey = () => `${ev?.id ?? ""}#__root`;
    const setRootEventActor = (patch: { dir?: [number, number]; moving?: boolean }) => {
      if (!ev?.id) return;
      const key = rootActorKey();
      mutate((prev) => ({
        ...prev,
        eventActors: {
          ...(prev.eventActors ?? {}),
          [key]: { ...((prev.eventActors ?? {})[key] ?? {}), ...patch },
        },
      }));
    };
    const setEventActor = (idx: number, patch: { x?: number; y?: number; dir?: [number, number]; active?: boolean; moving?: boolean }) => {
      if (!ev?.id) return;
      const key = actorKey(idx);
      mutate((prev) => ({
        ...prev,
        eventActors: {
          ...(prev.eventActors ?? {}),
          [key]: { ...((prev.eventActors ?? {})[key] ?? {}), ...patch },
        },
      }));
    };
    const moveCurrentEvent = async (positions: number[][]) => {
      if (!ev?.id) return;
      for (const target of positions) {
        if (!target || target.length < 2) continue;
        const walkStart = npcWalkRef.current[npcWalkKey(ev)];
        const start = snapRef.current.eventPos[ev.id]
          ?? (walkStart ? [walkStart.x, walkStart.y] as [number, number] : undefined)
          ?? npcStartPos(snapRef.current.scene?.level, ev.id)
          ?? [ev.pos[0], ev.pos[1]];
        const tx = Number(target[0]);
        const ty = Number(target[1]);
        const span = Math.hypot(tx - start[0], ty - start[1]);
        const duration = Math.max(280, Math.min(980, Math.max(120, span * 78)));
        // 先转向行进方向并切走动帧；走到终点再停步，避免整段平移面朝固定方向。
        setRootEventActor({ dir: dirVectorBetween(tx - start[0], ty - start[1]), moving: true });
        await animateRaf(duration, (t) => {
          setEventPosition(start[0] + (tx - start[0]) * t, start[1] + (ty - start[1]) * t);
        }, 350);
        setEventPosition(tx, ty);
      }
      setRootEventActor({ moving: false });
    };
    const moveEventChild = async (idx: number, positions: number[][], lastHidden = false) => {
      if (!ev?.id) return;
      const level = snapRef.current.scene?.level;
      const actor = snapRef.current.eventActors?.[actorKey(idx)];
      const childSet = eventChildrenFor(level, ev.id);
      const rootNow = snapRef.current.eventPos[ev.id] ?? childSet?.root ?? [ev.pos[0], ev.pos[1]];
      const childBase = childSet?.children[idx]?.pos ?? [ev.pos[0], ev.pos[1]];
      const initialRoot = childSet?.root ?? [0, 0];
      const initial: [number, number] = [
        childBase[0] + (rootNow[0] - initialRoot[0]),
        childBase[1] + (rootNow[1] - initialRoot[1]),
      ];
      let from: [number, number] = [actor?.x ?? initial[0], actor?.y ?? initial[1]];
      for (const target of positions) {
        if (!target || target.length < 2) continue;
        const tx = Number(target[0]);
        const ty = Number(target[1]);
        const span = Math.hypot(tx - from[0], ty - from[1]);
        const duration = Math.max(280, Math.min(980, Math.max(120, span * 78)));
        setEventActor(idx, { dir: dirVectorBetween(tx - from[0], ty - from[1]), moving: true });
        await animateRaf(duration, (t) => {
          setEventActor(idx, { x: from[0] + (tx - from[0]) * t, y: from[1] + (ty - from[1]) * t });
        }, 350);
        setEventActor(idx, { x: tx, y: ty });
        from = [tx, ty];
      }
      if (lastHidden) setEventActor(idx, { active: false, moving: false });
      else setEventActor(idx, { moving: false });
    };
    /**
     * 原版 `LuaBridge.BoatMoveTo`：隐藏整支队伍，镜头改跟 CurrentNPC（渡口那条船），
     * 船自己按航点 SmoothMoveTo，结束后 `TeamMove.MoveTo(最后一个航点)` 再放出队伍。
     *
     * 船的位置直接写在事件 NPC 上（渲染时就是场景里那条 `strip: "船"` 的 NPC），
     * `snap.boat` 只承担 `IsBoating` 的职责：隐藏队伍、镜头跟船，不再额外画一只精灵。
     */
    const moveBoat = async (positions: number[][]) => {
      const path = positions.filter((p) => Array.isArray(p) && p.length >= 2);
      if (path.length === 0 || !ev?.id) return;
      const boatId = npcWalkKey(ev);
      let from: [number, number] =
        snapRef.current.eventPos[ev.id] ?? npcStartPos(snapRef.current.scene?.level, ev.id) ?? [ev.pos[0], ev.pos[1]];
      const boatState = (x: number, y: number, dirX: number, dirY: number) => ({
        x, y, active: true, visible: false, dirX, dirY,
      });
      /**
       * 船本身就是那条 `strip: "船"` 的 NPC，场景里的位置取 `npcWalk[npcId]` 而不是
       * `eventPos`（`entry` 的坐标是 `npcWalk ?? eventPos ?? pos`）。只写 `eventPos`
       * 的话镜头跟到海上、船还留在原渡口，画面只剩一片海。
       */
      const setBoatPos = (bx: number, by: number, dir: [number, number]) => {
        const rx = Number(bx.toFixed(2));
        const ry = Number(by.toFixed(2));
        setEventPosition(rx, ry);
        setNpcWalk((prev) => ({
          ...prev,
          [boatId]: { ...(prev[boatId] ?? { wait: 0 }), x: rx, y: ry, dir, wait: 0 },
        }));
        npcWalkRef.current = {
          ...npcWalkRef.current,
          [boatId]: { ...(npcWalkRef.current[boatId] ?? { wait: 0 }), x: rx, y: ry, dir, wait: 0 },
        };
      };
      mutate((prev) => ({ ...prev, boat: boatState(from[0], from[1], 0, 0) }));
      for (const target of path) {
        const tx = Number(target[0]);
        const ty = Number(target[1]);
        const span = Math.hypot(tx - from[0], ty - from[1]);
        // 原版 SmoothMoveTo 是匀速飘过去的；按每格约 55ms 折算，跨海 70 多格要 4 秒左右。
        const duration = Math.min(12000, Math.max(260, span * 55));
        const start = from;
        const segX = tx - start[0];
        const segY = ty - start[1];
        const sideways = Math.abs(segX) >= Math.abs(segY);
        const dirX = sideways ? (Math.sign(segX) || -1) : 0;
        const dirY = sideways ? 0 : (Math.sign(segY) || 1);
        await animateRaf(duration, (t) => {
          const bx = start[0] + segX * t;
          const by = start[1] + segY * t;
          // 原版 BoatMoveTo 期间镜头跟船，队伍坐标也同步到船上（队伍精灵已隐藏）。
          setBoatPos(bx, by, [dirX, dirY]);
          mutate((prev) => ({ ...prev, x: bx, y: by, boat: boatState(bx, by, dirX, dirY) }));
        }, 500);
        from = [tx, ty];
      }
      // 原版 `TeamMove.MoveTo(posList.Last())`：队伍落在最后一个航点，船停在同一格。
      // 船 NPC 的位置同样要写回 `npcWalk`，否则船会瞬移回起航前的渡口。
      setBoatPos(from[0], from[1], [0, 1]);
      const hasBoat = Boolean(snapRef.current.scene?.hasBoat);
      mutate((prev) => ({
        ...prev,
        x: from[0],
        y: from[1],
        boat: hasBoat ? { x: from[0], y: from[1], active: false, visible: true } : null,
      }));
    };
    const applySceneByTag = async (type: number, name: string, tag?: string) => {
      await loadSceneByName(name, tag, type);
      await sleep(280);
    };
    let lastBattleResult: number | null = null;
    const host = {
      env: new Map<string, unknown>(),
      call: async (name: string, args: unknown[]): Promise<unknown> => {
        const s = snapRef.current;
        switch (name) {
          case "Talk": {
            const role = dialogueRole(Number(args[0]), ev);
            let content = String(args[1] ?? "");
            // 役所：分别报告前 7 位在编武将（5 战斗位 + 2 待机位）的独立升级经验，
            // 随后询问是否继续：否→保存存档并退出到初始入口画面；是→提示保存存档并继续。
            if (content.includes("水平提高一档尚需")) {
              const rows = d.content.exp.levels;
              const members = snapRef.current.party.slice(0, PARTY_LIMIT);
              const lines = members.map((m, idx) => {
                const row = rows[Math.min(Math.max(1, m.level), rows.length - 1)];
                const next = row?.next ?? 0;
                const cur = Math.max(0, m.exp ?? 0);
                const need = next > 0 ? Math.max(0, next - cur) : 0;
                const slotName = idx < BATTLE_LIMIT ? "战斗位" : "待机位";
                return `${idx + 1}.${m.name} Lv${m.level}〔${slotName}〕${need > 0 ? `距升级尚需 ${need} 经验（${cur}/${next}）` : "已达经验表上限"}`;
              });
              for (let i = members.length; i < PARTY_LIMIT; i++) {
                lines.push(`${i + 1}.空位〔${i < BATTLE_LIMIT ? "战斗位" : "待机位"}〕`);
              }
              await talk(role.name, role.profile, `役所 · 前 ${PARTY_LIMIT} 位在编武将升级经验\n${lines.join("\n")}`, false);
              const keepGoing = await talk(role.name, role.profile, "是否继续？\n选「否」将保存存档并退出到初始游戏入口画面；\n选「是」将提示保存存档并继续。", true);
              const payload = makeSavePayload(snapRef.current, prevSceneRef.current, ytReturnRef.current);
              if (payload) {
                const slot = activeSlotRef.current ?? 0;
                localStorage.setItem(savePrefix + slot, JSON.stringify(payload));
                savesRef.current = { ...savesRef.current, [slot]: payload };
                setSavesRev((v) => v + 1);
                if (userId) void pushCloudSave(slot, payload, true);
              }
              if (keepGoing) {
                toast("已保存存档，继续游戏");
              } else {
                toast("已保存存档，退出到标题画面");
                await host.call("BackToTitle", []);
              }
              return true;
            }
            // 道具店 / 武器店欢迎语后补充本店在售价目，宿与训练场则沿用原版 Lua 文本里的价格。
            const st = snapRef.current;
            if (st.scene && content.includes("欢迎光临") && (content.includes("道具店") || content.includes("武器店"))) {
              const kind = content.includes("武器店") ? "武器店" : "道具店";
              const prevScene = d.scenes.find((x) => x.level === st.previousLevel && !["武", "道具"].includes(x.name.trim()));
              const townText = `${st.scene.name} ${prevScene?.name ?? ""}`;
              const typed = d.content.shops.filter((x) => x.name.endsWith(kind));
              const shop = typed.find((x) => {
                const town = x.name.split("-")[0];
                return town.length > 0 && townText.includes(town);
              }) ?? typed.find((x) => townText.includes(x.name.split("-")[0])) ?? typed[0] ?? d.content.shops[0];
              if (shop) {
                const lines = shop.items.map((name) => {
                  const price = d.equipment.get(name)?.price ?? d.items.get(name)?.price ?? 50;
                  return `${name} ${price} 金`;
                });
                if (lines.length > 0) content += `\n本店价目：${lines.join("　")}`;
              }
            }
            await talk(role.name, role.profile, content, false);
            return true;
          }
          case "TalkAsk": {
            const role = dialogueRole(Number(args[0]), ev);
            const content = String(args[1] ?? "");
            return talk(role.name, role.profile, content, true);
          }
          case "FinishCurrentEvent": {
            // 脚本里 `if Battle() then FinishCurrentEvent()` 在标准 Lua 里对返回值 0 也是真，
            // 战败回宫后若照常写完成旗标，袁术/纪灵/袁胤/车胄等剧情战会永久消失。战败不算完成。
            if (lastBattleResult === 0) return undefined;
            if (ev?.id) addFlag(ev.id);
            return undefined;
          }
          case "YtIdentity":
            return snapRef.current.ytCampaign?.identity ?? "";
          case "YtBanner": {
            const text = String(args[0] ?? "").trim();
            if (text) banner(text);
            return true;
          }
          case "YtCompanion": {
            const who = String(args[0] ?? "").trim();
            if (!who) return false;
            mutate((prev) => {
              const yt = prev.ytCampaign;
              if (!yt || yt.companions.includes(who)) return prev;
              return { ...prev, ytCampaign: { ...yt, companions: [...yt.companions, who] } };
            });
            return true;
          }
          case "YtChapterDone": {
            const cid = String(args[0] ?? "");
            const cur = snapRef.current;
            const st = cur.ytCampaign;
            if (!st?.active || lastBattleResult === 0) return false;
            if (!YT_CHAPTER_MAP[cid]) return false;
            const heroMemberNow = snapRef.current.party.find((m) => m.name === st.heroName);
            const res = ytCompleteChapter(st, cid as YtChapterId, true, heroMemberNow?.kills ?? 0);
            const prevRankIdx = ytRankIndex(st.rank);
            // 章节完成同步最新职位时仍遵守「同一职位仅一人」，主角按全队任命结果取实际职位。
            const ranksNow = ytUniqueRanksFor([...snapRef.current.party, ...snapRef.current.reserve]);
            const heroRankNow = heroMemberNow ? ranksNow[heroMemberNow.key] : undefined;
            let nextState = heroRankNow ? { ...res.state, rank: heroRankNow } : res.state;
            let rewardNote = "";
            if (res.reward && res.firstTime && nextState.parked) {
              const parked = nextState.parked;
              let mainParty = (parked.party ?? []) as Member[];
              const gains: string[] = [`金 ${res.reward.money}`];
              for (const it of res.reward.items ?? []) {
                const given = giveItemToParty(mainParty, it.name, it.count);
                mainParty = given.party;
                const got = it.count - given.left;
                if (got > 0) gains.push(`${it.name}×${got}`);
              }
              nextState = {
                ...nextState,
                parked: { ...parked, money: (parked.money ?? 0) + res.reward.money, party: mainParty },
              };
              rewardNote = `章节主档奖励已发：${gains.join("、")}`;
            }
            // 位阶变化 → 主角攻防/三围更新，战役队伍里的主角按新上限回满。
            registerYtHero(d, nextState);
            mutate((prev) => {
              const heroName = nextState.heroName;
              const party = prev.party.map((m) => {
                if (m.name !== heroName) return m;
                const nm = recalcHp(m);
                return { ...nm, hp: nm.maxHp, dead: false };
              });
              return { ...prev, party, ytCampaign: nextState };
            });
            if (ytRankIndex(nextState.rank) > prevRankIdx || res.firstTime) {
              const rankName = ytRankOf(nextState.rank).name;
              const rankUp = ytRankIndex(nextState.rank) > prevRankIdx;
              const head = rankUp
                ? `职位晋升「${rankName}」（对敌最后一击 ${heroMemberNow?.kills ?? 0}）`
                : `完成章节 · 当前职位「${rankName}」`;
              toast(rewardNote ? `${head} · ${rewardNote}` : head);
            }
            return true;
          }
          case "FinishEvents":
          case "FinishEventsAsync": {
            if (lastBattleResult === 0) return undefined;
            for (const key of flattenArgs(args)) {
              if (!key) continue;
              // 12056 原脚本 FinishEvents("12056","12057") 用于放行荥阳小屋的后续事件，
              // 而 12057 事件本身 hideAfter=true：若提前写入 12057 完成旗标，小屋里的
              // 「武将」王植战会被当成已完成永久隐身，玩家给完家书后卡在荥阳关卡。
              if (ev?.id === "12056" && String(key) === "12057") continue;
              addFlag(String(key));
            }
            return undefined;
          }
          case "HasEvent":
            return !!s.flags[String(args[0])];
          case "HasCurrentEvent":
            return !!s.flags[ev?.id ?? ""];
          case "HasEvents":
            return flattenArgs(args).every((k) => !!s.flags[String(k)]);
          case "Battle": {
            const index = Number(args[0] ?? 0);
            const battleName = ev?.battles[index] ?? ev?.battles[0];
            const config = battleName ? d.battles.get(battleName) : undefined;
            const result = await runBattle(config?.enemies ?? ["兵士", "兵士"], {
              money: config?.money,
              exp: config?.exp,
              name: config?.name ?? battleName,
            });
            lastBattleResult = result ?? null;
            return result;
          }
          case "BattleCount":
            return ev?.battles.length ?? 0;
          case "AddRole": {
            const ids = flattenArgs(args).map(Number).filter((n) => Number.isFinite(n) && n > 0);
            if (ids.length === 0) return undefined;
            mutate((prev) => {
              const res = arrangeStoryParty(prev, ids, d, "add");
              if (!res.changed) return prev;
              const equipped = autoEquip(res.party, false);
              return { ...prev, party: equipped.party, reserve: res.reserve, archived: res.archived };
            });
            return undefined;
          }
          case "RemoveRole": {
            const ids = flattenArgs(args).map(Number).filter((n) => Number.isFinite(n));
            mutate((prev) => {
              const removed = [
                ...prev.party.filter((m) => ids.includes(m.id)),
                ...prev.reserve.filter((m) => ids.includes(m.id)),
              ];
              return {
                ...prev,
                party: prev.party.filter((m) => !ids.includes(m.id)),
                reserve: prev.reserve.filter((m) => !ids.includes(m.id)),
                archived: archiveMembers(prev.archived, removed),
                adviser: prev.adviser && ids.includes(prev.adviser) ? null : prev.adviser,
              };
            });
            return undefined;
          }
          case "TeamInitRoles": {
            const groups = args.map((a) => (Array.isArray(a) ? a.map(Number) : [])) as number[][];
            const allIds = [...(groups[0] ?? []), ...(groups[1] ?? [])].filter((n) => Number.isFinite(n) && n > 0);
            if (allIds.length === 0) return undefined;
            mutate((prev) => {
              const res = arrangeStoryParty(prev, allIds, d, "reset");
              return res.changed ? { ...prev, party: res.party, reserve: res.reserve, archived: res.archived } : prev;
            });
            return undefined;
          }
          case "TeamInitCurrentCharacters": {
            const ids = flattenArgs(args).map(Number).filter((n) => Number.isFinite(n) && n > 0);
            if (ids.length === 0) return undefined;
            mutate((prev) => {
              const res = arrangeStoryParty(prev, ids, d, "reset");
              return res.changed ? { ...prev, party: res.party, reserve: res.reserve, archived: res.archived } : prev;
            });
            return undefined;
          }
          case "SetActive": {
            const active = Boolean(args[0]);
            const idx = typeof args[1] === "number" ? args[1] : null;
            if (ev?.id && idx != null && idx >= 0) {
              const kids = eventChildrenFor(snapRef.current.scene?.level, ev.id)?.children;
              if (kids && idx < kids.length) {
                setEventActor(idx, { active });
              }
            }
            return undefined;
          }
          case "SetTeamActive":
          case "SetCameraTeamMode":
          case "SetCameraFreeMode":
          case "SetCameraFollowNPC":
          case "SetSpeed":
          // 原版 `SetTeamBoatPosition` 是唯一的泊船坐标命令。以前它和下面这些无参/单参命令
          // 串在同一个 case 里，脚本里一次 ChangeDirection(2)、SetCamera(x,y) 就会把
          // `snap.boat` 改写成那个坐标，渡口起航点随之漂到别处（船从地图另一头飞过来，
          // 玩家看到的却是「人站在水上，坐不上船」）。
          case "SetTeamBoatPosition": {
            const flat = flattenArgs(args).map(Number);
            if (flat.length >= 2 && Number.isFinite(flat[0]) && Number.isFinite(flat[1])) {
              mutate((prev) => ({ ...prev, boat: { x: flat[0], y: flat[1], active: false, visible: true } }));
            }
            return undefined;
          }
          // 这几个是演出/音频指令，网页版没有对应表现，直接吞掉，绝不能落到泊船赋值上。
          case "SetNPCModel":
          case "SwitchAudio":
          case "PlayAudio":
          case "SetCamera":
            return undefined;
          case "TeamChangeDirection": {
            // 剧情里队伍要转身面向说话人（如关羽赶来后 11004 的 TeamChangeDirection）。
            const direction = Number(args[0]);
            const vec = DIR_VECTORS[direction];
            if (vec) mutate((prev) => ({ ...prev, dir: vec }));
            return undefined;
          }
          case "AddAlternateRole":
          case "AddNPCRole":
          case "ClearTempCharacters":
          case "AddTempCharacterById":
          case "AddCurrentCharacterFromTempById":
          case "AddCurrentCharacterFromTempByOrder":
          case "SetCameraFollowNPC2":
          case "FinishEventsNextFrame":
            return undefined;
          case "EndTalk":
          case "StartTalk":
            return undefined;
          case "MoveTo":
          case "MoveToAsync": {
            const positions = flattenArgs(args).filter((x) => Array.isArray(x)) as number[][];
            const childIndex = typeof args[1] === "number" ? args[1] : -1;
            const lastHidden = args[2] === true;
            const hasNpcIndex = childIndex >= 0;
            // 冀州门卫 12153 有四个同 id 实例（两个把门、两个在门洞候位），第二个参数是
            // 实例序号；网页端 eventPos 按 id 共享，若照搬会把所有门卫一起拖走。
            if (ev.id === "12153" && hasNpcIndex) return undefined;
            const kids = eventChildrenFor(snapRef.current.scene?.level, ev.id)?.children;
            if (childIndex >= 0 && kids && childIndex < kids.length) {
              await moveEventChild(childIndex, positions, lastHidden);
            } else {
              await moveCurrentEvent(positions);
            }
            return undefined;
          }
          case "BoatMoveTo": {
            const positions = flattenArgs(args).filter((x) => Array.isArray(x)) as number[][];
            await moveBoat(positions);
            return undefined;
          }
          case "TeamMoveTo": {
            const raw = flattenArgs(args);
            const positions = raw.filter((x) => Array.isArray(x)) as number[][];
            const all = raw.some((x) => x === true);
            for (const p of positions) {
              if (p && p.length >= 2) await scriptedMoveRef.current?.(Number(p[0]), Number(p[1]), all);
            }
            return undefined;
          }
          case "TeamQuickMoveTo":
          case "QuickMoveTo": {
            const pos = args.find((a) => Array.isArray(a)) as number[] | undefined;
            if (pos && pos.length >= 2) mutate((prev) => ({ ...prev, x: Number(pos[0]), y: Number(pos[1]) }));
            return undefined;
          }
          case "SetPosition": {
            const pos = args.find((a) => Array.isArray(a)) as number[] | undefined;
            const idx = typeof args[1] === "number" ? args[1] : -1;
            if (pos && pos.length >= 2) {
              const kids = ev?.id ? eventChildrenFor(snapRef.current.scene?.level, ev.id)?.children : null;
              if (idx >= 0 && kids && idx < kids.length) setEventActor(idx, { x: Number(pos[0]), y: Number(pos[1]) });
              else setEventPosition(Number(pos[0]), Number(pos[1]));
            }
            return undefined;
          }
          case "SetTeamPosition":
            return undefined;
          case "TeamPosition":
            return [s.x, s.y];
          case "TeamDirection":
            return s.dir[0] < 0 ? 2 : s.dir[0] > 0 ? 3 : s.dir[1] > 0 ? 0 : 1;
          case "SetEvent": {
            // 原版 `TeamManager.SetEventKey(key, value)` 存的是 int，`HasFinishEvent` 只认 ==1；
            // Lua 里 `SetEvent("12002T", 0)` 就是把这个旗标关掉（船换到白马坡一侧）。
            const key = String(args[0] ?? "");
            const value = args.length > 1 ? Number(args[1]) : 1;
            if (key) mutate((prev) => {
              const flags = { ...prev.flags };
              if (value === 0) delete flags[key]; else flags[key] = true;
              return { ...prev, flags };
            });
            return undefined;
          }
          case "HasItem": {
            const idOrName = args[0];
            const count = Number(args[1] ?? 1);
            const nameStr = typeof idOrName === "number"
              ? d.content.items.find((i) => i.id === idOrName)?.name
              : String(idOrName);
            return partyItemCount(s.party, nameStr ?? "") >= count;
          }
          case "AddItem": {
            const idOrName = args[0];
            const count = Number(args[1] ?? 1);
            const itemName = typeof idOrName === "number" ? d.content.items.find((i) => i.id === idOrName)?.name : String(idOrName);
            if (itemName) mutate((prev) => {
              const res = giveItemToParty(prev.party, itemName, count);
              if (res.left <= 0) return { ...prev, party: res.party };
              // 随身物品栏满了不要静默吞掉剧情道具（如楼桑村猎叉）：先转存寄存处，再提示。
              const added = storageAdd(normalizeBag(prev.storage), itemName, res.left);
              if (added.left === 0) {
                toast(`随身物品栏已满，${itemName}×${res.left} 已转存到寄存处`);
              } else if (added.left < res.left) {
                toast(`随身物品栏与寄存处已满，${itemName}×${added.left} 未能携带`);
              } else {
                toast(`随身物品栏与寄存处已满，${itemName}×${res.left} 未能携带`);
              }
              return { ...prev, party: res.party, storage: added.list };
            });
            return undefined;
          }
          case "RemoveItem": {
            const idOrName = args[0];
            const count = Number(args[1] ?? 1);
            const itemName = typeof idOrName === "number" ? d.content.items.find((i) => i.id === idOrName)?.name : String(idOrName);
            if (itemName) mutate((prev) => {
              const res = takeItemFromParty(prev.party, itemName, count);
              return res.taken ? { ...prev, party: res.party } : prev;
            });
            return undefined;
          }
          case "HasMoney":
            return s.money >= Number(args[0] ?? 0);
          case "AddMoney":
            mutate((prev) => ({ ...prev, money: prev.money + Number(args[0] ?? 0) }));
            return undefined;
          case "HasLv":
            return s.level >= Number(args[0] ?? 0);
          case "HasRole": {
            const id = Number(args[0]);
            return s.party.some((m) => m.id === id);
          }
          case "TeamCharactersId":
            return s.party.map((m) => m.id);
          case "TeamCharactersCount":
            return s.party.filter((m) => {
              const type = Number(args[0] ?? 0);
              return type === 0 || (type === 1 && !m.dead) || (type === 2 && m.dead);
            }).length;
          case "TeamCharactersHasRole": {
            const ids = flattenArgs(args).map(Number);
            return ids.every((id) => s.party.some((m) => m.id === id));
          }
          case "Rest": {
            const money = Number(args[0] ?? 0);
            const resurrect = Boolean(args[2]);
            // 原版住宿 / 野营帐 / 剧情歇息：兵力回满，SP（谋略点）同时回满。
            mutate((prev) => ({
              ...prev,
              money: Math.max(0, prev.money - money),
              activityConsumeGold: (prev.activityConsumeGold ?? 0) + Math.min(prev.money, Math.max(0, money)),
              mp: adviserMaxMpOf(prev.party, prev.adviser, prev.maxMp),
              party: prev.party.map((m) => ({ ...m, hp: resurrect || !m.dead ? m.maxHp : m.hp, dead: resurrect ? false : m.dead })),
            }));
            return undefined;
          }
          case "InitTeamStatus":
            mutate((prev) => ({ ...prev, party: prev.party.map((m) => ({ ...m, hp: m.maxHp, dead: false })) }));
            return undefined;
          case "Train": {
            const targetLv = Number(args[0] ?? s.level);
            const money = Number(args[1] ?? 0);
            // 原版 Train：队伍等级已达标时直接跳过，不弹对话。
            if (s.level >= targetLv) return undefined;
            const leaderName = s.party[0]?.name ?? "刘备";
            const teamName = `${leaderName}军`;
            const maxAt = (m: Member, lv: number) => Math.max(1, scaleByStar(memberBaseHp(d.characters.get(m.name), d, lv) * HP_MULT, m.star ?? 1));
            const lines: string[] = ["呀.........嘿........."];
            for (let lv = s.level + 1; lv <= targetLv; lv++) {
              lines.push(`${teamName}历练提高了，升至 ${lv}`);
              const prevSet = new Set(learnedAtLevel(d.content, lv - 1).skills);
              const newSet = new Set(learnedAtLevel(d.content, lv).skills);
              for (const m of s.party) {
                const c = d.characters.get(m.name);
                const learned = c ? c.skills.filter((sk) => newSet.has(sk) && !prevSet.has(sk)) : [];
                // 原版：没学到东西时不追加「学会了」这一行。
                lines.push(learned.length > 0
                  ? `${m.name} 兵力提高至 ${maxAt(m, lv)}\n学会了 ${learned.join("，")}`
                  : `${m.name} 兵力提高至 ${maxAt(m, lv)}`);
              }
              const lvParty = s.party.map((m) => ({ ...m, level: lv }));
              lines.push(`谋略点提高至 ${adviserMaxMpOf(lvParty, s.adviser, s.maxMp)}`);
            }
            const nextParty = s.party.map((m) => {
              const up = recalcHp(m, targetLv);
              return { ...up, hp: up.maxHp, dead: false, skills: memberSkillsAtLevel(up, targetLv) };
            });
            const nextMp = adviserMaxMpOf(nextParty, s.adviser, s.maxMp);
            mutate((prev) => ({
              ...prev,
              level: targetLv,
              money: Math.max(0, prev.money - money),
              activityConsumeGold: (prev.activityConsumeGold ?? 0) + Math.min(prev.money, Math.max(0, money)),
              mp: nextMp,
              party: nextParty,
            }));
            // 原版 TrainMessage 每条 yield 是一页对话：先「呀……嘿……」，再逐级逐将一页页推进。
            const speakerName = s.party[0]?.name ?? "刘备";
            const speakerProfile = s.party[0]?.profile ?? "刘备";
            for (const line of lines) await talk(speakerName, speakerProfile, line);
            return undefined;
          }
          case "Shop": {
            await openShopRef.current?.();
            return undefined;
          }
          case "ChangeScene": {
            const type = Number(args[0] ?? 0);
            const sceneName = String(args[1] ?? "");
            const tag = args[2] !== undefined ? String(args[2]) : undefined;
            await applySceneByTag(type, sceneName, tag);
            return undefined;
          }
          case "StartChapter": {
            const chapterId = Number(args[0] ?? 1);
            mutate((prev) => ({ ...prev, chapter: chapterId }));
            const ch = d.content.chapters.find((c) => c.id === chapterId);
            banner(`第${ch?.order ?? chapterId}章　${ch?.name ?? ""}`);
            return undefined;
          }
          case "GeneralName":
            return leader()?.name ?? "刘备";
          case "NextExp": {
            // 与 addExp 同口径：原版 ExpData.Level(Lv) 取 deltas[Lv]，
            // 第 0 行只是占位，1 级升 2 级应取第 1 行；超出表尾沿用最后一行。
            const rows = d.content.exp.levels;
            const row = rows[Math.min(Math.max(1, s.level), rows.length - 1)];
            return row?.next ?? 0;
          }
          case "ParametersInScene": {
            const tableName = s.scene?.name.trim() ?? "";
            const parameters = d.content.parameters ?? {};
            const table = parameters[tableName]
              ?? Object.entries(parameters).find(([key]) => tableName.includes(key))?.[1];
            const prev = d.scenes.find((x) => x.level === s.previousLevel && !isIndoorScene(x.name) && !x.name.includes("民房"));
            const candidates = [prev?.name.trim(), s.scene?.name.trim()].filter((x): x is string => Boolean(x));
            let params: string[] | undefined;
            if (table) {
              for (const key of candidates) {
                if (table[key]?.length) { params = table[key]; break; }
              }
              if (!params) {
                const matched = Object.keys(table).find((key) => candidates.some((c) => c.includes(key) || key.includes(c)));
                if (matched) params = table[matched];
              }
            }
            if (params && params.length > 0) return params.slice();
            return ["30"];
          }
          case "EventParameters":
            return (ev?.params ?? []).map(String);
          case "Fade":
            mutate((prev) => ({ ...prev, faded: Boolean(args[0]) }));
            await sleep(Number(args[1] ?? 0.2) * 1000);
            return undefined;
          case "Delay": {
            const ms = Math.min(2400, Number(args[0] ?? 0) * 1000);
            if (ms > 0) await sleep(ms);
            return undefined;
          }
          case "ShakeCamera":
            mutate((prev) => ({ ...prev, shake: true }));
            setTimeout(() => mutate((prev) => ({ ...prev, shake: false })), 500);
            return undefined;
          case "AlternateInScene":
            return undefined;
          case "BackToTitle":
            try { sessionStorage.removeItem(`${savePrefix}live`); } catch { /* ignore */ }
            // 回标题同样把演出瞬态清干净：否则上一局残留在背板上的黑幕 faded / 震屏 /
            // 渡船状态会被下一次「初出茅庐」或读档继承，表现为读档后画面全黑不能操作。
            setBattleStartWipe(false);
            setSceneLoading(null);
            setBattleLoading(null);
            mutate((prev) => ({
              ...prev,
              screen: "title",
              scene: null,
              battle: null,
              dialogue: null,
              panel: null,
              faded: false,
              boat: null,
              banner: null,
              shake: false,
              gameoverReason: "",
            }));
            return undefined;
          case "TeamAddHp": {
            const value = Number(args[0] ?? 0);
            mutate((prev) => ({
              ...prev,
              party: prev.party.map((m) => ({
                ...m,
                hp: clamp(m.hp + (value < 1 ? m.maxHp * value : value), 1, m.maxHp),
                dead: false,
              })),
            }));
            return undefined;
          }
          case "ChangeDirection": {
            // 原版 ChangeDirection(Direction dir, int childIndex)：子 NPC 或事件根 NPC 转身。
            const direction = Number(args[0]);
            const idx = typeof args[1] === "number" ? args[1] : -1;
            const vec = DIR_VECTORS[direction];
            if (vec && ev?.id) {
              if (idx >= 0) {
                const kids = eventChildrenFor(snapRef.current.scene?.level, ev.id)?.children;
                if (kids && idx < kids.length) setEventActor(idx, { dir: vec });
              } else {
                setRootEventActor({ dir: vec });
              }
            }
            return undefined;
          }
          case "SetTeamCharactersCount":
            return undefined;
          case "print":
            return undefined;
          case "pairs": {
            const obj = args[0];
            if (Array.isArray(obj)) return obj.map((v, i) => [i, v]);
            if (obj && typeof obj === "object") return Object.entries(obj as Record<string, unknown>);
            return [];
          }
          case "tonumber":
            return Number(args[0]);
          case "format":
            return String(args[0] ?? "");
          default:
            return undefined;
        }
      },
    };
    luaBusy.current = true;
    try {
      const runtime = new LuaRuntime(host, source);
      await runtime.run();
    } catch (error) {
      console.warn("Lua 脚本执行失败", ev.id, error);
      toast(`剧情脚本 ${ev.id} 执行出错`);
    } finally {
      luaBusy.current = false;
    }
    return true;
  }, [adviserMaxMpOf, autoEquip, banner, currentData, dialogueRole, giveItemToParty, loadSceneByName, makeMember, memberSkillsAtLevel, mutate, partyItemCount, recalcHp, runBattle, takeItemFromParty, talk, toast]);

  const runEvent = useCallback(async (ev: SceneEvent) => {
    if (!ev.id) return false;
    if (locked.current || luaBusy.current) return false;
    if (snapRef.current.flags[ev.id] && ev.hideAfter) return false;
    locked.current = true;
    activeEvent.current = ev;
    try {
      const s = snapRef.current;
      if (s.dialogue) await talk("", null, "", false).catch(() => null);
      await executeLua(ev);
      return true;
    } catch (error) {
      console.error("剧情事件执行异常", ev.id, error);
      toast(`剧情事件 ${ev.id} 异常，已恢复探索`);
      return false;
    } finally {
      activeEvent.current = null;
      locked.current = false;
    }
  }, [executeLua, talk, toast]);
  runEventRef.current = runEvent;

  /**
   * 原版 `QuestEvent.Refresh` 末尾：GameObject 一激活就 `Execute(When.Auto)`。
   * 所以 when=0 的过场（江夏宫殿 15001、冀州刘备居 12151 关平投书、新野 14001）
   * 是进场景自动播放的，不是站在场上等玩家按 J。网页以前没跑这条分支，
   * 结果这些 NPC 成了「不动、不能对话、能穿过去」的幽灵。
   */
  useEffect(() => {
    if (snap.screen !== "field") return;
    const level = snap.scene?.level;
    if (level == null) return;
    let cancelled = false;
    const runOne = () => {
      if (cancelled) return;
      const cur = snapRef.current;
      const scene = cur.scene;
      if (cur.screen !== "field" || !scene || scene.level !== level) return;
      if (locked.current || luaBusy.current || cur.dialogue || cur.battle || cur.panel) {
        window.setTimeout(runOne, 300);
        return;
      }
      const chapter = chapterName(cur.chapter);
      const auto = scene.events.find((e) => e.when === 0 && e.id
        && !autoEventDone.current.has(`${level}:${e.id}`)
        && !cur.flags[e.id]
        && eventVisible(e, cur.flags, chapter));
      if (!auto) return;
      const key = `${level}:${auto.id}`;
      if (autoEventRunning.current.has(key)) return;
      autoEventRunning.current.add(key);
      // 只有事件真正执行成功才写入「已自动播放」：此前先写后跑，一旦被切场锁跳过或脚本异常，
      // 开幕事件（如黄巾起义 90001 邓茂对白→进战斗）整局都不会再触发，画面停在场景里像卡死。
      void runEvent(auto).then((ok) => {
        autoEventRunning.current.delete(key);
        if (ok) autoEventDone.current.add(key);
        window.setTimeout(runOne, ok ? 350 : 900);
      }, (error) => {
        console.error("自动事件执行异常", auto.id, error);
        autoEventRunning.current.delete(key);
        window.setTimeout(runOne, 900);
      });
    };
    const timer = window.setTimeout(runOne, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [snap.screen, snap.scene?.level, snap.flags, runEvent]);

  const triggerOnEnter = useCallback(async (scene: Scene, x: number, y: number) => {
    if (locked.current || sceneSwitchingRef.current) return;
    const s = snapRef.current;
    // 移动动画途中弹出了对话 / 战斗 / 面板或已经切走场景时，不能再用旧坐标触发传送或事件。
    if (!s.scene || s.scene.level !== scene.level || s.dialogue || s.battle || s.panel || s.shop || s.coupon || s.room) return;
    // 与到达保护同口径：不再按入口半径静默，传送点统一按一格判定。
    arrivalGuardRef.current = null;
    const chapter = chapterName(s.chapter);
    // 原版 TeamMove 先 TriggerQuestEvent 再判定传送点：城门/洞口上叠着的剧情事件
    // 必须先执行（例如袁术战后「朱灵 路昭离队」与徐州城门同在 (101,41)）。
    const ev = scene.events
      .filter((e) => (e.when === 1 || e.when === 3) && e.id && !s.flags[e.id] && eventVisible(e, s.flags, chapter) && dist(e.pos[0], e.pos[1], x, y) < 0.8)
      .sort((a, b) => dist(a.pos[0], a.pos[1], x, y) - dist(b.pos[0], b.pos[1], x, y))[0];
    if (ev) {
      await runEvent(ev);
      return;
    }
    const trans = scene.transitions
      .filter((t) => {
        if (t.when !== 1) return false;
        if (!stageTransitionAllowed(scene, t.scene, s.chapter)) return false;
        return dist(t.pos[0], t.pos[1], x, y) < 0.8;
      })
      .sort((a, b) => dist(a.pos[0], a.pos[1], x, y) - dist(b.pos[0], b.pos[1], x, y))[0];
    if (trans) {
      // 切场期间必须一直保持输入锁，并等待切场真正完成：此前同步把 locked 放回 false，
      // 遇到已缓存底图（loadScene 的 await 还没执行）时 move() 会立刻用旧场景继续走，
      // 连续触发传送 / 事件甚至互相覆盖加载状态，表现为切场或移动卡死。
      locked.current = true;
      try {
        await loadSceneByName(trans.scene, trans.tag || undefined, trans.type, trans.destTag);
      } catch (error) {
        console.error("场景切换失败", error);
        toast("进入场景失败，请重试");
      } finally {
        locked.current = false;
      }
    }
  }, [loadSceneByName, runEvent, toast]);

  /* ------------------------------------------------------------------ */
  /* Shop                                                                */
  /* ------------------------------------------------------------------ */

  interface ShopSellEntry {
  member: number;
  slot: number;
  name: string;
  count: number;
  /** 出售价（原价 × 30%，向下取整）。 */
  price: number;
  /** 原价（金）。 */
  origPrice: number;
}

/** 物品 / 装备的原价（金）。 */
function shopBasePrice(d: GameData | null, name: string): number {
  return Math.max(0, Math.floor(Number(d?.equipment.get(name)?.price ?? d?.items.get(name)?.price ?? 0) || 0));
}

/** 出售随身物品：按原价 × 30% 向下取整（不再沿用原版 75% 回收价）。 */
function shopSellPrice(d: GameData, name: string): number {
  return Math.max(0, Math.floor(shopBasePrice(d, name) * SHOP_SELL_RATIO));
}

/** 商店「出售随身物品」列表：按武将顺序展开每人的 8 格背包，同物品在该将背包里已合并。 */
function shopSellListOf(d: GameData | null, party: Member[]): ShopSellEntry[] {
  const out: ShopSellEntry[] = [];
  if (!d) return out;
  party.forEach((m, member) => {
    (m.bag ?? []).forEach((s, slot) => {
      if (s.count > 0) out.push({
        member,
        slot,
        name: s.name,
        count: s.count,
        price: shopSellPrice(d, s.name),
        origPrice: shopBasePrice(d, s.name),
      });
    });
  });
  return out;
}

const openShop = useCallback(async () => {
    const d = currentData();
    const s = snapRef.current;
    const scene = s.scene?.name ?? "";
    const kind = scene.includes("武器") || scene.trim() === "武"
      ? "武器店"
      : scene.includes("道具") || scene.includes("道具店") || scene.trim() === "道"
        ? "道具店"
        : "";
    const prevScene = d.scenes.find((x) => x.level === s.previousLevel && !["武", "道具"].includes(x.name.trim()));
    const townText = `${scene} ${prevScene?.name ?? ""}`;
    const typed = kind ? d.content.shops.filter((x) => x.name.endsWith(kind)) : d.content.shops;
    let shop = typed.find((x) => {
      const town = x.name.split("-")[0];
      return town.length > 0 && townText.includes(town);
    });
    if (!shop) shop = typed.find((x) => townText.includes(x.name.split("-")[0]));
    if (!shop) shop = typed[0];
    if (!shop) shop = d.content.shops.find((x) => scene.includes(x.name.split("-")[0]));
    if (!shop) shop = d.content.shops[0];
    if (!shop) { toast("此处没有店铺"); return; }
    const items = shop.items.map((name) => {
      if (d.equipment.has(name)) return { name, price: d.equipment.get(name)!.price, kind: "equipment" as const };
      const item = d.items.get(name);
      return { name, price: item?.price ?? 50, kind: "item" as const };
    });
    const maxWeaponPrice = kind === "武器店"
      ? Math.max(0, ...items.filter((it) => d.equipment.get(it.name)?.equipType === 0).map((it) => it.price))
      : 0;
    const visitedTier = kind === "武器店" ? weaponShopTierOf(maxWeaponPrice) : 1;
    mutate((prev) => ({
      ...prev,
      shopTier: kind === "武器店" ? Math.max(prev.shopTier || 1, visitedTier) : prev.shopTier,
      shop: { title: shop!.name, items, cursor: 0, mode: "buy", sellCursor: 0, note: null },
    }));
    return new Promise<void>((resolve) => { shopResolve.current = resolve; });
  }, [currentData, mutate]);

  openShopRef.current = openShop;

  const openCouponVendor = useCallback(() => {
    mutate((prev) => ({
      ...prev,
      coupon: {
        tab: "coupon",
        tickets: 0,
        gold: 0,
        busy: false,
        note: null,
        dailyGoldLeft: maxGoldPerTcrDaily,
      },
    }));
  }, [maxGoldPerTcrDaily, mutate]);
  openCouponRef.current = openCouponVendor;

  const closeCouponVendor = useCallback(() => {
    mutate((prev) => ({ ...prev, coupon: null }));
  }, [mutate]);

  const redeemCouponsAtVendor = useCallback(async (offerIndex: number) => {
    mutate((prev) => prev.coupon ? { ...prev, coupon: { ...prev.coupon, busy: true, note: null } } : prev);
    try {
      const result = await redeemKongmingGoldAction({ offerIndex });
      if (result.success) {
        setCouponTickets(result.remaining ?? Math.max(0, couponTickets - (result.tickets ?? 0)));
        mutate((prev) => ({
          ...prev,
          money: prev.money + (result.gold ?? 0),
          activityRechargeGold: (prev.activityRechargeGold ?? 0) + (result.gold ?? 0),
          coupon: prev.coupon ? {
            ...prev.coupon,
            busy: false,
            note: result.message,
          } : prev.coupon,
        }));
        toast(result.message);
      } else {
        mutate((prev) => prev.coupon ? {
          ...prev,
          coupon: { ...prev.coupon, busy: false, note: result.message },
        } : prev);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "兑换失败，请稍后重试";
      mutate((prev) => prev.coupon ? {
        ...prev,
        coupon: { ...prev.coupon, busy: false, note: message },
      } : prev);
    }
  }, [couponTickets, mutate, toast]);

  const exchangeTcrAtVendor = useCallback(async (offerIndex: number) => {
    mutate((prev) => prev.coupon ? { ...prev, coupon: { ...prev.coupon, busy: true, note: null } } : prev);
    try {
      const result = await exchangeKongmingGoldForTcrAction({ offerIndex });
      if (result.success && result.gold && result.gold > 0) {
        mutate((prev) => {
          const spent = result.gold ?? 0;
          const left = result.remainingGold ?? prev.coupon?.dailyGoldLeft ?? 0;
          const nextMoney = Math.max(0, prev.money - spent);
          return {
            ...prev,
            money: nextMoney,
            activityConsumeGold: (prev.activityConsumeGold ?? 0) + spent,
            coupon: prev.coupon ? {
              ...prev.coupon,
              busy: false,
              note: result.message,
              dailyGoldLeft: left,
            } : prev.coupon,
          };
        });
        toast(result.message);
      } else {
        mutate((prev) => prev.coupon ? {
          ...prev,
          coupon: {
            ...prev.coupon,
            busy: false,
            note: result.message,
            dailyGoldLeft: result.remainingGold ?? prev.coupon.dailyGoldLeft,
          },
        } : prev);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "兑换失败，请稍后重试";
      mutate((prev) => prev.coupon ? {
        ...prev,
        coupon: { ...prev.coupon, busy: false, note: message },
      } : prev);
    }
  }, [mutate, toast]);

  const closeShop = useCallback(() => {
    const resolve = shopResolve.current;
    shopResolve.current = null;
    mutate((prev) => ({ ...prev, shop: null }));
    resolve?.();
  }, [mutate]);

  const buyShopItem = useCallback((index: number) => {
    const s = snapRef.current;
    const shop = s.shop;
    if (!shop) return;
    const entry = shop.items[index];
    if (!entry) return;
    if (s.money < entry.price) { toast("金钱不足"); return; }
    if (!s.party.some((m) => bagHasRoom(normalizeBag(m.bag), entry.name))) {
      toast("随身物品栏已满（每名武将 8 格）");
      return;
    }
    mutate((prev) => {
      const res = giveItemToParty(prev.party, entry.name, 1);
      return {
        ...prev,
        money: prev.money - entry.price,
        activityConsumeGold: (prev.activityConsumeGold ?? 0) + entry.price,
        party: res.party,
      };
    });
    toast(`购入 ${entry.name}`);
  }, [giveItemToParty, mutate, toast]);

  /** 商店「出售」页：卖掉某位武将背包里的一件随身物品（同格堆叠只卖 1 个）。 */
  const sellShopItem = useCallback((memberIndex: number, slotIndex: number) => {
    const d = currentData();
    const s = snapRef.current;
    const target = s.party[memberIndex];
    const slot = normalizeBag(target?.bag)[slotIndex];
    if (!target || !slot) return;
    const price = shopSellPrice(d, slot.name);
    mutate((prev) => {
      const party = prev.party.map((m, idx) => {
        if (idx !== memberIndex) return m;
        const bag = normalizeBag(m.bag);
        const hit = bag[slotIndex];
        if (!hit) return m;
        const next = bag.map((b, i) => (i === slotIndex ? { ...b, count: b.count - 1 } : b)).filter((b) => b.count > 0);
        return { ...m, bag: next };
      });
      return {
        ...prev,
        money: prev.money + price,
        party,
        // 卖光后列表变短，光标收回到有效范围
        shop: prev.shop ? { ...prev.shop, sellCursor: Math.max(0, Math.min(prev.shop.sellCursor ?? 0, shopSellListOf(d, party).length - 1)) } : prev.shop,
      };
    });
    toast(`出售 ${target.name} 的 ${slot.name}，获得 ${price} 金`);
  }, [currentData, mutate, toast]);

  /* ------------------------------------------------------------------ */
  /* Main menu actions                                                   */
  /* ------------------------------------------------------------------ */

  const openPanel = useCallback((kind: PanelKind = "root") => {
    seasonSettleRef.current?.();
    const cur = snapRef.current;
    // 对话/战斗/切场/战斗入场过渡期间禁止从下层 HUD 误开面板（尤其是触屏点击穿透），
    // 否则存档等面板会盖在战斗/剧情上，看起来像卡死。
    if (cur.screen !== "field" && cur.screen !== "title" && cur.screen !== "prologue") return;
    if (locked.current || sceneSwitchingRef.current || battleStarting.current || cur.dialogue || cur.battle) return;
    mutate((prev) => ({ ...prev, panel: { kind, cursor: 0 } }));
  }, [mutate]);

  const closePanel = useCallback(() => mutate((prev) => ({ ...prev, panel: null })), [mutate]);

  const saveGame = useCallback((slot: number) => {
    const payload = makeSavePayload(snapRef.current, prevSceneRef.current, ytReturnRef.current);
    if (!payload) return;
    activeSlotRef.current = slot;
    localStorage.setItem(savePrefix + slot, JSON.stringify(payload));
    savesRef.current = { ...savesRef.current, [slot]: payload };
    setSavesRev((v) => v + 1);
    toast(`已保存到存档 ${slot + 1}`);
    if (userId) void pushCloudSave(slot, payload);
  }, [mutate, toast, savePrefix, pushCloudSave, userId]);

  const loadSave = useCallback(async (rawSave: SavePayload, slot?: number) => {
    if (slot !== undefined) activeSlotRef.current = slot;
    const d = currentData();
    let save: SavePayload = rawSave;
    const loadNow = new Date();
    const loadYtClock = towerSeasonNow(loadNow, gameActivitiesRef.current.yellowTurban);
    const loadTowerClock = towerSeasonNow(loadNow, gameActivitiesRef.current.tower);
    const loadHanjuClock = towerSeasonNow(loadNow, gameActivitiesRef.current.hanju);
    let loadSeasonSettled = normalizeSeasonSettled(save.seasonSettled);
    const loadSeasonRecords: SeasonSettlementRecord[] = [];
    let loadSeasonChanged = false;
    // 黄巾起义战役主角是运行时注册的随机武将：读档时先把角色/调色板补回数据表，再校验队伍。
    let rawYtCampaign = normalizeYtCampaign((save as SavePayload).ytCampaign);
    // 统一赛季结算：三个限时活动到期（或后台切换新一期）后按本期进度发档位奖励并清空进度。
    // 黄巾先处理：若正处在激活战役里，主档还冻结在 parked，需要先还原主档再接奖励与读档。
    const ytRecordSeason = rawYtCampaign?.season || (typeof save.ytSeason === "string" ? save.ytSeason : "");
    if (rawYtCampaign && ytRecordSeason && (ytRecordSeason !== loadYtClock.id || loadYtClock.status === "ended")) {
      loadSeasonChanged = true;
      if (loadSeasonSettled.yellowTurban?.season !== ytRecordSeason) {
        const tier = ytSeasonTier(rawYtCampaign.chapterRewards, rawYtCampaign.chapter, rawYtCampaign.clearCount);
        const rec = makeSeasonRecord(
          "yellowTurban",
          ytRecordSeason,
          tier,
          ytSeasonProgressLabel(rawYtCampaign.chapterRewards, rawYtCampaign.chapter, rawYtCampaign.clearCount),
          loadNow.getTime(),
        );
        loadSeasonSettled = { ...loadSeasonSettled, yellowTurban: rec };
        loadSeasonRecords.push(rec);
      }
      if (rawYtCampaign.active && rawYtCampaign.parked) {
        save = restoreSaveFromYtParked(save, rawYtCampaign.parked);
      }
      save = { ...save, ytCampaign: null, ytSeason: "", ytReturn: null };
      rawYtCampaign = null;
    }
    if (rawYtCampaign) registerYtHero(d, rawYtCampaign);
    // 千层塔：按本期最高已通关层数结算。
    if (typeof save.towerSeason === "string" && save.towerSeason
      && (save.towerSeason !== loadTowerClock.id || loadTowerClock.status === "ended")) {
      loadSeasonChanged = true;
      const oldSeason = save.towerSeason;
      if (loadSeasonSettled.tower?.season !== oldSeason) {
        const best = Math.min(TOWER_MAX_FLOOR, Math.max(
          Math.max(0, Math.floor(Number(save.towerBest) || 0)),
          Math.max(0, clampTowerFloor(save.towerFloor) - 1),
        ));
        const tier = towerSeasonTier(best);
        const rec = makeSeasonRecord(
          "tower",
          oldSeason,
          tier,
          best > 0 ? `最高通关 ${best} 层` : "未挑战",
          loadNow.getTime(),
        );
        loadSeasonSettled = { ...loadSeasonSettled, tower: rec };
        loadSeasonRecords.push(rec);
      }
      save = { ...save, towerSeason: "", towerFloor: 1, towerBest: 0, towerResetDate: "" };
    }
    // 半熟英雄：按本期占据城池数（九城一统直接最高档）结算。
    const loadRawHanju = normalizeHanjuState(save.hanju);
    if (loadRawHanju && (loadRawHanju.season !== loadHanjuClock.id || loadHanjuClock.status === "ended")) {
      loadSeasonChanged = true;
      if (loadSeasonSettled.hanju?.season !== loadRawHanju.season) {
        const won = loadRawHanju.status === "won";
        const cities = won ? 9 : loadRawHanju.cities.filter((c) => c.owner === HANJU_PLAYER).length;
        const tier = hanjuSeasonTier(cities, won);
        const rec = makeSeasonRecord(
          "hanju",
          loadRawHanju.season,
          tier,
          hanjuSeasonProgressLabel(cities, won),
          loadNow.getTime(),
        );
        loadSeasonSettled = { ...loadSeasonSettled, hanju: rec };
        loadSeasonRecords.push(rec);
      }
      save = { ...save, hanju: null };
    }
    if (loadSeasonChanged) save = { ...save, seasonSettled: loadSeasonSettled };
    // 若正好有切场在途，先等它收尾再读档，避免静默 return 后读档面板毫无反应；
    // 超过 8 秒仍未结束则强制解除切场锁并清掉加载遮罩，保证读档入口永远可用。
    for (let i = 0; i < 160 && sceneSwitchingRef.current; i++) await sleep(50);
    if (sceneSwitchingRef.current) {
      sceneSwitchingRef.current = false;
      setSceneLoading(null);
    }
    // 读档先解除上一局残留的输入锁 / 移动锁 / 剧本锁，避免返回标题前正处于事件或战斗过渡时读档后无法移动。
    locked.current = false;
    moving.current = false;
    luaBusy.current = false;
    battleStarting.current = false;
    activeEvent.current = null;
    panelTransitionRef.current = false;
    heldKeys.current.clear();
    battleResolve.current = null;
    battleEndResolve.current = null;
    battleLineResolve.current = null;
    battleLoopResolve.current = null;
    autoEventDone.current.clear();
    autoEventRunning.current.clear();
    autoEventToken.current = 0;
    // 读档还要清掉上一局遗留的瞬态引用：挂起的对话 / 商店等待器、触屏寻路令牌、
    // 交互屏蔽窗口、黄巾活动返回点与到点守卫，避免它们在新场景里拦住输入。
    dialogResolve.current = null;
    shopResolve.current = null;
    navToken.current += 1;
    suppressInteractUntil.current = 0;
    ytDraftRef.current = null;
    arrivalGuardRef.current = null;
    sceneSwitchingRef.current = false;
    setBattleStartWipe(false);
    setSceneLoading(null);
    setBattleLoading(null);
    // 旧档 / 云存档可能缺字段或记录了没有地图的场景；读档前先补齐可安全渲染的基础结构，避免整页黑屏或卡住。
// 旧版限时活动场景 900 已随《黄巾起义·乱世浮沉》移除：旧档若还停在 900，
    // 优先回主档记录的前一场景（安全落点），避免落到不相干城镇、卡住主线。
    const legacyYtScene = save.sceneLevel === 900 && !rawYtCampaign;
    const legacyBackLevel = legacyYtScene && save.previousLevel && save.previousLevel !== 900 ? save.previousLevel : null;
    // 旧版退出活动曾在读档后丢失内存返回点，把玩家丢到大地图默认起点 (5,71)（长安旁）。
    // 统一赛季结算会清空 ytSeason，旧扫描又只认 (5,71) 精确坐标，玩家挪一步或赛季
    // 结束后自愈就失效；因此按“第二章存档落在长安城周边区域（含误入长安/石阵/五丈原）”
    // 识别，并按当前主线进度送回冀州宫殿或下一主线事件点。
    const loadFlags = (save.flags && typeof save.flags === "object" && !Array.isArray(save.flags)
      ? save.flags
      : {}) as Record<string, true>;
    const legacyYtStranded = Number(save.chapter) === 2 && (
      (save.sceneLevel === 3
        && Math.abs((Number(save.x) || 0) - 5) <= 20
        && Math.abs((Number(save.y) || 0) - 71) <= 20)
      || save.sceneLevel === 157 || save.sceneLevel === 164 || save.sceneLevel === 167
    );
    const legacyReturnTarget = legacyYtStranded
      ? chapter2ReturnTarget(Number(save.chapter), loadFlags)
      : null;
    const scene = (legacyReturnTarget ? d.scenes.find((x) => x.level === legacyReturnTarget.level && x.map) : undefined)
      ?? (legacyBackLevel != null ? d.scenes.find((x) => x.level === legacyBackLevel && x.map) : undefined)
      ?? d.scenes.find((x) => x.level === save.sceneLevel && x.map)
      ?? d.scenes.find((x) => x.level === 11 && x.map)
      ?? d.scenes.find((x) => x.map)
      ?? d.scenes.find((x) => x.level === save.sceneLevel)
      ?? d.scenes[0];
    if (!scene) return;
    // 读档同样先预载并解码目标底图：以前读档直接切场景，大图（如大地图 2MB）交给
    // <image> 异步加载，期间整页只有底色、输入无响应，看起来就是“读取存档空白卡死”。
    const loadMapSrc = scene.map?.src;
    // 底图之外，把读档后马上会画出来的行走图 / 头像一起预载（与底图并行，总预算封顶，绝不拖住读档）。
    const loadExtraTask = preloadAssetPhases(
      sceneExtraAssetPhases(scene, d, {
        party: Array.isArray(save.party) ? save.party : [],
        flags: save.flags && typeof save.flags === "object" && !Array.isArray(save.flags) ? save.flags : {},
        chapter: Number(save.chapter) || 1,
      }),
      () => {},
      { budgetMs: 2600, perImageMs: 2400, concurrency: 6 },
    );
    if (loadMapSrc && !sceneImagePromises.has(loadMapSrc)) {
      const memberPool = [
        ...(Array.isArray(save.party) ? save.party : []),
        ...(Array.isArray(save.reserve) ? save.reserve : []),
        ...(Array.isArray(save.archived) ? save.archived : []),
      ].filter((m) => m && typeof m.model === "string" && attackSequenceForModel(m.model).length > 0);
      const charPool = [...d.characters.values()]
        .filter((c) => Boolean(c.modelTexture) && attackSequenceForModel(c.modelTexture).length > 0)
        .map((c) => ({ name: c.name, profile: c.profile ?? c.name, model: c.modelTexture }));
      const heroPool: { name: string; profile: string; model: string | null }[] = memberPool.length > 0 ? memberPool : charPool;
      const first = memberPool[0];
      const picked = heroPool[Math.floor(Math.random() * heroPool.length)]
        ?? { name: first?.name ?? "刘备", profile: first?.profile ?? "刘备", model: null };
      const loadingStartedAt = Date.now();
      resetSceneLoadPercent();
      setSceneLoading({ name: scene.name, heroName: picked.name, profile: picked.profile, model: picked.model });
      sceneSwitchingRef.current = true;
      try {
        // 总超时兜底：底图预载里任意 Promise 意外挂起也不能让读档卡在加载遮罩上。
        await Promise.race([
          Promise.all([preloadSceneMapImage(loadMapSrc), loadExtraTask]).catch(() => {}),
          sleep(7500),
        ]);
        await waitSceneLoadingAtLeast(loadingStartedAt);
      } finally {
        sceneSwitchingRef.current = false;
        setSceneLoading(null);
      }
    } else if (loadMapSrc) {
      void loadExtraTask;
      await Promise.race([preloadSceneMapImage(loadMapSrc).catch(() => {}), sleep(2500)]);
    }
    try {
    const originalSceneLevel = save.sceneLevel;
    save = {
      ...save,
      sceneLevel: scene.level,
      sceneName: scene.name,
      party: Array.isArray(save.party) ? save.party.filter((m) => m && typeof m === "object" && typeof m.name === "string" && m.name.trim()) : [],
      reserve: Array.isArray(save.reserve) ? save.reserve.filter((m) => m && typeof m === "object" && typeof m.name === "string" && m.name.trim()) : [],
      archived: Array.isArray(save.archived) ? save.archived.filter((m) => m && typeof m === "object" && typeof m.name === "string" && m.name.trim()) : [],
      flags: save.flags && typeof save.flags === "object" && !Array.isArray(save.flags) ? save.flags : {},
      souls: save.souls && typeof save.souls === "object" && !Array.isArray(save.souls) ? save.souls : {},
      soulFragments: save.soulFragments && typeof save.soulFragments === "object" && !Array.isArray(save.soulFragments) ? save.soulFragments : {},
      equipFragments: save.equipFragments && typeof save.equipFragments === "object" && !Array.isArray(save.equipFragments) ? save.equipFragments : {},
      storage: Array.isArray(save.storage) ? save.storage : [],
      x: Number.isFinite(Number(save.x)) ? Math.round(Number(save.x)) : 0,
      y: Number.isFinite(Number(save.y)) ? Math.round(Number(save.y)) : 0,
      dir: Array.isArray(save.dir) && save.dir.length >= 2
        && (Number(save.dir[0]) !== 0 || Number(save.dir[1]) !== 0)
        ? [Number(save.dir[0]) || 0, Number(save.dir[1]) || 0] as [number, number]
        : [0, -1] as [number, number],
      money: Math.max(0, Number(save.money) || 0),
      level: Math.max(1, Math.min(999, Math.floor(Number(save.level) || 1))),
      exp: Math.max(0, Number(save.exp) || 0),
      chapter: Math.max(1, Math.floor(Number(save.chapter) || 1)),
      previousLevel: Number.isFinite(Number(save.previousLevel)) ? Number(save.previousLevel) : 0,
      // 旧档 / 手改存档可能没有宝箱记录、阵形或 SP；缺字段时补齐，避免读档后首帧渲染取
      // `s.openedChests[chest.id]` 等未定义字段直接崩掉整页（表现为读取存档卡死）。
      openedChests: save.openedChests && typeof save.openedChests === "object" && !Array.isArray(save.openedChests)
        ? save.openedChests
        : {},
      formation: typeof save.formation === "string" && save.formation
        ? save.formation
        : (d.content.start.defaultFormation ?? "散开阵"),
    };
    // 异常云档 / 旧档偶尔会出现超过 5 人的出战队伍；截回上限并转入待命，避免首帧渲染过多跟随者卡死。
    if (save.party.length > PARTY_LIMIT) {
      save = {
        ...save,
        party: save.party.slice(0, PARTY_LIMIT),
        reserve: [...save.party.slice(PARTY_LIMIT), ...(save.reserve ?? [])],
      };
    }
    // 云存档可能来自旧版地图或被写坏坐标：落点若在地图外或墙体里，角色会看不见也走不动。
    // 这里先校验落点，非法时回到当前场景默认入口 / 最近可走格，并把修复后的坐标写回存档。
    const sceneMap = scene.map;
    const savedInMap = !sceneMap
      || (save.x >= sceneMap.x && save.x <= sceneMap.x + sceneMap.w - 1
        && save.y >= sceneMap.y && save.y <= sceneMap.y + sceneMap.h - 1);
    let positionFixed = false;
    let legacyYtReturned = false;
    if (legacyYtStranded && legacyReturnTarget && scene.level === legacyReturnTarget.level) {
      save = {
        ...save,
        x: legacyReturnTarget.x,
        y: legacyReturnTarget.y,
        dir: legacyReturnTarget.dir,
      };
      positionFixed = true;
      legacyYtReturned = true;
    } else if (legacyYtScene || legacyYtStranded || !savedInMap || blockedAt(scene, save.x, save.y, { flags: save.flags, chapter: save.chapter })) {
      const placedSafe = spawnFor(scene);
      save = {
        ...save,
        x: Math.round(placedSafe.x),
        y: Math.round(placedSafe.y),
        dir: placedSafe.dir,
      };
      positionFixed = true;
    }
    const repairedFlags = repairStuckXingyangFlag(
      pruneInvalidEventFlags(
        repairShowPrerequisiteFlags(save.flags),
        d.scenes,
      ),
      save.sceneLevel,
    );
    // 旗标经过合法性修复后再按最新进度校准一次第二章主线落点，避免仍停在长安/石阵。
    const legacyTargetRepaired = legacyYtStranded
      ? chapter2ReturnTarget(Number(save.chapter), repairedFlags)
      : null;
    if (legacyTargetRepaired && scene.level === legacyTargetRepaired.level
      && (save.x !== legacyTargetRepaired.x || save.y !== legacyTargetRepaired.y)) {
      save = { ...save, x: legacyTargetRepaired.x, y: legacyTargetRepaired.y, dir: legacyTargetRepaired.dir };
      positionFixed = true;
      legacyYtReturned = true;
    }
    const zhoucangFix = repairStuckZhoucangSave({ ...save, flags: repairedFlags });
    const flagsChanged = Object.keys(zhoucangFix.save.flags).length !== Object.keys(save.flags).length;
    const sceneChanged = scene.level !== originalSceneLevel;
    const saveChanged = flagsChanged || zhoucangFix.repaired || positionFixed || sceneChanged || loadSeasonChanged;
    const repaired = saveChanged ? { ...zhoucangFix.save, savedAt: Date.now() } : zhoucangFix.save;
    if (slot !== undefined && saveChanged) {
      localStorage.setItem(savePrefix + slot, JSON.stringify(repaired));
      savesRef.current = { ...savesRef.current, [slot]: repaired };
      setSavesRev((v) => v + 1);
    }
    save = repaired;
    ytReturnRef.current = normalizeYtReturn(save.ytReturn);
    trailRef.current = seedVisiblePartyTrail(scene, save.x, save.y, save.dir, Math.max(0, save.party.length - 1));
    followPosRef.current = trailRef.current.map((p) => ({ ...p }));
    prevSceneRef.current = save.previousScene ?? null;
    returnPosRef.current = null;
    // 旧档 / 手写存档可能缺 `model` / `equipment` / `skills` / `level`，统一补齐后再进入
    // 场景与面板，避免后续 `Object.keys(m.equipment)` 等读取未定义字段直接崩页。
    const sanitizeMember = (m: Member): Member => {
      const c = d.characters.get(m.name);
      const level = Math.max(1, Math.min(999, Math.floor(Number(m.level) || save.level || 1)));
      const id = Number.isFinite(Number(m.id)) ? Number(m.id) : (c?.id ?? 0);
      const safeEquipment: Record<string, string> = {};
      if (m.equipment && typeof m.equipment === "object" && !Array.isArray(m.equipment)) {
        for (const [slotKey, itemName] of Object.entries(m.equipment)) {
          if (typeof itemName === "string" && itemName.trim()) safeEquipment[slotKey] = itemName;
        }
      }
      return {
        ...m,
        key: typeof m.key === "string" && m.key ? m.key : `c${id}-${m.name}`,
        id,
        profile: typeof m.profile === "string" && m.profile ? m.profile : (c?.profile || m.name),
        model: typeof m.model === "string" ? m.model : (c?.modelTexture ?? null),
        level,
        exp: Math.max(0, Math.floor(Number(m.exp) || 0)),
        kills: Math.max(0, Math.floor(Number(m.kills) || 0)),
        hp: Number.isFinite(Number(m.hp)) ? Math.max(0, Number(m.hp)) : 0,
        maxHp: Number.isFinite(Number(m.maxHp)) ? Math.max(1, Number(m.maxHp)) : 1,
        equipment: safeEquipment,
        skills: Array.isArray(m.skills) ? m.skills.filter((skill): skill is string => typeof skill === "string") : [],
        star: clampStar(m.star ?? 1),
        bag: normalizeBag(m.bag),
        dead: m.dead === true,
      };
    };
    let party: Member[] = repairStoryParty(save.party, save.archived, repaired.flags, save.level, d).party.map(sanitizeMember);
    // 旧档共享背包迁移到各武将随身物品栏（每将 8 格，同物品叠加）。
    for (const slot of Array.isArray(save.inventory) ? save.inventory : []) {
      if (!slot?.name || !(slot.count > 0)) continue;
      party = giveItemToParty(party, slot.name, slot.count).party;
    }
    // 队伍/待命按新规则重算最大兵力；若存档里的旧上限（旧星级倍率 / 兵力未 ×10 前）与新上限不同，
// 按当前兵力比例换算，避免满血老档读进来变成残血。
    const rescaleLoadHp = (m: Member): Member => {
      const c = d.characters.get(m.name);
      const newMax = Math.max(1, scaleByStar(memberBaseHp(c, d, m.level) * HP_MULT, m.star ?? 1));
      const oldMax = Number(m.maxHp) || 0;
      if (oldMax > 0 && oldMax !== newMax && !m.dead && m.hp > 0) {
        const ratio = Math.min(1, m.hp / oldMax);
        return recalcHp({ ...m, hp: Math.max(1, Math.round(ratio * newMax)) });
      }
      return recalcHp(m);
    };
    party = party.map(rescaleLoadHp);
    let loadReserve = (Array.isArray(save.reserve) ? save.reserve : []).map((m) => rescaleLoadHp(sanitizeMember(m)));
    const storyArchived = repairStoryParty(save.party, save.archived, repaired.flags, save.level, d).archived;
    let loadArchived = storyArchived.map((m) => rescaleLoadHp(sanitizeMember(m)));
    // 云存档若写成了空队伍（party: []），场景里既没有可操作武将也无法战斗；优先从待命 / 档案
    // 补回一名存活武将，仍为空时按开局阵容重建，保证读档后队伍可见、可移动。
    if (party.length === 0) {
      const fromReserve = loadReserve.find((m) => !m.dead);
      if (fromReserve) {
        party = [fromReserve];
        loadReserve = loadReserve.filter((m) => m.key !== fromReserve.key);
      } else {
        const fromArchived = loadArchived.find((m) => !m.dead);
        if (fromArchived) {
          party = [fromArchived];
          loadArchived = loadArchived.filter((m) => m.key !== fromArchived.key);
        } else {
          const starter = (d.content.start.characters ?? [])
            .map((name) => makeMember(name, save.level, d))
            .filter((m): m is Member => !!m);
          if (starter.length) party = autoEquip(starter, true).party;
        }
      }
    }
    const loadSouls: Record<string, number> = {};
    for (const [k, v] of Object.entries(save.souls ?? {})) {
      const n = Math.floor(Number(v));
      if (k && n > 0) loadSouls[k] = n;
    }
    // 后台调低元神碎片合成数量后，读档时把超出新门槛的碎片折算成对应元神，避免显示 x/门槛 且长期不合成。
    const loadSoulFragments = normalizeSoulFragments(save.soulFragments);
    const rebasedLoad = rebaseSoulFragments(loadSoulFragments, loadSouls, soulFragmentCostRef.current);
    const loadEquipFragments = normalizeEquipFragments(save.equipFragments);
    let loadStorage = normalizeBag(save.storage);
    let loadSeasonGold = 0;
    let loadSeasonNotes: string[] = [];
    if (loadSeasonRecords.length > 0) {
      const delivered = deliverSeasonRewards(party, loadStorage, loadSeasonRecords);
      party = delivered.party;
      loadStorage = delivered.storage;
      loadSeasonGold = delivered.gold;
      loadSeasonNotes = delivered.overflowNotes;
    }
    const loadCheckinDates = Array.isArray(save.checkinDates)
      ? Array.from(new Set(save.checkinDates.filter((x): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x)))).slice(-120)
      : [];
    const loadDefeatedEnemies = Array.isArray(save.defeatedEnemies)
      ? Array.from(new Set(save.defeatedEnemies.filter((x): x is string => typeof x === "string" && x.trim().length > 0))).slice(-80)
      : [];
    const loadTowerFloor = clampTowerFloor(save.towerFloor);
    const loadTowerBest = Math.min(TOWER_MAX_FLOOR, Math.max(0, Math.floor(Number(save.towerBest) || 0)));
    const levelMaxMp = maxMpForLevel(save.level);
    // 职位按对敌最后一击击杀数评级：读档时用主角当前击杀数校准战役位阶（兼容旧档按章节晋升的数据）。
    const ytLoaded = rawYtCampaign;
    if (ytLoaded?.active) {
      const heroForRank = party.find((m) => m.name === ytLoaded.heroName);
      let ytForRegister = ytLoaded;
      if (heroForRank) {
        const loadRanks = ytUniqueRanksFor([...party, ...loadReserve]);
        const syncedRank = loadRanks[heroForRank.key] ?? ytRankForKills(heroForRank.kills ?? 0);
        if (syncedRank !== ytLoaded.rank) {
          ytForRegister = { ...ytLoaded, rank: syncedRank };
          rawYtCampaign = ytForRegister;
        }
      }
      registerYtHero(d, ytForRegister);
    }
    const ytCurrent = rawYtCampaign;
    const ytActiveHero = ytCurrent?.active
      ? party.find((m) => m.name === ytCurrent.heroName) ?? null
      : null;
    // 战役主角自动担任军师（兼容旧档未设军师 / 因 B 级智力 < 100 被清空的存档）；
    // 普通主线旧档若军师为空且队中有合格智将，同样自动补任，避免谋略整页无法使用。
    const loadAdviser = ytActiveHero
      ? ytActiveHero.id
      : Number.isFinite(Number(save.adviser)) && save.adviser != null
        ? Number(save.adviser)
        : pickDefaultAdviser(party);
    const spMax = ytActiveHero ? levelMaxMp : adviserMaxMpOf(party, loadAdviser, levelMaxMp);
    setNpcWalk({});
    npcWalkRef.current = {};
    const loadToast = loadSeasonRecords.length > 0
      ? `${seasonSettlementToast(loadSeasonRecords)}${loadSeasonNotes.length ? `；${loadSeasonNotes.join("、")}` : ""}`
      : legacyYtReturned
        ? "已定位回第二章主线剧情点"
        : zhoucangFix.repaired
          ? "已重置周仓战，可回大地图重新触发"
          : "读档完成";
    mutate((prev) => ({
      ...prev,
      screen: "field",
      scene,
      sceneEpoch: prev.sceneEpoch + 1,
      previousLevel: save.previousLevel,
      x: save.x,
      y: save.y,
      dir: save.dir,
      party,
      reserve: loadReserve,
      archived: loadArchived,
      shopTier: Math.max(1, Math.floor(Number(save.shopTier) || 1)),
      souls: rebasedLoad.souls,
      soulShards: Math.max(0, Math.floor(Number(save.soulShards) || 0)),
      soulFragments: rebasedLoad.fragments,
      equipFragments: loadEquipFragments,
      mallDate: typeof save.mallDate === "string" ? save.mallDate : "",
      mallFreeUsed: Math.max(0, Math.floor(Number(save.mallFreeUsed) || 0)),
      mallPaidCount: Math.max(0, Math.floor(Number(save.mallPaidCount) || 0)),
      mallSeed: Math.max(0, Math.floor(Number(save.mallSeed) || 0)),
      mallBought: Array.isArray(save.mallBought)
        ? save.mallBought.filter((x): x is string => typeof x === "string" && x.length > 0).slice(0, 64)
        : [],
      gachaPity: Math.max(0, Math.min(GACHA_SSR_PITY - 1, Math.floor(Number(save.gachaPity) || 0))),
      checkinDates: loadCheckinDates,
      defeatedEnemies: loadDefeatedEnemies,
      towerSeason: typeof save.towerSeason === "string" ? save.towerSeason : "",
      towerFloor: loadTowerFloor,
      towerBest: Math.min(TOWER_MAX_FLOOR, Math.max(loadTowerBest, loadTowerFloor - 1)),
      towerResetDate: typeof save.towerResetDate === "string" ? save.towerResetDate : "",
      ytCampaign: rawYtCampaign,
      ytSeason: typeof save.ytSeason === "string" ? save.ytSeason : "",
      hanju: normalizeHanjuState(save.hanju),
      seasonSettled: loadSeasonSettled,
      hanjuScene: false,
      storage: loadStorage,
      money: save.money + loadSeasonGold,
      activityRechargeGold: save.activityRechargeGold ?? 0,
      activityConsumeGold: save.activityConsumeGold ?? 0,
      mp: clamp(Number.isFinite(Number(save.mp)) ? Number(save.mp) : spMax, 0, spMax),
      maxMp: levelMaxMp,
      adviser: party.some((m) => m.id === loadAdviser) ? loadAdviser : null,
      level: save.level,
      exp: save.exp,
      flags: save.flags,
      openedChests: save.openedChests,
      formation: save.formation,
      chapter: save.chapter,
      meetStep: 0,
      eventPos: {},
      eventActors: {},
      panel: null,
      dialogue: null,
      battle: null,
      shop: null,
      coupon: null,
      room: null,
      // 读档收尾把上一局遗留的演出瞬态全部归零：尤其是 faded（全屏黑幕层 z21，
      // 不随 screen 消失，会把整个场景盖住让人以为“读档后卡住”）。
      faded: false,
      boat: null,
      banner: null,
      shake: false,
      gameoverReason: "",
      toast: loadToast,
    }));
    toast(loadToast);
    if (loadSeasonChanged && slot !== undefined) {
      const settledPayload = makeSavePayload(snapRef.current, prevSceneRef.current, ytReturnRef.current);
      if (settledPayload) {
        localStorage.setItem(savePrefix + slot, JSON.stringify(settledPayload));
        savesRef.current = { ...savesRef.current, [slot]: settledPayload };
        setSavesRev((v) => v + 1);
        if (userId) void pushCloudSave(slot, settledPayload);
      }
    }
    setSceneLoading(null);
    setBattleStartWipe(false);
    setBattleLoading(null);
    const spawn = { x: save.x, y: save.y };
    currentSceneToken.current++;
    setTimeout(() => runAutoEvents(scene, spawn, currentSceneToken.current), 520);
    } catch {
      // 极端损坏的云存档 / 手改存档不能让读档点击静默失败或留下白屏。
      toast("读取存档失败：存档数据异常");
    }
  }, [adviserMaxMpOf, autoEquip, blockedAt, chapter2ReturnTarget, currentData, deliverSeasonRewards, giveItemToParty, makeMember, mutate, pickDefaultAdviser, pushCloudSave, recalcHp, repairStoryParty, runAutoEvents, savePrefix, seedVisiblePartyTrail, spawnFor, toast, userId]);

  // 页面被移动端系统回收到后台并重载时，从 sessionStorage 的实时快照恢复探索画面；
  // 只在首次数据加载完成、仍停在标题时尝试一次，正常进游戏 / 主动回标题后不再触发。
  const liveRestoreState = useRef<"idle" | "restoring" | "done">("idle");
  useEffect(() => {
    if (!data || snap.screen !== "title" || liveRestoreState.current !== "idle") return;
    liveRestoreState.current = "restoring";
    let restore: SavePayload | null = null;
    try {
      const raw = sessionStorage.getItem(liveKey);
      if (raw) {
        sessionStorage.removeItem(liveKey);
        const parsed = JSON.parse(raw) as { savedAt?: number; save?: unknown };
        if (
          parsed?.save &&
          isSaveLike(parsed.save) &&
          Date.now() - Number(parsed.savedAt || 0) <= 24 * 60 * 60 * 1000
        ) {
          restore = parsed.save;
        }
      }
    } catch {
      restore = null;
    }
    if (!restore) {
      liveRestoreState.current = "done";
      return;
    }
    void loadSave(restore).finally(() => {
      liveRestoreState.current = "done";
    });
  }, [data, liveKey, loadSave, snap.screen]);

  // 停留在游戏里跨过赛季结束时间时，每 15 秒检查一次统一赛季，按进度结算发奖并清空到期活动进度。
  useEffect(() => {
    if (snap.screen !== "field") return;
    const timer = window.setInterval(() => {
      seasonSettleRef.current?.();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [snap.screen]);

  /**
   * 军帐 · 物品使用：单体道具（赤心丹 / 铜仙丹 / 银仙丹 / 金仙丹 / 招魂丹）需要先选目标，
   * 全队道具（野营帐 / 智复丹）直接生效；使用后按原版弹出对话框显示效果。
   */
  const useInventoryItem = useCallback((name: string, memberIndex?: number, targetIndex?: number): boolean => {
    const d = currentData();
    const item = d.items.get(name);
    const kind = itemEffectKind(item);
    if (!item || !kind) {
      toast("该物品不能在军帐中使用");
      return false;
    }
    const s = snapRef.current;
    if (partyItemCount(s.party, name) <= 0) { toast(`没有 ${name}`); return false; }
    let problem: string | null = null;
    let effectText: string | null = null;
    mutate((prev) => {
      // 野营帐是原版 501.lua 的全队 Rest：兵力与 SP 一起回满，不是单体药。
      if (kind === "camp") {
        const res = takeItemFromParty(prev.party, name, 1);
        if (!res.taken) { problem = `没有 ${name}`; return prev; }
        effectText = "全队兵力与 SP 已恢复";
        return {
          ...prev,
          mp: adviserMaxMpOf(prev.party, prev.adviser, prev.maxMp),
          party: res.party.map((m) => (m.dead ? m : { ...m, hp: m.maxHp })),
        };
      }
      if (kind === "sp") {
        const maxMp = adviserMaxMpOf(prev.party, prev.adviser, prev.maxMp);
        const after = Math.min(Math.max(maxMp, prev.maxMp), prev.mp + Math.max(1, item.damageCoef || 30));
        const gain = Math.max(0, after - prev.mp);
        if (gain <= 0) { problem = "谋略点已满，无需使用"; return prev; }
        const res = takeItemFromParty(prev.party, name, 1);
        if (!res.taken) { problem = `没有 ${name}`; return prev; }
        effectText = `全队恢复 ${gain} 谋略点（当前 SP ${after}）`;
        return { ...prev, mp: after, party: res.party };
      }
      const idx = targetIndex ?? memberIndex ?? prev.panel?.member ?? 0;
      const target = prev.party[idx];
      if (!target) { problem = "没有可使用的对象"; return prev; }
      if (kind === "revive") {
        if (!target.dead) { problem = `${target.name} 尚未阵亡，无需招魂`; return prev; }
        const res = takeItemFromParty(prev.party, name, 1);
        if (!res.taken) { problem = `没有 ${name}`; return prev; }
        const revivedHp = Math.min(target.maxHp, 4000);
        effectText = `${target.name} 复归！兵力恢复 ${revivedHp}/${target.maxHp}`;
        return {
          ...prev,
          party: res.party.map((m) => m.key === target.key ? { ...m, hp: revivedHp, dead: false } : m),
        };
      }
      if (target.dead) { problem = "阵亡的武将需要「招魂丹」才能复活"; return prev; }
      if (target.hp >= target.maxHp) { problem = `${target.name} 兵力已满，无需使用`; return prev; }
      const res = takeItemFromParty(prev.party, name, 1);
      if (!res.taken) { problem = `没有 ${name}`; return prev; }
      const heal = Math.max(1, item.damageCoef > 0 ? item.damageCoef : 120 + prev.level * 10) * HP_MULT;
      const nextHp = clamp(target.hp + heal, 0, target.maxHp);
      const recovered = Math.max(0, nextHp - target.hp);
      effectText = `${target.name} 恢复 ${recovered} 士兵（兵力 ${nextHp}/${target.maxHp}）`;
      return { ...prev, party: res.party.map((m) => m.key === target.key ? { ...m, hp: nextHp } : m) };
    });
    if (problem) { toast(problem); return false; }
    if (effectText) {
      const text = effectText;
      // 原版道具生效后弹对话框显示使用效果；按 J/K 确认后回到物品页。
      mutate((prev) => ({ ...prev, dialogue: { name, profile: null, text, ask: false, choice: 0 } }));
      return true;
    }
    return false;
  }, [adviserMaxMpOf, currentData, mutate, partyItemCount, takeItemFromParty, toast]);

  /** 物品页按 J：单体道具进入选择武将阶段，全队道具直接使用；装备直接切到装备页穿戴。 */
  const beginInventoryItem = useCallback((name: string, memberIndex: number) => {
    const d = currentData();
    const item = d.items.get(name);
    if (!item && d.equipment.get(name)) {
      // 剧情获得的装备（如楼桑村猎叉、石斧、皮甲）放在随身物品栏里，不是丹药，
      // 按 J 不应提示「不能在军帐中使用」，直接切到装备页并定位到当前武将。
      mutate((prev) => prev.panel ? {
        ...prev,
        panel: { kind: "equipment", cursor: 0, member: memberIndex },
      } : prev);
      toast(`「${name}」是装备，已切到装备页`);
      return;
    }
    const kind = itemEffectKind(item);
    if (!item || !kind) { toast("该物品不能在军帐中使用"); return; }
    if (!itemNeedsSingleTarget(item)) {
      useInventoryItem(name, memberIndex);
      return;
    }
    const targets = itemTargetsOf(snapRef.current.party, item);
    if (targets.length === 0) {
      toast(kind === "revive" ? "没有阵亡的武将可招魂" : "没有可使用的对象");
      return;
    }
    mutate((prev) => prev.panel ? {
      ...prev,
      panel: { ...prev.panel, stage: "target", item: name, member: memberIndex, cursor: 0, note: null },
    } : prev);
  }, [currentData, mutate, toast, useInventoryItem]);

  const equipItem = useCallback((name: string, memberIndex?: number) => {
    const d = currentData();
    const equip = d.equipment.get(name);
    if (!equip) { toast("这不是装备"); return; }
    const s = snapRef.current;
    const targetIdx = memberIndex ?? s.panel?.member ?? 0;
    const target = s.party[targetIdx];
    if (!target) return;
    const targetChar = d.characters.get(target.name);
    if (!canEquipWith(d, target, equip)) {
      toast(`${target.name}不能使用${name}（可用武器：${weaponTypeNames(targetChar?.weapon ?? 0)}）`);
      return;
    }
    const slot = equip.equipType;
    mutate((prev) => {
      const t = prev.party[targetIdx];
      if (!t) return prev;
      // 优先从该武将自己的背包里拿，没有再看队友背包。
      const fromIdx = countInBag(t.bag, name) > 0 ? targetIdx : prev.party.findIndex((m) => countInBag(m.bag, name) > 0);
      if (fromIdx < 0) return prev;
      let party = prev.party.map((m, idx) => {
        if (idx !== fromIdx) return m;
        return { ...m, bag: removeFromBag(m.bag, name, 1).bag };
      });
      const old = prev.party[targetIdx].equipment[slot] ?? null;
      party = party.map((m, idx) => idx === targetIdx ? { ...m, equipment: { ...m.equipment, [slot]: name } } : m);
      if (old) {
        // 换下来的旧装备放回该武将背包，格子满了就塞给队友，都满则放回原背包（此时刚扣掉 1 件，必有空位）。
        let placed = false;
        party = party.map((m, idx) => {
          if (placed) return m;
          const bag = normalizeBag(m.bag);
          if (!bagHasRoom(bag, old)) return m;
          placed = true;
          return { ...m, bag: addToBag(bag, old, 1).bag };
        });
        if (!placed) {
          party = party.map((m, idx) => idx === targetIdx ? { ...m, bag: addToBag(m.bag, old, 1).bag } : m);
        }
      }
      toast(`${t.name} 装备了 ${name}`);
      return { ...prev, party };
    });
  }, [currentData, mutate, toast]);

  /** 卸下已装备的装备并放回该武将物品栏（8 格满则提示）。 */
  const unequipItem = useCallback((slot: number, memberIndex?: number) => {
    const s = snapRef.current;
    const targetIdx = memberIndex ?? s.panel?.member ?? 0;
    const t = s.party[targetIdx];
    const name = t?.equipment?.[slot];
    if (!t || !name) return;
    const bag = normalizeBag(t.bag);
    if (!bagHasRoom(bag, name)) { toast(`${t.name} 的物品栏已满，无法卸下${name}`); return; }
    mutate((prev) => {
      const m = prev.party[targetIdx];
      if (!m || !m.equipment?.[slot]) return prev;
      const nextBag = addToBag(normalizeBag(m.bag), name, 1).bag;
      return {
        ...prev,
        party: prev.party.map((x, i) => i === targetIdx
          ? { ...x, equipment: { ...x.equipment, [slot]: null }, bag: nextBag }
          : x),
      };
    });
    toast(`${t.name} 卸下了 ${name}`);
  }, [mutate, toast]);

  /** 把物品栏里的道具 / 未装备装备转交 1 个给另一名出战武将。 */
  const transferItem = useCallback((name: string, fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) { toast("不能转交给自己"); return; }
    let msg: string | null = null;
    mutate((prev) => {
      const from = prev.party[fromIdx];
      const to = prev.party[toIdx];
      if (!from || !to) return prev;
      if (countInBag(from.bag, name) <= 0) { msg = `${from.name} 没有 ${name}`; return prev; }
      const toBag = normalizeBag(to.bag);
      if (!bagHasRoom(toBag, name)) { msg = `${to.name} 的物品栏已满`; return prev; }
      const removed = removeFromBag(from.bag, name, 1);
      const added = addToBag(toBag, name, 1);
      msg = `${from.name} 把 ${name} 转交给 ${to.name}`;
      return {
        ...prev,
        party: prev.party.map((m, i) => {
          if (i === fromIdx) return { ...m, bag: removed.bag };
          if (i === toIdx) return { ...m, bag: added.bag };
          return m;
        }),
      };
    });
    if (msg) toast(msg);
  }, [mutate, toast]);

  /* ---------------------- 武将星级 / 元神 / 招募 ---------------------- */

/** 升星：消耗该武将元神，1→2 20、2→3 50、3→4 120、4→5 250；每星在当前基础属性上 ×1.1（+10%）。 */
const upgradeMemberStar = useCallback((name: string) => {
  let msg: string | null = null;
  mutate((prev) => {
    const inParty = prev.party.findIndex((m) => m.name === name);
    const inReserve = inParty < 0 ? prev.reserve.findIndex((m) => m.name === name) : -1;
    const m = inParty >= 0 ? prev.party[inParty] : inReserve >= 0 ? prev.reserve[inReserve] : null;
    if (!m) { msg = "未拥有该武将"; return prev; }
    const star = clampStar(m.star ?? 1);
    if (star >= MAX_STAR) { msg = `${m.name} 已是 5 星`; return prev; }
    const cost = STAR_UP_COST[star];
    const have = prev.souls[name] ?? 0;
    if (have < cost) { msg = `元神不足：${m.name} ${star}★→${star + 1}★ 需要 ${cost} 元神（现有 ${have}）`; return prev; }
    const up = recalcHp({ ...m, star: star + 1 });
    // 升星后最大兵力变高，当前兵力同步加上增量（满血仍是满血）；阵亡武将保持阵亡，不能靠升星白嫖复活。
    const next: Member = m.dead
      ? { ...up, hp: 0, dead: true }
      : { ...up, hp: clamp(m.hp + (up.maxHp - m.maxHp), 1, up.maxHp), dead: false };
    msg = `${m.name} 升至 ${star + 1} 星！基础属性在当前基础上提升 10%`;
    return {
      ...prev,
      party: inParty >= 0 ? prev.party.map((x, i) => (i === inParty ? next : x)) : prev.party,
      reserve: inReserve >= 0 ? prev.reserve.map((x, i) => (i === inReserve ? next : x)) : prev.reserve,
      souls: { ...prev.souls, [name]: have - cost },
    };
  });
  if (msg) toast(msg);
}, [mutate, recalcHp, toast]);

/** 10 元神合成 1 星武将（未拥有该武将时可用）。 */
const synthesizeMember = useCallback((name: string) => {
  const d = currentData();
  let msg: string | null = null;
  mutate((prev) => {
    if (prev.party.some((m) => m.name === name) || prev.reserve.some((m) => m.name === name)) {
      msg = `${name} 已在队中，可直接用元神升星`;
      return prev;
    }
    const have = prev.souls[name] ?? 0;
    if (have < SOUL_SYNTH_COST) { msg = `元神不足：合成 ${name}（1★）需要 ${SOUL_SYNTH_COST} 元神`; return prev; }
    const m = makeMember(name, prev.level, d, 1);
    if (!m) { msg = "无法合成该武将"; return prev; }
    msg = `合成 ${name}（1★）成功，已加入待命武将`;
    return { ...prev, reserve: [...prev.reserve, { ...m, recruited: true }], souls: { ...prev.souls, [name]: have - SOUL_SYNTH_COST } };
  });
  if (msg) toast(msg);
}, [currentData, makeMember, mutate, toast]);

/** 发给抽卡结果用的人物 / 元神图像。 */
const gachaImageOf = useCallback((name: string): string | null => {
  const d = dataRef.current;
  const c = d?.characters.get(name);
  if (!c?.modelTexture) return null;
  return spriteForModel(c.modelTexture) ?? `/game-assets/kongming/units_field_walk/${c.modelTexture}.png`;
}, []);

/** 常驻武将招募：单抽 100 金 / 十连 900 金；武将 48%（5★1%/4★2%/3★5%/2★10%/1★30%）、元神 52%（稀有度阶梯递减），累计 300 抽必出 SSR 以上武将。 */
const pullGacha = useCallback((count: 1 | 10) => {
  const d = currentData();
  const s = snapRef.current;
  const summonPanel = s.panel?.kind === "summon";
  if (!summonPanel) return;
  const cost = count === 10 ? GACHA_TEN_COST : GACHA_SINGLE_COST;
  if (s.money < cost) { toast(`金不足：${count === 10 ? "十连" : "单抽"}需要 ${cost} 金`); return; }
  if (s.panel?.rolls) return;
  const pool = gachaPoolOf(d);
  if (pool.length === 0) { toast("招募池为空"); return; }
  const ssrPool = pool.filter((n) => {
    const r = gachaRarityOfName(d, n);
    return r === "SSR" || r === "Ultra";
  });
  const rolls: GachaRoll[] = [];
  let party = s.party;
  let reserve = s.reserve;
  const souls = { ...s.souls };
  let pity = Math.max(0, Math.min(GACHA_SSR_PITY - 1, Math.floor(Number(s.gachaPity) || 0)));
  const ownedStar = (name: string): { where: "party" | "reserve"; idx: number; star: number } | null => {
    const pi = party.findIndex((m) => m.name === name);
    if (pi >= 0) return { where: "party", idx: pi, star: clampStar(party[pi].star ?? 1) };
    const ri = reserve.findIndex((m) => m.name === name);
    if (ri >= 0) return { where: "reserve", idx: ri, star: clampStar(reserve[ri].star ?? 1) };
    return null;
  };
  for (let i = 0; i < count; i++) {
    const forcedSsr = pity >= GACHA_SSR_PITY - 1;
    let star = 0;
    let name: string;
    if (forcedSsr) {
      // 第 300 抽保底：必出 SSR 或 Ultra 武将（不走元神结果）。
      name = pickOne(ssrPool.length > 0 ? ssrPool : pool);
      star = rollGachaStarForCharacter();
    } else {
      star = rollGachaStar();
      if (star === 0) {
        // 52% 元神：稀有度阶梯概率递减。
        pity += 1;
        name = pickGachaSoulName(d, pool);
        const rarity = gachaRarityOfName(d, name);
        const image = gachaImageOf(name);
        const add = 1;
        souls[name] = (souls[name] ?? 0) + add;
        rolls.push({ kind: "soul", name, star: 0, rarity, souls: add, image,
          desc: `抽到「${name}」元神 ×${add}（${rarity} · 当前 ${souls[name]}，集齐 ${SOUL_SYNTH_COST} 可合成 1★ 武将）` });
        continue;
      }
      name = pickOne(pool);
      pity += 1;
    }
    const rarity = gachaRarityOfName(d, name);
    const image = gachaImageOf(name);
    const c = d.characters.get(name);
    const owned = ownedStar(name);
    if (owned && owned.star >= star) {
      const gain = DUP_SOUL_GAIN[star] ?? 2;
      souls[name] = (souls[name] ?? 0) + gain;
      rolls.push({ kind: "dup", name, star, rarity, souls: gain, image,
        desc: `重复获得「${name}」${star}★（${rarity}），转化为 ${gain} 元神（当前 ${souls[name]}）` });
    } else if (owned) {
      // 已有低星武将 → 直接获得更高星版本（覆盖升星）。
      const up = recalcHp({ ...(owned.where === "party" ? party[owned.idx] : reserve[owned.idx]), star });
      if (owned.where === "party") party = party.map((m, idx) => (idx === owned.idx ? { ...up, hp: up.maxHp, dead: false } : m));
      else reserve = reserve.map((m, idx) => (idx === owned.idx ? { ...up, hp: up.maxHp, dead: false } : m));
      rolls.push({ kind: "upgrade", name, star, rarity, image,
        desc: `获得「${name}」${star}★（${rarity}）！原 ${owned.star}★ 武将直接升至 ${star}★` });
    } else {
      const m = makeMember(name, s.level, d, star);
      if (!m) continue;
      reserve = [...reserve, { ...m, recruited: true }];
      rolls.push({ kind: "char", name, star, rarity, image,
        desc: `获得「${name}」${star}★（${rarity} · ${starText(star)}）：武力 ${scaleByStar(c?.stats[4] ?? 0, star)} 智力 ${scaleByStar(c?.stats[5] ?? 0, star)} 兵力 ${m.maxHp}，已加入待命武将${forcedSsr ? "（300 抽保底）" : ""}` });
    }
    if (rarity === "SSR" || rarity === "Ultra") pity = 0;
  }
  const gachaNote = `消耗 ${cost} 金，获得 ${rolls.length} 项 · SSR+ 保底进度 ${pity}/${GACHA_SSR_PITY}`;
  mutate((prev) => {
    const common = {
      money: prev.money - cost,
      activityConsumeGold: (prev.activityConsumeGold ?? 0) + cost,
      party,
      reserve,
      souls,
      gachaPity: pity,
    };
    if (prev.panel?.kind === "summon") return { ...prev, ...common, panel: { ...prev.panel, rolls, reveal: 0, note: gachaNote } };
    return prev;
  });
}, [currentData, gachaImageOf, makeMember, mutate, recalcHp, toast]);

/** 抽奖逐张揭晓动画：每 420ms 翻开一张。 */
useEffect(() => {
  const summon = snap.panel?.kind === "summon" ? snap.panel : null;
  const reveal = summon?.rolls ? (summon.reveal ?? 0) : 0;
  const total = summon?.rolls?.length ?? 0;
  if (total <= 0 || reveal >= total) return;
  const timer = window.setTimeout(() => {
    mutate((prev) => {
      if (prev.panel?.kind === "summon" && prev.panel.rolls) {
        return { ...prev, panel: { ...prev.panel, reveal: Math.min(prev.panel.rolls.length, (prev.panel.reveal ?? 0) + 1) } };
      }
      return prev;
    });
  }, 420);
  return () => window.clearTimeout(timer);
}, [snap.panel, mutate]);

const closeGachaRolls = useCallback(() => {
  mutate((prev) => {
    if (prev.panel?.kind === "summon") return { ...prev, panel: { ...prev.panel, rolls: null, reveal: 0 } };
    return prev;
  });
}, [mutate]);

/** 商城内的提示：同时写进面板底部提示条（mallNote，持久可见）并弹 toast。 */
const mallNotice = useCallback((message: string) => {
  mutate((prev) => prev.panel?.kind === "mall" ? { ...prev, panel: { ...prev.panel, note: message } } : prev);
  toast(message);
}, [mutate, toast]);

/** 商城货架已购记录写入：同一货架每件商品只允许买一次，刷新（换 seed）后清空。 */
function mallBoughtPatch(
  prev: { mallDate?: string; mallSeed?: number; mallBought?: string[] },
  offerId: string,
  today: string,
  seed: number,
) {
  const same = prev.mallDate === today;
  const list = same && Array.isArray(prev.mallBought) ? prev.mallBought : [];
  return {
    mallDate: today,
    mallSeed: same && prev.mallSeed ? (prev.mallSeed >>> 0) : seed,
    mallBought: Array.from(new Set([...list, offerId])),
  };
}

/** 军帐 · 商城：金购走本地存档扣金，券购走服务端扣券；每件商品每货架限购一次，成功后发放奖励。 */
const mallBuyLockRef = useRef(false);
const buyMallOffer = useCallback(async (offerId: string, currency: "gold" | "coupon") => {
  if (mallBuyLockRef.current) return;
  const d = currentData();
  const s = snapRef.current;
  const today = localDateKey(new Date());
  const day = mallDayStateOf(s, today);
  const offer = mallOfferOf(d, s, offerId);
  if (!offer) { mallNotice("商品已刷新，请重新选择"); return; }
  if (day.bought.includes(offer.id)) {
    mallNotice(`「${offer.label}」本货架已购买（每件限购一次），刷新货架后可再次购买`);
    return;
  }
  const isGold = currency === "gold";
  if (isGold && offer.gold == null) {
    mallNotice(`「${offer.label}」高于当前城镇售卖等级一档，只能用工券购买`);
    return;
  }
  if ((offer.kind === "item" || offer.kind === "equipment") && offer.target
    && !s.party.some((m) => bagHasRoom(m.bag, offer.target!))) {
    mallNotice("随身物品栏已满（每名武将 8 格）");
    return;
  }
  if (isGold) {
    const cost = offer.gold!;
    if (s.money < cost) { mallNotice(`金不足：需要 ${cost} 金，现有 ${s.money} 金`); return; }
    let note = "";
    mallBuyLockRef.current = true;
    try {
      mutate((prev) => {
        if (prev.money < cost) return prev;
        if (mallDayStateOf(prev, today).bought.includes(offer.id)) return prev;
        const res = applyMallReward(d, prev, offer, giveItemToParty);
        note = res.note;
        return {
          ...prev,
          ...res.patch,
          ...mallBoughtPatch(prev, offer.id, today, day.seed),
          money: prev.money - cost,
          activityConsumeGold: (prev.activityConsumeGold ?? 0) + cost,
          panel: prev.panel ? { ...prev.panel, note: `${res.note} · 花费 ${cost} 金（本货架已购买）` } : prev.panel,
        };
      });
      if (note) toast(note);
    } finally {
      mallBuyLockRef.current = false;
    }
    return;
  }
  if (!activity) { mallNotice("请先登录并在孔明传活动开启后兑换"); return; }
  if (activity.status !== "active") { mallNotice("孔明传活动未开启或不在活动期内"); return; }
  if (couponTickets < offer.tickets) {
    mallNotice(`${activity.couponName}不足：需要 ${offer.tickets} 张，现有 ${couponTickets} 张`);
    return;
  }
  mallBuyLockRef.current = true;
  mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, note: `正在用 ${offer.tickets} 张${activity.couponName}购买 ${offer.label}…` } } : prev);
  try {
    const result = await buyKongmingMallOfferAction({ offerId: mallCouponOfferId(offer.tickets) });
    if (!result.success) {
      mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, note: result.message } } : prev);
      toast(result.message);
      return;
    }
    setCouponTickets(result.remaining ?? Math.max(0, couponTickets - offer.tickets));
    let note = result.message;
    let alreadyBought = false;
    mutate((prev) => {
      if (mallDayStateOf(prev, today).bought.includes(offer.id)) {
        alreadyBought = true;
        return prev.panel ? { ...prev, panel: { ...prev.panel, note: "该商品本货架已购买，本次未重复发放" } } : prev;
      }
      const res = applyMallReward(currentData(), prev, offer, giveItemToParty);
      note = res.note;
      return {
        ...prev,
        ...res.patch,
        ...mallBoughtPatch(prev, offer.id, today, day.seed),
        panel: prev.panel ? { ...prev.panel, note: `${res.note} · 本货架已购买` } : prev.panel,
      };
    });
    if (!alreadyBought) toast(note);
  } catch (error) {
    const message = error instanceof Error ? error.message : "兑换失败，请稍后重试";
    mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, note: message } } : prev);
    toast(message);
  } finally {
    mallBuyLockRef.current = false;
  }
}, [activity, couponTickets, currentData, giveItemToParty, mallNotice, mutate, toast]);

/** 军帐 · 商城：刷新货架。每天前 3 次免费，用完后每次消耗 1 张当期券（服务端扣券）。 */
const refreshMallShelf = useCallback(async () => {
  const today = localDateKey(new Date());
  const day = mallDayStateOf(snapRef.current, today);
  const nextSeedFor = (freeUsed: number, paidCount: number) => {
    let seed = mallNextSeed(today, freeUsed, paidCount);
    if (seed === day.seed) seed = (seed + 1) >>> 0;
    return seed;
  };
  if (day.freeLeft > 0) {
    const freeUsed = day.freeUsed + 1;
    const seed = nextSeedFor(freeUsed, day.paidCount);
    const freeLeftAfter = Math.max(0, MALL_FREE_REFRESH_PER_DAY - freeUsed);
    mutate((prev) => ({
      ...prev,
      mallDate: today,
      mallSeed: seed,
      mallFreeUsed: freeUsed,
      mallPaidCount: day.paidCount,
      mallBought: [],
      panel: prev.panel?.kind === "mall"
        ? { ...prev.panel, cursor: 0, note: `已刷新货架（本货架限购已重置，今日免费刷新剩余 ${freeLeftAfter} 次）` }
        : prev.panel,
    }));
    toast(`已刷新货架 · 今日剩余免费刷新 ${freeLeftAfter} 次`);
    return;
  }
  if (!activity || activity.status !== "active") {
    mallNotice("今日免费刷新已用完，之后刷新需要活动券（请先登录并在活动期内）");
    return;
  }
  if (couponTickets < MALL_REFRESH_TICKET_COST) {
    mallNotice(`今日 ${MALL_FREE_REFRESH_PER_DAY} 次免费刷新已用完，用券刷新需要 ${MALL_REFRESH_TICKET_COST} 张${activity.couponName}（现有 ${couponTickets} 张）`);
    return;
  }
  mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, note: `正在用 ${MALL_REFRESH_TICKET_COST} 张${activity.couponName}刷新货架…` } } : prev);
  try {
    const result = await buyKongmingMallOfferAction({ offerId: MALL_REFRESH_OFFER_ID });
    if (!result.success) {
      mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, note: result.message } } : prev);
      toast(result.message);
      return;
    }
    setCouponTickets(result.remaining ?? Math.max(0, couponTickets - MALL_REFRESH_TICKET_COST));
    const paidCount = day.paidCount + 1;
    const seed = nextSeedFor(day.freeUsed, paidCount);
    mutate((prev) => ({
      ...prev,
      mallDate: today,
      mallSeed: seed,
      mallFreeUsed: day.freeUsed,
      mallPaidCount: paidCount,
      mallBought: [],
      panel: prev.panel?.kind === "mall"
        ? { ...prev.panel, cursor: 0, note: `已用 ${MALL_REFRESH_TICKET_COST} 张${activity.couponName}刷新货架（本货架限购已重置）` }
        : prev.panel,
    }));
    toast(`已用 ${MALL_REFRESH_TICKET_COST} 张${activity.couponName}刷新货架`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "刷新失败，请稍后重试";
    mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, note: message } } : prev);
    toast(message);
  }
}, [activity, couponTickets, mallNotice, mutate, toast]);

/** 元神页 · 武将碎片合成：消耗 10 枚武将碎片换 1 个随机常驻武将元神。 */
const synthesizeSoulShard = useCallback(() => {
  const d = currentData();
  const s = snapRef.current;
  const have = Math.max(0, Math.floor(Number(s.soulShards) || 0));
  if (have < MALL_SHARD_COST) { toast(`武将碎片不足：合成需要 ${MALL_SHARD_COST} 枚，现有 ${have} 枚`); return; }
  const pool = gachaPoolOf(d);
  if (pool.length === 0) { toast("招募池为空，无法合成"); return; }
  const name = pickGachaSoulName(d, pool);
  const rarity = gachaRarityOfName(d, name);
  let note = "";
  mutate((prev) => {
    const left = Math.max(0, Math.floor(Number(prev.soulShards) || 0));
    if (left < MALL_SHARD_COST) { note = `武将碎片不足：合成需要 ${MALL_SHARD_COST} 枚，现有 ${left} 枚`; return prev; }
    const after = (prev.souls[name] ?? 0) + 1;
    note = `消耗 ${MALL_SHARD_COST} 枚武将碎片，获得「${name}」元神 ×1（${rarity} · 当前 ${after}）`;
    return {
      ...prev,
      soulShards: left - MALL_SHARD_COST,
      souls: { ...prev.souls, [name]: after },
      panel: prev.panel ? { ...prev.panel, note } : prev.panel,
    };
  });
  if (note) toast(note);
}, [currentData, mutate, toast]);

  /** 部将 · 打造：用护腕 / 战靴 / 佩饰 1 档碎片合成 1 档装备，或 3 件 1 档 + 金打造为 2 档装备。 */
const forgeEquipSlot = useCallback((row: number) => {
  const s = snapRef.current;
  const slotIdx = clamp(Math.floor(row / 2), 0, EXTRA_EQUIP_SLOTS.length - 1);
  const slot = EXTRA_EQUIP_SLOTS[slotIdx];
  if (!slot) return;
  const action = row % 2 === 0 ? "synth" : "forge";
  const fragCost = sanitizeSoulFragmentCost(soulFragmentCostRef.current);
  let note = "";
  if (action === "synth") {
    const have = equipFragmentCountOf(s.equipFragments, slot.key);
    if (have < fragCost) {
      toast(`${slot.fragmentName}不足：合成需要 ${fragCost} 枚，现有 ${have} 枚`);
      return;
    }
    mutate((prev) => {
      const left = equipFragmentCountOf(prev.equipFragments, slot.key);
      if (left < fragCost) return prev;
      const res = giveItemToParty(prev.party, slot.itemName, 1);
      if (res.left > 0) {
        note = "随身物品栏已满，请先整理后再合成";
        return prev.panel ? { ...prev, panel: { ...prev.panel, note } } : prev;
      }
      const nextFrag = { ...(prev.equipFragments ?? {}) };
      const after = left - fragCost;
      if (after > 0) nextFrag[slot.key] = after;
      else delete nextFrag[slot.key];
      note = `消耗 ${slot.fragmentName} ×${fragCost}，合成 ${slot.itemName} ×1（已放入随身物品栏）`;
      return { ...prev, party: res.party, equipFragments: nextFrag, panel: prev.panel ? { ...prev.panel, note } : prev.panel };
    });
    if (note) toast(note);
    return;
  }
  const haveTier1 = countItemInMembers([...s.party, ...s.reserve, ...s.archived], slot.itemName);
  if (haveTier1 < EXTRA_FORGE_PARTS) {
    toast(`打造 ${slot.tier2Name} 需要 ${slot.itemName} ×${EXTRA_FORGE_PARTS}，现有 ${haveTier1} 件`);
    return;
  }
  if (s.money < EXTRA_FORGE_GOLD) {
    toast(`金不足：打造 ${slot.tier2Name} 需要 ${EXTRA_FORGE_GOLD} 金，现有 ${s.money} 金`);
    return;
  }
  mutate((prev) => {
    if (countItemInMembers([...prev.party, ...prev.reserve, ...prev.archived], slot.itemName) < EXTRA_FORGE_PARTS) return prev;
    if (prev.money < EXTRA_FORGE_GOLD) return prev;
    const p = takeItemFromMembers(prev.party, slot.itemName, EXTRA_FORGE_PARTS);
    const r = takeItemFromMembers(prev.reserve, slot.itemName, EXTRA_FORGE_PARTS - p.taken);
    const a = takeItemFromMembers(prev.archived, slot.itemName, EXTRA_FORGE_PARTS - p.taken - r.taken);
    if (p.taken + r.taken + a.taken < EXTRA_FORGE_PARTS) return prev;
    const given = giveItemToParty(p.members, slot.tier2Name, 1);
    if (given.left > 0) {
      note = "随身物品栏已满，请先整理后再打造";
      return prev.panel ? { ...prev, panel: { ...prev.panel, note } } : prev;
    }
    note = `消耗 ${slot.itemName} ×${EXTRA_FORGE_PARTS} + ${EXTRA_FORGE_GOLD} 金，打造 ${slot.tier2Name} ×1`;
    return {
      ...prev,
      party: given.party,
      reserve: r.members,
      archived: a.members,
      money: prev.money - EXTRA_FORGE_GOLD,
      activityConsumeGold: (prev.activityConsumeGold ?? 0) + EXTRA_FORGE_GOLD,
      panel: prev.panel ? { ...prev.panel, note } : prev.panel,
    };
  });
  if (note) toast(note);
}, [giveItemToParty, mutate, toast]);

/** 每日签到：按本地自然日领取当天（周一至周日对应）的物品奖励，并写入 checkinDates。 */
  const claimDailyCheckin = useCallback(() => {
    const now = new Date();
    const today = localDateKey(now);
    const dayIdx = (now.getDay() + 6) % 7;
    const reward = CHECKIN_REWARDS[dayIdx];
    let note = "";
    mutate((prev) => {
      if (prev.checkinDates.includes(today)) {
        note = "今日已签到，明天再来领取奖励";
        return prev;
      }
      const res = giveItemToParty(prev.party, reward.item, reward.count);
      if (res.left > 0) {
        note = "随身物品栏已满，请先整理物品后再签到";
        return prev;
      }
      note = `签到成功：获得 ${reward.item} ×${reward.count}`;
      return { ...prev, party: res.party, checkinDates: [...prev.checkinDates, today] };
    });
    toast(note);
  }, [giveItemToParty, mutate, toast]);

  /** 千层塔：按本期当前层生成敌方阵容并进入试炼战斗（非野外战，敌方全员最高星并带装备 / 属性强化）。 */
  const startTowerFloor = useCallback(() => {
    seasonSettleRef.current?.();
    const d = currentData();
    const s = snapRef.current;
    if (!d) return;
    if (!s.party.some((m) => !m.dead)) { toast("没有可出战的武将"); return; }
    const season = towerSeasonNow(new Date(), gameActivitiesRef.current.tower);
    if (season.status !== "active") { toast(`千层塔${season.closedText}`); return; }
    const floor = towerFloorInSeason(s, season.id);
    const lineup = towerLineupForFloor(d, floor);
    mutate((prev) => ({ ...prev, panel: null, toast: null }));
    void runBattle(lineup, { towerFloor: floor });
  }, [currentData, mutate, runBattle, toast]);

  /** 千层塔每日一次免费重置：仅把挑战层数重置到第 1 层，不触发赛季结算、保留本期最高通关层数。 */
  const resetTowerFloor = useCallback(() => {
    seasonSettleRef.current?.();
    const s = snapRef.current;
    const season = towerSeasonNow(new Date(), gameActivitiesRef.current.tower);
    if (season.status !== "active") { toast(`千层塔${season.closedText}`); return; }
    const floor = towerFloorInSeason(s, season.id);
    const today = localDateKey(new Date());
    if (floor <= 1) { toast("当前已在第 1 层，无需重置"); return; }
    if ((s.towerResetDate ?? "") === today) { toast("今日已重置过千层塔，明日再来"); return; }
    mutate((prev) => ({ ...prev, towerFloor: 1, towerResetDate: today }));
    toast("千层塔已重置到第 1 层（每日一次，不结算赛季奖励）");
  }, [mutate, toast]);

  /** 把冻结的运行态字段还原到 Snap（场景与坐标由随后的 loadScene 落地）。 */
  const ytRunFields = useCallback((run: YtCampaignSnapshot | YtParkedMain): Partial<Snap> => {
    const d = currentData();
    return {
      party: (run.party ?? []) as Member[],
      reserve: (run.reserve ?? []) as Member[],
      archived: (run.archived ?? []) as Member[],
      money: run.money ?? 0,
      level: run.level ?? 1,
      exp: run.exp ?? 0,
      mp: run.mp ?? 10,
      maxMp: run.maxMp ?? maxMpForLevel(run.level ?? 1),
      formation: run.formation ?? d.content.start.defaultFormation ?? "散开阵",
      adviser: run.adviser ?? null,
      flags: run.flags ?? {},
      openedChests: run.openedChests ?? {},
      shopTier: run.shopTier ?? 1,
      souls: run.souls ?? {},
      gachaPity: run.gachaPity ?? 0,
      checkinDates: run.checkinDates ?? [],
      soulShards: run.soulShards ?? 0,
      soulFragments: run.soulFragments ?? {},
      equipFragments: run.equipFragments ?? {},
      mallDate: run.mallDate ?? "",
      mallFreeUsed: run.mallFreeUsed ?? 0,
      mallPaidCount: run.mallPaidCount ?? 0,
      mallSeed: run.mallSeed ?? 0,
      mallBought: run.mallBought ?? [],
      towerSeason: run.towerSeason ?? "",
      towerFloor: run.towerFloor ?? 1,
      towerBest: run.towerBest ?? 0,
      towerResetDate: run.towerResetDate ?? "",
      ytSeason: run.ytSeason ?? "",
      hanju: (run.hanju as HanjuState | null | undefined) ?? null,
      seasonSettled: normalizeSeasonSettled(run.seasonSettled),
      hanjuScene: false,
      storage: (run.storage ?? []) as BagSlot[],
      defeatedEnemies: run.defeatedEnemies ?? [],
      activityRechargeGold: run.activityRechargeGold ?? 0,
      activityConsumeGold: run.activityConsumeGold ?? 0,
      chapter: run.chapter ?? 1,
      previousLevel: run.previousLevel ?? 0,
      speed: run.speed ?? 1,
      dialogue: null,
      panel: null,
      shop: null,
      coupon: null,
      room: null,
      battle: null,
      boat: null,
      toast: null,
    };
  }, [currentData]);

  /** 统一赛季在线结算：玩家停留跨过赛季结束时间时，同样按进度发奖并清空活动进度。 */
  const settleExpiredSeasonsLive = useCallback(() => {
    if (seasonSettlingRef.current) return;
    const s = snapRef.current;
    const d = currentData();
    if (s.screen !== "field" || s.battle || s.dialogue || s.panel || s.shop || s.coupon || s.room) return;
    const now = new Date();
    const towerClock = towerSeasonNow(now, gameActivitiesRef.current.tower);
    const ytClock = towerSeasonNow(now, gameActivitiesRef.current.yellowTurban);
    const hanjuClock = towerSeasonNow(now, gameActivitiesRef.current.hanju);
    let settledMap = normalizeSeasonSettled(s.seasonSettled);
    const records: SeasonSettlementRecord[] = [];
    let changed = false;

    const ytCampaign = s.ytCampaign;
    const ytSeasonId = ytCampaign?.season || s.ytSeason || "";
    const ytExpired = !!ytCampaign && !!ytSeasonId && (ytSeasonId !== ytClock.id || ytClock.status === "ended");
    if (ytExpired && ytCampaign) {
      changed = true;
      if (settledMap.yellowTurban?.season !== ytSeasonId) {
        const tier = ytSeasonTier(ytCampaign.chapterRewards, ytCampaign.chapter, ytCampaign.clearCount);
        const rec = makeSeasonRecord(
          "yellowTurban",
          ytSeasonId,
          tier,
          ytSeasonProgressLabel(ytCampaign.chapterRewards, ytCampaign.chapter, ytCampaign.clearCount),
          now.getTime(),
        );
        settledMap = { ...settledMap, yellowTurban: rec };
        records.push(rec);
      }
    }
    const towerExpired = !!s.towerSeason && (s.towerSeason !== towerClock.id || towerClock.status === "ended");
    if (towerExpired) {
      changed = true;
      const oldSeason = s.towerSeason;
      if (settledMap.tower?.season !== oldSeason) {
        const best = Math.min(TOWER_MAX_FLOOR, Math.max(
          Math.max(0, Math.floor(Number(s.towerBest) || 0)),
          Math.max(0, clampTowerFloor(s.towerFloor) - 1),
        ));
        const rec = makeSeasonRecord(
          "tower",
          oldSeason,
          towerSeasonTier(best),
          best > 0 ? `最高通关 ${best} 层` : "未挑战",
          now.getTime(),
        );
        settledMap = { ...settledMap, tower: rec };
        records.push(rec);
      }
    }
    const hanjuExpired = !!s.hanju && (s.hanju.season !== hanjuClock.id || hanjuClock.status === "ended");
    if (hanjuExpired && s.hanju) {
      changed = true;
      const oldSeason = s.hanju.season;
      if (settledMap.hanju?.season !== oldSeason) {
        const won = s.hanju.status === "won";
        const cities = won ? 9 : s.hanju.cities.filter((c) => c.owner === HANJU_PLAYER).length;
        const rec = makeSeasonRecord(
          "hanju",
          oldSeason,
          hanjuSeasonTier(cities, won),
          hanjuSeasonProgressLabel(cities, won),
          now.getTime(),
        );
        settledMap = { ...settledMap, hanju: rec };
        records.push(rec);
      }
    }
    if (!changed) return;
    const toastText = records.length > 0 ? seasonSettlementToast(records) : "赛季已结束，活动进度已清空";

    // 黄巾战役进行中到期：先从 parked 还原主档，再发奖励并回到主档场景。
    if (ytExpired && ytCampaign?.active && ytCampaign.parked) {
      seasonSettlingRef.current = true;
      const parked = ytCampaign.parked;
      const restored = ytRunFields(parked);
      const mainParty = ((restored.party as Member[] | undefined) ?? s.party);
      const mainStorage = ((restored.storage as BagSlot[] | undefined) ?? s.storage);
      const delivered = deliverSeasonRewards(mainParty, mainStorage, records);
      const backLevel = Number(parked.sceneLevel) || Number(parked.previousLevel) || 11;
      const bx = Number.isFinite(Number(parked.x)) ? Number(parked.x) : s.x;
      const by = Number.isFinite(Number(parked.y)) ? Number(parked.y) : s.y;
      const bdir = (Array.isArray(parked.dir) && parked.dir.length >= 2
        ? [Number(parked.dir[0]) || 0, Number(parked.dir[1]) || -1]
        : s.dir) as [number, number];
      autoEventDone.current.clear();
      autoEventRunning.current.clear();
      returnPosRef.current = null;
      ytReturnRef.current = null;
      locked.current = true;
      mutate((prev) => ({
        ...prev,
        ...restored,
        party: delivered.party,
        storage: delivered.storage,
        money: ((restored.money as number | undefined) ?? 0) + delivered.gold,
        towerSeason: "",
        towerFloor: 1,
        towerBest: 0,
        towerResetDate: "",
        ytCampaign: null,
        ytSeason: "",
        hanju: null,
        hanjuScene: false,
        seasonSettled: settledMap,
        scene: d?.scenes.find((sc) => sc.level === backLevel) ?? prev.scene,
        x: bx,
        y: by,
        dir: bdir,
        screen: "field",
        dialogue: null,
        panel: null,
        shop: null,
        coupon: null,
        room: null,
        battle: null,
        boat: null,
        faded: false,
        banner: null,
        shake: false,
        toast: toastText,
      }));
      toast(toastText + (delivered.overflowNotes.length ? `；${delivered.overflowNotes.join("、")}` : ""));
      prevSceneRef.current = parked.previousScene
        ? { level: Number(parked.previousScene.level) || 0, name: String(parked.previousScene.name ?? ""), tag: String(parked.previousScene.tag ?? "") }
        : null;
      void (async () => {
        try {
          await loadScene(backLevel, undefined, false, { x: bx, y: by, dir: bdir });
        } catch (error) {
          console.error("黄巾起义赛季结算返回主档失败", error);
        } finally {
          locked.current = false;
          seasonSettlingRef.current = false;
        }
      })();
      return;
    }

    // 常规（主档处于顶层）：发奖后清空到期活动进度。
    const delivered = deliverSeasonRewards(s.party, s.storage, records);
    if (ytExpired) ytReturnRef.current = null;
    mutate((prev) => ({
      ...prev,
      party: delivered.party,
      storage: delivered.storage,
      money: prev.money + delivered.gold,
      towerSeason: towerExpired ? "" : prev.towerSeason,
      towerFloor: towerExpired ? 1 : prev.towerFloor,
      towerBest: towerExpired ? 0 : prev.towerBest,
      towerResetDate: towerExpired ? "" : prev.towerResetDate,
      ytCampaign: ytExpired ? null : prev.ytCampaign,
      ytSeason: ytExpired ? "" : prev.ytSeason,
      hanju: hanjuExpired ? null : prev.hanju,
      hanjuScene: hanjuExpired ? false : prev.hanjuScene,
      seasonSettled: settledMap,
      ...(ytExpired ? { ytReturn: null } : {}),
    }));
    toast(toastText + (delivered.overflowNotes.length ? `；${delivered.overflowNotes.join("、")}` : ""));
  }, [currentData, deliverSeasonRewards, loadScene, mutate, toast, ytRunFields]);
  seasonSettleRef.current = settleExpiredSeasonsLive;

  /** 开启黄巾起义新周目：冻结主档 → 随机 B 级身份武将 → 初始装备 → 进入身份专属序幕（乡勇直接开在楼桑村）。 */
  const startYtCampaign = useCallback(async (opts?: { identity?: YtIdentityId; draft?: YtCampaignState }) => {
    seasonSettleRef.current?.();
    const s = snapRef.current;
    const d = currentData();
    if (!d || panelTransitionRef.current) return;
    const existing = s.ytCampaign;
    const restarting = !!existing?.active;
    if (!restarting && existing?.snapshot && !opts?.draft) return; // 已有暂离存档：应走继续征途（带 draft 表示明确重开）
    const season = towerSeasonNow(new Date(), gameActivitiesRef.current.yellowTurban);
    if (!restarting && season.status !== "active") {
      toast(`黄巾起义${season.closedText}`);
      return;
    }
    panelTransitionRef.current = true;
    // 切档期间锁住探索：主档/战役的 flags 与场景 field 会短暂不同步，避免自动事件按旧场景误触发。
    locked.current = true;
    try {
      const created = opts?.draft
        ? {
            ...opts.draft,
            season: season.id,
            active: false,
            parked: null,
            snapshot: null,
            startedAt: Date.now(),
          }
        : ytCreateCampaign(season.id, opts?.identity ?? ytRollIdentity(Math.random), Math.random, (n) => d.characters.has(n));
      const parked = restarting && existing?.parked
        ? existing.parked
        : captureRunFields(s, prevSceneRef.current);
      registerYtHero(d, created);
      const hero = makeMember(created.heroName, 1, d);
      if (!hero) { toast("创建武将失败，请重试"); return; }
      let party: Member[] = [hero];
      for (const itemName of YT_IDENTITY_MAP[created.identity].items) {
        party = giveItemToParty(party, itemName, 1).party;
      }
      party = autoEquip(party, false).party;
      // 战役主角 B 级（智力 < 100）无法走原版军师门槛，但面板已给初始计策与「符水」天赋：
      // 战役内固定由主角本人自动担任军师，SP 上限不按智力折算，保证计策与天赋真正可用。
      const mp = maxMpForLevel(1);
      const nextState: YtCampaignState = { ...created, active: true, season: season.id, parked, snapshot: null };
      const start = YT_IDENTITY_MAP[created.identity];
      autoEventDone.current.clear();
      autoEventRunning.current.clear();
      returnPosRef.current = null;
      mutate((prev) => ({
        ...prev,
        screen: "field",
        party,
        reserve: [],
        archived: [],
        money: 0,
        level: 1,
        exp: 0,
        mp,
        maxMp: mp,
        formation: d.content.start.defaultFormation ?? "散开阵",
        adviser: hero.id,
        flags: {},
        openedChests: {},
        speed: 1,
        shopTier: 1,
        souls: {},
        gachaPity: 0,
        checkinDates: [],
        soulShards: 0,
        soulFragments: {},
        equipFragments: {},
        mallDate: "",
        mallFreeUsed: 0,
        mallPaidCount: 0,
        mallSeed: 0,
        mallBought: [],
        towerSeason: "",
        towerFloor: 1,
        towerBest: 0,
        towerResetDate: "",
        defeatedEnemies: [],
        activityRechargeGold: 0,
        activityConsumeGold: 0,
        hanju: null,
        hanjuScene: false,
        storage: [],
        chapter: 1,
        ytSeason: season.id,
        ytCampaign: nextState,
        dialogue: null,
        panel: null,
        shop: null,
        coupon: null,
        room: null,
        battle: null,
        boat: null,
        toast: null,
      }));
      await loadScene(start.startScene, start.startTag, false, null);
      if (!snapRef.current.ytCampaign?.active) {
        toast("进入黄巾起义失败，请重试");
      } else {
        // 进战役后把与原版剧情有关的"上一场景"引用清掉，避免战役内 PreviousScene 误回主档。
        prevSceneRef.current = null;
        toast(`黄巾起义 · 乱世浮沉：${YT_IDENTITY_MAP[created.identity].name}「${created.heroName}」`);
      }
    } catch (error) {
      console.error("进入黄巾起义失败", error);
      toast("进入黄巾起义失败，请重试");
    } finally {
      locked.current = false;
      panelTransitionRef.current = false;
    }
  }, [autoEquip, currentData, giveItemToParty, loadScene, makeMember, mutate, toast]);

/** 离开活动地图，回到进入前所在场景与坐标。 */
  const exitYellowTurban = useCallback(async () => {
    const cur = snapRef.current;
    const back = ytReturnRef.current ?? legacyYtChapter2Return(cur);
    if (panelTransitionRef.current) return;
    const targetLevel = back && back.level !== YELLOW_TURBAN_LEVEL
      ? back.level
      : cur.previousLevel && cur.previousLevel !== YELLOW_TURBAN_LEVEL
        ? cur.previousLevel
        : 11;
    const at = back && back.level === targetLevel ? { x: back.x, y: back.y, dir: back.dir } : undefined;
    ytReturnRef.current = null;
    panelTransitionRef.current = true;
    try {
      // 不先清面板：切场成功时 loadScene 会同时清掉 panel，避免加载期间露出旧场景像卡住。
      await loadScene(targetLevel, undefined, false, at);
      if (snapRef.current.scene?.level === YELLOW_TURBAN_LEVEL) toast("离开活动失败，请重试");
    } catch (error) {
      console.error("离开黄巾起义失败", error);
      toast("离开活动失败，请重试");
    } finally {
      panelTransitionRef.current = false;
    }
  }, [legacyYtChapter2Return, loadScene, mutate, toast]);

  /** 继续未激活的战役存档：再次冻结当前主档，还原战役快照并回到离开时的场景/坐标。 */
  const continueYtCampaign = useCallback(async () => {
    seasonSettleRef.current?.();
    const s = snapRef.current;
    const d = currentData();
    if (!d || panelTransitionRef.current) return;
    const existing = s.ytCampaign;
    if (!existing) return;
    if (existing.active) {
      mutate((prev) => ({ ...prev, panel: null }));
      return;
    }
    const snapRun = existing.snapshot;
    if (!snapRun) {
      // 存档不完整：退回开新周目。
      const season = towerSeasonNow(new Date(), gameActivitiesRef.current.yellowTurban);
      if (season.status !== "active") { toast(`黄巾起义${season.closedText}`); return; }
      await startYtCampaign();
      return;
    }
    panelTransitionRef.current = true;
    locked.current = true;
    try {
      const parked = captureRunFields(s, prevSceneRef.current);
      registerYtHero(d, existing);
      const nextState: YtCampaignState = { ...existing, active: true, parked, snapshot: null };
      const restored = ytRunFields(snapRun);
      const ytHeroMember = (restored.party ?? []).find((m) => m.name === existing.heroName) ?? null;
      autoEventDone.current.clear();
      autoEventRunning.current.clear();
      returnPosRef.current = null;
      mutate((prev) => ({
        ...prev,
        ...restored,
        ...(ytHeroMember ? { adviser: ytHeroMember.id } : {}),
        scene: (d.scenes.find((sc) => sc.level === snapRun.sceneLevel) ?? prev.scene),
        x: snapRun.x,
        y: snapRun.y,
        dir: snapRun.dir,
        screen: "field",
        ytCampaign: nextState,
      }));
      await loadScene(snapRun.sceneLevel, undefined, false, { x: snapRun.x, y: snapRun.y, dir: snapRun.dir });
      prevSceneRef.current = snapRun.previousScene
        ? { level: snapRun.previousScene.level, name: snapRun.previousScene.name, tag: snapRun.previousScene.tag ?? "" }
        : null;
      returnPosRef.current = null;
      if (!snapRef.current.ytCampaign?.active) toast("继续战役失败，请重试");
    } catch (error) {
      console.error("继续黄巾起义失败", error);
      toast("继续战役失败，请重试");
    } finally {
      locked.current = false;
      panelTransitionRef.current = false;
    }
  }, [currentData, loadScene, mutate, startYtCampaign, toast, ytRunFields]);

  /** 离开活动（中途离开可续）：把战役运行态存进 snapshot，还原主档场景与队伍，主档进度分毫不动。 */
  const exitYtCampaign = useCallback(async () => {
    const s = snapRef.current;
    const existing = s.ytCampaign;
    if (panelTransitionRef.current) return;
    if (!existing?.active || !existing.parked) {
      mutate((prev) => ({ ...prev, panel: null }));
      return;
    }
    panelTransitionRef.current = true;
    locked.current = true;
    try {
      const parked = existing.parked;
      const snapRun = captureRunFields(s, prevSceneRef.current);
      const nextState: YtCampaignState = { ...existing, active: false, parked: null, snapshot: snapRun };
      autoEventDone.current.clear();
      autoEventRunning.current.clear();
      returnPosRef.current = null;
      const backLevel = parked.sceneLevel || parked.previousLevel || 11;
      mutate((prev) => ({
        ...prev,
        ...ytRunFields(parked),
        x: parked.x,
        y: parked.y,
        dir: parked.dir,
        screen: "field",
        ytCampaign: nextState,
      }));
      await loadScene(backLevel, undefined, false, { x: parked.x, y: parked.y, dir: parked.dir });
      prevSceneRef.current = parked.previousScene
        ? { level: parked.previousScene.level, name: parked.previousScene.name, tag: parked.previousScene.tag ?? "" }
        : null;
      returnPosRef.current = null;
      toast("已离开黄巾起义，战役进度已保留，可随时继续");
    } catch (error) {
      console.error("离开黄巾起义失败", error);
      toast("离开活动失败，请重试");
    } finally {
      locked.current = false;
      panelTransitionRef.current = false;
    }
}, [loadScene, mutate, toast, ytRunFields]);

  /** 主角评级升阶：满足章节/职位/等级/碎片/道具条件后消耗碎片与道具，提升主角属性与攻防。 */
  const ascendYtHeroGrade = useCallback(() => {
    const d = currentData();
    const s = snapRef.current;
    const yt = s.ytCampaign;
    if (!d || !yt?.active) {
      toast("需在黄巾战役进行中升阶");
      return;
    }
    const counts: Record<string, number> = {};
    for (const m of s.party) {
      for (const slot of m.bag ?? []) {
        if (!slot.name || slot.count <= 0) continue;
        counts[slot.name] = (counts[slot.name] ?? 0) + slot.count;
      }
    }
    const status = ytGradeStatus(yt, s.level, counts);
    if (!status.next || !status.req) {
      toast("主角已达最高评级");
      return;
    }
    if (!status.ready) {
      const unmet = status.conditions.filter((c) => !c.ok).map((c) => c.label);
      toast(`升阶条件未满足：${unmet.join("；")}`);
      return;
    }
    const req = status.req;
    const nextGrade = status.next;
    let partyNext = s.party;
    for (const it of req.items) {
      partyNext = takeItemFromParty(partyNext, it.name, it.count).party;
    }
    const nextYt: YtCampaignState = {
      ...yt,
      grade: nextGrade.id,
      heroShards: Math.max(0, (yt.heroShards ?? 0) - req.shards),
    };
    registerYtHero(d, nextYt);
    const heroNext = nextYt.heroName;
    const prevLevel = s.level;
    mutate((prev) => ({
      ...prev,
      party: partyNext.map((m) => {
        const updated = recalcHp(m, prevLevel);
        return m.name === heroNext ? { ...updated, hp: updated.maxHp, dead: false } : updated;
      }),
      ytCampaign: prev.ytCampaign
        ? {
            ...prev.ytCampaign,
            grade: nextGrade.id,
            heroShards: Math.max(0, (prev.ytCampaign.heroShards ?? 0) - req.shards),
          }
        : prev.ytCampaign,
    }));
    toast(`评级晋升：${nextGrade.name}！${nextGrade.desc}`);
  }, [currentData, mutate, recalcHp, takeItemFromParty, toast]);

  /** 面板预览草稿同步给主引擎：键盘 J 开局时直接沿用面板展示的随机身份/姓名/三围。 */
  const ytDraftChange = useCallback((draft: YtCampaignState | null) => {
    ytDraftRef.current = draft;
  }, []);

  /* ------------------ 限时活动「半熟英雄」：地图场景（v2：实时行军 + 战斗/庆典/内政） ------------------ */

  /** 可点将池：content.json 里有立绘、非杂兵、武/智至少一项 ≥100 的武将（按名去重，与规则模块排除表一致）。 */
  const hanjuPool = useCallback((): HanjuChar[] => {
    const d = currentData();
    const pool: HanjuChar[] = [];
    if (!d) return pool;
    const seen = new Set<string>();
    for (const c of d.characters.values()) {
      if (!c.profile || HANJU_EXCLUDED.has(c.name) || seen.has(c.name)) continue;
      const str = c.stats[4] ?? 0;
      const ler = c.stats[5] ?? 0;
      if (Math.max(str, ler) < 100) continue;
      seen.add(c.name);
      pool.push({ name: c.name, str, ler, spd: c.stats[6] ?? 0 });
    }
    return pool;
  }, [currentData]);

  /** 当前期仍有效的半熟英雄对局（跨期视为过期，可重新点将）。 */
  const hanjuActive = useCallback((): HanjuState | null => {
    const st = snapRef.current.hanju;
    const season = activitySeasonNow("hanju");
    return st && season.status === "active" && st.season === season.id ? st : null;
  }, [activitySeasonNow]);

  /** 开新局（不直接写档）：半熟军随机 3 名 SSR+ 武将 + 8 预备兵士据新野，其余八城各成一独立势力；不设首通限制，新局不继承已领标记。 */
  const buildHanjuGame = useCallback((): HanjuState | null => {
    const pool = hanjuPool();
    if (pool.length < 9) { toast("武将数据尚未就绪，请稍后再试"); return null; }
    const season = activitySeasonNow("hanju");
    const seed = (hanjuHashSeed(`${season.id}:${Date.now()}:${Math.random()}`) >>> 0) || 1;
    // 不设首通限制：每次重新开局都是全新对局，不继承上局通关奖励标记。
    return createHanjuGame(seed, pool, season.id);
  }, [activitySeasonNow, hanjuPool, toast]);

  /** 打开半熟英雄地图场景：本期已有对局则续玩，否则点将开新局。 */
  const openHanjuPanel = useCallback(() => {
    seasonSettleRef.current?.();
    const prev = snapRef.current;
    if (prev.screen !== "field" || prev.battle || prev.dialogue || prev.shop || prev.panel) return;
    const season = activitySeasonNow("hanju");
    if (season.status !== "active") { toast(`半熟英雄${season.closedText}`); return; }
    // 中途离开：同一期已有对局直接续玩（保留月份、城池、武将等级与军情）。
    let st = prev.hanju && prev.hanju.season === season.id ? prev.hanju : null;
    if (!st) {
      st = buildHanjuGame();
      if (!st) return;
      const names = st.generals.filter((g) => g.faction === HANJU_PLAYER).map((g) => g.name).join("、");
      toast(`半熟英雄开局：SSR+ 豪杰 ${names} 各带四名杂兵与 8 名预备兵士，抢占荆州九城！`);
    }
    mutate((p) => ({ ...p, hanju: st, hanjuScene: true, panel: null, toast: null }));
  }, [activitySeasonNow, buildHanjuGame, mutate, toast]);

  /** 场景内「重新开局」：生成全新对局并返回给场景（不设首通限制，可再次通关领奖）。 */
  const restartHanjuGame = useCallback((): HanjuState | null => {
    const fresh = buildHanjuGame();
    if (!fresh) return null;
    const names = fresh.generals.filter((g) => g.faction === HANJU_PLAYER).map((g) => g.name).join("、");
    toast(`半熟英雄重新开局：${names} 各带四名杂兵，据守新野！`);
    return fresh;
  }, [buildHanjuGame, toast]);

  /** 场景内节流持久化：把实时状态写回存档的 hanju 字段。 */
  const persistHanju = useCallback((st: HanjuState) => {
    mutate((prev) => (prev.hanju === st ? prev : { ...prev, hanju: st }));
  }, [mutate]);

  /** 关闭地图场景：写回最新状态并回到大地图。 */
  const closeHanjuScene = useCallback((st: HanjuState) => {
    mutate((prev) => ({ ...prev, hanju: st, hanjuScene: false, toast: null }));
  }, [mutate]);

  /** 通关：发通关奖励（金 350 + 物品；不设首通限制，每次统一九城均可领取）。场景在九城一统且未领奖时调用一次。 */
  const winHanju = useCallback((st: HanjuState) => {
    let party = snapRef.current.party;
    const gains: string[] = [];
    let left = 0;
    for (const it of HANJU_CLEAR_ITEMS) {
      const r = giveItemToParty(party, it.name, it.count);
      party = r.party;
      const got = it.count - r.left;
      if (got > 0) gains.push(`${it.name}×${got}`);
      left += r.left;
    }
    const next: HanjuState = { ...st, rewardClaimed: true };
    mutate((prev) => ({
      ...prev,
      party,
      money: prev.money + HANJU_CLEAR_MONEY,
      hanju: next,
      toast: null,
    }));
    toast(`半熟英雄通关！金 +${HANJU_CLEAR_MONEY}${gains.length ? ` · ${gains.join("、")}` : ""}${left > 0 ? `（物品栏已满，${left} 件未发）` : ""}`);
  }, [giveItemToParty, mutate, toast]);

  const depositToStorage = useCallback((memberIndex: number, slotIndex: number) => {
  mutate((prev) => {
    const m = prev.party[memberIndex];
    const bag = normalizeBag(m?.bag);
    const slot = bag[slotIndex];
    if (!m || !slot) return prev;
    const added = storageAdd(prev.storage, slot.name, 1);
    if (added.left > 0) { toast("寄存处已满"); return prev; }
    const nextBag = bag.map((b, i) => (i === slotIndex ? { ...b, count: b.count - 1 } : b)).filter((b) => b.count > 0);
    toast(`存入 ${slot.name} ×1`);
    return { ...prev, storage: added.list, party: prev.party.map((x, i) => (i === memberIndex ? { ...x, bag: nextBag } : x)) };
  });
}, [mutate, toast]);

const withdrawFromStorage = useCallback((slotIndex: number) => {
  mutate((prev) => {
    const slot = prev.storage[slotIndex];
    if (!slot) return prev;
    const res = giveItemToParty(prev.party, slot.name, 1);
    if (res.left > 0) { toast("随身物品栏已满（每名武将 8 格）"); return prev; }
    toast(`取出 ${slot.name} ×1`);
    return { ...prev, party: res.party, storage: storageRemove(prev.storage, slotIndex, 1).list };
  });
}, [giveItemToParty, mutate, toast]);

/** 队列页：与待命武将互换（待命下标 / 出战下标）。 */
const swapReserveWithParty = useCallback((reserveIdx: number, partyIdx: number) => {
  mutate((prev) => {
    const r = prev.reserve[reserveIdx];
    const p = prev.party[partyIdx];
    if (!r || !p) return prev;
    const reserve = prev.reserve.map((m, i) => (i === reserveIdx ? p : m));
    const party = prev.party.map((m, i) => (i === partyIdx ? r : m));
    const adviser = prev.adviser === p.id && !party.some((m) => m.id === prev.adviser) ? null : prev.adviser;
    toast(`${r.name} 入队，${p.name} 转为待命`);
    return { ...prev, reserve, party, adviser };
  });
}, [mutate, toast]);

/** 武将页：已上场武将下阵 → 转入待命（至少保留 1 人出战；军师被下阵则卸任）。 */
const benchMember = useCallback((partyIdx: number) => {
  let msg: string | null = null;
  mutate((prev) => {
    const m = prev.party[partyIdx];
    if (!m) return prev;
    if (prev.party.length <= 1) { msg = "至少保留 1 名出战武将"; return prev; }
    const party = prev.party.filter((_, i) => i !== partyIdx);
    const reserve = [...prev.reserve, m];
    const adviser = prev.adviser === m.id ? null : prev.adviser;
    const total = party.length + reserve.length;
    msg = `${m.name} 下阵，转为待命武将`;
    return {
      ...prev,
      party,
      reserve,
      adviser,
      panel: prev.panel ? { ...prev.panel, cursor: Math.min(prev.panel.cursor, Math.max(0, total - 1)) } : prev.panel,
    };
  });
  if (msg) toast(msg);
}, [mutate, toast]);

/** 武将页：待命武将上阵（受原版编成上限 5 人限制）。 */
const deployMember = useCallback((reserveIdx: number) => {
  let msg: string | null = null;
  mutate((prev) => {
    const m = prev.reserve[reserveIdx];
    if (!m) return prev;
    if (prev.party.length >= PARTY_LIMIT) {
      msg = `出战武将已满 ${PARTY_LIMIT} 人，请先下阵一名武将`;
      return prev;
    }
    const reserve = prev.reserve.filter((_, i) => i !== reserveIdx);
    const party = [...prev.party, m];
    const total = party.length + reserve.length;
    msg = `${m.name} 上阵（出战 ${party.length}/${PARTY_LIMIT}）`;
    return {
      ...prev,
      party,
      reserve,
      panel: prev.panel ? { ...prev.panel, cursor: Math.min(prev.panel.cursor, Math.max(0, total - 1)) } : prev.panel,
    };
  });
  if (msg) toast(msg);
}, [mutate, toast]);

const useSkillInfo = useCallback((name: string) => {
    const d = currentData();
    const sk = d.skills.get(name);
    if (!sk) { toast("尚未习得该计策"); return; }
    const ytNow = snapRef.current.ytCampaign;
    const shownCost = ytHeroSkillCost(ytNow, ytNow?.heroName ?? "", sk.cost);
    toast(`${sk.name}　消耗 ${shownCost} SP　${sk.text || ""}`);
  }, [currentData, toast]);

  /** 原版 BattleSelectTargetGroup：全体 / 单体切换（键盘 A/D、鼠标右键或点提示条）。 */
  const toggleTargetAll = useCallback(() => {
    mutate((prev) => {
      if (!prev.battle || prev.battle.menu !== "target" || !prev.battle.skill) return prev;
      const sk = dataRef.current?.skills.get(prev.battle.skill);
      if (!sk || (sk.targetScope & 1) === 0) return prev;
      return { ...prev, battle: { ...prev.battle, allTargets: !prev.battle.allTargets, cursor: 0 } };
    });
  }, [mutate]);

  const changeFormation = useCallback((name: string) => {    const d = currentData();
    const f = d.formations.get(name);
    if (!f) return;
    const snap = snapRef.current;
    if (snap.formation === name) {
      toast(`正在使用 ${name}`);
      return;
    }
    // 原版 FormationCommand：变阵扣该阵 cost 点谋略，SP 不足则点不动。
    const cost = Math.max(0, f.cost ?? 0);
    if (cost > snap.mp) {
      toast(`SP 不足：${name} 需 ${cost} SP，当前 ${snap.mp}`);
      return;
    }
    // 原版同一处判定：存活武将不满 5 人时，只允许用默认阵形（散开阵）。
    const defaultFormation = d.content.start.defaultFormation;
    const aliveCount = snap.party.filter((m) => !m.dead && m.hp > 0).length;
    if (aliveCount < 5 && name !== defaultFormation) {
      toast("当前队伍人数不足");
      return;
    }
    const spMax = adviserMaxMpOf(snap.party, snap.adviser, snap.maxMp);
    mutate((prev) => ({ ...prev, formation: name, mp: clamp(prev.mp - cost, 0, spMax) }));
    toast(cost > 0 ? `阵形变更为 ${name}　消耗 ${cost} SP` : `阵形变更为 ${name}`);
  }, [adviserMaxMpOf, currentData, mutate, toast]);

  /* ------------------------------------------------------------------ */
  /* New game / prologue                                                 */
  /* ------------------------------------------------------------------ */

  const startNewGame = useCallback(() => {
    const d = currentData();
    const start = d.content.start;
    const party: Member[] = [];
    for (const name of start.characters) {
      const m = makeMember(name, start.lv, d);
      if (m) party.push(m);
    }
    let stocked = party;
    for (const slot of start.inventory.slots) {
      if (slot?.item && slot.count > 0) stocked = giveItemToParty(stocked, slot.item, slot.count).party;
    }
    const equipped = autoEquip(stocked, true);
    // 原版 GameConfig.adviserIndex：开局可以直接指定军师，-1 表示空；
    // 空军师会让整局无法使用谋略，因此这里自动补任队中智力最高且合格的武将。
    const startAdviser = start.adviserIndex >= 0
      ? equipped.party[start.adviserIndex]?.id ?? pickDefaultAdviser(equipped.party)
      : pickDefaultAdviser(equipped.party);
    const startSpMax = adviserMaxMpOf(equipped.party, startAdviser, start.maxMp);
    ytReturnRef.current = null;
    mutate((prev) => ({
      ...prev,
      screen: "prologue",
      prologuePage: 0,
      scene: null,
      sceneEpoch: prev.sceneEpoch + 1,
      party: equipped.party,
      reserve: [],
      archived: [],
      shopTier: 1,
      souls: {},
      soulShards: 0,
      soulFragments: {},
      equipFragments: {},
      gachaPity: 0,
      checkinDates: [],
      mallDate: "",
      mallFreeUsed: 0,
      mallPaidCount: 0,
      mallSeed: 0,
      mallBought: [],
      defeatedEnemies: [],
      towerSeason: "",
      towerFloor: 1,
      towerBest: 0,
      ytCampaign: null,
      ytSeason: "",
      hanju: null,
      seasonSettled: {},
      hanjuScene: false,
      storage: [],
      room: null,
      money: start.money,
      activityRechargeGold: 0,
      activityConsumeGold: 0,
      mp: startSpMax,
      maxMp: start.maxMp,
      adviser: startAdviser,
      level: start.lv,
      exp: start.exp,
      flags: {},
      openedChests: {},
      formation: start.defaultFormation,
      chapter: 1,
      meetStep: 0,
      eventPos: {},
      eventActors: {},
      dialogue: null,
      panel: null,
      shop: null,
      coupon: null,
      battle: null,
      // 新开一局同样清掉演出残留（黑幕 faded 不随 screen 消失，会盖住序章与宫殿）。
      faded: false,
      boat: null,
      banner: null,
      shake: false,
      gameoverReason: "",
      log: ["新游戏 · 序"],
    }));
    setBattleLoading(null);
    setSceneLoading(null);
    setBattleStartWipe(false);
    const startScene = d.scenes.find((s) => s.level === 12);
    if (startScene) {
      // The prologue is rendered first; the first playable scene is 徐州宫殿.
    }
  }, [adviserMaxMpOf, autoEquip, currentData, giveItemToParty, makeMember, mutate, pickDefaultAdviser]);

  const proceedPrologue = useCallback(() => {
    const d = currentData();
    const start = d.scenes.find((x) => x.level === 12) ?? d.scenes[0];
    if (!start) return;
    loadScene(start.level, "开场", false);
  }, [currentData, loadScene]);

  // 原版序章是按键翻页，不再自动滚动；J 下一页，K 直接跳过。

  /* ------------------------------------------------------------------ */
  /* Terminal / input                                                    */
  /* ------------------------------------------------------------------ */

  const boxed = useCallback(() => {
    const s = snapRef.current;
    return s.screen === "field" && !s.panel && !s.shop && !s.coupon && !s.room && !s.battle && !sceneSwitchingRef.current;
  }, []);

  const move = useCallback(async (dx: number, dy: number) => {
    const s = snapRef.current;
    if (!boxed() || !s.scene || locked.current || moving.current) return;
    const scene = s.scene;
    const fromX = s.x;
    const fromY = s.y;
    const nx = fromX + dx;
    const ny = fromY + dy;
    mutate((prev) => ({ ...prev, dir: [dx, dy] }));
    // 踩格事件与传送门不再按入口大范围静默；只有离开入口后的实际落脚格才判定触发。
    const guardArriving = false;
    // 原版 TeamMove 在移动前先用 TriggerQuestEvent(vector, ...) 判定目标格：
    // 踩到 Trigger 事件格时脚本先执行，不会因为格上站着 NPC 而被阻挡。
    const triggerEvent = guardArriving ? undefined : scene.events
      .filter((e) => {
        if (!e.id || e.when !== 1) return false;
        if (!eventVisible(e, s.flags, chapterName(s.chapter))) return false;
        const walk = npcWalkRef.current[npcWalkKey(e)];
        const p = sceneEventPos(e, scene.level, s.eventPos, walk);
        return dist(p[0], p[1], nx, ny) < 0.8;
      })
      .sort((a, b) => dist(a.pos[0], a.pos[1], nx, ny) - dist(b.pos[0], b.pos[1], nx, ny))[0];
    if (triggerEvent) {
      void runEvent(triggerEvent);
      return;
    }
    // 原版 TeamMove.Move：先 TriggerQuestEvent(vector, When.InteractiveMove)，
    // 再判 Collider2D。when=3 的事件格经常压在不可通行的水面（渡口上船），
    // 必须先执行脚本，否则永远走不进那一格、也就永远上不了船。
    const moveEvent = guardArriving ? undefined : scene.events.find((e) => {
      if (!e.id || e.when !== 3) return false;
      if (!eventVisible(e, s.flags, chapterName(s.chapter))) return false;
      const walk = npcWalkRef.current[npcWalkKey(e)];
      const p = sceneEventPos(e, scene.level, s.eventPos, walk);
      return dist(p[0], p[1], nx, ny) < 0.8;
    });
    if (moveEvent) {
      void runEvent(moveEvent);
      return;
    }
    if (blockedAt(scene, nx, ny)) {
      return;
    }
    const blockingNpc = scene.events.find((e) => {
      if (!e.id || e.when !== 2) return false;
      // 冀州门卫（12153）会把城门通道整个堵死：即便玩家已经听过袁绍吩咐，
      // 老存档缺 12152 旗标或演出没播完时也无法通过。门卫保留对话，但不做
      // 硬阻挡，保证城门永远走得出去。
      if (e.id === "12153") return false;
      // startHide 的 NPC 还没出现在脚本里，不能占住格子；徐州南门的陈登
      // 在第一章尚未登场，却会挡住唯一的出城通道。
      if (!eventVisible(e, s.flags, chapterName(s.chapter))) return false;
      // 店铺店主是独立 GameObject，身体和阴影在 shop.pos（柜台后），事件格则
      // 落在柜台前沿。阻挡用柜台后实体位置，对话锚点用事件格，两者分开。
      const shop = shopNpcFor(scene.level);
      const walk = npcWalkRef.current[npcWalkKey(e)];
      const p = shop?.event === String(e.id)
        ? shop.pos
        : sceneEventPos(e, scene.level, s.eventPos, walk);
      return dist(p[0], p[1], nx, ny) < 0.72;
    });
    if (blockingNpc) {
      return;
    }
    trailRef.current = [
      { x: fromX, y: fromY, dir: [dx, dy] as [number, number] },
      ...trailRef.current,
    ].slice(0, Math.max(0, s.party.length - 1));
    const followCount = trailRef.current.length;
    const followFallback = seedTeamTrail(fromX, fromY, [dx, dy], followCount);
    followPosRef.current = Array.from({ length: followCount }, (_, i) => {
      const cur = followPosRef.current[i] ?? followFallback[i] ?? { x: fromX, y: fromY, dir: [dx, dy] as [number, number] };
      return { ...cur };
    });
    const followStart = followPosRef.current.map((p) => ({ ...p }));
    const followTargets = trailRef.current.slice(0, followCount);
    moving.current = true;
    const duration = 180;
    try {
      await animateRaf(duration, (t) => {
        followPosRef.current = followTargets.map((target, i) => {
          const start = followStart[i] ?? target;
          return {
            x: start.x + (target.x - start.x) * t,
            y: start.y + (target.y - start.y) * t,
            dir: target.dir,
          };
        });
        mutate((prev) => ({
          ...prev,
          x: fromX + (nx - fromX) * t,
          y: fromY + (ny - fromY) * t,
        }));
      }, 350);
    } finally {
      // 无论动画正常结束还是异常中断，都必须释放移动锁，不能把角色永久卡在原地。
      moving.current = false;
    }
    followPosRef.current = followTargets.map((p) => ({ ...p }));
    mutate((prev) => ({ ...prev, x: nx, y: ny }));
    if (tryEncounter(scene, nx, ny)) return;
    const beforeLevel = scene.level;
    await triggerOnEnter(scene, nx, ny);
    const held = [...heldKeys.current].reverse().find((k) => DIR_KEYS[k]);
    // 场景切换 / 剧情事件会锁住输入或换场景，不能拿旧场景的方向继续走。
    if (held && snapRef.current.scene?.level === beforeLevel && !locked.current && boxed()) {
      const [ndx, ndy] = DIR_KEYS[held];
      void moveRef.current?.(ndx, ndy);
    }
  }, [blockedAt, boxed, mutate, runEvent, toast, triggerOnEnter, tryEncounter]);
  moveRef.current = move;

  /**
   * 原版 `TeamMove.SmoothMoveTo`：脚本 `TeamMoveTo(posList, all)` 逐格走到目标。
   * `all=true` 时整队沿轨迹跟进（训练场入场/回位），否则只动领队。
   * 供 Lua 剧情（训练场走位、过场演出）等待用，不走遇敌/传送判定。
   */
  scriptedMoveRef.current = async (tx, ty, all) => {
    const s0 = snapRef.current;
    if (!s0.scene || moving.current) return;
    moving.current = true;
    const lastDir: [number, number] = s0.dir;
    let dir: [number, number] = lastDir;
    try {
      let cx = s0.x;
      let cy = s0.y;
      for (let stepIndex = 0; stepIndex < 96; stepIndex++) {
        const dx = tx - cx;
        const dy = ty - cy;
        let sx = 0;
        let sy = 0;
        if (Math.abs(dx) >= 0.5) sx = Math.sign(dx);
        else if (Math.abs(dy) >= 0.5) sy = Math.sign(dy);
        else break;
        const nx = cx + sx;
        const ny = cy + sy;
        dir = sx !== 0 ? [sx, 0] : [0, sy];
        const fromX = cx;
        const fromY = cy;
        if (all) {
          trailRef.current = [{ x: fromX, y: fromY, dir }, ...trailRef.current].slice(0, Math.max(0, s0.party.length - 1));
          const followCount = trailRef.current.length;
          const followFallback = seedTeamTrail(fromX, fromY, dir, followCount);
          followPosRef.current = Array.from({ length: followCount }, (_, i) => ({
            ...(followPosRef.current[i] ?? followFallback[i] ?? { x: fromX, y: fromY, dir }),
          }));
          const followStart = followPosRef.current.map((p) => ({ ...p }));
          const followTargets = trailRef.current.slice(0, followCount);
          const duration = 80;
          await animateRaf(duration, (t) => {
            followPosRef.current = followTargets.map((target, i) => {
              const start = followStart[i] ?? target;
              return { x: start.x + (target.x - start.x) * t, y: start.y + (target.y - start.y) * t, dir: target.dir };
            });
            mutate((prev) => ({ ...prev, x: fromX + (nx - fromX) * t, y: fromY + (ny - fromY) * t, dir }));
          }, 350);
          followPosRef.current = followTargets.map((p) => ({ ...p }));
        } else {
          mutate((prev) => ({ ...prev, x: nx, y: ny, dir }));
          await sleep(70);
        }
        mutate((prev) => ({ ...prev, x: nx, y: ny, dir }));
        cx = nx;
        cy = ny;
      }
      if (all) {
        trailRef.current = seedTeamTrail(cx, cy, dir, Math.max(0, s0.party.length - 1));
        followPosRef.current = trailRef.current.map((p) => ({ ...p }));
      }
    } finally {
      moving.current = false;
    }
  };

  const interact = useCallback(async () => {
    const s = snapRef.current;
    if (!s.scene || locked.current || sceneSwitchingRef.current) return;
    if (performance.now() < suppressInteractUntil.current) return;
    const scene = s.scene;
    const shop = shopNpcFor(scene.level);
    const at = (e: SceneEvent) => {
      const walk = npcWalkRef.current[npcWalkKey(e)];
      return sceneEventPos(e, scene.level, s.eventPos, walk);
    };

    // 原版 `TeamMove.ConfirmHandler` 先看脚下格有没有宝箱，再 `FaceToNPC(前方一格)`。
    const chest = scene.chests.find((c) => !s.openedChests[c.id] && dist(c.pos[0], c.pos[1], s.x, s.y) < 0.8);
    if (chest) {
      mutate((prev) => {
        let party = prev.party;
        const dropped: string[] = [];
        for (const item of chest.items) {
          const res = giveItemToParty(party, item.name, item.count);
          party = res.party;
          if (res.left > 0) dropped.push(`${item.name}×${res.left}`);
        }
        if (dropped.length) toast(`随身物品栏已满，${dropped.join("、")} 未能携带`);
        return {
          ...prev,
          money: prev.money + chest.money,
          party,
          openedChests: { ...prev.openedChests, [chest.id]: true },
        };
      });
      const pieces = [];
      if (chest.money) pieces.push(`${chest.money} 金`);
      if (chest.items.length) pieces.push(chest.items.map((i) => `${i.name}×${i.count}`).join("、"));
      await talk(s.party[0]?.name ?? "刘备", s.party[0]?.profile ?? "刘备", `获得 ${pieces.join("，") || "些许物品"}`);
      return;
    }

    // 室内外人物都按原版格子站位：正交四格与斜角四格都算贴身，不能因为
    // 欧氏距离 1.414 把斜着站在 NPC 影子旁的情况判成“没碰到”。
    const canTalk = (e: SceneEvent) => {
      const [ax, ay] = at(e);
      const dx = Math.abs(ax - s.x);
      const dy = Math.abs(ay - s.y);
      if (shop?.event === String(e.id)) return dx <= 1.05 && dist(ax, ay, s.x, s.y) < 2.0;
      return (dx <= 1.05 && dy <= 1.05) || dist(ax, ay, s.x, s.y) < 1.1;
    };
    // 原版 `TileUtility.FaceToNPC(前方格)`：只认正前方一格，且 NPC 正在走
    // （`nPC.IsMoving`）时不响应。前面的宽松判定留着做兜底，避免触屏走到
    // 人物旁边但朝向没转过来时按 J 没有反应。
    const [fx, fy] = Array.isArray(s.dir) && s.dir.length === 2 ? s.dir : [0, -1];
    const facing = (e: SceneEvent) => {
      const [ax, ay] = at(e);
      if (Math.abs(ax - (s.x + fx)) > 0.7 || Math.abs(ay - (s.y + fy)) > 0.7) return false;
      const walk = npcWalkRef.current[npcWalkKey(e)];
      return !walk?.move;
    };
    const pick = (test: (e: SceneEvent) => boolean) =>
      scene.events
        .filter((e) => e.when === 2 && e.id && eventVisible(e, s.flags, chapterName(s.chapter)) && test(e))
        .sort((a, b) => dist(at(a)[0], at(a)[1], s.x, s.y) - dist(at(b)[0], at(b)[1], s.x, s.y))[0];
    const ev = pick(facing) ?? pick(canTalk);
    if (ev) { await runEvent(ev); return; }

    const trans = scene.transitions.find((t) => t.when === 2 && dist(t.pos[0], t.pos[1], s.x, s.y) < 1.2);
    if (trans) {
      loadSceneByName(trans.scene, trans.tag || undefined, trans.type, trans.destTag);
      return;
    }
  }, [loadSceneByName, mutate, runEvent]);

  /* ------------------------------------------------------------------ */
  /* 触屏点选：点地面自动寻路，点 NPC / 店铺走过去后直接开口             */
  /* ------------------------------------------------------------------ */

  /** 当值 NPC 占住的格子，寻路时要绕开（否则会一直顶着人原地不动）。 */
  const npcAtCell = useCallback((st: Snap, scene: Scene, x: number, y: number) => {
    return scene.events.some((e) => {
      if (!e.id || e.when !== 2) return false;
      if (!eventVisible(e, st.flags, chapterName(st.chapter))) return false;
      const shop = shopNpcFor(scene.level);
      const walk = npcWalkRef.current[npcWalkKey(e)];
      const p = shop?.event === String(e.id)
        ? shop.pos
        : sceneEventPos(e, scene.level, st.eventPos, walk);
      return dist(p[0], p[1], x, y) < 0.72;
    });
  }, []);

  /** 四向 BFS：只走可通行的格子，目标被占时退到它身边最近的可达格。 */
  const findWalkPath = useCallback((st: Snap, scene: Scene, gx: number, gy: number) => {
    const map = scene.map;
    if (!map) return [] as Array<[number, number]>;
    const pass = (x: number, y: number) => !blockedAt(scene, x, y) && !npcAtCell(st, scene, x, y);
    const fromX = Math.round(st.x);
    const fromY = Math.round(st.y);
    const goals: Array<[number, number]> = [];
    if (pass(gx, gy)) goals.push([gx, gy]);
    else {
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if (Math.abs(dx) + Math.abs(dy) > 2) continue;
          if (pass(gx + dx, gy + dy)) goals.push([gx + dx, gy + dy]);
        }
      }
      goals.sort((a, b) => dist(a[0], a[1], fromX, fromY) - dist(b[0], b[1], fromX, fromY));
    }
    if (!goals.length) return [];
    const goalsKey = new Set(goals.map(([x, y]) => `${x},${y}`));
    const start = `${fromX},${fromY}`;
    const prevOf = new Map<string, string | null>([[start, null]]);
    const queue: Array<[number, number]> = [[fromX, fromY]];
    let hit: string | null = goalsKey.has(start) ? start : null;
    while (queue.length && !hit) {
      const [x, y] = queue.shift() as [number, number];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as Array<[number, number]>) {
        const nx = x + dx;
        const ny = y + dy;
        const key = `${nx},${ny}`;
        if (prevOf.has(key)) continue;
        if (!pass(nx, ny)) continue;
        prevOf.set(key, `${x},${y}`);
        queue.push([nx, ny]);
        if (goalsKey.has(key)) { hit = key; break; }
      }
    }
    if (!hit) return [];
    const path: Array<[number, number]> = [];
    let cur: string | null = hit;
    while (cur) {
      const parent: string | null = prevOf.get(cur) ?? null;
      const parts = cur.split(",");
      path.unshift([Number(parts[0]), Number(parts[1])]);
      cur = parent;
    }
    return path.slice(1);
  }, [blockedAt, npcAtCell]);

  /** 逐格播放走路动画；被点击打断（换目标、按方向键）时立刻停下。 */
  const walkToCell = useCallback(async (gx: number, gy: number) => {
    const st = snapRef.current;
    if (!st.scene || !boxed()) return;
    const waitBegan = performance.now();
    while (moving.current && boxed()) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      // 极端情况下（动画回调丢失 / 标签页挂起）不让自动寻路死等。
      if (performance.now() - waitBegan > 4000) {
        moving.current = false;
        break;
      }
    }
    if (!boxed()) return;
    const scene = st.scene;
    const path = findWalkPath(snapRef.current, scene, gx, gy);
    const token = ++navToken.current;
    for (const [x, y] of path) {
      if (navToken.current !== token) return;
      const cur = snapRef.current;
      if (!cur.scene || cur.scene.level !== scene.level || !boxed()) return;
      const dx = x - Math.round(cur.x);
      const dy = y - Math.round(cur.y);
      if (Math.abs(dx) + Math.abs(dy) !== 1) return;
      await moveRef.current?.(dx, dy);
    }
    if (navToken.current !== token) return;
    const last = snapRef.current;
    // 路上已经踩到传送门/剧情切走场景时，不能再用旧场景的门触发一次回程。
    if (!last.scene || last.scene.level !== scene.level) return;
    // 点的是店门 / 城门：直接走门，别把旁边站着的 NPC 当成点选对象。
    const door = scene.transitions.find((t) => dist(t.pos[0], t.pos[1], gx, gy) < 2.2);
    if (door) {
      const near = scene.transitions
        .filter((t) => stageTransitionAllowed(scene, t.scene, last.chapter) && dist(t.pos[0], t.pos[1], last.x, last.y) < 1.4)
        .sort((a, b) => dist(a.pos[0], a.pos[1], last.x, last.y) - dist(b.pos[0], b.pos[1], last.x, last.y))[0];
      if (near) {
        locked.current = true;
        try {
          await loadSceneByName(near.scene, near.tag || undefined, near.type, near.destTag);
        } catch (error) {
          console.error("进入商店/场景失败", error);
        } finally {
          locked.current = false;
        }
        return;
      }
      return;
    }
    // 走到 NPC / 柜台 / 宝箱旁边时顺手开口，省一次“确认”。
    void interact();
  }, [boxed, findWalkPath, interact, loadSceneByName]);

  const activateTitle = useCallback((index: number) => {
    mutate((prev) => ({ ...prev, titleCursor: index }));
    if (index === 0) {
      toast("解甲归田");
      window.setTimeout(() => window.close(), 180);
    }
    else if (index === 1) openPanel("settings");
    else if (index === 2) openPanel("load");
    else if (index === 3) startNewGame();
  }, [mutate, openPanel, startNewGame, toast]);

  const handleKey = useCallback(async (e: KeyboardEvent) => {
    const key = ARROW_TO_KEY[e.code] ?? e.code;
    const isDir = ["KeyW", "KeyA", "KeyS", "KeyD"].includes(key);
    if (e.repeat) {
      if (isDir) e.preventDefault();
      return;
    }
    if (isDir || ["KeyJ", "KeyK"].includes(key)) e.preventDefault();
    if (key === "KeyJ" || key === "KeyK") gameAudio.play("click");
    // G：切换坐标网格，任何界面都能开，用来核对场景格子。
    if (key === "KeyG") {
      e.preventDefault();
      setGridOn((on) => !on);
      return;
    }
    const s = snapRef.current;
    // 半熟英雄地图场景打开时：大地图键盘全部让位给场景组件（场景自带键盘监听）。
    if (s.hanjuScene) return;

    if (s.dialogue) {
      if (key === "KeyW" || key === "KeyS") {
        if (s.dialogue.ask) mutate((prev) => prev.dialogue ? { ...prev, dialogue: { ...prev.dialogue, choice: prev.dialogue.choice === 0 ? 1 : 0 } } : prev);
        return;
      }
      if (key === "KeyJ") { finishDialogue(s.dialogue.ask ? s.dialogue.choice === 0 : true); return; }
      if (key === "KeyK" && s.dialogue.ask) { finishDialogue(false); return; }
      if (key === "KeyK" && !s.dialogue.ask) { finishDialogue(true); return; }
      return;
    }

    if (s.shop) {
      const mode = s.shop.mode ?? "buy";
      // 原版 ShopTypePanel：A/D 在「购买 / 出售」之间切换。
      if (key === "KeyA" || key === "KeyD") {
        mutate((prev) => prev.shop ? { ...prev, shop: { ...prev.shop, mode: mode === "buy" ? "sell" : "buy", sellCursor: 0, cursor: 0, note: null } } : prev);
        return;
      }
      if (mode === "buy") {
        if (key === "KeyW") mutate((prev) => prev.shop ? { ...prev, shop: { ...prev.shop, cursor: (prev.shop.cursor + prev.shop.items.length - 1) % Math.max(1, prev.shop.items.length) } } : prev);
        if (key === "KeyS") mutate((prev) => prev.shop ? { ...prev, shop: { ...prev.shop, cursor: (prev.shop.cursor + 1) % Math.max(1, prev.shop.items.length) } } : prev);
        if (key === "KeyJ") buyShopItem(s.shop.cursor);
        if (key === "KeyK") closeShop();
        return;
      }
      const sellList = shopSellListOf(dataRef.current, s.party);
      if (key === "KeyW") mutate((prev) => prev.shop ? { ...prev, shop: { ...prev.shop, sellCursor: ((prev.shop.sellCursor ?? 0) + sellList.length - 1) % Math.max(1, sellList.length) } } : prev);
      if (key === "KeyS") mutate((prev) => prev.shop ? { ...prev, shop: { ...prev.shop, sellCursor: ((prev.shop.sellCursor ?? 0) + 1) % Math.max(1, sellList.length) } } : prev);
      if (key === "KeyJ") {
        const entry = sellList[s.shop.sellCursor ?? 0];
        if (entry) sellShopItem(entry.member, entry.slot);
      }
      if (key === "KeyK") {
        // 出售页按取消退回购买页，再按一次才离开商店。
        mutate((prev) => prev.shop ? { ...prev, shop: { ...prev.shop, mode: "buy", cursor: 0, note: null } } : prev);
      }
      return;
    }

    if (s.coupon) {
      if (key === "KeyK") closeCouponVendor();
      if (key === "KeyA" || key === "KeyD") {
        mutate((prev) => prev.coupon ? {
          ...prev,
          coupon: { ...prev.coupon, tab: prev.coupon.tab === "coupon" ? "tcr" : "coupon", note: null },
        } : prev);
      }
      if (key === "KeyW" || key === "KeyS") {
        const delta = key === "KeyW" ? 1 : -1;
        mutate((prev) => {
          if (!prev.coupon) return prev;
          if (prev.coupon.tab === "coupon") {
            const count = Math.max(1, couponGoldOffers.length);
            return {
              ...prev,
              coupon: {
                ...prev.coupon,
                tickets: (prev.coupon.tickets + delta + count) % count,
                note: null,
              },
            };
          }
          const count = Math.max(1, goldTcrOffers.length);
          return {
            ...prev,
            coupon: {
              ...prev.coupon,
              gold: (prev.coupon.gold + delta + count) % count,
              note: null,
            },
          };
        });
      }
      if (key === "KeyJ" && activity?.status === "active" && !s.coupon.busy) {
        if (s.coupon.tab === "coupon") void redeemCouponsAtVendor(s.coupon.tickets);
        else void exchangeTcrAtVendor(s.coupon.gold);
      }
      return;
    }

    if (s.room) {
      const r = s.room;
      if (key === "KeyK") { mutate((prev) => ({ ...prev, room: null })); return; }
      if (key === "KeyA" || key === "KeyD") {
        // 页签循环：寄存物品 → 取回物品（常驻招募已统一到顶部「召唤」入口）
        mutate((prev) => prev.room ? {
          ...prev,
          room: {
            ...prev.room,
            storageMode: prev.room.storageMode === "deposit" ? "withdraw" : "deposit",
            cursor: 0,
            note: null,
          },
        } : prev);
        return;
      }
      if (r.storageMode === "deposit") {
        const member = s.party[r.member] ?? s.party[0];
        const bagLen = Math.max(1, normalizeBag(member?.bag).length);
        if (key === "KeyQ" || key === "KeyE") {
          mutate((prev) => prev.room ? {
            ...prev,
            room: {
              ...prev.room,
              member: ((prev.room.member + (key === "KeyQ" ? -1 : 1)) + Math.max(1, prev.party.length)) % Math.max(1, prev.party.length),
              cursor: 0,
            },
          } : prev);
        }
        if (key === "KeyW" || key === "KeyS") mutate((prev) => prev.room ? { ...prev, room: { ...prev.room, cursor: ((prev.room.cursor + (key === "KeyW" ? bagLen - 1 : 1)) % bagLen) } } : prev);
        if (key === "KeyJ") depositToStorage(r.member, r.cursor);
        return;
      }
      const storageLen = Math.max(1, s.storage.length);
      if (key === "KeyW" || key === "KeyS") mutate((prev) => prev.room ? { ...prev, room: { ...prev.room, cursor: ((prev.room.cursor + (key === "KeyW" ? storageLen - 1 : 1)) % storageLen) } } : prev);
      if (key === "KeyJ") withdrawFromStorage(r.cursor);
      return;
    }

    if (s.battle) {
      const b = s.battle;
      if (b.outcome) {
        if (key === "KeyJ" || key === "KeyK" || key === "Enter" || key === "Space") {
          continueBattleOutcome();
        }
        return;
      }
      // 原版战斗内剧情对白：只等确认键，不接受方向键/指令。
      if (b.dialog) {
        if (key === "KeyJ" || key === "KeyK" || key === "Enter" || key === "Space") continueBattleDialog();
        return;
      }
      if (!b.pending) return;
      const enemies = b.units.filter((u) => u.side === "enemy" && u.hp > 0);
      const allies = b.units.filter((u) => u.side === "player" && u.hp > 0);
      const pendingSkill = b.skill ? dataRef.current?.skills.get(b.skill) : undefined;
      // 战斗道具目标：招魂丹只选已倒下的我方武将，回复药只选存活的我方武将。
      const pendingItem = b.item ? dataRef.current?.items.get(b.item) : undefined;
      const pendingItemKind = itemEffectKind(pendingItem);
      const itemTargetList = () => b.units.filter((u) => u.side === "player" && (pendingItemKind === "revive" ? u.hp <= 0 : u.hp > 0));
      const targetList = () => {
        if (b.item) return itemTargetList();
        if (pendingSkill?.resurrect) return b.units.filter((u) => u.side === "player" && u.hp <= 0);
        if (pendingSkill?.heal) return allies;
        return enemies;
      };
      // 原版 TeamManager.SkillsInBattle 取的是军师的计策，与当前行动的是谁无关。
      const battleAdviser = s.adviser == null ? null : s.party.find((m) => m.id === s.adviser) ?? null;
      const skills = battleAdviser ? memberSkillsAtLevel(battleAdviser, s.level) : [];
      // 战斗物品菜单：汇总全队每名武将 8 格随身物品里的可用药品，同物品合计数量。
      const itemTotals = new Map<string, number>();
      for (const m of s.party) {
        for (const bagSlot of normalizeBag(m.bag)) {
          const it = dataRef.current?.items.get(bagSlot.name);
          if (itemEffectKind(it)) itemTotals.set(bagSlot.name, (itemTotals.get(bagSlot.name) ?? 0) + bagSlot.count);
        }
      }
      const items = [...itemTotals.entries()].map(([name, count]) => ({ name, count }));
      const cursorMax = () => {
        if (b.menu === "attack") return Math.max(1, enemies.length);
        if (b.menu === "target") return Math.max(1, targetList().length);
        if (b.menu === "skill") return Math.max(1, skills.length);
        if (b.menu === "item") return Math.max(1, items.length);
        if (b.menu === "enemy") return Math.max(1, enemies.length);
        if (b.menu === "general") return Math.max(1, s.party.length);
        return 6;
      };
      const moveCommandCursor = (delta: number) => {
        mutate((prev) => {
          if (!prev.battle) return prev;
          const next = clamp(prev.battle.cursor + delta, 0, 5);
          return { ...prev, battle: { ...prev.battle, cursor: next } };
        });
      };
      if (b.menu === "enemy" && (key === "KeyA" || key === "KeyD")) {
        mutate((prev) => {
          if (!prev.battle) return prev;
          const next = (prev.battle.cursor + (key === "KeyA" ? -1 : 1) + enemies.length) % Math.max(1, enemies.length);
          return { ...prev, battle: { ...prev.battle, cursor: next } };
        });
      } else if (b.menu === "command" && (key === "KeyW" || key === "KeyS")) {
        moveCommandCursor(key === "KeyW" ? -2 : 2);
      } else if (b.menu === "command" && (key === "KeyA" || key === "KeyD")) {
        const row = Math.floor(b.cursor / 2);
        const col = b.cursor % 2;
        const nextCol = clamp(col + (key === "KeyA" ? -1 : 1), 0, 1);
        mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, cursor: row * 2 + nextCol } } : prev);
      } else if (b.menu === "target" && (key === "KeyA" || key === "KeyD")) {
        // 原版 BattleSelectTargetGroup：左右键在「全体 / 单体」之间切。
        toggleTargetAll();
        return;
      } else if (key === "KeyW") mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, cursor: (prev.battle.cursor + cursorMax() - 1) % cursorMax() } } : prev);
      else if (key === "KeyS") mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, cursor: (prev.battle.cursor + 1) % cursorMax() } } : prev);
      else if (key === "KeyK") {
        if (b.menu === "target" && b.item) mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, menu: "item", item: null, skill: null, cursor: 0 } } : prev);
        else if (b.menu === "target" && b.skill) {
          // 从计策目标选择退回计策列表，而不是直接甩回指令主菜单，避免反复重开谋略。
          const backIndex = Math.max(0, skills.indexOf(b.skill));
          mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, menu: "skill", skill: null, item: null, cursor: backIndex, allTargets: false } } : prev);
        }
        else if (b.menu !== "command") mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, menu: "command", cursor: 0, skill: null, item: null } } : prev);
      } else if (key === "KeyJ") {
        const resolve = battleResolve.current;
        if (b.menu === "command") {
          if (b.cursor === 0) mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, menu: "attack", cursor: 0 } } : prev);
          else if (b.cursor === 1) {
            if (b.pending === b.units.find((u) => u.side === "player")?.key) {
              battleResolve.current = null; mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, pending: null, menu: "command" } } : prev);
              resolve?.({ type: "offensive" });
            } else {
              battleResolve.current = null; mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, pending: null, menu: "command" } } : prev);
              resolve?.({ type: "defend" });
            }
          } else if (b.cursor === 2) {
            // 原版 WaitCommand：没军师 / 军师战死时，谋略这一项点不动。
            const adviserProblem = adviserProblemOf(s, "军师战死，无法使用谋略");
            if (adviserProblem) toast(adviserProblem);
            else if (skills.length === 0) toast("尚未习得计策");
            else mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, menu: "skill", cursor: 0 } } : prev);
          } else if (b.cursor === 3) mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, menu: "enemy", cursor: 0 } } : prev);
          else if (b.cursor === 4) {
            if (items.length === 0) toast("没有可用物品");
            else mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, menu: "item", cursor: 0 } } : prev);
          } else if (b.cursor === 5 && b.pending === b.units.find((u) => u.side === "player")?.key) { battleResolve.current = null; mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, pending: null, menu: "command" } } : prev); resolve?.({ type: "flee" }); }
        } else if (b.menu === "general") {
          const m = s.party[b.cursor];
          const mu = b.units.find((u) => u.side === "player" && u.name === m?.name);
          if (m) toast(`${m.name}　武力 ${mu?.str ?? "?"}　智力 ${mu?.ler ?? "?"}　兵力 ${mu?.hp ?? m.hp}`);
        } else if (b.menu === "attack") {
          const target = enemies[b.cursor];
          if (target) { battleResolve.current = null; mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, pending: null, menu: "command" } } : prev); resolve?.({ type: "attack", target: target.key }); }
        } else if (b.menu === "skill") {
          const skillName = skills[b.cursor];
          const sk = skillName ? dataRef.current?.skills.get(skillName) : undefined;
          if (sk) {
            const castName = b.units.find((u) => u.key === b.pending)?.name ?? "";
            const castCost = ytHeroSkillCost(snapRef.current.ytCampaign, castName, sk.cost);
            if (castCost > s.mp) {
              toast(`SP 不足：${sk.name} 需要 ${castCost} SP`);
              return;
            }
            if (sk.resurrect && !b.units.some((u) => u.side === "player" && u.hp <= 0)) {
              toast("没有可复归的武将");
              return;
            }
            // 原版 SkillCommand：targetScope 带 Single(2) 才进选目标界面，否则直接打全体。
            if ((sk.targetScope & 2) !== 0) {
              mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, menu: "target", cursor: 0, skill: skillName, allTargets: false } } : prev);
            } else {
              battleResolve.current = null;
              mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, pending: null, menu: "command" } } : prev);
              resolve?.({ type: "skill", skill: skillName, all: true });
            }
          }
        } else if (b.menu === "target") {
          if (b.item) {
            // 道具选目标：确认后把所选武将 key 交给战斗执行阶段结算并显示效果。
            const itemName = b.item;
            const target = targetList()[b.cursor];
            if (target) {
              battleResolve.current = null;
              mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, pending: null, menu: "command", item: null, skill: null, allTargets: false } } : prev);
              resolve?.({ type: "item", item: itemName, target: target.key });
            }
            return;
          }
          const sk = b.skill ? dataRef.current?.skills.get(b.skill) : undefined;
          const canAll = (sk?.targetScope ?? 0) !== 0 && ((sk?.targetScope ?? 0) & 1) !== 0;
          const target = targetList()[b.cursor];
          if (target && b.skill) {
            const all = !!b.allTargets && canAll;
            battleResolve.current = null;
            mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, pending: null, menu: "command", skill: null, allTargets: false } } : prev);
            resolve?.({ type: "skill", skill: b.skill, target: all ? undefined : target.key, all });
          }
        } else if (b.menu === "item") {
          const item = items[b.cursor];
          if (item) {
            const it = dataRef.current?.items.get(item.name);
            if (!it || !itemEffectKind(it)) { toast("该物品不能在战斗中使用"); return; }
            if (itemNeedsSingleTarget(it)) {
              // 招魂丹 / 回复药：先选对应武将（原版 BattleSelectTarget）。
              const kind = itemEffectKind(it);
              const targets = b.units.filter((u) => u.side === "player" && (kind === "revive" ? u.hp <= 0 : u.hp > 0));
              if (targets.length === 0) { toast(kind === "revive" ? "没有阵亡的我方武将可招魂" : "没有可使用该物品的我方武将"); return; }
              mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, menu: "target", item: item.name, skill: null, cursor: 0, allTargets: false } } : prev);
              return;
            }
            battleResolve.current = null;
            mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, pending: null, menu: "command", item: null } } : prev);
            resolve?.({ type: "item", item: item.name });
          }
        }
      }
      return;
    }

    if (s.panel) {
      const p = s.panel;
      const rootCount = ROOT_ITEMS.length + 1;
      if (p.kind === "root") {
        if (key === "KeyK") { closePanel(); return; }
        if (key === "KeyW" || key === "KeyS") {
          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? rootCount - 1 : 1)) % rootCount } } : prev);
          return;
        }
        if (key === "KeyJ") {
          if (p.cursor >= ROOT_ITEMS.length) { closePanel(); return; }
          const kind = ROOT_ITEMS[p.cursor];
          // 原版 MenuAllPanel.SelectSkillTypesPanel：没军师 / 军师战死时打不开计策页。
          if (kind === "skills") {
            const adviserProblem = adviserProblemOf(s, "军师已战死，无法使用谋略");
            if (adviserProblem) { toast(adviserProblem); return; }
          }
          openPanel(kind);
          return;
        }
      }

      // 部将模块页签：Q/E 在 详情 / 武将上下阵 / 队列顺序 / 元神 / 图鉴 间切换。
      if (GENERAL_MODULE_KINDS.includes(p.kind) && (key === "KeyQ" || key === "KeyE")) {
        const idx = GENERAL_MODULE_KINDS.indexOf(p.kind);
        const next = (idx + (key === "KeyQ" ? GENERAL_MODULE_KINDS.length - 1 : 1)) % GENERAL_MODULE_KINDS.length;
        openPanel(GENERAL_MODULE_KINDS[next]);
        return;
      }

      if (p.kind === "generals") {
        if (key === "KeyK") { closePanel(); return; }
        const owned = [...s.party, ...s.reserve];
        if (key === "KeyA" || key === "KeyD") {
          mutate((prev) => prev.panel ? {
            ...prev,
            panel: {
              ...prev.panel,
              member: ((prev.panel.member ?? 0) + (key === "KeyA" ? Math.max(1, owned.length) - 1 : 1)) % Math.max(1, owned.length),
              cursor: 0,
            },
          } : prev);
          return;
        }
        if (key === "KeyJ") {
          const idx = clamp(p.member ?? 0, 0, Math.max(0, owned.length - 1));
          if (idx < s.party.length) appointAdviser(owned[idx]);
          else toast("待命武将需先在「武将」页上阵后才能任命军师");
          return;
        }
        if (key === "KeyL") {
          const idx = clamp(p.member ?? 0, 0, Math.max(0, owned.length - 1));
          if (owned[idx]) upgradeMemberStar(owned[idx].name);
          return;
        }
        return;
      }

      if (p.kind === "checkin") {
        if (key === "KeyK") { closePanel(); return; }
        if (key === "KeyJ") { claimDailyCheckin(); return; }
        return;
      }
      if (p.kind === "summon") {
        if (key === "KeyK") { if (p.rolls) closeGachaRolls(); else closePanel(); return; }
        if (p.rolls) {
          if (key === "KeyJ") {
            const total = p.rolls.length;
            mutate((prev) => prev.panel?.kind === "summon" ? { ...prev, panel: { ...prev.panel, reveal: total } } : prev);
          }
          return;
        }
        if (key === "KeyW" || key === "KeyS" || key === "KeyA" || key === "KeyD") {
          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: prev.panel.cursor === 1 ? 0 : 1 } } : prev);
          return;
        }
        if (key === "KeyJ") { void pullGacha(p.cursor === 1 ? 10 : 1); return; }
        return;
      }
      if (p.kind === "tower") {
        if (key === "KeyK") { closePanel(); return; }
        if (key === "KeyJ") { startTowerFloor(); return; }
        return;
      }
      if (p.kind === "yellowturban") {
        if (key === "KeyK") { closePanel(); return; }
        if (key === "KeyJ") {
          const ytNow = snapRef.current.ytCampaign;
          if (ytNow?.active) { closePanel(); return; }
          if (ytNow?.snapshot) { void continueYtCampaign(); return; }
          void startYtCampaign({ draft: ytDraftRef.current ?? undefined });
          return;
        }
        return;
      }
      if (p.kind === "settings") {
        if (key === "KeyK") { closePanel(); return; }
        if (key === "KeyJ" || key === "KeyW" || key === "KeyS") mutate((prev) => ({ ...prev, speed: prev.speed >= 2 ? 0.75 : prev.speed + 0.25 }));
        return;
      }
      // 物品页选目标阶段：K 退回物品列表（需在通用 K 返回军帐之前处理）。
      if (p.kind === "inventory" && p.stage === "target") {
        if (key === "KeyK") {
          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, stage: "member", item: null, cursor: 0, note: null } } : prev);
          return;
        }
        const memberIdx = clamp(p.member ?? 0, 0, Math.max(0, s.party.length - 1));
        const item = p.item ? dataRef.current?.items.get(p.item) : undefined;
        const targets = item ? itemTargetsOf(s.party, item) : [];
        if (!item || targets.length === 0) {
          toast(item ? (itemEffectKind(item) === "revive" ? "没有阵亡的武将可招魂" : "没有可使用的对象") : "该物品不能在军帐中使用");
          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, stage: "member", item: null, cursor: 0 } } : prev);
          return;
        }
        if (key === "KeyW" || key === "KeyS") {
          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? targets.length - 1 : 1)) % targets.length } } : prev);
        }
        if (key === "KeyJ") {
          const targetIdx = targets[clamp(p.cursor, 0, targets.length - 1)];
          const ok = useInventoryItem(p.item!, memberIdx, targetIdx);
          if (ok) {
            mutate((prev) => {
              if (!prev.panel) return prev;
              const used = prev.panel.item;
              const nextBag = normalizeBag(prev.party[memberIdx]?.bag);
              // 用完后光标留在刚才使用的物品格上（用光则回到 0）。
              const idx = used ? nextBag.findIndex((b) => b.name === used) : -1;
              return { ...prev, panel: { ...prev.panel, stage: "member", item: null, cursor: idx >= 0 ? idx : 0 } };
            });
          }
        }
        return;
      }
      if (p.kind === "roster") {
        if (key === "KeyK") { closePanel(); return; }
        // 武将页：W/S 在所有武将间选择（前为出战、后为待命），J 下阵／上阵。
        const total = Math.max(1, s.party.length + s.reserve.length);
        if (key === "KeyW" || key === "KeyS") mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? total - 1 : 1)) % total } } : prev);
        if (key === "KeyJ") {
          if (p.cursor < s.party.length) benchMember(p.cursor);
          else deployMember(p.cursor - s.party.length);
        }
        return;
      }
      if (p.kind === "souls") {
        if (key === "KeyK") { closePanel(); return; }
        // 元神页：查看持有元神，已有武将 J 升星，未拥有且满 10 元神 J 合成 1★；末尾一行用 10 枚武将碎片合成随机元神。
        const entries = soulEntriesOf(s.party, s.reserve, s.souls);
        const total = Math.max(1, entries.length + 1);
        if (key === "KeyW" || key === "KeyS") mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? total - 1 : 1)) % total } } : prev);
        if (key === "KeyJ") {
          if (p.cursor >= entries.length) { synthesizeSoulShard(); return; }
          const e = entries[p.cursor];
          if (e) { if (e.owned) upgradeMemberStar(e.name); else synthesizeMember(e.name); }
        }
        return;
      }
      if (p.kind === "forge") {
        if (key === "KeyK") { closePanel(); return; }
        // 打造页：每部位两行（碎片合成 1 档 / 3 件 1 档 + 金打造 2 档），W/S 选择，J 执行。
        const total = Math.max(1, EXTRA_EQUIP_SLOTS.length * 2);
        if (key === "KeyW" || key === "KeyS") mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? total - 1 : 1)) % total } } : prev);
        if (key === "KeyJ") forgeEquipSlot(clamp(p.cursor, 0, total - 1));
        return;
      }
      if (p.kind === "codex") {
        if (key === "KeyK") { closePanel(); return; }
        const entries = dataRef.current ? codexEntriesOf(dataRef.current, s.party, s.reserve, s.souls) : [];
        const count = Math.max(1, entries.length);
        if (key === "KeyW" || key === "KeyS") {
          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? count - 1 : 1)) % count } } : prev);
        }
        if (key === "KeyJ") {
          const e = entries[clamp(p.cursor, 0, Math.max(0, entries.length - 1))];
          if (e) {
            if (e.where) upgradeMemberStar(e.name);
            else synthesizeMember(e.name);
          }
        }
        return;
      }
      if (p.kind === "mall") {
        if (key === "KeyK") { closePanel(); return; }
        // 商城页：Q/E 切换分区，W/S/A/D 在 3 列商品卡片间移动，J 金购，L 券购，R 刷新货架。
        const tabIdx = clamp(p.mallTab ?? 0, 0, MALL_TABS.length - 1);
        const shelf = dataRef.current
          ? mallShelfFor(mallShelfInputOf(dataRef.current, s.shopTier, mallDayStateOf(s, localDateKey(new Date())).seed))
          : null;
        const offers = shelf ? shelf[MALL_TABS[tabIdx]] : [];
        const count = Math.max(1, offers.length);
        const moveCursor = (delta: number) => mutate((prev) => prev.panel ? {
          ...prev,
          panel: { ...prev.panel, cursor: (((clamp(prev.panel.cursor, 0, count - 1) + delta) % count) + count) % count, note: null },
        } : prev);
        if (key === "KeyQ" || key === "KeyE") {
          const delta = key === "KeyQ" ? -1 : 1;
          mutate((prev) => prev.panel ? {
            ...prev,
            panel: { ...prev.panel, mallTab: (tabIdx + delta + MALL_TABS.length) % MALL_TABS.length, cursor: 0, note: null },
          } : prev);
          return;
        }
        if (key === "KeyW") { moveCursor(-3); return; }
        if (key === "KeyS") { moveCursor(3); return; }
        if (key === "KeyA") { moveCursor(-1); return; }
        if (key === "KeyD") { moveCursor(1); return; }
        if (key === "KeyR") { void refreshMallShelf(); return; }
        if (key === "KeyJ" || key === "KeyL") {
          const offer = offers[clamp(p.cursor, 0, Math.max(0, offers.length - 1))];
          if (offer) void buyMallOffer(offer.id, key === "KeyJ" ? "gold" : "coupon");
        }
        return;
      }
      if (key === "KeyK") { closePanel(); return; }
      if (p.kind === "party") {
        if (key === "Tab") {
          e.preventDefault();
          mutate((prev) => prev.panel ? {
            ...prev,
            panel: {
              ...prev.panel,
              stage: prev.panel.stage === "item" ? "member" : "item",
              drag: prev.panel.stage === "item" ? null : (prev.panel.drag ?? prev.panel.cursor),
              cursor: 0,
            },
          } : prev);
          return;
        }
        if (p.stage === "item") {
          // 待命武将列表：W/S 选待命武将，A/D 选要替换的出战位，J 互换。
          const rCount = Math.max(1, s.reserve.length);
          if (key === "KeyW" || key === "KeyS") {
            mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? rCount - 1 : 1)) % rCount } } : prev);
          }
          if (key === "KeyA" || key === "KeyD") {
            const pCount = Math.max(1, s.party.length);
            mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, drag: ((prev.panel.drag ?? 0) + (key === "KeyA" ? pCount - 1 : 1)) % pCount } } : prev);
          }
          if (key === "KeyJ") swapReserveWithParty(p.cursor, p.drag ?? 0);
          return;
        }
        if (key === "KeyW" || key === "KeyS") {
          const delta = key === "KeyW" ? -1 : 1;
          mutate((prev) => {
            if (!prev.panel) return prev;
            const count = prev.party.length;
            if (count < 2) return prev;
            // 已拿起武将：W/S 直接与相邻武将交换位置（原版编成调整顺序）。
            if (prev.panel.drag != null) {
              const from = prev.panel.drag;
              const to = (from + delta + count) % count;
              if (to === from) return prev;
              const party = prev.party.slice();
              const [picked] = party.splice(from, 1);
              party.splice(to, 0, picked);
              return { ...prev, party, panel: { ...prev.panel, drag: to, cursor: to } };
            }
            return { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + delta + count) % count } };
          });
          return;
        }
        if (key === "KeyJ") {
          mutate((prev) => prev.panel ? {
            ...prev,
            panel: { ...prev.panel, drag: prev.panel.drag == null ? prev.panel.cursor : null },
          } : prev);
          return;
        }
        return;
      }
      if (p.kind === "inventory" && p.stage === "transfer" && p.item) {
        if (key === "KeyK") {
          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, stage: "member", item: null, cursor: 0, note: null } } : prev);
          return;
        }
        const fromIdx = clamp(p.member ?? 0, 0, Math.max(0, s.party.length - 1));
        const targets = s.party.map((_, i) => i).filter((i) => i !== fromIdx);
        if (key === "KeyW" || key === "KeyS") {
          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? Math.max(1, targets.length) - 1 : 1)) % Math.max(1, targets.length) } } : prev);
          return;
        }
        if (key === "KeyJ") {
          const toIdx = targets[clamp(p.cursor, 0, Math.max(0, targets.length - 1))];
          if (toIdx != null) {
            transferItem(p.item, fromIdx, toIdx);
            mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, stage: "member", item: null, cursor: 0 } } : prev);
          }
        }
        return;
      }
      if (p.kind === "inventory") {
        // 每名武将单独的 8 格随身物品栏：A/D 切武将，W/S 选格子，J 对该武将使用，L 转交。
        const memberIdx = clamp(p.member ?? 0, 0, Math.max(0, s.party.length - 1));
        const bag = normalizeBag(s.party[memberIdx]?.bag);
        if (key === "KeyA" || key === "KeyD") {
          mutate((prev) => prev.panel ? {
            ...prev,
            panel: {
              ...prev.panel,
              member: ((prev.panel.member ?? 0) + (key === "KeyA" ? prev.party.length - 1 : 1)) % Math.max(1, prev.party.length),
              cursor: 0,
            },
          } : prev);
          return;
        }
        if (key === "KeyW" || key === "KeyS") mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? Math.max(1, bag.length) - 1 : 1)) % Math.max(1, bag.length) } } : prev);
        if (key === "KeyJ") {
          const it = bag[p.cursor];
          if (it) beginInventoryItem(it.name, memberIdx);
        }
        if (key === "KeyL") {
          const it = bag[p.cursor];
          if (!it) return;
          if (s.party.length < 2) { toast("只有一名武将，无法转交"); return; }
          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, stage: "transfer", item: it.name, cursor: 0, note: null } } : prev);
        }
        return;
      }
      if (p.kind === "equipment") {
        const eqTotals = new Map<string, number>();
        const eqTarget = s.party[clamp(p.member ?? 0, 0, Math.max(0, s.party.length - 1))];
        for (const m of s.party) {
          for (const it of normalizeBag(m.bag)) {
            const eq = dataRef.current?.equipment.get(it.name);
            if (eq && eqTarget && dataRef.current && canEquipWith(dataRef.current, eqTarget, eq)) {
              eqTotals.set(it.name, (eqTotals.get(it.name) ?? 0) + it.count);
            }
          }
        }
        const equipmentInv = [...eqTotals.entries()].map(([name, count]) => ({ name, count }));
        if (key === "KeyA" || key === "KeyD") {
          mutate((prev) => prev.panel ? {
            ...prev,
            panel: {
              ...prev.panel,
              member: ((prev.panel.member ?? 0) + (key === "KeyA" ? prev.party.length - 1 : 1)) % Math.max(1, prev.party.length),
              cursor: 0,
            },
          } : prev);
          return;
        }
        const eqListCount = EQUIP_SLOT_COUNT + equipmentInv.length;
        if (key === "KeyW" || key === "KeyS") {
          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? Math.max(1, eqListCount) - 1 : 1)) % Math.max(1, eqListCount) } } : prev);
        }
        if (key === "KeyJ") {
          const memberIdx = clamp(p.member ?? 0, 0, Math.max(0, s.party.length - 1));
          if (p.cursor < EQUIP_SLOT_COUNT) {
            // 光标在已装备栏：J 卸下放回物品栏。
            if (eqTarget?.equipment[p.cursor]) unequipItem(p.cursor, memberIdx);
          } else {
            const it = equipmentInv[p.cursor - EQUIP_SLOT_COUNT];
            if (it) equipItem(it.name, memberIdx);
          }
        }
        return;
      }
      if (p.kind === "skills") {
        // 原版计策页列的是军师的计策（TeamManager.SkillsInBattle），不按人切换。
        const adviser = adviserMemberOf(s.party, s.adviser);
        const skills = adviser ? memberSkillsAtLevel(adviser, s.level) : [];
        if (key === "KeyW" || key === "KeyS") mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? Math.max(1, skills.length) - 1 : 1)) % Math.max(1, skills.length) } } : prev);
        if (key === "KeyJ") { const sk = skills[p.cursor]; if (sk) useSkillInfo(sk); }
        return;
      }
      if (p.kind === "formations") {
        const d = dataRef.current;
        const owned = d ? learnedFormationsAtLevel(d.content, s.level, s.formation) : [];
        if (key === "KeyW" || key === "KeyS") mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? Math.max(1, owned.length) - 1 : 1)) % Math.max(1, owned.length) } } : prev);
        if (key === "KeyJ") { const f = owned[p.cursor]; if (f) changeFormation(f); }
        return;
      }
      if (p.kind === "save" || p.kind === "load") {
        if (key === "KeyW" || key === "KeyS") mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: (prev.panel.cursor + (key === "KeyW" ? 2 : 1)) % 3 } } : prev);
        if (key === "KeyJ") {
          const slot = p.cursor;
          if (p.kind === "save") saveGame(slot);
          else {
            const save = savesRef.current[slot];
            if (save) loadSave(save, slot);
            else toast("该存档为空");
          }
        }
        return;
      }
      if (p.kind === "story") {
        if (key === "KeyK") closePanel();
        return;
      }
      return;
    }

    if (s.screen === "title") {
      // 原版标题是四列横排：A/D 左右选择，W/S 也保留为等价操作。
      if (key === "KeyD" || key === "KeyS") mutate((prev) => ({ ...prev, titleCursor: (prev.titleCursor + 1) % 4 }));
      if (key === "KeyA" || key === "KeyW") mutate((prev) => ({ ...prev, titleCursor: (prev.titleCursor + 3) % 4 }));
      if (key === "KeyJ") activateTitle(s.titleCursor);
      if (key === "KeyK") return;
      return;
    }

    if (s.screen === "prologue") {
      if (key === "KeyJ") {
        if (s.prologuePage < PROLOGUE_PAGES.length - 1) mutate((prev) => ({ ...prev, prologuePage: prev.prologuePage + 1 }));
        else proceedPrologue();
      }
      if (key === "KeyK") proceedPrologue();
      return;
    }

    if (s.screen === "gameover") {
      if (key === "KeyJ" || key === "KeyK" || key === "Enter" || key === "Space") leaveGameOver();
      return;
    }

    if (s.screen === "field" && !s.panel && !s.shop && !s.coupon && !s.room && !s.battle) {
      const dir = DIR_KEYS[key];
      if (dir) {
        navToken.current += 1;
        move(dir[0], dir[1]);
      }
      else if (key === "KeyJ") void interact();
      else if (key === "KeyK") closePanel();
    }
  }, [activateTitle, activity, adviserMemberOf, adviserProblemOf, appointAdviser, banner, beginInventoryItem, benchMember, buyShopItem, buyMallOffer, changeFormation, claimDailyCheckin, closeCouponVendor, closeGachaRolls, closePanel, closeShop, continueBattleOutcome, continueBattleDialog, currentData, deployMember, depositToStorage, equipItem, exchangeTcrAtVendor, finishDialogue, forgeEquipSlot, goldPerTcr, leaveGameOver, loadSave, loadScene, memberSkillsAtLevel, move, mutate, openPanel, proceedPrologue, pullGacha, refreshMallShelf, saveGame, sellShopItem, startNewGame, startTowerFloor, startYtCampaign, continueYtCampaign, swapReserveWithParty, synthesizeMember, synthesizeSoulShard, toast, transferItem, unequipItem, upgradeMemberStar, useInventoryItem, useSkillInfo, interact, withdrawFromStorage]);

  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      // 半熟英雄地图场景打开时：键盘全部交给场景组件，不记方向键、不进大地图处理。
      if (snapRef.current.hanjuScene) return;
      if (DIR_KEYS[e.code]) {
        heldKeys.current.delete(e.code);
        heldKeys.current.add(e.code);
        e.preventDefault();
      }
      void handleKey(e);
    };
    const release = (e: KeyboardEvent) => {
      heldKeys.current.delete(e.code);
    };
    const clear = () => heldKeys.current.clear();
    window.addEventListener("keydown", listener);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", listener);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", clear);
    };
  }, [handleKey]);

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  }, []);

  // 原版 BattleTeamMono.UpdateAnim：战斗进行时每 0.5s 在朝右前进帧 0/1 间切换；
  // 胜利结算才切到朝下的正面帧。网页端敌方由 CSS 水平镜像，同样面向敌人。
  useEffect(() => {
    setBattleAnimFrame(0);
    if (snap.screen !== "battle" || snap.battle?.outcome) return;
    const timer = window.setInterval(() => setBattleAnimFrame((f) => (f + 1) % 2), 500);
    return () => window.clearInterval(timer);
  }, [snap.screen, snap.battle?.outcome]);

  // 战斗开场安全阀：正常情况下「××出现了」逐条播完 ≤ 3 秒就进入指令选择。
  // 若进入战斗屏后开场文字停在第一条超过 8 秒（流程异常 / 定时器被挂起等），强制收掉开场文字；
  // 此时若没有任何待选指令 / 剧情对白，补发一次我方首位存活武将的指令提示，保证战斗一定可继续操作。
  useEffect(() => {
    if (snap.screen !== "battle" || !snap.battle?.intro || snap.battle.outcome) return;
    const timer = window.setTimeout(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      const cur = snapRef.current;
      if (cur.screen !== "battle" || !cur.battle || !cur.battle.intro || cur.battle.outcome) return;
      console.warn("战斗开场超时，强制收掉开场文字");
      mutate((prev) => (prev.battle ? { ...prev, battle: { ...prev.battle, intro: false } } : prev));
      setBattleStage("introTimeout", "");
      const waiting = cur.battle.pending || cur.battle.dialog || battleResolve.current || battleLineResolve.current;
      if (!waiting) {
        const first = cur.battle.units.find((u) => u.side === "player" && u.hp > 0);
        if (first) {
          locked.current = true;
          void battlePrompt(first, "command");
        }
      }
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [snap.screen, snap.battle?.intro, snap.battle?.outcome, battlePrompt, mutate, setBattleStage]);

  // 弹窗 / 商店 / 战斗列表的光标移动后，把当前项滚进最近的可滚动容器。
  const cursorSignature = [
    snap.panel?.kind,
    snap.panel?.member,
    snap.panel?.cursor,
    snap.shop?.title,
    snap.shop?.cursor,
    snap.battle?.menu,
    snap.battle?.cursor,
    snap.coupon?.tab,
  ].join("|");
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const active = document.querySelector<HTMLElement>('[data-km-cursor="1"]');
      const box = active?.closest<HTMLElement>("[data-km-scroll]");
      if (!active || !box) return;
      const a = active.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      if (a.top < b.top) box.scrollTop -= b.top - a.top - 4;
      else if (a.bottom > b.bottom) box.scrollTop += a.bottom - b.bottom + 4;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [cursorSignature]);

  const virtualHeld = useRef<string | null>(null);
  const dispatchKey = useCallback((type: "keydown" | "keyup", code: string) => {
    const key = code.startsWith("Key") ? code.slice(3).toLowerCase() : code;
    window.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true }));
  }, []);
  const fireKey = useCallback((code: string) => dispatchKey("keydown", code), [dispatchKey]);
  /** 触屏直接点战场上的我方 / 敌方精灵：等同把光标移到该目标并按 J 确认。 */
  const pickBattleUnit = (key: string) => {
    const b = snapRef.current.battle;
    if (!b || !b.pending || b.outcome || b.dialog) return;
    if (b.menu !== "attack" && b.menu !== "target") return;
    if (b.menu === "target" && b.allTargets) { fireKey("KeyJ"); return; }
    const itemData = b.menu === "target" && b.item ? dataRef.current?.items.get(b.item) : undefined;
    const sk = b.menu === "target" && !itemData && b.skill ? dataRef.current?.skills.get(b.skill) : undefined;
    const itemKind = itemEffectKind(itemData);
    const ourSide = !!itemData || !!(sk?.heal || sk?.resurrect);
    const needDead = itemKind === "revive" || !!sk?.resurrect;
    const list = b.menu === "attack"
      ? b.units.filter((u) => u.side === "enemy" && u.hp > 0)
      : b.units.filter((u) => u.side === (ourSide ? "player" : "enemy") && (needDead ? u.hp <= 0 : u.hp > 0));
    const idx = list.findIndex((u) => u.key === key);
    if (idx < 0) return;
    mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, cursor: idx } } : prev);
    fireKey("KeyJ");
  };
  const stopVirtual = useCallback(() => {
    if (virtualHeld.current) {
      dispatchKey("keyup", virtualHeld.current);
      virtualHeld.current = null;
    }
  }, [dispatchKey]);
  const virtualPress = useCallback((e: ReactPointerEvent<HTMLButtonElement>, code: string, hold = false) => {
    e.preventDefault();
    e.stopPropagation();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 触屏浏览器可能不支持指针捕获 */ }
    stopVirtual();
    fireKey(code);
    if (hold) virtualHeld.current = code;
    else dispatchKey("keyup", code);
  }, [dispatchKey, fireKey, stopVirtual]);
  useEffect(() => {
    const release = () => stopVirtual();
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
      stopVirtual();
    };
  }, [stopVirtual]);

  // 移动端把浏览器切到后台再切回来时，恢复被挂起的输入状态并强制重绘一帧：
  // 部分 WebView 会保留旧的合成层或 0 尺寸测量结果，导致整个游戏画面空白。
  const resumeAtRef = useRef(0);
  useEffect(() => {
    const refreshAfterResume = () => {
      if (typeof document === "undefined" || document.visibilityState === "hidden") return;
      const now = Date.now();
      if (now - resumeAtRef.current < 300) return;
      resumeAtRef.current = now;
      // 不在这里硬清 moving：移动动画自带 rAF + 超时兜底，硬清会让切回瞬间的新按键
      // 与尚未结束的旧移动并发，出现坐标互相覆盖或卡在门口。只释放按键与虚拟键状态。
      heldKeys.current.clear();
      stopVirtual();
      setResumeEpoch((value) => value + 1);
      window.requestAnimationFrame(() => {
        window.dispatchEvent(new Event("resize"));
        // 动态视口单位在后台可能停留在旧高度，回到前台后让浏览器重新计算地址栏视口。
        void document.documentElement.offsetHeight;
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") refreshAfterResume();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", refreshAfterResume);
    window.addEventListener("focus", refreshAfterResume);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", refreshAfterResume);
      window.removeEventListener("focus", refreshAfterResume);
    };
  }, [stopVirtual]);

  // 手机浏览器在后台内存吃紧时会把整个标签页回收掉，切回来页面会重载并停在标题页。
  // 切到后台 / 页面卸载前把当前探索画面（场景、坐标、队伍、旗标）写进 sessionStorage，
  // 重载后自动读回这份快照，保持离开前的游戏画面而不是回到标题。
  useEffect(() => {
    const persistLive = () => {
      const s = snapRef.current;
      if (!s.ready || !s.scene || (s.screen !== "field" && s.screen !== "battle")) return;
      const payload = makeSavePayload(s, prevSceneRef.current, ytReturnRef.current);
      if (!payload) return;
      try {
        sessionStorage.setItem(liveKey, JSON.stringify({ savedAt: Date.now(), save: payload }));
      } catch {
        // 隐私模式或容量不足时不阻塞页面切后台。
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") persistLive();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", persistLive);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", persistLive);
    };
  }, [liveKey]);

  const s = snap;
  if (!s.ready || !data) {
    return (
      <div className={styles.root}>
        <div className={styles.loading}>
          <div className={styles.loadingMark}>孔</div>
          {loadError ? (
            <>
              <p>舆图资源加载失败：{loadError}</p>
              <button
                type="button"
                onClick={() => setLoadAttempt((v) => v + 1)}
                style={{
                  marginTop: 10,
                  padding: "8px 18px",
                  border: "1px solid rgba(214,176,104,.6)",
                  borderRadius: 6,
                  background: "linear-gradient(160deg,#2b2115,#120d09)",
                  color: "#f5deb0",
                  fontSize: 14,
                  cursor: "pointer",
                }}
              >
                重新加载舆图
              </button>
            </>
          ) : (
            <p>正在展开舆图……</p>
          )}
        </div>
      </div>
    );
  }

  const scene = s.scene;
  const map = scene?.map ?? null;
  // 除 J/K 外，不同功能块还会用到 Q/E、L、Tab 等键；切到对应功能时把这些虚拟键补到触屏操作区。
  const virtualExtras: { code: string; label: string; sub: string }[] = [];
  if (s.panel) {
    if (GENERAL_MODULE_KINDS.includes(s.panel.kind)) {
      virtualExtras.push(
        { code: "KeyQ", label: "Q", sub: "上页" },
        { code: "KeyE", label: "E", sub: "下页" },
      );
      if (s.panel.kind === "generals") virtualExtras.push({ code: "KeyL", label: "L", sub: "升星" });
      if (s.panel.kind === "party") virtualExtras.push({ code: "Tab", label: "Tab", sub: "待命" });
    }
    if (s.panel.kind === "inventory" && s.panel.stage !== "transfer") {
      virtualExtras.push({ code: "KeyL", label: "L", sub: "转交" });
    }
    if (s.panel.kind === "mall") {
      virtualExtras.push(
        { code: "KeyQ", label: "Q", sub: "上区" },
        { code: "KeyE", label: "E", sub: "下区" },
        { code: "KeyL", label: "L", sub: "券购" },
        { code: "KeyR", label: "R", sub: "刷新" },
      );
    }
  }
  if (!s.panel && s.room && s.room.storageMode === "deposit") {
    virtualExtras.push(
      { code: "KeyQ", label: "Q", sub: "上一位" },
      { code: "KeyE", label: "E", sub: "下一位" },
    );
  }
  // 桌面版 Camera.orthographicSize=7：固定 14 个地块高，16:9 即 25×14 格。
  // 之前按 1366×768 直接当逻辑分辨率，实际看到 42×24 格，整体缩得过小。
  const viewW = 800;
  const viewH = 450;
  const baseCell = map?.scale ?? 32;
  const zoom = map ? Math.max(1, 32 / Math.max(1, baseCell)) : 1;
  const cell = baseCell * zoom;
  const mapW = map ? map.w * cell : 0;
  const mapH = map ? map.h * cell : 0;
  let camX = 0;
  let camY = 0;
  let playerSX = 0;
  let playerSY = 0;
  if (scene && map) {
    const rawX = (s.x - map.x + 0.5) * cell;
    const rawY = (map.y + map.h - s.y - 0.5) * cell;
    camX = mapW <= viewW ? (mapW - viewW) / 2 : clamp(rawX - viewW / 2, 0, mapW - viewW);
    camY = mapH <= viewH ? (mapH - viewH) / 2 : clamp(rawY - viewH / 2, 0, mapH - viewH);
    // 摄像机只能落在整像素上，地图/瓦片/烘焙阴影才不会被重采样切出半像素断层。
    camX = Math.round(camX);
    camY = Math.round(camY);
    playerSX = rawX - camX;
    playerSY = rawY - camY;
  }
  const sx = (gx: number) => (map ? (gx - map.x + 0.5) * cell - camX : 0);
  const sy = (gy: number) => (map ? (map.y + map.h - gy - 0.5) * cell - camY : 0);

  /**
   * 点地图任意位置：换算成格子后自动走过去。
   * 点自己脚下相当于“确认”，方便纯触屏在没有虚拟按键时也能交谈。
   */
  const tapMap = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (!map || !scene) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (event.clientX - rect.left) * (viewW / rect.width);
    const py = (event.clientY - rect.top) * (viewH / rect.height);
    if (px < 0 || py < 0 || px > viewW || py > viewH) return;
    const gx = Math.round((px + camX) / cell + map.x - 0.5);
    const gy = Math.round(map.y + map.h - 0.5 - (py + camY) / cell);
    if (gx < map.x || gx > map.x + map.w - 1 || gy < map.y || gy > map.y + map.h - 1) return;
    if (gx === Math.round(s.x) && gy === Math.round(s.y)) {
      navToken.current += 1;
      void interact();
      return;
    }
    void walkToCell(gx, gy);
  };

  const seenEvents = new Set<string>();
  const currentChapter = chapterName(s.chapter);
  const fieldEvents = (scene?.events ?? []).filter((e) => {
    if (!e.id || !eventVisible(e, s.flags, currentChapter)) return false;
    // 脚本以 SetActive(true, 0) 开头：进场景时 NPC 不在场上，由事件放出来再走位（徐州张飞就是这样）。
    const spawnedByChildActor = Object.entries(s.eventActors ?? {}).some(
      ([k, actor]) => k.startsWith(`${e.id}#`) && actor.active === true,
    );
    if (eventSpawnsOnTrigger(scene?.level, e.id) && !s.flags[e.id] && !s.eventPos[e.id] && !spawnedByChildActor) return false;
    const k = `${e.id}:${e.pos[0]}:${e.pos[1]}`;
    if (seenEvents.has(k)) return false;
    seenEvents.add(k);
    return true;
  });
  // 地图底图已烘焙原版关闭宝箱，不再叠自制宝箱；已开启的宝箱原位改画原版开启帧。
  const openedFieldChests = (scene?.chests ?? []).filter((c) => c.show && s.openedChests[c.id]);
  const leader = s.party[0];
  const playerSprite = walkStripForModel(leader?.model);
  const playerPalette: ModelPalette | null =
    data.palettes.get(leader?.name ?? "") ?? data.palettes.get(leader?.profile ?? "") ?? null;
  const playerFrame = frameForDir(
    s.dir,
    moving.current && typeof performance !== "undefined" ? Math.floor(performance.now() / 120) : 0,
  );
  const fieldPhase = moving.current && typeof performance !== "undefined" ? Math.floor(performance.now() / 120) : 0;
  const fallbackTrail = seedTeamTrail(s.x, s.y, s.dir, Math.max(0, s.party.length - 1));
  const followerEntries = s.party.slice(1).map((m, i) => {
    const pos = followPosRef.current[i] ?? trailRef.current[i] ?? fallbackTrail[i] ?? { x: s.x, y: s.y, dir: s.dir };
    return { member: m, pos, frame: frameForDir(pos.dir, fieldPhase) };
  });
  const shopNpc = scene ? shopNpcFor(scene.level) : null;
  const activeShopFace =
    s.dialogue && shopNpc?.event === activeEvent.current?.id
      ? shopFaceForProfile(s.dialogue.profile)
      : null;
  const shopDialogueFace =
    s.dialogue && shopNpc && activeEvent.current?.id === shopNpc.event
      ? shopNpc.image
      : null;
  const dialogueFace = s.dialogue
    ? activeShopFace ?? shopDialogueFace ?? faceForProfile(s.dialogue.profile) ?? faceForProfile(s.dialogue.name)
    : null;
  // 原版 DialogueUI 只有角色带 Profile（有头像资源）才画左侧头像框，文本区随之内缩；
  // 旁白 / 无名 NPC（profile 为空）不画空框，文本铺满整行。
  const showDialoguePortrait = Boolean(s.dialogue?.profile && dialogueFace);
  const titleLabels = ["解甲归田", "厉兵秣马", "匡扶汉室", "初出茅庐"];
  const titleHints = ["退出游戏", "设置", "读取存档", "开始新游戏"];
  const rootLabels = [...ROOT_LABELS, "返回"];
  const panelTitle: Record<string, string> = {
    root: "功能菜单",
    generals: "部将",
    roster: "武将",
    party: "队列",
    inventory: "物品",
    equipment: "装备",
    skills: "谋略",
    formations: "阵形",
    souls: "元神",
    codex: "图鉴",
    forge: "打造",
    mall: "商城",
    checkin: "每日签到",
    summon: "常驻召唤",
    tower: "千层塔 · 限时试炼",
    yellowturban: "黄巾起义 · 乱世浮沉",
    story: "剧情",
    save: "保存进度",
    load: "读取进度",
    settings: "设置",
  };
  const panel = s.panel;
  const todayKey = localDateKey(new Date());
  const checkedInToday = s.checkinDates.includes(todayKey);
  const towerSeason = towerSeasonNow(new Date(), gameActivities.tower);
  const ytSeason = towerSeasonNow(new Date(), gameActivities.yellowTurban);
  const ytCampaignNow = s.ytCampaign ?? null;
  const ytCampaignActive = !!ytCampaignNow?.active;
  const ytCampaignCanContinue = !!ytCampaignNow && !ytCampaignNow.active && !!ytCampaignNow.snapshot;
  const ytBtnTitle = ytCampaignActive
    ? `黄巾起义 · 乱世浮沉 · 战役中：${ytProgressLabel(ytCampaignNow!)}`
    : ytCampaignCanContinue
      ? `黄巾起义 · 乱世浮沉 · 可继续：${ytProgressLabel(ytCampaignNow!)}`
      : ytSeason.status === "active"
        ? "黄巾起义 · 乱世浮沉 · 四身份随机入世"
        : `黄巾起义${ytSeason.closedText}`;
  const ytWindowText = `${gameActivities.yellowTurban.startAt} 至 ${gameActivities.yellowTurban.endAt}`;
  const hanjuSeason = towerSeasonNow(new Date(), gameActivities.hanju);
  const towerFloor = towerFloorInSeason(s, towerSeason.id);
  const towerBestFloor = towerBestInSeason(s, towerSeason.id);
  const battle = s.battle;
  const adviser = adviserMemberOf(s.party, s.adviser);
  /** 原版 TeamManager.AdviserMaxMp：实际可用的谋略点上限。 */
  const spMax = adviserMaxMpOf(s.party, s.adviser, s.maxMp);
  const pendingUnit = battle ? battle.units.find((u) => u.key === battle.pending) : null;
  const enemies = battle ? battle.units.filter((u) => u.side === "enemy" && u.hp > 0) : [];
  // 战场上能放的计策取自军师，和当前轮到谁无关。
  const battleSkills = adviser ? memberSkillsAtLevel(adviser, s.level) : [];
  const battleItems = (() => {
    const totals = new Map<string, number>();
    for (const m of s.party) {
      for (const it of normalizeBag(m.bag)) {
        if (itemEffectKind(data.items.get(it.name))) totals.set(it.name, (totals.get(it.name) ?? 0) + it.count);
      }
    }
    return [...totals.entries()].map(([name, count]) => ({ name, count }));
  })();
  const battleLeaderKey = battle?.units.find((u) => u.side === "player")?.key;
  // 原版 BattleCharacterMono：fillAmount = min(1, Hp / TeamData.HpBarMaxHp)。
  // 原版血条图 `hpbar` 是 26 格（9px 格 + 3px 白缝，315×24），按格数取整后
  // 长短差一眼能看出来；基准兵力取全场（敌我）最高，避免敌将 9800 与
  // 我方 1000 都顶到满格、看不出差距。
  const HP_BAR_CELLS = 26;
  const battleBarMaxHp = Math.max(1, ...(battle ? battle.units.map((u) => u.maxHp) : [1]));
  const hpCellsOf = (hp: number) =>
    hp <= 0 ? 0 : Math.max(1, Math.round(clamp(hp / battleBarMaxHp, 0, 1) * HP_BAR_CELLS));
  const battleCommands = pendingUnit?.key === battleLeaderKey
    ? ["攻击", "总攻", "谋略", "部将", "宝物", "撤退"]
    : ["攻击", "防御", "谋略", "部将", "宝物", ""];
  // 商城当日货架：按当日种子生成 5 个分区（每区 ≤ 6 件），跨天自动重置免费刷新次数并换新货。
  const mallDay = mallDayStateOf(s, localDateKey(new Date()));
  const mallShelf = s.panel?.kind === "mall" ? mallShelfFor(mallShelfInputOf(data, s.shopTier, mallDay.seed)) : null;
  const equipmentInv = (() => {
    const eqTarget = s.party[clamp(s.panel?.member ?? 0, 0, Math.max(0, s.party.length - 1))];
    const totals = new Map<string, number>();
    for (const m of s.party) {
      for (const it of normalizeBag(m.bag)) {
        const eq = data.equipment.get(it.name);
        if (eq && eqTarget && canEquipWith(data, eqTarget, eq)) {
          totals.set(it.name, (totals.get(it.name) ?? 0) + it.count);
        }
      }
    }
    return [...totals.entries()].map(([name, count]) => ({ name, count }));
  })();
  /** 探索底部快捷栏：商城 / 部将 / 背包 / 阵形 / 谋略 / 存档（召唤已移到上方游戏活动区）。 */
  const fieldNavItems: { kind: PanelKind; label: string; Icon: LucideIcon }[] = [
    { kind: "mall", label: "商城", Icon: ShoppingBag },
    { kind: "generals", label: "部将", Icon: Users },
    { kind: "inventory", label: "背包", Icon: Backpack },
    { kind: "formations", label: "阵形", Icon: Swords },
    { kind: "skills", label: "谋略", Icon: BookOpen },
    { kind: "save", label: "存档", Icon: Save },
  ];
  /** 军帐内部底部快捷栏：商城 / 部将 / 背包 / 阵形 / 谋略（召唤已移到上方游戏活动区）。 */
  const hubNavItems: { kind: PanelKind; label: string; Icon: LucideIcon }[] = [
    { kind: "mall", label: "商城", Icon: ShoppingBag },
    { kind: "generals", label: "部将", Icon: Users },
    { kind: "inventory", label: "背包", Icon: Backpack },
    { kind: "formations", label: "阵形", Icon: Swords },
    { kind: "skills", label: "谋略", Icon: BookOpen },
  ];

  return (
    <div className={styles.root} data-scene={s.scene?.level ?? ""} data-pos={`${s.x},${s.y}`}>
      <div className={styles.activityHead}>
        <div className={styles.activityTitleRow}>
          <span className={styles.activityBadge}>限时活动</span>
          <h1 className={styles.activityTitle}>诸葛孔明传 · 吞食天地２怀旧版</h1>
          <SoundToggle game="kongming" battle={s.screen === "battle"} className="ml-auto" />
          <button type="button" className={styles.fullscreenButton} onClick={() => void toggleFullscreen()}>
            {fullscreenView ? "退出全屏" : "全屏游玩"}
          </button>
        </div>
        <p className={styles.activityDesc}>
          按 Windows 桌面版逐场景复刻。方向键 / WASD 移动，J 确认、K 取消，触屏可直接使用画面内虚拟按键。
        </p>
        <p className={styles.activityNote}>
          大厅：初出茅庐 新游戏 · 匡扶汉室 读档 · 厉兵秣马 设置 · 解甲归田 退出；探索时使用底部功能栏与顶栏按钮
        </p>
      </div>
      <div ref={frameWrapRef} className={`${styles.frameWrap} ${fullscreenView ? styles.frameWrapFull : ""} ${s.panel?.kind === "yellowturban" ? styles.frameWrapYtModal : ""} ${s.hanjuScene ? styles.frameWrapHjModal : ""} ${s.panel?.kind === "mall" ? styles.frameWrapMallModal : ""}`}>
      <div className={`${styles.frame} ${s.shake ? styles.shake : ""}`}>
        {s.screen === "loading" && (
          <div className={styles.loading}>
            <div className={styles.loadingMark}>孔</div>
            <p>正在展开舆图……</p>
          </div>
        )}

        {s.screen === "title" && (
          <div className={styles.titleScreen}>
            <div className={styles.titleStars} />
            <img className={styles.titleLogo} src="/game-assets/kongming/ui/TitleLogo.png" alt="三国演义" />
            <div className={styles.titleSwordWrap}>
              <img className={styles.titleSword} src="/game-assets/kongming/ui/TitleSword.png" alt="" aria-hidden />
              <h1 className={styles.titleName}>諸葛孔明伝</h1>
              <span className={styles.titleVersion}>怀旧版 v1.0.5</span>
            </div>
            <ul className={styles.titleMenu}>
              {titleLabels.map((label, i) => (
                <li
                  key={label}
                  className={s.titleCursor === i ? styles.menuOn : undefined}
                  onMouseEnter={() => mutate((prev) => ({ ...prev, titleCursor: i }))}
                  onClick={() => activateTitle(i)}
                  role="button"
                  tabIndex={0}
                  title={titleHints[i]}
                  aria-label={`${label}（${titleHints[i]}）`}
                >
                  <span className={styles.menuArrow}>{s.titleCursor === i ? "▼" : ""}</span>
                  <span className={styles.menuLabel}>{label}</span>
                </li>
              ))}
            </ul>
            <div className={styles.titleFoot}>© 本宮ひろ志 / M&amp;M / 集英社 / CAPCOM 1991</div>
          </div>
        )}

        {s.screen === "prologue" && (
          <div className={styles.storyScreen}>
            <div className={styles.storyViewport} ref={storyViewRef}>
              {(() => {
                const page = PROLOGUE_PAGES[clamp(s.prologuePage, 0, PROLOGUE_PAGES.length - 1)];
                return (
                  <div className={styles.storyPage}>
                    {page.text && <p className={styles.storyText}>{page.text}</p>}
                    {page.top && <p className={styles.storyText}>{page.top}</p>}
                    {page.image && <img className={styles.storyImage} src={page.image} alt="" draggable={false} />}
                    {page.bottom && <p className={styles.storyText}>{page.bottom}</p>}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {(s.screen === "field" || s.screen === "battle" || s.screen === "gameover") && scene && map && (
          <div className={styles.field} ref={fieldViewRef} data-scale={viewScale}>
            <svg
              className={styles.world}
              viewBox={`0 0 ${viewW} ${viewH}`}
              preserveAspectRatio="xMidYMid meet"
              onPointerDown={tapMap}
              style={{
                width: `${viewW * viewScale}px`,
                height: `${viewH * viewScale}px`,
                left: `${viewOffset.x}px`,
                top: `${viewOffset.y}px`,
              }}
              shapeRendering="crispEdges"
            >
              <rect width={viewW} height={viewH} fill={scene.isWorld || scene.isCave || isIndoorScene(scene.name) ? "#10130f" : "url(#town-grass)"} />
              <defs>
                <pattern id="town-grass" width={32} height={32} patternUnits="userSpaceOnUse">
                  <image href="/game-assets/kongming/ui/town-grass.png" width={32} height={32} className={styles.pixel} preserveAspectRatio="none" />
                </pattern>
                <clipPath id="clip-player">
                  <rect x={playerSX - WALK_CELL / 2} y={playerSY - WALK_FOOT} width={WALK_CELL} height={WALK_CELL} />
                </clipPath>
                {followerEntries.map(({ pos }, i) => (
                  <clipPath id={`clip-follower-${i}`} key={`clip-${i}`}>
                    <rect x={sx(pos.x) - WALK_CELL / 2} y={sy(pos.y) - WALK_FOOT} width={WALK_CELL} height={WALK_CELL} />
                  </clipPath>
                ))}
              </defs>
              <image
                href={map.src}
                x={-camX}
                y={-camY}
                width={mapW}
                height={mapH}
                className={styles.pixel}
                preserveAspectRatio="none"
              />
              <WaterOverlay
                src={map.src}
                x={-camX}
                y={-camY}
                width={mapW}
                height={mapH}
                bridges={scene.level === 3
                  ? WORLD_BRIDGES.filter((b) => b.unlocked(s.flags, s.chapter)).map((b) => ({
                      href: `${map.src.slice(0, -4)}-bridge-${b.id}.png`,
                      x: -camX + (b.x0 - map.x) * cell,
                      y: -camY + (map.y + map.h - b.y0 - b.h) * cell,
                      width: b.w * cell,
                      height: b.h * cell,
                    }))
                  : undefined}
              />
              {fieldEvents.map((e, i) => {
                const walk = npcWalk[npcWalkKey(e)];
                const shop = shopNpcFor(scene?.level);
                const isShopNpc = Boolean(shop && String(e.id) === shop.event);
                const p = isShopNpc && shop ? shop.pos : sceneEventPos(e, scene?.level, s.eventPos, walk);
                const ex = sx(p[0]);
                const ey = sy(p[1]);
                if (ex < -80 || ex > viewW + 80 || ey < -100 || ey > viewH + 80) return null;
                if (isShopNpc && shop) {
                  return (
                    <g key={`${e.id}-${i}`}>
                      <image
                        href={shop.image}
                        x={ex - 16}
                        y={ey - 32}
                        width={32}
                        height={32}
                        preserveAspectRatio="xMidYMid meet"
                        className={styles.pixel}
                      />
                    </g>
                  );
                }
                const childVisuals = (eventChildrenFor(scene?.level, e.id)?.children ?? [])
                  .map((child, index) => ({ child, index, visual: eventChildVisual(child, data) }))
                  .filter((x) => x.visual);
                if (childVisuals.length > 0) {
                  const childRoot = eventChildrenFor(scene?.level, e.id)?.root ?? [0, 0];
                  const rootNow = s.eventPos[e.id];
                  const rootDx = rootNow ? rootNow[0] - childRoot[0] : 0;
                  const rootDy = rootNow ? rootNow[1] - childRoot[1] : 0;
                  const eventName = e.names[0]?.name?.trim() || npcNameFor(scene?.level, e.id, e.pos) || "";
                  return (
                    <g key={`${e.id}-${i}-children`}>
                      {childVisuals.map(({ child, index: childIndex, visual }) => {
                        const actor = s.eventActors?.[`${e.id}#${childIndex}`];
                        const active = actor?.active ?? child.active;
                        if (!active) return null;
                        const px = actor?.x ?? child.pos[0] + rootDx;
                        const py = actor?.y ?? child.pos[1] + rootDy;
                        const cx = sx(px);
                        const cy = sy(py);
                        if (cx < -80 || cx > viewW + 80 || cy < -100 || cy > viewH + 80) return null;
                        const cleanName = cleanEventChildName(child.name);
                        const role = e.names[Math.min(childIndex, Math.max(0, e.names.length - 1))];
                        const pal: ModelPalette | null =
                          data.palettes.get(cleanName)
                          ?? data.palettes.get(role?.name?.trim() ?? "")
                          ?? data.palettes.get(role?.profile ?? "")
                          ?? data.palettes.get(eventName)
                          ?? null;
                        const dir = actor?.dir ?? ([0, -1] as [number, number]);
                        // 子武将 MoveTo 时由 eventActors[].moving 驱动两帧行走，停下后按 /4 节拍播两帧待机。
                        const animFrame = frameForDir(dir, actor?.moving ? npcClock % 2 : Math.floor(npcClock / 4) % 2);
                        const strip = visual!.strip;
                        const sprite = visual!.sprite;
                        if (!strip && !sprite) return null;
                        return (
                          <g key={`${e.id}-${childIndex}`}>
                            <svg x={cx - WALK_CELL / 2} y={cy - WALK_FOOT} width={WALK_CELL} height={WALK_CELL} viewBox={`0 0 ${WALK_CELL} ${WALK_CELL}`} preserveAspectRatio="xMidYMid meet" overflow="hidden">
                              {strip ? (
                                <TintedSvgSprite src={strip} palette={pal} x={-animFrame * WALK_CELL} y={0} width={WALK_CELL * 8} height={WALK_CELL} className={styles.pixel} />
                              ) : (
                                <TintedSvgSprite src={sprite!} palette={pal} x={0} y={0} width={WALK_CELL} height={WALK_CELL} className={styles.pixel} />
                              )}
                            </svg>
                          </g>
                        );
                      })}
                    </g>
                  );
                }
                const profile = e.names[0]?.profile ?? null;
                // 第二章大量 NPC 在原版 QuestEvent 里是空名，名字写在 NPC
                // GameObject 上（`NPC(1,-6) 妇女1`），这里补回显示名。
                const name = e.names[0]?.name?.trim() || npcNameFor(scene?.level, e.id, e.pos) || "";
                const ch = data.characters.get(name) ?? data.characters.get(profile ?? "");
                const motion = npcMotionFor(scene?.level, e.id, e.pos);
                const sprite = spriteForModel(e.model ?? ch?.modelTexture);
                const strip = npcWalkStripFor(motion) ?? walkStripForModel(ch?.modelTexture ?? e.model);
                // 船和人物共用 8 帧朝向表（0/1 下、2/3 上、4/5 左、6/7 右），但船是
                // 2×2 格的 64px 帧，不能塞进 1 格的人物裁剪框，单独走下面的分支。
                const isBoatNpc = Boolean((strip ?? sprite) && /船/.test(strip ?? sprite ?? ""));
                const palette: ModelPalette | null =
                  npcPaletteFor(scene?.level, e.id, e.pos)
                  ?? data.palettes.get(name) ?? data.palettes.get(profile ?? "") ?? data.palettes.get(ch?.name ?? "") ?? null;
                if (!strip && !sprite) return null;
                // 坐船演出：正在航行的那条船换航向帧并持续划水（横向 4/5、6/7，纵向 0–3）。
                const boating = Boolean(s.boat?.active && s.boat && Math.hypot(p[0] - s.boat.x, p[1] - s.boat.y) < 0.8);
                // 根 NPC 剧情走位（如袁术、张飞）由 moveCurrentEvent 写入朝向与 moving 标记。
                const rootActor = s.eventActors?.[`${e.id}#__root`];
                const dir: [number, number] = boating && s.boat
                  ? (s.boat.dirX ? [Math.sign(s.boat.dirX), 0] : [0, Math.sign(s.boat.dirY ?? 0) || 1])
                  : rootActor?.dir ?? walk?.dir ?? (motion ? DIR_VECTORS[motion.face ?? motion.dirs[0]] ?? [0, -1] : [0, -1] as [number, number]);
                const moving = Boolean(walk?.move) || boating || rootActor?.moving === true;
                // 原版只有带 `MoveSprites` 且进了漫步循环的 NPC 才会 `RefreshAnim`
                // 播两帧待机；纯静态摆设一直是 SpriteRenderer 上那一帧，不能让他们
                // 原地踏步。
                const animFrame = frameForDir(dir, moving ? npcClock % 2 : walk ? Math.floor(npcClock / 4) % 2 : 0);
                if (isBoatNpc && strip) {
                  // 渡口的船就是原版场景里那个 64×64 的船 NPC（`strip: "船"`），
                  // 停靠、起航、靠岸都画同一个对象，不再额外叠一只「码头船」。
                  return (
                    <g key={`${e.id}-${i}`}>
                      <svg x={ex - WALK_CELL} y={ey - WALK_CELL * 0.45} width={WALK_CELL * 2} height={WALK_CELL * 2} viewBox={`0 0 ${WALK_CELL * 2} ${WALK_CELL * 2}`} preserveAspectRatio="xMidYMid meet" overflow="hidden">
                        <TintedSvgSprite src={strip} palette={palette} x={-animFrame * WALK_CELL * 2} y={0} width={WALK_CELL * 16} height={WALK_CELL * 2} className={styles.pixel} />
                      </svg>
                    </g>
                  );
                }
                // 黄巾战役等自定义事件会在同一条事件里列多名在场人物（如黄巾斥候 + 赵大牛、程远志 + 邓茂），
                // 主渲染只画 names[0]；其余人物作为同组配角并排绘制并按自己的角色/调色板上色。
                const extraActors = e.names.slice(1).map((n, idx) => {
                  const extraName = n.name?.trim() || "";
                  const extraProfile = n.profile ?? null;
                  const extraCh = data.characters.get(extraName) ?? data.characters.get(extraProfile ?? "");
                  const extraModel = extraCh?.modelTexture;
                  const extraStrip = walkStripForModel(extraModel);
                  const extraSprite = spriteForModel(extraModel);
                  if (!extraStrip && !extraSprite) return null;
                  const extraPalette: ModelPalette | null =
                    npcPaletteFor(scene?.level, e.id, e.pos)
                    ?? data.palettes.get(extraName)
                    ?? data.palettes.get(extraProfile ?? "")
                    ?? data.palettes.get(extraCh?.name ?? "")
                    ?? null;
                  const side = idx % 2 === 0 ? 1 : -1;
                  return {
                    key: `${e.id}-extra-${idx}`,
                    x: sx(p[0] + side * 0.85),
                    y: sy(p[1]),
                    strip: extraStrip,
                    sprite: extraSprite,
                    palette: extraPalette,
                  };
                }).filter((x): x is NonNullable<typeof x> => Boolean(x));
                return (
                  <g key={`${e.id}-${i}`}>
                    <svg x={ex - WALK_CELL / 2} y={ey - WALK_FOOT} width={WALK_CELL} height={WALK_CELL} viewBox={`0 0 ${WALK_CELL} ${WALK_CELL}`} preserveAspectRatio="xMidYMid meet" overflow="hidden">
                      {strip ? (
                        <TintedSvgSprite src={strip} palette={palette} x={-animFrame * WALK_CELL} y={0} width={WALK_CELL * 8} height={WALK_CELL} className={styles.pixel} />
                      ) : (
                        <TintedSvgSprite src={sprite!} palette={palette} x={0} y={0} width={WALK_CELL} height={WALK_CELL} className={styles.pixel} />
                      )}
                    </svg>
                    {extraActors.map((extra) => (
                      <svg key={extra.key} x={extra.x - WALK_CELL / 2} y={extra.y - WALK_FOOT} width={WALK_CELL} height={WALK_CELL} viewBox={`0 0 ${WALK_CELL} ${WALK_CELL}`} preserveAspectRatio="xMidYMid meet" overflow="hidden">
                        {extra.strip ? (
                          <TintedSvgSprite src={extra.strip} palette={extra.palette} x={-animFrame * WALK_CELL} y={0} width={WALK_CELL * 8} height={WALK_CELL} className={styles.pixel} />
                        ) : (
                          <TintedSvgSprite src={extra.sprite!} palette={extra.palette} x={0} y={0} width={WALK_CELL} height={WALK_CELL} className={styles.pixel} />
                        )}
                      </svg>
                    ))}
                    {name && null}
                  </g>
                );
              })}
              {openedFieldChests.map((c) => (
                <image
                  key={c.id}
                  href="/game-assets/kongming/ui/chest-opened.png"
                  x={sx(c.pos[0]) - 16}
                  y={sy(c.pos[1]) - 16}
                  width={32}
                  height={32}
                  className={styles.pixel}
                  preserveAspectRatio="none"
                />
              ))}
              {followerEntries.map(({ member: m, pos, frame }, i) => {
                if (s.boat?.active) return null;
                if (m.dead) return null;
                // 换场景时队伍尾段还在门后或墙体里，不把精灵画到建筑上。
                if (!scene || blockedAt(scene, pos.x, pos.y)) return null;
                const strip = walkStripForModel(m.model);
                const palette: ModelPalette | null =
                  data.palettes.get(m.name) ?? data.palettes.get(m.profile) ?? null;
                const fx = sx(pos.x);
                const fy = sy(pos.y);
                return (
                  <g key={m.key}>
                    {strip ? (
                      <TintedSvgSprite
                        src={strip}
                        palette={palette}
                        x={fx - WALK_CELL / 2 - frame * WALK_CELL}
                        y={fy - WALK_FOOT}
                        width={WALK_CELL * 8}
                        height={WALK_CELL}
                        clipPath={`url(#clip-follower-${i})`}
                        className={styles.pixel}
                      />
                    ) : (
                      <circle cx={fx} cy={fy - 12} r={11} fill="#3b4c45" stroke="#d8c38f" strokeWidth={2} />
                    )}
                  </g>
                );
              })}
              {!s.boat?.active && (playerSprite ? (
                <TintedSvgSprite
                  src={playerSprite}
                  palette={playerPalette}
                  x={playerSX - WALK_CELL / 2 - playerFrame * WALK_CELL}
                  y={playerSY - WALK_FOOT}
                  width={WALK_CELL * 8}
                  height={WALK_CELL}
                  clipPath="url(#clip-player)"
                  className={styles.pixel}
                />
              ) : (
                <circle cx={playerSX} cy={playerSY - 12} r={11} fill="#294b63" stroke="#d8c38f" strokeWidth={2} />
              ))}
              {/* 原版 `TeamMove.IsBoating`：队伍整体隐藏，船精灵（64×64，PPU 32=2 格）走航点。
                  只有场景本身带船（柴桑水路 `hasBoat`）时才有这条船，坐船演出移动的是
                  场上的船 NPC，不走这里。 */}
              {s.boat?.visible && scene?.hasBoat && (() => {
                const b = s.boat;
                // 原版 NPC.MoveSprites 切片：帧序 = 动画帧 j + 2*方向 i，
                // 方向枚举 Down/Up/Left/Right → 0,1 朝下｜2,3 朝上｜4,5 朝左｜6,7 朝右。
                // 每个方向只有两帧划水交替，不能把 4–7 当成同一方向的连续动画（船头会来回甩）。
                const phase = Math.floor((b.active ? performance.now() : Date.now()) / (b.active ? 200 : 600)) % 2;
                const dirIndex = (b.dirX ?? 0) < 0 ? 2 : (b.dirX ?? 0) > 0 ? 3 : (b.dirY ?? 0) > 0 ? 1 : 0;
                const frame = dirIndex * 2 + phase;
                const ax = sx(b.x);
                const ay = sy(b.y) - WALK_CELL * 0.45;
                return (
                  <g transform={`translate(${ax},${ay})`}>
                    <image
                      href={`/game-assets/kongming/npc_walk/船_${frame}.png`}
                      x={-WALK_CELL}
                      y={-WALK_CELL}
                      width={WALK_CELL * 2}
                      height={WALK_CELL * 2}
                      preserveAspectRatio="xMidYMid meet"
                      className={styles.pixel}
                    />
                  </g>
                );
              })()}
              {!playerSprite && !s.boat?.active && (
                <text x={playerSX} y={playerSY - 8} textAnchor="middle" fill="#fff" fontSize={10}>{leader?.name?.[0] ?? "刘"}</text>
              )}
              {map.fg && (
                <image
                  href={map.fg}
                  x={-camX}
                  y={-camY}
                  width={mapW}
                  height={mapH}
                  className={styles.pixel}
                  preserveAspectRatio="none"
                />
              )}
              {gridOn && map && (
                <g pointerEvents="none">
                  {Array.from({ length: map.w * map.h }, (_, i) => {
                    const gx = map.x + (i % map.w);
                    const gy = map.y + map.h - 1 - Math.floor(i / map.w);
                    const x = sx(gx) - cell / 2;
                    const y = sy(gy) - cell / 2;
                    if (x < -cell || y < -cell || x > viewW || y > viewH) return null;
                    return (
                      <g key={`grid-${gx}-${gy}`}>
                        <rect
                          x={x}
                          y={y}
                          width={cell}
                          height={cell}
                          fill="none"
                          stroke="#ffffff"
                          strokeOpacity={0.4}
                          strokeWidth={0.5}
                        />
                        <text
                          x={x + 1.5}
                          y={y + 8}
                          fontSize={7}
                          fill="#101010"
                          stroke="#ffffff"
                          strokeWidth={1.8}
                          paintOrder="stroke"
                          strokeLinejoin="round"
                          style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}
                        >
                          {`${gx},${gy}`}
                        </text>
                      </g>
                    );
                  })}
                  <rect
                    x={sx(Math.round(s.x)) - cell / 2}
                    y={sy(Math.round(s.y)) - cell / 2}
                    width={cell}
                    height={cell}
                    fill="none"
                    stroke="#ff4b4b"
                    strokeWidth={1.5}
                  />
                </g>
              )}
            </svg>

            {s.screen === "field" && !s.panel && !s.shop && !s.coupon && !s.room && !s.battle && !s.dialogue && (
              <div className={styles.fieldHud}>
                <div className={styles.fieldHudTop}>
                  <div className={styles.fieldHudPlace}>
                    <small>{s.ytCampaign?.active ? ytProgressLabel(s.ytCampaign) : chapterName(s.chapter)}</small>
                    <strong>{scene.name}</strong>
                  </div>
                  <div className={styles.fieldHudRight}>
                    <div className={styles.fieldHudRes}>
                      <span><Coins size="1em" /><b>{s.money}</b></span>
                      {activity && <span><Ticket size="1em" /><b>{couponTickets}</b></span>}
                      <span><Gem size="1em" /><b>{Object.values(s.souls).reduce((sum, n) => sum + (Number(n) || 0), 0)}</b></span>
                      <button type="button" title="设置" aria-label="设置" onClick={() => openPanel("settings")}><Settings size="1.1em" /></button>
                    </div>
                    <div className={styles.fieldHudActivities} aria-label="游戏活动">
                      <small>游戏活动</small>
                      <div>
                        <button type="button" className={styles.fieldCheckinBtn} title={checkedInToday ? "今日已签到" : "每日签到"} onClick={() => openPanel("checkin")}>
                          <CalendarCheck size="1.8em" /><span>签到</span>{!checkedInToday && <i />}
                        </button>
                        <button type="button" className={styles.fieldTowerBtn} title={`千层塔限时试炼 · ${towerSeason.status === "active" ? `第 ${towerFloor} 层` : towerSeason.closedText}`} onClick={() => openPanel("tower")}>
                          <Flame size="1.8em" /><span>{towerSeason.status === "active" ? `千层塔 ${towerFloor}` : "千层塔"}</span>
                        </button>
                        <button type="button" className={styles.fieldYtBtn} title={ytBtnTitle} onClick={() => openPanel("yellowturban")}>
                          <Swords size="1.8em" /><span>{ytCampaignActive ? "黄巾·征战中" : ytCampaignCanContinue ? "黄巾·可继续" : "黄巾起义"}</span>
                        </button>
                        <button
                          type="button"
                          className={styles.fieldHjBtn}
                          title={`半熟英雄限时活动 · ${hanjuSeason.status !== "active" ? hanjuSeason.closedText : `${
                            s.hanju && s.hanju.season === hanjuSeason.id
                              ? s.hanju.status === "won"
                                ? "本期已九城一统"
                                : s.hanju.status === "lost"
                                  ? "本期已败北，可重新开局"
                                  : `第 ${s.hanju.month} 月 · 半熟军 ${hanjuCityCounts(s.hanju).player}/9 城`
                              : "待点将开局"
                          }`}`}
                          onClick={openHanjuPanel}
                        >
                          <Castle size="1.8em" /><span>半熟英雄</span>
                        </button>
                        <button
                          type="button"
                          className={styles.fieldSummonBtn}
                          title="武将召唤（常驻卡池）"
                          onClick={() => openPanel("summon")}
                        >
                          <Sparkles size="1.8em" /><span>召唤</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                <nav className={styles.fieldHudNav} data-touch={touchMode ? "1" : "0"}>
                  {fieldNavItems.map(({ kind, label, Icon }) => (
                    <button key={kind} type="button" onClick={() => openPanel(kind)}>
                      <Icon size="1.05em" /><span>{label}</span>
                    </button>
                  ))}
                </nav>
              </div>
            )}
          </div>
        )}

        {s.screen === "battle" && battle && (
          <div
            className={styles.battleScreen}
            onContextMenu={(e) => {
              if (battle.menu !== "target") return;
              e.preventDefault();
              toggleTargetAll();
            }}
          >
            <div className={styles.battleTerrain} />

            {battle.units.filter((u) => u.side === "player").slice(0, 5).map((u, i) => {
              const sprite = spriteForModel(u.model);
              const deadSprite = u.hp <= 0 ? deathSpriteForModel(u.model) : null;
              const readyFrames =
                !battle.outcome && u.hp > 0
                  ? [0, 1].map((f) => battleReadyFrameForModel(u.model, f)).filter((src): src is string => Boolean(src))
                  : [];
              const attackFrame =
                battle.fx?.actor === u.key && battle.fx.frame !== null
                  ? attackFrameForModel(u.model, battle.fx.frame)
                  : null;
              const hurt = battle.fx?.target === u.key && battle.fx?.hurt;
              const palette: ModelPalette | null =
                data.palettes.get(u.name) ?? data.palettes.get(u.profile ?? "") ?? null;
              const playerFormation = data.formations.get(s.formation) ?? data.formations.get(`${s.formation}阵`);
              const posShift = u.step
                ? battleFrontShift(playerFormation, i)
                : battleSlotShift(playerFormation, i);
              return (
              <div
                key={u.key}
                className={`${styles.battleRow} ${styles.battleRowPlayer} ${u.hp <= 0 && !deadSprite ? styles.unitDown : ""} ${battle.pending === u.key ? styles.battleRowActive : ""} ${hurt ? styles.battleRowHurt : ""}`}
                style={{ top: `${BATTLE_ROW_TOP[i]}%`, "--km-pos": `${posShift}%` } as CSSProperties}
                onClick={() => pickBattleUnit(u.key)}
              >
                <div className={styles.battleStats}>
                  <strong>{u.name}</strong>
                  <span>{u.hp}</span>
                </div>
                <div className={styles.battleHpBar}>
                  <i style={{ clipPath: `inset(0 ${100 - (hpCellsOf(u.hp) / HP_BAR_CELLS) * 100}% 0 0)` }} />
                </div>
                {battle.fx?.spell && battle.fx.spell.targets.includes(u.key) && (
                  <span aria-hidden className={styles.battleSpellFx}>
                    <img
                      src={`/game-assets/kongming/effects/${battle.fx.spell.effect}/${String(battle.fx.spell.frame).padStart(2, "0")}.png`}
                      alt=""
                      style={{ height: spellFxFrameHeight(battle.fx.spell.effect, battle.fx.spell.frame) }}
                    />
                  </span>
                )}
                <div className={styles.battleSprite}>
                  {deadSprite ? (
                    <TintedSprite className={styles.battleFrameTall} src={deadSprite} palette={palette} alt="" />
                  ) : attackFrame ? (
                    <TintedSprite className={styles.battleFrameTall} src={attackFrame} palette={palette} alt="" />
                  ) : readyFrames.length > 0 ? (
                    <BattleReadyPair frames={readyFrames} palette={palette} frame={battleAnimFrame} />
                  ) : sprite ? (
                    <TintedSprite src={sprite} palette={palette} />
                  ) : (
                    <FaceImage src={faceForProfile(u.profile)} name={u.name} />
                  )}
                </div>
              </div>
              );
            })}

            {battle.units.filter((u) => u.side === "enemy").slice(0, 5).map((u, i) => {
              const idx = enemies.findIndex((e) => e.key === u.key);
              const lit = (battle.menu === "attack" || battle.menu === "target") && idx === battle.cursor;
              const sprite = spriteForModel(u.model);
              const deadSprite = u.hp <= 0 ? deathSpriteForModel(u.model) : null;
              const readyFrames =
                !battle.outcome && u.hp > 0
                  ? [0, 1].map((f) => battleReadyFrameForModel(u.model, f)).filter((src): src is string => Boolean(src))
                  : [];
              const attackFrame =
                battle.fx?.actor === u.key && battle.fx.frame !== null
                  ? attackFrameForModel(u.model, battle.fx.frame)
                  : null;
              const hurt = battle.fx?.target === u.key && battle.fx?.hurt;
              const palette: ModelPalette | null =
                data.palettes.get(u.name) ?? data.palettes.get(u.profile ?? "") ?? null;
              // 敌方阵形同样走原版 OriginPos：镜像到右侧后，Front 反向朝中间（更靠近我军）。
              const enemyFormationName = battle.enemyFormation ?? data.content.start.defaultFormation;
              const enemyFormationDef = data.formations.get(enemyFormationName) ?? data.formations.get(`${enemyFormationName}阵`);
              const enemyShift = u.step
                ? battleFrontShift(enemyFormationDef, i)
                : battleSlotShift(enemyFormationDef, i);
              return (
                <div
                  key={u.key}
                  className={`${styles.battleRow} ${styles.battleRowEnemy} ${u.hp <= 0 && !deadSprite ? styles.unitDown : ""} ${lit ? styles.battleRowActive : ""} ${hurt ? styles.battleRowHurt : ""}`}
                  style={{ top: `${BATTLE_ROW_TOP[i]}%`, "--km-pos": `${enemyShift}%` } as CSSProperties}
                  onClick={() => pickBattleUnit(u.key)}
                >
                  {lit && <span className={styles.battleTargetMark} aria-hidden />}
                  <div className={`${styles.battleSprite} ${!battle.outcome ? styles.battleFlip : ""}`}>
                    {deadSprite ? (
                      <TintedSprite className={styles.battleFrameTall} src={deadSprite} palette={palette} alt="" />
                    ) : attackFrame ? (
                      <TintedSprite className={styles.battleFrameTall} src={attackFrame} palette={palette} alt="" />
                    ) : readyFrames.length > 0 ? (
                      <BattleReadyPair frames={readyFrames} palette={palette} frame={battleAnimFrame} />
                    ) : sprite ? (
                      <TintedSprite src={sprite} palette={palette} />
                    ) : (
                      <FaceImage src={faceForProfile(u.profile)} name={u.name} />
                    )}
                  </div>
                  <div className={`${styles.battleHpBar} ${styles.battleHpBarEnemy}`}>
                    <i style={{ clipPath: `inset(0 0 0 ${100 - (hpCellsOf(u.hp) / HP_BAR_CELLS) * 100}%)` }} />
                  </div>
                  {battle.fx?.spell && battle.fx.spell.targets.includes(u.key) && (
                    <span aria-hidden className={styles.battleSpellFx}>
                      <img
                        src={`/game-assets/kongming/effects/${battle.fx.spell.effect}/${String(battle.fx.spell.frame).padStart(2, "0")}.png`}
                        alt=""
                        style={{ height: spellFxFrameHeight(battle.fx.spell.effect, battle.fx.spell.frame) }}
                      />
                    </span>
                  )}
                  <div className={`${styles.battleStats} ${styles.battleStatsEnemy}`}>
                    <strong>{u.name}</strong>
                    <span>{starText(u.star)} · {u.hp}</span>
                  </div>
                </div>
              );
            })}

            {battle.menu === "enemy" && enemies[battle.cursor] && (() => {
              const e = enemies[battle.cursor];
              const rows: [string, number][] = [
                ["武", e.str], ["智", e.ler], ["速", e.spd], ["攻", e.atk], ["防", e.def], ["谋", e.mp],
                ["暴", e.critRate], ["闪", e.dodge ?? 0],
              ];
              return (
                <div className={styles.battleEnemyPage}>
                  <div className={styles.enemyPortrait}>
                    <FaceImage src={faceForProfile(e.profile)} name={e.name} />
                  </div>
                  <strong className={styles.enemyName}>{e.name || "敌将"} <small>{starText(e.star)}</small></strong>
                  <div className={styles.enemyStats}>
                    {rows.map(([label, value]) => (
                      <div key={label}>
                        <b>{label}</b>
                        <span>{value}</span>
                        <i><em style={{ width: `${clamp(value / 255, 0, 1) * 100}%` }} /></i>
                      </div>
                    ))}
                  </div>
                  <div className={styles.enemyMeta}>
                    {e.level ? <span>等级 <b>Lv.{e.level}</b></span> : null}
                    <span>兵力 <b>{e.hp}</b></span>
                    <span>星级 <b>{starText(e.star)}</b></span>
                    <span>武器 <b>{weaponTypeNames(e.weaponBits)}</b></span>
                    <span>地形 <b>{terrainTypeNames(e.terrainBits)}</b></span>
                    <span>阵形 <b>{e.formations && e.formations.length > 0 ? e.formations.join(" / ") : "散开阵"}</b></span>
                  </div>
                  <section className={styles.enemySkillPanel}>
                    <h3>谋略</h3>
                    <div className={styles.enemyMemo} data-km-scroll="1">
                      {e.skills.length > 0
                        ? e.skills.map((sk) => <span key={sk}>{sk}</span>)
                        : <span>尚未习得计策</span>}
                    </div>
                  </section>
                  <div className={styles.enemyPageHint}>W/S 查看敌将　K 返回</div>
                  <div className={styles.enemyPager}><span>◀</span><span>▶</span></div>
                </div>
              );
            })()}

            {!battle.outcome && (() => {
              // 原版 ExecuteCommand.ShowProfile(Character.IsPlayer, Profile)：谁行动就显示谁的头像，
              // 我方走左侧 playerProfile、敌方走右侧 enemyProfile；攻击演出优先取正在出手的那一位。
              const actorKey = battle.fx?.actor ?? battle.pending;
              const actor = actorKey ? battle.units.find((u) => u.key === actorKey) ?? null : null;
              const faceUnit =
                actor && actor.side === "player" && actor.hp > 0
                  ? actor
                  : battle.units.find((u) => u.side === "player" && u.hp > 0) ?? null;
              const face = faceUnit ? faceForProfile(faceUnit.profile) : null;
              return face ? (
                <div className={styles.battlePortrait}>
                  <img
                    src={face}
                    alt=""
                    onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
                  />
                </div>
              ) : null;
            })()}

            {/* 原版 BattleUI.enemyProfile：右侧敌将头像，与我方头像位左右镜像，
                敌方出手时换成出手的那名敌将，平时常驻敌军主将。 */}
            {!battle.outcome && (() => {
              const actorKey = battle.fx?.actor ?? battle.pending;
              const actor = actorKey ? battle.units.find((u) => u.key === actorKey) ?? null : null;
              const boss =
                actor && actor.side === "enemy" && actor.hp > 0
                  ? actor
                  : enemies.find((e) => e.hp > 0) ?? enemies[0];
              const face = boss ? faceForProfile(boss.profile) : null;
              return (
                <div className={styles.battleEnemyPortrait}>
                  <FaceImage src={face} name={boss?.name ?? "敌"} />
                  {boss && <strong>{boss.name} {starText(boss.star)}</strong>}
                </div>
              );
            })()}

            {/* 原版战斗对话框的战报：普攻 / 计策 / 暴击 / 防御逐条报出，2.8 秒淡出。 */}
            {!battle.outcome && !battle.intro && (() => {
              const lines = battle.log
                .filter((line) => !line.endsWith("待命") && !line.includes("出现了"))
                .slice(0, 2);
              if (lines.length === 0) return null;
              return (
                <div className={styles.battleActionLog} key={lines[0]}>
                  {lines.map((line, i) => <p key={`${i}-${line}`}>{line}</p>)}
                </div>
              );
            })()}

            {battle.outcome && (
              <div className={styles.battleResult} onClick={(e) => { e.stopPropagation(); continueBattleOutcome(); }}>
                <div className={styles.battleOutcomePanel}>
                  <h2 className={
                    battle.outcome.kind === "win" ? styles.resultWin
                      : battle.outcome.kind === "flee" ? styles.resultFlee
                        : styles.resultLose
                  }>
                    {battle.outcome.kind === "win" ? "战斗胜利" : battle.outcome.kind === "flee" ? "撤退成功" : "全军覆没"}
                  </h2>
                  {battle.outcome.kind === "win" && (
                    <>
                      <p className={styles.battleOutcomeText}>
                        获金 <b>{battle.outcome.money}</b>　经验 <b>{battle.outcome.exp}</b>　等级 <b>Lv {battle.outcome.level}</b>
                        {battle.outcome.learned.length > 0 ? `　习得 ${battle.outcome.learned.join("、")}` : ""}
                      </p>
                      {battle.outcome.drops && battle.outcome.drops.length > 0 && (
                        <p className={styles.battleOutcomeText}>
                          战利品 <b>{battle.outcome.drops.join("、")}</b>
                        </p>
                      )}
                    </>
                  )}
                  {battle.outcome.kind === "flee" && <p className={styles.battleOutcomeText}>暂且避其锋芒，来日再战。</p>}
                  {battle.outcome.kind === "lose" && <p className={styles.battleOutcomeText}>刘玄德兵败，退回宫殿休整。</p>}
                  <span className={styles.battleResultNext}>{battle.outcome.kind === "lose" ? "J / 点击 返回皇宫" : "J / 点击 继续行军"}</span>
                </div>
              </div>
            )}

            {!battle.outcome && (
              <div className={`${styles.battleDialogBox} ${battle.menu === "skill" ? styles.battleDialogTall : ""}`}>
                {battle.intro ? (
                  <p className={styles.battleIntroText}>{battle.log[0]}</p>
                ) : battle.dialog ? (
                  <div className={styles.battleStoryLine} onClick={(e) => { e.stopPropagation(); continueBattleDialog(); }}>
                    {battle.dialog.name !== "——" && <b>{battle.dialog.name}</b>}
                    <p>{battle.dialog.text}</p>
                    <small>J / 点击 继续</small>
                  </div>
                ) : battle.menu === "command" ? (
                  <div className={styles.battleCommandGrid}>
                    {battleCommands.map((label, i) => (
                      <div
                        key={label}
                        className={battle.cursor === i ? styles.commandOn : undefined}
                        onClick={() => {
                          mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, cursor: i } } : prev);
                          fireKey("KeyJ");
                        }}
                      >
                        <span className={battle.cursor === i ? styles.commandCursor : undefined} />{label}
                      </div>
                    ))}
                  </div>
                ) : battle.menu === "general" ? (
                  <div className={styles.battleGeneralList} data-km-scroll="1">
                    <p className={styles.battlePanelTitle}>武将</p>
                    {s.party.map((m, i) => {
                      const mu = battle.units.find((u) => u.side === "player" && u.name === m.name);
                      return (
                        <div key={m.key} data-km-cursor={battle.cursor === i ? "1" : undefined} className={battle.cursor === i ? styles.commandOn : undefined} onClick={() => { mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, cursor: i } } : prev); fireKey("KeyJ"); }}>
                          <span className={battle.cursor === i ? styles.commandCursor : undefined} />{m.name} {starText(m.star)}
                          <em>武 {mu?.str ?? "-"}　智 {mu?.ler ?? "-"}　兵 {mu?.hp ?? m.hp}　暴 {mu?.critRate ?? "-"}%　闪 {mu?.dodge ?? "-"}%</em>
                        </div>
                      );
                    })}
                    <small>W/S 选择　K 返回</small>
                  </div>
                ) : battle.menu === "attack" || battle.menu === "target" ? (() => {
                  // 计策目标或道具目标（battle.item）：道具只选我方武将，招魂丹限阵亡、回复药限存活。
                  const itemData = battle.menu === "target" && battle.item ? data.items.get(battle.item) : undefined;
                  const itemKind = itemEffectKind(itemData);
                  const sk = battle.menu === "target" && !itemData && battle.skill ? data.skills.get(battle.skill) : undefined;
                  const ourSide = !!itemData || !!(sk?.heal || sk?.resurrect);
                  const needDead = itemKind === "revive" || !!sk?.resurrect;
                  const list = battle.menu === "target"
                    ? battle.units.filter((u) => u.side === (ourSide ? "player" : "enemy") && (needDead ? u.hp <= 0 : u.hp > 0))
                    : enemies;
                  const canAll = !itemData && !!sk && (sk.targetScope & 1) !== 0;
                  const all = canAll && !!battle.allTargets;
                  const now = list[battle.cursor];
                  return (
                    <div
                      className={styles.battleTargetPrompt}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("button")) return;
                        fireKey("KeyJ");
                      }}
                    >
                      <p className={styles.battlePanelTitle}>
                        {itemData
                          ? `${battle.item} · ${itemKind === "revive" ? "选择阵亡武将" : "选择使用对象"}`
                          : battle.menu === "target"
                            ? `${battle.skill} · ${all ? "全体" : "单体"}${sk?.resurrect ? "复归" : sk?.property === 16 ? "回复" : ourSide ? "辅助" : ""}`
                            : "攻击 · 选择目标"}
                      </p>
                      <div className={styles.battleTargetNow}>
                        <span className={styles.commandCursor} />
                        <b>{all ? (ourSide ? "我方全体" : "敌方全体") : now?.name ?? "无目标"}</b>
                        {!all && <em>兵 {itemData ? `${now?.hp ?? 0}/${now?.maxHp ?? 0}` : now?.hp ?? 0}</em>}
                        {all && <em>{list.length} 名</em>}
                      </div>
                      {canAll ? (
                        <button type="button" className={styles.battleTargetToggle} onClick={toggleTargetAll}>
                          右键 / A·D 切换：{all ? "全体" : "单体"}
                        </button>
                      ) : null}
                      <small>{canAll ? "W/S 选目标　A/D 全体↔单体　J 确认　K 返回" : `W/S 选${itemData ? "使用对象" : ourSide ? "我方武将" : "敌"}　J 确认　K 返回`}</small>
                    </div>
                  );
                })() : battle.menu === "skill" ? (
                  <div className={styles.battleSkillMenu}>
                    <div className={styles.battleSkillHead}><span>谋略</span><b>剩余 SP {s.mp} / {spMax}</b></div>
                    <div className={styles.battleSkillGrid} data-km-scroll="1">
                      {battleSkills.map((name, i) => {
                        const sk = data.skills.get(name);
                        return (
                          <div
                            key={name}
                            data-km-cursor={battle.cursor === i ? "1" : undefined}
                            className={`${styles.battleSkillCell} ${battle.cursor === i ? styles.rowOn : ""}`}
                            onClick={() => {
                              const castName = battle.units.find((u) => u.key === battle.pending)?.name ?? "";
                              const cost = ytHeroSkillCost(s.ytCampaign, castName, data.skills.get(name)?.cost ?? 0);
                              if (cost > s.mp) {
                                toast(`SP 不足：${name} 需要 ${cost} SP`);
                                return;
                              }
                              mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, cursor: i } } : prev);
                              fireKey("KeyJ");
                            }}
                          >
                            <span>{battle.cursor === i ? "◆ " : ""}{name}</span>
                            <em>{ytHeroSkillCost(s.ytCampaign, battle.units.find((u) => u.key === battle.pending)?.name ?? "", sk?.cost ?? 0)}</em>
                          </div>
                        );
                      })}
                    </div>
                    <div className={styles.battleSkillFoot}>
                      <span>消耗 {ytHeroSkillCost(s.ytCampaign, battle.units.find((u) => u.key === battle.pending)?.name ?? "", data.skills.get(battleSkills[battle.cursor])?.cost ?? 0)}</span>
                      <small>W/S 选择　J 使用　K 返回</small>
                    </div>
                  </div>
                ) : battle.menu === "item" ? (
                  <div className={styles.battleTargetList} data-km-scroll="1">
                    <p className={styles.battlePanelTitle}>宝物</p>
                    {battleItems.map((it, i) => (
                      <div key={it.name} data-km-cursor={battle.cursor === i ? "1" : undefined} className={battle.cursor === i ? styles.commandOn : undefined} onClick={() => { mutate((prev) => prev.battle ? { ...prev, battle: { ...prev.battle, cursor: i } } : prev); fireKey("KeyJ"); }}>
                        <span className={battle.cursor === i ? styles.commandCursor : undefined} />{it.name}{shopBasePrice(data, it.name) > 0 ? `（原价 ${shopBasePrice(data, it.name)} 金）` : ""}<em>× {it.count}</em>
                      </div>
                    ))}
                    <small>W/S 选择　J 使用（招魂丹 / 回复药需选我方武将）　K 返回</small>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {s.screen === "gameover" && (
          <div className={styles.gameover} onClick={(e) => { e.stopPropagation(); leaveGameOver(); }}>
            <div className={styles.gameoverCard} role="button" tabIndex={0}>
              <h2>全军覆没</h2>
              <p>{s.gameoverReason || "刘玄德兵败，只得暂避锋芒。"}</p>
              <span>J / 点击 返回标题</span>
            </div>
          </div>
        )}

        {panel && panel.kind === "root" && (
          <div className={styles.hubScreen}>
            <div className={styles.hubWash} />
            <div className={styles.hubTopbar}>
              <div className={styles.hubProfile}>
                <div className={styles.hubAvatar}>
                  <img src={faceForProfile(s.party[0]?.profile ?? "刘备") ?? "/game-assets/kongming/faces/刘备.png"} alt="" />
                </div>
                <div className={styles.hubProfileText}>
                  <strong>{s.party[0]?.name ?? "刘备"} <em>Lv.{s.level}</em></strong>
                  <span>{chapterName(s.chapter)} · {scene?.name ?? "舆图"}</span>
                </div>
              </div>
              <div className={styles.hubResBar}>
                <span className={styles.hubResPill} title="金"><Coins size="1.15em" /><b>{s.money}</b></span>
                {activity && <span className={styles.hubResPill} title="孔明券"><Ticket size="1.15em" /><b>{couponTickets}</b></span>}
                <span className={styles.hubResPill}><Gem size="1.15em" /><b>{Object.values(s.souls).reduce((sum, n) => sum + (Number(n) || 0), 0)}</b><small>元神</small></span>
                <button type="button" className={styles.hubCheckinBtn} title={checkedInToday ? "今日已签到" : "每日签到"} onClick={() => openPanel("checkin")}><CalendarCheck size="1.1em" /><b>签到</b>{!checkedInToday && <i />}</button>
                <button type="button" className={styles.hubRoundBtn} title="返回探索" onClick={closePanel}><LogOut size="1.15em" /></button>
              </div>
            </div>
            <div className={styles.hubMain}>
              <aside className={styles.hubSide}>
                <span className={styles.hubKicker}>中军 · 功能菜单</span>
                <h1>调兵遣将</h1>
                <p>选择右侧功能卡片进入对应页面。方向键 / WASD 移动光标，J 确认，K 返回探索。</p>
                <div className={styles.hubStats}>
                  <span><b>{s.party.length}</b><small>出战部将</small></span>
                  <span><b>{s.reserve.length}</b><small>待命部将</small></span>
                  <span><b>{Object.values(s.souls).reduce((sum, n) => sum + (Number(n) || 0), 0)}</b><small>持有元神</small></span>
                </div>
                <div className={styles.hubSideActions}>
                  <button type="button" onClick={closePanel}><Swords size="1.15em" /><span><strong>继续征战</strong><small>返回当前场景</small></span></button>
                  <button type="button" onClick={() => openPanel("save")}><Save size="1.15em" /><span><strong>保存进度</strong><small>写入存档槽</small></span></button>
                  <button type="button" onClick={() => openPanel("settings")}><Settings size="1.15em" /><span><strong>系统设置</strong><small>音效 · 速度 · 界面</small></span></button>
                </div>
              </aside>
              <div className={styles.hubPanel}>
                <ul className={styles.rootMenu}>
                  {rootLabels.map((label, i) => {
                    const kind = ROOT_ITEMS[i] ?? "back";
                    const Icon = ROOT_ICONS[kind] ?? Sparkles;
                    return (
                      <li
                        key={label}
                        data-kind={kind}
                        className={panel.cursor === i ? styles.menuOn : undefined}
                        onMouseEnter={() => mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev)}
                        onClick={() => {
                          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev);
                          fireKey("KeyJ");
                        }}
                      >
                        <span className={styles.rootMenuIcon}><Icon size="1.35em" /></span>
                        <strong>{label}</strong>
                        <em>{ROOT_DESCS[i] ?? ""}</em>
                        <span className={styles.rootMenuArrow}>{panel.cursor === i ? "◆" : ""}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
            <div className={styles.hubBottomBar}>
              <span className={styles.hubFoot}>© 本宮ひろ志 / M&amp;M / 集英社 / CAPCOM 1991</span>
              <nav className={styles.hubNav}>
                {hubNavItems.map(({ kind, label, Icon }) => {
                  const active = panel.kind === kind || (kind === "generals" && GENERAL_MODULE_KINDS.includes(panel.kind));
                  return (
                    <button
                      key={kind}
                      type="button"
                      className={active ? styles.hubNavOn : undefined}
                      onClick={() => { if (!active) openPanel(kind); }}
                    >
                      <span className={styles.hubNavIcon}><Icon size="1.2em" /></span>
                      <span>{label}</span>
                    </button>
                  );
                })}
              </nav>
              <button type="button" className={styles.hubCloseBtn} onClick={closePanel}>返回探索 <b>K</b></button>
            </div>
          </div>
        )}

        {s.hanjuScene && s.hanju && hanjuSeason.status === "active" && s.hanju.season === hanjuSeason.id && (
          <HanjuStage
            initial={s.hanju}
            data={data}
            seasonLabel={`${hanjuSeason.label} · 第 ${s.hanju.month} 月`}
            seasonNote="赛季结束按占据城池数分五档发奖并清档（1/3/5/7/9 城起），新赛季重开"
            onPersist={persistHanju}
            onWin={winHanju}
            onRestart={restartHanjuGame}
            onClose={closeHanjuScene}
          />
        )}

        {panel && panel.kind !== "root" && (
          <div className={styles.panelLayer}>
            <div className={styles.panel}>
              <div className={styles.panelHead}>
                <h2>{GENERAL_MODULE_KINDS.includes(panel.kind) ? "部将" : panelTitle[panel.kind] ?? "菜单"}</h2>
                <div className={styles.panelHeadActions}>
                  <span>{GENERAL_MODULE_KINDS.includes(panel.kind) ? "Q/E 切换页签　K 返回" : "K 返回"}</span>
                  <button type="button" className={styles.panelCloseBtn} onClick={closePanel}>返回 <b>K</b></button>
                </div>
              </div>
              {GENERAL_MODULE_KINDS.includes(panel.kind) && (
                <nav className={styles.generalTabs} aria-label="部将功能页签">
                  {GENERAL_MODULE_TABS.map(({ kind, label }) => (
                    <button
                      key={kind}
                      type="button"
                      className={panel.kind === kind ? styles.generalTabOn : undefined}
                      onClick={() => { if (panel.kind !== kind) openPanel(kind); }}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
              )}

              {panel.kind === "summon" && (() => {
                const rolls = panel.rolls ?? null;
                const reveal = panel.reveal ?? 0;
                return (
                  <div className={`${styles.panelBody} ${styles.summonBody}`} data-km-scroll="1">
                    {rolls ? (
                      <>
                        <div className={styles.summonResultHead}>
                          <Sparkles size="1.1em" />
                          <b>召唤结果</b>
                          <span>已揭晓 {Math.min(reveal, rolls.length)} / {rolls.length}</span>
                        </div>
                        <div className={styles.gachaGrid}>
                          {rolls.map((roll, i) => {
                            if (i >= reveal) {
                              return <div key={i} className={`${styles.gachaCard} ${styles.gachaCardBack}`}>？</div>;
                            }
                            const rollPalette = data.palettes.get(roll.name)
                              ?? data.palettes.get(data.characters.get(roll.name)?.profile ?? "")
                              ?? null;
                            return (
                              <div key={i} className={styles.gachaCard} data-star={roll.star || undefined}>
                                {roll.image
                                  ? <TintedSprite className={styles.gachaIcon} src={roll.image} palette={rollPalette} alt="" />
                                  : <span className={styles.gachaIconText}>{roll.name[0]}</span>}
                                <b>{roll.star > 0 ? `${starText(roll.star)} ` : ""}{roll.name}</b>
                                <i className={styles.rarityBadge} data-rarity={roll.rarity}>{roll.rarity}</i>
                                <em>
                                  {roll.kind === "soul"
                                    ? `元神 ×${roll.souls ?? 1}`
                                    : roll.kind === "upgrade"
                                      ? `升至 ${roll.star}★`
                                      : roll.kind === "char"
                                        ? "新武将 · 已入待命"
                                        : `重复转化 · 元神 +${roll.souls ?? 0}`}
                                </em>
                                <small>{roll.desc}</small>
                              </div>
                            );
                          })}
                        </div>
                        {panel.note && <p className={styles.vendorNote}>{panel.note}</p>}
                        <div className={styles.summonFoot}>
                          <button type="button" className={styles.summonBtn} onClick={() => { if (reveal < rolls.length) mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, reveal: rolls.length } } : prev); }} disabled={reveal >= rolls.length}>
                            {reveal < rolls.length ? "全部翻开" : "已全部揭晓"}
                          </button>
                          <button type="button" className={styles.summonBtnGhost} onClick={closeGachaRolls}>返回召唤</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className={styles.summonHero}>
                          <div className={styles.summonHeroIcon}><Sparkles size="1.8em" /></div>
                          <div>
                            <span className={styles.checkinKicker}>常驻武将招募 · 限时常驻开放</span>
                            <h3>名将集结 <em>单抽 / 十连</em></h3>
                            <p>使用游戏内「金」招募常驻武将或元神，抽中的新武将自动进入待命，重复武将与多余元神可助武将升星。</p>
                            <div className={styles.summonWallet}>
                              <span><Coins size="1em" /> 所持 <Money amount={s.money} /></span>
                              <span><Gem size="1em" /> SSR+ 保底 <b>{s.gachaPity}/{GACHA_SSR_PITY}</b></span>
                            </div>
                          </div>
                        </div>
                        <div className={styles.summonRates}>
                          <span>武将概率 {Math.round(GACHA_CHARACTER_RATE * 100)}%</span>
                          {GACHA_STAR_RATES.map(([star, rate]) => (
                            <b key={star} data-star={star}>{star}★ {Math.round(rate * 100)}%</b>
                          ))}
                          <span>元神概率 {Math.round((1 - GACHA_CHARACTER_RATE) * 100)}%，稀有度权重递减</span>
                          {GACHA_SOUL_RARITY_WEIGHTS.map(([tier, weight]) => (
                            <b key={tier}>{tier} {((1 - GACHA_CHARACTER_RATE) * weight).toFixed(2)}%</b>
                          ))}
                        </div>
                        <p className={styles.partyHint}>
                          常驻池收录原版基础属性武/智 ≤ {GACHA_STAT_CAP}（255×80%）的常规敌我武将（含杂兵）。
                          重复同星武将转化元神（1★→2、2★→5、3★→12、4★→25、5★→50），新武将进入待命；已有低星直接升星。
                          累计 300 抽（300 券 / 金）必出 SSR 或 Ultra 武将，抽出后保底计数清零。
                        </p>
                        <div className={styles.summonActions}>
                          <button
                            type="button"
                            className={`${styles.summonBtn} ${panel.cursor === 0 ? styles.summonBtnOn : ""}`}
                            disabled={s.money < GACHA_SINGLE_COST}
                            onClick={() => pullGacha(1)}
                          >
                            <span>单抽</span>
                            <b><Money amount={GACHA_SINGLE_COST} /></b>
                            <small>{s.money < GACHA_SINGLE_COST ? "金不足" : "J / 点击招募"}</small>
                          </button>
                          <button
                            type="button"
                            className={`${styles.summonBtn} ${panel.cursor === 1 ? styles.summonBtnOn : ""}`}
                            disabled={s.money < GACHA_TEN_COST}
                            onClick={() => pullGacha(10)}
                          >
                            <span>十连</span>
                            <b><Money amount={GACHA_TEN_COST} /></b>
                            <small>{s.money < GACHA_TEN_COST ? "金不足" : "九折 · 必出多项奖励"}</small>
                          </button>
                        </div>
                        <p className={styles.checkinNote}>W/S 切换单抽与十连，J 确认招募；抽奖动画与物品立绘会在结果区逐项揭晓。</p>
                      </>
                    )}
                  </div>
                );
              })()}

              {panel.kind === "tower" && (() => {
                const season = towerSeasonNow(new Date(), gameActivities.tower);
                const floor = towerFloorInSeason(s, season.id);
                const best = towerBestInSeason(s, season.id);
                const bonus = towerBonusForFloor(floor);
                const enemyLevel = towerEnemyLevel(floor);
                const enemyStar = towerEnemyStarForFloor(floor);
                const lineup = data ? towerLineupForFloor(data, floor) : [];
                const soulFloor = Math.ceil(floor / 10) * 10;
                const soulName = data ? towerStorySoulForFloor(data, soulFloor) : null;
                const { money, exp } = towerRewardForFloor(floor, s.level);
                const resetUsedToday = (s.towerResetDate ?? "") === localDateKey(new Date());
                return (
                  <div className={`${styles.panelBody} ${styles.towerBody}`} data-km-scroll="1">
                    <div className={styles.towerHero}>
                      <div className={styles.towerHeroIcon}><Flame size="1.9em" /></div>
                      <div>
                        <span className={styles.checkinKicker}>限时试炼 · 第 {season.id.replace(/-/g, "")} 期 · {season.label}</span>
                        <h3>千层塔 <em>{season.status === "active" ? `第 ${floor} 层` : season.closedText}</em></h3>
                        <p>
                          {season.status === "active"
                            ? <>本期剩余 <b>{season.days} 天 {season.hours} 小时</b>，赛季结束按最高通关层数发放档位奖励并清空本期层数，新赛季从第 1 层重开；本期最高已通关 <b>{best}</b> 层（上限 {TOWER_MAX_FLOOR} 层）。</>
                            : <>千层塔{season.closedText}，活动结束后按本期最高通关层数自动结算档位奖励并清空层数（北京时间 {gameActivities.tower.startAt} 至 {gameActivities.tower.endAt}）。</>}
                        </p>
                      </div>
                      <div className={styles.towerFloorMark}>
                        <small>当前层</small>
                        <strong>{floor}</strong>
                        <span>最高 {best}</span>
                      </div>
                    </div>
                    <div className={styles.towerSection}>
                      <h4>本层敌方阵容 <small>敌将 {enemyStar}★（1★ 起步 · 上限 {TOWER_ENEMY_MAX_STAR}★）· 当前 Lv.{enemyLevel} · 最高 {TOWER_MAX_FLOOR} 层 · 按层数适配等级与属性</small></h4>
                      <div className={styles.towerLineup}>
                        {lineup.map((name, i) => {
                          const c = data?.characters.get(name);
                          const face = faceForProfile(c?.profile || name);
                          const rarity = rarityOfStats(c?.stats);
                          return (
                            <div key={`${name}-${i}`} className={styles.towerEnemy}>
                              {face ? <img src={face} alt="" /> : <span>{name[0]}</span>}
                              <b>{name}</b>
                              <em>{starText(enemyStar)} · Lv.{enemyLevel}</em>
                              <i className={styles.rarityBadge} data-rarity={rarity}>{rarity}</i>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div className={styles.towerSection}>
                      <h4>本层敌方加成 <small>随层数递升 · 伤害公式仍按正常计算</small></h4>
                      <div className={styles.towerBonusGrid}>
                        <span>敌方等级 <b>Lv.{enemyLevel}</b></span>
                        <span>敌方星级 <b>{enemyStar}★</b></span>
                        <span>装备等级 <b>Lv {bonus.equipLevel}</b></span>
                        <span>兵力 <b>×{bonus.hpMul.toFixed(2)}</b></span>
                        <span>攻击 <b>×{bonus.atkMul.toFixed(2)}</b></span>
                        <span>防御 <b>×{bonus.defMul.toFixed(2)}</b></span>
                        <span>暴击 <b>+{bonus.crit}%</b></span>
                        <span>闪避 <b>+{bonus.dodge}%</b></span>
                      </div>
                    </div>
                    <div className={styles.towerSection}>
                      <h4>敌方规则 <small>千层塔不搞特殊化</small></h4>
                      <div className={styles.towerBonusGrid}>
                        <span>基础属性 <b>等级成长 ×武将定位 ×星级 ×层数</b></span>
                        <span>敌方等级 / 星级成长 <b>Lv.1 起 · 1★ 起，上限 {TOWER_ENEMY_MAX_STAR}★</b></span>
                        <span>千层塔层数上限 <b>{TOWER_MAX_FLOOR} 层</b></span>
                        <span>可用计策 / 阵形 <b>我方等级 +5 以内</b></span>
                        <span>智力 100 以上敌将 <b>适配谋略与阵形</b></span>
                        <span>纯武力敌将 <b>无谋略</b></span>
                      </div>
                    </div>
                    <div className={styles.towerSection}>
                      <h4>本层胜利奖励</h4>
                      <div className={styles.towerRewards}>
                        <span><Coins size="1em" /> 金 <b>+{money}</b></span>
                        <span><Sparkles size="1em" /> 经验 <b>+{exp}</b></span>
                        {floor % 5 === 0 && <span><Shield size="1em" /> 金仙丹 <b>×1</b></span>}
                        {floor % 10 === 0
                          ? <span className={styles.towerSoulReward}><Gem size="1em" /> {soulName ?? "剧情武将"}元神 <b>×5</b></span>
                          : <span><Gem size="1em" /> 第 {soulFloor} 层必掉 {soulName ?? "剧情武将"}元神 ×5</span>}
                        <span><Shield size="1em" /> 护腕 / 战靴 / 佩饰 1 档碎片 <b>概率 ×1–5</b></span>
                      </div>
                      <p className={styles.checkinNote}>每 5 层额外掉落金仙丹 ×1；每 10 层额外掉落剧情武将元神 ×5，可直接用于升星或合成；每层胜利有 {(TOWER_EQUIP_FRAGMENT_CHANCE * 100).toFixed(0)}% 概率掉落护腕 / 战靴 / 佩饰之一的 1 档碎片 ×1–5，集满 {sanitizeSoulFragmentCost(soulFragmentCost)} 枚自动合成对应 1 档装备，3 件 1 档 + {EXTRA_FORGE_GOLD} 金可在「部将 · 打造」页打造为 2 档。</p>
                    </div>
                    <div className={styles.towerSection}>
                      <h4>赛季结算奖励 <small>本期结束按「最高已通关层数」自动发到主存档，随后清空本期层数；新赛季从第 1 层重开</small></h4>
                      <div className={styles.towerBonusGrid}>
                        {SEASON_TIERS.tower.map((t) => (
                          <span key={`season-tower-${t.tier}`}>
                            {t.rangeLabel} <b>{t.label}：金+{t.money}{t.items.length ? `、${t.items.map((it) => `${it.name}×${it.count}`).join("、")}` : ""}</b>
                          </span>
                        ))}
                      </div>
                      {s.seasonSettled?.tower && (
                        <p className={styles.checkinNote}>上期结算：{seasonRecordText(s.seasonSettled.tower)}</p>
                      )}
                    </div>
                    <div className={styles.summonFoot}>
                      <button type="button" className={styles.towerStartBtn} onClick={startTowerFloor} disabled={season.status !== "active"}>
                        <Swords size="1.05em" /> {season.status === "active" ? `挑战第 ${floor} 层` : `千层塔${season.closedText}`} <b>J</b>
                      </button>
                      <button
                        type="button"
                        className={styles.towerResetBtn}
                        onClick={resetTowerFloor}
                        disabled={season.status !== "active" || floor <= 1 || resetUsedToday}
                      >
                        {resetUsedToday ? "今日已重置" : "重置到第 1 层（每日一次）"}
                      </button>
                      <span className={styles.towerHint}>每天可重置一次到第 1 层（不结算赛季奖励）；不重置则继续当前层；战斗失败返回当前区域皇宫，层数不下降</span>
                    </div>
                  </div>
                );
              })()}

              {panel.kind === "yellowturban" && (
                <YtCampaignPanel
                  data={data}
                  campaign={ytCampaignNow}
                  seasonId={ytSeason.id}
                  seasonActive={ytSeason.status === "active"}
                  seasonClosedText={ytSeason.closedText}
                  windowText={ytWindowText}
                  seasonSettled={s.seasonSettled?.yellowTurban ?? null}
                  onStartNew={(draft) => {
                    ytDraftRef.current = null;
                    void startYtCampaign({ draft });
                  }}
                  onContinue={() => void continueYtCampaign()}
                  onExit={() => void exitYtCampaign()}
                  onRestart={(draft) => {
                    ytDraftRef.current = null;
                    void startYtCampaign({ draft });
                  }}
                  onAscendGrade={ascendYtHeroGrade}
                  heroLevel={s.level}
                  itemCounts={s.party.reduce<Record<string, number>>((acc, m) => {
                    for (const slot of m.bag ?? []) {
                      if (slot.name && slot.count > 0) acc[slot.name] = (acc[slot.name] ?? 0) + slot.count;
                    }
                    return acc;
                  }, {})}
                  onDraftChange={ytDraftChange}
                />
              )}

              {panel.kind === "checkin" && (() => {
                const now = new Date();
                const keyOfToday = localDateKey(now);
                const todayIdx = (now.getDay() + 6) % 7;
                const weekStart = mondayOfWeek(now);
                const days = CHECKIN_REWARDS.map((reward, i) => {
                  const date = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
                  return { reward, date, key: localDateKey(date), weekday: CHECKIN_WEEKDAYS[i] };
                });
                const reward = CHECKIN_REWARDS[todayIdx];
                const done = s.checkinDates.includes(keyOfToday);
                return (
                  <div className={`${styles.panelBody} ${styles.checkinBody}`} data-km-scroll="1">
                    <div className={styles.checkinHero}>
                      <div className={styles.checkinHeroPic}>
                        <img src={reward.image} alt={reward.item} />
                      </div>
                      <div className={styles.checkinHeroText}>
                        <span className={styles.checkinKicker}>今日签到 · {CHECKIN_WEEKDAYS[todayIdx]} · {now.getMonth() + 1}月{now.getDate()}日</span>
                        <h3>{reward.item} <em>× {reward.count}</em></h3>
                        <p>{reward.desc}</p>
                        <div className={styles.checkinActions}>
                          <button type="button" className={styles.checkinBtn} disabled={done} onClick={claimDailyCheckin}>
                            {done ? "今日已签到" : "领取今日奖励"} <b>J</b>
                          </button>
                          <button type="button" className={styles.checkinBackBtn} onClick={closePanel}>返回探索 <b>K</b></button>
                        </div>
                        <small>{done ? "明日再来领取新的签到奖励" : "奖励将放入武将随身物品栏，可在「物品」页查看"}</small>
                      </div>
                    </div>
                    <div className={styles.checkinCalendar} aria-label="本周签到日历">
                      {days.map(({ reward: r, date, key, weekday }, i) => {
                        const claimed = s.checkinDates.includes(key);
                        const isToday = key === keyOfToday;
                        const future = i > todayIdx;
                        return (
                          <div
                            key={key}
                            className={`${styles.checkinDay} ${isToday ? styles.checkinToday : ""} ${claimed ? styles.checkinDone : ""} ${future ? styles.checkinFuture : ""}`}
                          >
                            <header><span>{weekday}</span><b>{date.getMonth() + 1}/{date.getDate()}</b></header>
                            <div className={styles.checkinPic}><img src={r.image} alt={r.item} /></div>
                            <strong>{r.item}</strong>
                            <em>× {r.count}</em>
                            <footer>{claimed ? "已签到" : isToday ? "今日可领" : future ? "未开启" : "已错过"}</footer>
                          </div>
                        );
                      })}
                    </div>
                    <p className={styles.checkinNote}>签到按自然周（周一至周日）记录，每名角色每日可领取一次；错过的日期不能补签。</p>
                  </div>
                );
              })()}

              {panel.kind === "generals" && (() => {
                const owned = [...s.party, ...s.reserve];
                const current = clamp(panel.member ?? 0, 0, Math.max(0, owned.length - 1));
                const m = owned[current];
                if (!m) {
                  return <div className={styles.panelBody}><p className={styles.emptyText}>尚无武将</p></div>;
                }
                const inParty = s.party.some((x) => x.key === m.key);
                const memberKills = Math.max(0, Math.floor(Number(m.kills) || 0));
                const rosterRanks = ytUniqueRanksFor([...s.party, ...s.reserve]);
                const assignedRankId = rosterRanks[m.key] ?? ytRankForKills(memberKills);
                const combat = memberCombatStats(m, s.level, assignedRankId);
                const skills = memberSkillsAtLevel(m, m.level);
                const face = faceForProfile(m.profile);
                const rarity = rarityOfStats(data.characters.get(m.name)?.stats);
                const positionRank = ytRankOf(assignedRankId);
                const nextPosition = ytKillsToNextRank(memberKills);
                const rows: [string, number, string?][] = [
                  ["武力", combat.str], ["智力", combat.ler], ["速度", combat.spd], ["兵力", combat.maxHp],
                  ["攻击", combat.atk], ["防御", combat.def],
                  ["暴击", combat.crit, `${combat.crit}%`], ["闪避", combat.dodge, `${combat.dodge}%`],
                ];
                return (
                  <div className={`${styles.panelBody} ${styles.generalBody}`} data-km-scroll="1">
                    <div className={styles.memberTabs}>
                      {s.party.map((member, i) => (
                        <span
                          key={member.key}
                          role="button"
                          tabIndex={0}
                          className={inParty && (panel.member ?? 0) === i ? styles.tabOn : undefined}
                          onClick={() => mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, member: i } } : prev)}
                        >{member.name}{starText(member.star)}{member.id === s.adviser ? "·军师" : ""}</span>
                      ))}
                      {!inParty && (
                        <span
                          key={m.key}
                          role="button"
                          tabIndex={0}
                          className={styles.tabOn}
                          onClick={() => mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, member: s.party.length } } : prev)}
                        >待命·{m.name}{starText(m.star)}</span>
                      )}
                      <small>A/D 切换（出战 + 待命 {owned.length}）　J 任军师／卸任（仅出战）　L 升星</small>
                    </div>
                    <div className={styles.moneyLine}>
                      军师 <b>{adviser ? `${adviser.name}　剩余 SP ${s.mp} / ${spMax}` : "未设置　J 任命"}</b>
                    </div>
                    <div className={styles.generalCard}>
                      <div className={styles.generalPortrait}>
                        {face ? <img src={face} alt="" /> : <span>{m.name[0]}</span>}
                        <strong>{m.name} <small>{starText(m.star)}</small></strong>
                        <div className={styles.rarityBadge} data-rarity={rarity}>{rarity}</div>
                        <em>Lv {m.level} · 兵 {m.hp}/{combat.maxHp} · {inParty ? "出战" : "待命"}</em>
                        <button
                          type="button"
                          className={styles.soulButton}
                          onClick={() => upgradeMemberStar(m.name)}
                          disabled={clampStar(m.star) >= MAX_STAR}
                        >
                          {clampStar(m.star) >= MAX_STAR ? (
                            "已满星 5★（原版属性 ×" + Math.round(starScale(MAX_STAR) * 100) + "%）"
                          ) : (
                            <>
                              升星 {clampStar(m.star)}★→{clampStar(m.star) + 1}★
                              <small>元神 {s.souls[m.name] ?? 0} / {STAR_UP_COST[clampStar(m.star)]}</small>
                            </>
                          )}
                        </button>
                      </div>
                      <div className={styles.generalStats}>
                        {rows.map(([label, value, display]) => (
                          <div key={label}>
                            <b>{label}</b>
                            <span>{display ?? value}</span>
                            <i><em style={{ width: `${clamp(value / 255, 0, 1) * 100}%` }} /></i>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className={styles.positionLine}>
                      <b>职位 {positionRank.name}</b>
                      <span>对敌最后一击 {memberKills} 次{nextPosition ? ` · 距「${nextPosition.next.name}」还差 ${nextPosition.need} 次` : " · 已至最高职位"}{assignedRankId !== ytRankForKills(memberKills) ? ` · 该职位已满，顺延为「${positionRank.name}」` : ""}</span>
                      {positionRank.bonus > 0 && <small>职位加成：全属性 +{positionRank.bonus}（下列属性为加成后数值 · 同一职位仅一名武将）</small>}
                      {positionRank.bonus <= 0 && <small>同一职位仅一名武将，布衣不限人数</small>}
                    </div>
                    <div className={styles.generalColumns}>
                      <section>
                        <h3>装备</h3>
                        <div className={styles.generalEquip}>
                          {Array.from({ length: EQUIP_SLOT_COUNT }, (_, slot) => (
                            <div key={slot}>
                              <span>{EQUIP_TYPE_LABELS[slot]}</span>
                              <b>{m.equipment[slot] ?? "—"}</b>
                            </div>
                          ))}
                        </div>
                      </section>
                      <section>
                        <h3>谋略</h3>
                        <div className={styles.generalSkills}>
                          {skills.length > 0
                            ? skills.map((name) => (
                                <span key={name}>
                                  {name}<em>SP {data.skills.get(name)?.cost ?? 0}</em>
                                </span>
                              ))
                            : <p className={styles.emptyText}>尚未习得计策</p>}
                        </div>
                      </section>
                    </div>
                  </div>
                );
              })()}

              {panel.kind === "roster" && (
                <div className={styles.panelBody} data-km-scroll="1">
                  <div className={styles.moneyLine}>
                    出战 <b>{s.party.length} / {PARTY_LIMIT}</b> · 待命 <b>{s.reserve.length}</b>
                  </div>
                  <div className={styles.invTitle}>出战武将（{s.party.length}/{PARTY_LIMIT}）　J 下阵</div>
                  {s.party.map((m, i) => (
                    <div
                      key={m.key}
                      data-km-cursor={panel.cursor === i ? "1" : undefined}
                      className={`${styles.partyRow} ${panel.cursor === i ? styles.rowOn : ""}`}
                      onClick={() => {
                        mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev);
                        fireKey("KeyJ");
                      }}
                    >
                      <span>{i + 1}</span>
                      <b>{m.name}{starText(m.star)} <i className={styles.rarityBadge} data-rarity={rarityOfStats(data.characters.get(m.name)?.stats)}>{rarityOfStats(data.characters.get(m.name)?.stats)}</i>{i === 0 ? "（队长）" : ""}</b>
                      <span>Lv {m.level}</span>
                      <span>{m.hp} / {m.maxHp}</span>
                      <span>{m.dead ? "重伤" : "可战"}　J 下阵</span>
                    </div>
                  ))}
                  {s.party.length === 0 && <p className={styles.emptyText}>尚无出战武将</p>}
                  <div className={styles.invTitle}>待命武将（{s.reserve.length}）　J 上阵</div>
                  {s.reserve.map((m, i) => {
                    const idx = s.party.length + i;
                    return (
                      <div
                        key={m.key}
                        data-km-cursor={panel.cursor === idx ? "1" : undefined}
                        className={`${styles.partyRow} ${panel.cursor === idx ? styles.rowOn : ""}`}
                        onClick={() => {
                          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: idx } } : prev);
                          fireKey("KeyJ");
                        }}
                      >
                        <span>{i + 1}</span>
                        <b>{m.name}{starText(m.star)} <i className={styles.rarityBadge} data-rarity={rarityOfStats(data.characters.get(m.name)?.stats)}>{rarityOfStats(data.characters.get(m.name)?.stats)}</i></b>
                        <span>Lv {m.level}</span>
                        <span>{m.hp} / {m.maxHp}</span>
                        <span>待命　J 上阵</span>
                      </div>
                    );
                  })}
                  {s.reserve.length === 0 && <p className={styles.emptyText}>暂无待命武将（常驻招募可获得）</p>}
                  <p className={styles.partyHint}>W/S 选择　J 下阵／上阵　K 返回（出战上限 {PARTY_LIMIT} 人）</p>
                </div>
              )}

              {panel.kind === "souls" && (() => {
                const entries = soulEntriesOf(s.party, s.reserve, s.souls);
                const total = Object.values(s.souls).reduce((a, b) => a + Math.max(0, b), 0);
                const shards = Math.max(0, Math.floor(Number(s.soulShards) || 0));
                const fragCost = sanitizeSoulFragmentCost(soulFragmentCost);
                const fragments = Object.entries(s.soulFragments ?? {})
                  .filter(([, n]) => n > 0)
                  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh"));
                const shardRow = entries.length;
                const shardReady = shards >= MALL_SHARD_COST;
                return (
                  <div className={styles.panelBody} data-km-scroll="1">
                    <div className={styles.moneyLine}>
                      持有元神 <b>{entries.length} 种 · {total} 个</b>　武将碎片 <b>{shards} 枚</b>
                      <span className={styles.formationHint}>1★ 合成 10 · 升星 1→2 需 20 / 2→3 需 50 / 3→4 需 120 / 4→5 需 250</span>
                    </div>
                    <div className={styles.soulFragLine} data-km-soul-fragments>
                      <span>元神碎片（野外遭遇战概率掉落，集满 {fragCost} 枚自动合成对应元神）：</span>
                      {fragments.length === 0
                        ? <em>暂无</em>
                        : fragments.map(([name, n]) => (
                          <b key={name} data-soul-frag={name}>{name} {n}/{fragCost}</b>
                        ))}
                    </div>
                    {entries.length === 0 && <p className={styles.emptyText}>尚无元神（常驻招募重复武将可转化，商城可用金 / 券兑换）</p>}
                    {entries.map((e, i) => {
                      const action = e.owned
                        ? e.star >= MAX_STAR
                          ? "已满星"
                          : e.count >= (STAR_UP_COST[e.star] ?? 0)
                            ? `J 升星 ${e.star}★→${e.star + 1}★（需 ${STAR_UP_COST[e.star]}）`
                            : `升星需 ${STAR_UP_COST[e.star]}（现有 ${e.count}）`
                        : e.count >= SOUL_SYNTH_COST
                          ? `J 合成 1★（需 ${SOUL_SYNTH_COST}）`
                          : `合成需 ${SOUL_SYNTH_COST}（现有 ${e.count}）`;
                      const ready = e.owned
                        ? e.star < MAX_STAR && e.count >= (STAR_UP_COST[e.star] ?? 0)
                        : e.count >= SOUL_SYNTH_COST;
                      return (
                        <div
                          key={e.name}
                          data-km-cursor={panel.cursor === i ? "1" : undefined}
                          className={`${styles.listRow} ${panel.cursor === i ? styles.rowOn : ""}`}
                          onClick={() => {
                            mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev);
                            fireKey("KeyJ");
                          }}
                        >
                          <span>{e.name}{e.owned ? ` ${starText(e.star)}` : "（未拥有）"}</span>
                          <span>元神 ×{e.count}　{ready ? "◆ " : ""}{action}</span>
                        </div>
                      );
                    })}
                    <div
                      data-km-cursor={panel.cursor === shardRow ? "1" : undefined}
                      className={`${styles.listRow} ${panel.cursor === shardRow ? styles.rowOn : ""}`}
                      onClick={() => {
                        mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: shardRow } } : prev);
                        fireKey("KeyJ");
                      }}
                    >
                      <span>武将碎片 ×{shards}</span>
                      <span>
                        {shardReady
                          ? `◆ J 合成随机元神 ×1（消耗 ${MALL_SHARD_COST} 枚）`
                          : `集齐 ${MALL_SHARD_COST} 枚可合成 1 个随机常驻武将元神（现有 ${shards}）`}
                      </span>
                    </div>
                    <p className={styles.partyHint}>W/S 选择　J 升星／合成 1★／碎片合成元神　K 返回</p>
                  </div>
                );
              })()}

              {panel.kind === "forge" && (() => {
                const fragCost = sanitizeSoulFragmentCost(soulFragmentCost);
                const allMembers = [...s.party, ...s.reserve, ...s.archived];
                return (
                  <div className={styles.panelBody} data-km-scroll="1" data-km-forge-page="1">
                    <div className={styles.moneyLine}>
                      持有 <Money amount={s.money} />
                      <span className={styles.formationHint}>千层塔掉落碎片 · 集满 {fragCost} 枚自动合成 1 档 · {EXTRA_FORGE_PARTS} 件 1 档 + {EXTRA_FORGE_GOLD} 金打造 2 档</span>
                    </div>
                    <p className={styles.formationHint}>护腕 / 战靴 / 佩饰不开放武器店与商城售卖，只能由千层塔碎片合成与打造升级；各档装备名称与效果沿用既有档位。</p>
                    {EXTRA_EQUIP_SLOTS.map((slot, si) => {
                      const frag = equipFragmentCountOf(s.equipFragments, slot.key);
                      const synthN = equipFragmentSynthCount(s.equipFragments, slot.key, fragCost);
                      const t1 = countItemInMembers(allMembers, slot.itemName);
                      const t2 = countItemInMembers(allMembers, slot.tier2Name);
                      const synthRow = si * 2;
                      const forgeRow = si * 2 + 1;
                      return (
                        <div key={slot.key} data-km-forge-slot={slot.key}>
                          <div className={styles.invTitle}>{slot.key} · 1 档碎片与打造</div>
                          <div
                            data-km-cursor={panel.cursor === synthRow ? "1" : undefined}
                            data-km-forge={`${slot.key}-synth`}
                            className={`${styles.listRow} ${panel.cursor === synthRow ? styles.rowOn : ""}`}
                            onClick={() => {
                              mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: synthRow } } : prev);
                              fireKey("KeyJ");
                            }}
                          >
                            <span>{slot.fragmentName} {frag}/{fragCost}</span>
                            <span>
                              {synthN > 0
                                ? `◆ J 合成 ${slot.itemName} ×1（可合成 ${synthN} 件）`
                                : `集满 ${fragCost} 枚自动合成 ${slot.itemName}（现有 ${frag}/${fragCost}）`}
                            </span>
                          </div>
                          <div
                            data-km-cursor={panel.cursor === forgeRow ? "1" : undefined}
                            data-km-forge={`${slot.key}-forge`}
                            className={`${styles.listRow} ${panel.cursor === forgeRow ? styles.rowOn : ""}`}
                            onClick={() => {
                              mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: forgeRow } } : prev);
                              fireKey("KeyJ");
                            }}
                          >
                            <span>{slot.itemName} ×{t1} → {slot.tier2Name} ×{t2}</span>
                            <span>
                              {t1 >= EXTRA_FORGE_PARTS
                                ? (s.money >= EXTRA_FORGE_GOLD
                                  ? `◆ J 打造 ${slot.tier2Name}（消耗 ${slot.itemName} ×${EXTRA_FORGE_PARTS} + ${EXTRA_FORGE_GOLD} 金）`
                                  : `金不足：打造 ${slot.tier2Name} 需 ${EXTRA_FORGE_GOLD} 金（现有 ${s.money} 金）`)
                                : `打造 ${slot.tier2Name} 需 ${slot.itemName} ×${EXTRA_FORGE_PARTS} + ${EXTRA_FORGE_GOLD} 金（现有 ${t1} 件）`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    {panel.note && <div className={styles.mallNote}>提示：<b>{panel.note}</b></div>}
                    <p className={styles.partyHint}>W/S 选择　J 合成 1 档装备／打造 2 档装备　Q/E 切换页签　K 返回</p>
                  </div>
                );
              })()}

              {panel.kind === "codex" && (() => {
                const entries = codexEntriesOf(data, s.party, s.reserve, s.souls);
                const ownedCount = entries.filter((e) => e.where).length;
                const byRarity = (["Ultra", "SSR", "SR", "R", "A", "B"] as Rarity[]).map((r) => {
                  const all = entries.filter((e) => e.rarity === r);
                  return `${r} ${all.filter((e) => e.where).length}/${all.length}`;
                }).join(" · ");
                return (
                  <div className={styles.panelBody} data-km-scroll="1">
                    <div className={styles.moneyLine}>
                      常驻图鉴 <b>{ownedCount} / {entries.length}</b>
                      <span className={styles.formationHint}>{byRarity}</span>
                    </div>
                    {entries.map((e, i) => {
                      const action = e.where
                        ? e.star >= MAX_STAR
                          ? "已满星"
                          : e.soulCount >= (STAR_UP_COST[e.star] ?? 0)
                            ? `◆ J 升星 ${e.star}★→${e.star + 1}★（需 ${STAR_UP_COST[e.star]}）`
                            : `升星需 ${STAR_UP_COST[e.star]} 元神（现有 ${e.soulCount}）`
                        : e.soulCount >= SOUL_SYNTH_COST
                          ? `◆ J 合成 1★（需 ${SOUL_SYNTH_COST}）`
                          : `合成需 ${SOUL_SYNTH_COST} 元神（现有 ${e.soulCount}）`;
                      return (
                        <div
                          key={e.name}
                          data-km-cursor={panel.cursor === i ? "1" : undefined}
                          className={`${styles.listRow} ${panel.cursor === i ? styles.rowOn : ""}`}
                          onClick={() => {
                            mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev);
                            fireKey("KeyJ");
                          }}
                        >
                          <span>
                            {e.name}
                            <i className={styles.rarityBadge} data-rarity={e.rarity}>{e.rarity}</i>
                            {e.where ? `${e.where === "party" ? "出战" : "待命"} ${starText(e.star)}` : "未拥有"}
                          </span>
                          <span>武 {e.str} · 智 {e.ler} · 速 {e.spd}　元神 ×{e.soulCount}　{action}</span>
                        </div>
                      );
                    })}
                    <p className={styles.partyHint}>W/S 浏览全部 {entries.length} 名常驻武将　J 升星／10 元神合成 1★　K 返回</p>
                  </div>
                );
              })()}

              {panel.kind === "mall" && (() => {
                const couponName = activity?.couponName ?? "孔明券";
                const tabIdx = clamp(panel.mallTab ?? 0, 0, MALL_TABS.length - 1);
                const tab = MALL_TABS[tabIdx];
                const offers = mallShelf ? mallShelf[tab] : [];
                const freeLeft = mallDay.freeLeft;
                const setTab = (i: number) => mutate((prev) => prev.panel ? {
                  ...prev,
                  panel: { ...prev.panel, mallTab: ((i % MALL_TABS.length) + MALL_TABS.length) % MALL_TABS.length, cursor: 0, note: null },
                } : prev);
                const selectOffer = (i: number) => mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i, note: null } } : prev);
                const artOf = (offer: MallOffer) => {
                  if (offer.soulOf) {
                    const src = gachaImageOf(offer.soulOf);
                    const pal = data.palettes.get(offer.soulOf)
                      ?? data.palettes.get(data.characters.get(offer.soulOf)?.profile ?? "")
                      ?? null;
                    return src
                      ? <TintedSprite className={styles.mallArtSprite} src={src} palette={pal} alt="" />
                      : <span className={styles.mallArtGlyph} data-kind={offer.kind}>{offer.glyph || "魂"}</span>;
                  }
                  if (offer.image) return <img className={styles.mallArtImg} src={offer.image} alt="" loading="lazy" />;
                  return <span className={styles.mallArtGlyph} data-kind={offer.kind}>{offer.glyph}</span>;
                };
                return (
                  <div className={`${styles.panelBody} ${styles.mallBody}`} data-km-scroll="1">
                    <div className={styles.mallTop}>
                      <div className={styles.mallWallet}>
                        <span className={styles.mallWalletItem}><Money kind="gold" amount={s.money} /><em>金</em></span>
                        <span className={styles.mallWalletItem}><Money kind="coupon" amount={activity ? couponTickets : 0} /><em>{activity ? couponName : "未登录 · 无活动券"}</em></span>
                        <span className={styles.mallWalletItem}><b>{s.soulShards ?? 0}</b><em>武将碎片</em></span>
                      </div>
                      <button
                        type="button"
                        className={`${styles.mallRefreshBtn} ${freeLeft <= 0 ? styles.mallRefreshPaid : ""}`}
                        onClick={() => void refreshMallShelf()}
                      >
                        <RefreshCw size="0.95em" />
                        <span>刷新货架</span>
                        <small>{freeLeft > 0 ? `今日免费 ${freeLeft}/${MALL_FREE_REFRESH_PER_DAY} 次` : `今日免费已用完 · ${MALL_REFRESH_TICKET_COST} 券/次`}</small>
                        <i>R</i>
                      </button>
                    </div>
                    <div className={styles.mallTabs} role="tablist">
                      {MALL_TABS.map((t, i) => (
                        <button
                          key={t}
                          type="button"
                          role="tab"
                          aria-selected={i === tabIdx}
                          className={`${styles.mallTab} ${i === tabIdx ? styles.mallTabOn : ""}`}
                          onClick={() => setTab(i)}
                        >
                          {t}
                          <small>{mallShelf ? mallShelf[t].length : 0}</small>
                        </button>
                      ))}
                    </div>
                    <div className={styles.mallTabDesc}>{MALL_TAB_DESC[tab]}</div>
                    {offers.length === 0 ? (
                      <p className={styles.emptyText}>本分区今日暂无可售商品，点右上角「刷新货架」换一批。</p>
                    ) : (
                      <div className={styles.mallGrid}>
                        {offers.map((offer, i) => {
                          const selected = panel.cursor === i;
                          const bought = mallDay.bought.includes(offer.id);
                          const goldShort = offer.gold != null && s.money < offer.gold;
                          const couponShort = couponTickets < offer.tickets;
                          return (
                            <div
                              key={offer.id}
                              data-km-cursor={selected ? "1" : undefined}
                              data-km-offer={offer.id}
                              data-km-bought={bought ? "1" : undefined}
                              className={`${styles.mallCard} ${selected ? styles.mallCardOn : ""} ${offer.gold == null ? styles.mallCardCouponOnly : ""} ${bought ? styles.mallCardSold : ""}`}
                              onClick={() => selectOffer(i)}
                            >
                              <div className={styles.mallArt}>
                                {artOf(offer)}
                                {offer.tier > 0 && <span className={styles.mallTier}>{offer.tier} 档</span>}
                                {bought && <span className={styles.mallSoldBadge}>已购买</span>}
                              </div>
                              <div className={styles.mallName}>{offer.label}</div>
                              <div className={styles.mallDesc}>{offer.desc}</div>
                              {bought ? (
                                <div className={styles.mallBought}>已购买 · 本货架限购一次</div>
                              ) : (
                                <div className={styles.mallPrices}>
                                  {offer.gold != null ? (
                                    <button
                                      type="button"
                                      className={`${styles.mallBuy} ${styles.mallBuyGold} ${goldShort ? styles.mallBuyShort : ""}`}
                                      onClick={(e) => { e.stopPropagation(); selectOffer(i); void buyMallOffer(offer.id, "gold"); }}
                                    >
                                      <Money kind="gold" amount={offer.gold} /><small>J</small>
                                    </button>
                                  ) : (
                                    <span className={styles.mallNoGold}>高于城镇等级 · 仅券购</span>
                                  )}
                                  <button
                                    type="button"
                                    className={`${styles.mallBuy} ${styles.mallBuyCoupon} ${couponShort ? styles.mallBuyShort : ""}`}
                                    onClick={(e) => { e.stopPropagation(); selectOffer(i); void buyMallOffer(offer.id, "coupon"); }}
                                  >
                                    <Money kind="coupon" amount={offer.tickets} /><small>L</small>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {panel.note && <div className={styles.mallNote}>提示：<b>{panel.note}</b></div>}
                    <p className={styles.partyHint}>每件商品每货架限购一次，刷新货架后重置　Q/E 切换分区　W/S/A/D 选商品　J 金购买　L 券购买　R 刷新货架　K 返回</p>
                  </div>
                );
              })()}

              {panel.kind === "party" && (
                <div className={styles.panelBody} data-km-scroll="1">
                  {s.party.map((m, i) => (
                    <div
                      key={m.key}
                      data-km-cursor={panel.stage !== "item" && panel.cursor === i ? "1" : undefined}
                      className={`${styles.partyRow} ${panel.stage !== "item" && panel.cursor === i ? styles.rowOn : ""} ${panel.drag === i ? styles.partyPicked : ""}`}
                      onClick={() => {
                        if (panel.stage === "item") {
                          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, drag: i } } : prev);
                          return;
                        }
                        // 触屏：已拿起武将时点另一行即移动过去；未拿起时点行 = 选中并拿起。
                        if (panel.drag != null) {
                          if (panel.drag === i) {
                            mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, drag: null } } : prev);
                            return;
                          }
                          mutate((prev) => {
                            if (!prev.panel || prev.panel.drag == null) return prev;
                            const from = prev.panel.drag;
                            const party = prev.party.slice();
                            const [picked] = party.splice(from, 1);
                            party.splice(i, 0, picked);
                            return { ...prev, party, panel: { ...prev.panel, drag: i, cursor: i } };
                          });
                          return;
                        }
                        mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev);
                        fireKey("KeyJ");
                      }}
                    >
                      <span>{i + 1}</span>
                      <b>{panel.drag === i ? "◆ " : ""}{m.name}{starText(m.star)} <i className={styles.rarityBadge} data-rarity={rarityOfStats(data.characters.get(m.name)?.stats)}>{rarityOfStats(data.characters.get(m.name)?.stats)}</i>{i === 0 ? "（队长）" : ""}</b>
                      <span>Lv {m.level}</span>
                      <span>{m.hp} / {m.maxHp}</span>
                      <span>{m.dead ? "重伤" : "可战"}</span>
                    </div>
                  ))}
                  {s.party.length === 0 && <p className={styles.emptyText}>尚无武将</p>}
                  <div className={styles.invTitle}>待命武将（{s.reserve.length}）　Tab 切换</div>
                  {panel.stage === "item" && s.reserve.length > 0 ? (
                    s.reserve.map((m, i) => (
                      <div
                        key={m.key}
                        data-km-cursor={panel.cursor === i ? "1" : undefined}
                        className={`${styles.partyRow} ${panel.cursor === i ? styles.rowOn : ""}`}
                        onClick={() => {
                          mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev);
                          fireKey("KeyJ");
                        }}
                      >
                        <span>{i + 1}</span>
                        <b>{m.name}{starText(m.star)} <i className={styles.rarityBadge} data-rarity={rarityOfStats(data.characters.get(m.name)?.stats)}>{rarityOfStats(data.characters.get(m.name)?.stats)}</i></b>
                        <span>Lv {m.level}</span>
                        <span>{m.hp} / {m.maxHp}</span>
                        <span>待命</span>
                      </div>
                    ))
                  ) : (
                    <p className={styles.emptyText}>{s.reserve.length === 0 ? "暂无待命武将（顶部「召唤」常驻招募可获得）" : "按 Tab 进入待命列表，与出战位互换"}</p>
                  )}
                  <p className={styles.partyHint}>
                    {panel.stage === "item"
                      ? `W/S 选待命武将　A/D 选替换位（${s.party[panel.drag ?? 0]?.name ?? "—"}）　J 互换　Tab 返回`
                      : panel.drag != null
                        ? "W/S 移动位置　J 放下　行首位为队长"
                        : "W/S 选择　J 拿起调整顺序　Tab 待命武将　行首位为队长"}
                  </p>
                </div>
              )}

              {panel.kind === "inventory" && (() => {
                const memberIdx = clamp(panel.member ?? 0, 0, Math.max(0, s.party.length - 1));
                const m = s.party[memberIdx];
                const bag = normalizeBag(m?.bag);
                if (panel.stage === "transfer" && panel.item) {
                  const targets = s.party.map((_, i) => i).filter((i) => i !== memberIdx);
                  const cursor = clamp(panel.cursor, 0, Math.max(0, targets.length - 1));
                  return (
                    <div className={styles.panelBody} data-km-scroll="1">
                      <div className={styles.invTitle}>
                        {m?.name} 的「{panel.item}」· 选择接收武将（转交 1 个）
                      </div>
                      {targets.length === 0 && <p className={styles.emptyText}>没有其他武将可转交</p>}
                      {targets.map((partyIdx, i) => {
                        const t = s.party[partyIdx];
                        if (!t) return null;
                        return (
                          <div
                            key={t.key}
                            data-km-cursor={cursor === i ? "1" : undefined}
                            className={`${styles.partyRow} ${cursor === i ? styles.rowOn : ""}`}
                            onClick={() => {
                              mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev);
                              fireKey("KeyJ");
                            }}
                          >
                            <span>{partyIdx + 1}</span>
                            <b>{t.name}{starText(t.star)}</b>
                            <span>物品 {normalizeBag(t.bag).length}/{BAG_SIZE} 格</span>
                            <span>{t.dead ? "阵亡" : "存活"}</span>
                          </div>
                        );
                      })}
                      <small>W/S 选择接收武将　J 确认转交　K 返回物品</small>
                    </div>
                  );
                }
                if (panel.stage === "target" && panel.item) {
                  const item = data.items.get(panel.item);
                  const kind = itemEffectKind(item);
                  const targets = item ? itemTargetsOf(s.party, item) : [];
                  const cursor = clamp(panel.cursor, 0, Math.max(0, targets.length - 1));
                  return (
                    <div className={styles.panelBody} data-km-scroll="1">
                      <div className={styles.invTitle}>
                        {panel.item} · {kind === "revive" ? "选择要复活的武将" : "选择使用对象"}
                      </div>
                      {targets.length === 0 && <p className={styles.emptyText}>没有可使用的对象</p>}
                      {targets.map((partyIdx, i) => {
                        const t = s.party[partyIdx];
                        if (!t) return null;
                        return (
                          <div
                            key={t.key}
                            data-km-cursor={cursor === i ? "1" : undefined}
                            className={`${styles.partyRow} ${cursor === i ? styles.rowOn : ""}`}
                            onClick={() => {
                              mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev);
                              fireKey("KeyJ");
                            }}
                          >
                            <span>{partyIdx + 1}</span>
                            <b>{t.name}{starText(t.star)}</b>
                            <span>Lv {t.level}</span>
                            <span>兵 {t.hp} / {t.maxHp}</span>
                            <span>{t.dead ? "阵亡" : "存活"}</span>
                          </div>
                        );
                      })}
                      <small>W/S 选择对象　J 使用　K 返回物品</small>
                    </div>
                  );
                }
                return (
                  <div className={styles.panelBody} data-km-scroll="1">
                    <div className={styles.moneyLine}>所持 <Money amount={s.money} /></div>
                    <div className={styles.memberTabs}>
                      {s.party.map((member, i) => (
                        <span
                          key={member.key}
                          role="button"
                          tabIndex={0}
                          className={memberIdx === i ? styles.tabOn : undefined}
                          onClick={() => mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, member: i, cursor: 0, stage: undefined, item: null } } : prev)}
                        >{member.name}</span>
                      ))}
                      <small>A/D 切换武将</small>
                    </div>
                    {!m ? <p className={styles.emptyText}>尚无武将</p> : (
                      <>
                        <div className={styles.invTitle}>{m.name} 的随身物品（{bag.length}/{BAG_SIZE} 格）</div>
                        {bag.map((it, i) => (
                          <div
                            key={it.name}
                            data-km-cursor={panel.cursor === i ? "1" : undefined}
                            className={`${styles.listRow} ${panel.cursor === i ? styles.rowOn : ""}`}
                            onClick={() => {
                              mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev);
                              fireKey("KeyJ");
                            }}
                          >
                            <span>{it.name}{shopBasePrice(data, it.name) > 0 ? `（原价 ${shopBasePrice(data, it.name)} 金）` : ""}</span><span>× {it.count}</span>
                          </div>
                        ))}
                        {bag.length === 0 && <p className={styles.emptyText}>该武将囊中空空</p>}
                        <small>W/S 选择　J 使用（单品道具先选武将）　L 转交　K 返回</small>
                      </>
                    )}
                  </div>
                );
              })()}

              {panel.kind === "equipment" && (
                <div className={styles.panelBody} data-km-scroll="1">
                  <div className={styles.memberTabs}>
                    {s.party.map((m, i) => (
                      <span
                        key={m.key}
                        role="button"
                        tabIndex={0}
                        className={(panel.member ?? 0) === i ? styles.tabOn : undefined}
                        onClick={() => mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, member: i, cursor: 0 } } : prev)}
                      >{m.name}</span>
                    ))}
                    <small>A/D 切换</small>
                  </div>
                  {(() => {
                    const m = s.party[panel.member ?? 0];
                    if (!m) return <p className={styles.emptyText}>尚无武将</p>;
                    return (
                      <>
                        <div className={styles.invTitle}>已装备（选择后按 J 卸下）</div>
                        {Array.from({ length: EQUIP_SLOT_COUNT }, (_, slot) => {
                          const name = m.equipment[slot];
                          const e = name ? data.equipment.get(name) : null;
                          return (
                            <div
                              key={slot}
                              data-km-cursor={panel.cursor === slot ? "1" : undefined}
                              className={`${styles.listRow} ${panel.cursor === slot ? styles.rowOn : ""}`}
                              onClick={() => {
                                mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: slot } } : prev);
                                fireKey("KeyJ");
                              }}
                            >
                              <span>{EQUIP_TYPE_LABELS[slot]}</span>
                              <b>{name ? `${name}${e ? `（${equipSummary(e)} · 原价 ${e.price} 金）` : ""}` : "—"}</b>
                              <span>{name ? "J 卸下" : ""}</span>
                            </div>
                          );
                        })}
                        <p className={styles.formationHint}>可用武器：{weaponTypeNames(data.characters.get(m.name)?.weapon ?? 0)}</p>
                        <div className={styles.invTitle}>可装备（J 装备）</div>
                        {equipmentInv.map((it, i) => {
                          const idx = EQUIP_SLOT_COUNT + i;
                          const e = data.equipment.get(it.name);
                          return (
                            <div
                              key={it.name}
                              data-km-cursor={panel.cursor === idx ? "1" : undefined}
                              className={`${styles.listRow} ${panel.cursor === idx ? styles.rowOn : ""}`}
                              onClick={() => {
                                mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: idx } } : prev);
                                fireKey("KeyJ");
                              }}
                            >
                              <span>{it.name}{e && e.price > 0 ? `（原价 ${e.price} 金）` : ""}</span>
                              <em>{e ? equipSummary(e) : ""}</em>
                              <span>× {it.count}</span>
                            </div>
                          );
                        })}
                        {equipmentInv.length === 0 && <p className={styles.emptyText}>没有可换装备</p>}
                        <small>W/S 选择　J 装备 / 卸下　A/D 切换武将　K 返回</small>
                      </>
                    );
                  })()}
                </div>
              )}

              {panel.kind === "skills" && (() => {
                const skills = adviser ? memberSkillsAtLevel(adviser, s.level) : [];
                return (
                  <div className={styles.panelBody} data-km-scroll="1">
                    <div className={styles.moneyLine}>
                      军师 <b>{adviser ? adviser.name : "未设置"}</b>
                    </div>
                    <div className={styles.menuSkillHead}>
                      <span>剩余 SP</span><b>{s.mp} / {spMax}</b>
                    </div>
                    {skills.length > 0 ? (
                      <div className={styles.menuSkillGrid}>
                        {skills.map((name, i) => (
                          <div key={name} data-km-cursor={panel.cursor === i ? "1" : undefined} className={`${styles.menuSkillCell} ${panel.cursor === i ? styles.rowOn : ""}`} role="button" tabIndex={0} onClick={() => mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev)}>
                            <span>{panel.cursor === i ? "◆ " : ""}{name}</span>
                            <em>SP {data.skills.get(name)?.cost ?? 0}</em>
                          </div>
                        ))}
                      </div>
                    ) : <p className={styles.emptyText}>尚未习得计策</p>}
                  </div>
                );
              })()}

              {panel.kind === "formations" && (() => {
                const owned = learnedFormationsAtLevel(data.content, s.level, s.formation);
                const aliveCount = s.party.filter((m) => !m.dead && m.hp > 0).length;
                return (
                  <div className={styles.panelBody} data-km-scroll="1">
                    <div className={styles.moneyLine}>当前阵形 <b>{s.formation}</b><span className={styles.formationHint}>J 变阵</span></div>
                    <div className={styles.menuSkillHead}>
                      <span>剩余 SP</span><b>{s.mp} / {spMax}</b>
                    </div>
                    <div className={styles.formationGrid}>
                      {owned.map((name, i) => {
                        const f = data.formations.get(name);
                        const cost = Math.max(0, f?.cost ?? 0);
                        const active = name === s.formation;
                        const short = !active && cost > s.mp;
                        // 原版 FormationCommand：不满 5 人只认默认阵形。
                        const few = !active && !short && aliveCount < 5 && name !== data.content.start.defaultFormation;
                        return (
                          <div key={name} data-km-cursor={panel.cursor === i ? "1" : undefined} className={`${styles.formationCard} ${panel.cursor === i ? styles.rowOn : ""} ${short || few ? styles.formationShort : ""}`}
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: i } } : prev);
                            fireKey("KeyJ");
                          }}
                        >
                            <div>
                              <strong>{name}</strong>
                              <span>{active ? "使用中" : short ? `SP 不足 ${cost}` : few ? "人数不足 需 5 人" : cost > 0 ? `J 布阵 ${cost} SP` : "J 布阵"}</span>
                            </div>
                            <small>{formationEffectText(f)}</small>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {panel.kind === "story" && (
                <div className={styles.panelBody}>
                  {s.log.slice(-30).map((line, i) => <p key={i} className={styles.storyLine}>{line}</p>)}
                  <p className={styles.storyLine}>旗号：{chapterName(s.chapter)} · {sceneLabel(scene)}</p>
                </div>
              )}

              {(panel.kind === "save" || panel.kind === "load") && (
                <div className={styles.panelBody}>
                  {[0, 1, 2].map((slot) => (
                    <div
                      key={slot}
                      data-km-cursor={panel.cursor === slot ? "1" : undefined}
                      className={`${styles.saveRow} ${panel.cursor === slot ? styles.rowOn : ""}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        mutate((prev) => prev.panel ? { ...prev, panel: { ...prev.panel, cursor: slot } } : prev);
                        fireKey("KeyJ");
                      }}
                    >
                      <span>存档 {slot + 1}</span>
                      <b>{saveLabel(savesRef.current[slot])}</b>
                    </div>
                  ))}
                </div>
              )}

              {panel.kind === "settings" && (
                <div className={styles.panelBody}>
                  <div className={styles.settingRow} role="button" tabIndex={0} onClick={() => mutate((prev) => ({ ...prev, speed: prev.speed >= 2 ? 0.75 : prev.speed + 0.25 }))}><span>文字速度</span><b>{s.speed.toFixed(2)}×</b></div>
                  <p className={styles.emptyText}>J / W / S 调整</p>
                  <div className={styles.settingRow}><span>操作</span><b>WASD · J · K</b></div>
                </div>
              )}
            </div>
          </div>
        )}

        {s.shop && (() => {
          const mode = s.shop.mode ?? "buy";
          const sellList = shopSellListOf(data, s.party);
          return (
            <div className={styles.panelLayer}>
              <div className={styles.shopBox}>
                <div className={styles.panelHead}><h2>{s.shop.title}</h2><span>所持 <Money amount={s.money} />{activity ? <> · {activity.couponName} <Money kind="coupon" amount={couponTickets} /></> : ""}</span></div>
                <div className={styles.memberTabs}>
                  <span
                    role="button"
                    tabIndex={0}
                    className={mode === "buy" ? styles.tabOn : undefined}
                    onClick={() => { if (mode !== "buy") mutate((prev) => prev.shop ? { ...prev, shop: { ...prev.shop, mode: "buy", cursor: 0, note: null } } : prev); }}
                  >购买</span>
                  <span
                    role="button"
                    tabIndex={0}
                    className={mode === "sell" ? styles.tabOn : undefined}
                    onClick={() => { if (mode !== "sell") mutate((prev) => prev.shop ? { ...prev, shop: { ...prev.shop, mode: "sell", sellCursor: 0, note: null } } : prev); }}
                  >出售随身物品</span>
                  <small>A/D 切换　J 确认　K {mode === "sell" ? "返回购买" : "离开"}</small>
                </div>
                <div className={styles.panelBody} data-km-scroll="1">
                  {mode === "buy" ? s.shop.items.map((it, i) => (
                    <div
                      key={it.name}
                      data-km-cursor={s.shop?.cursor === i ? "1" : undefined}
                      className={`${styles.listRow} ${s.shop?.cursor === i ? styles.rowOn : ""}`}
                      onClick={() => {
                        mutate((prev) => prev.shop ? { ...prev, shop: { ...prev.shop, cursor: i } } : prev);
                        fireKey("KeyJ");
                      }}
                    >
                      <span>{it.name}{data.equipment.get(it.name) ? `（${equipSummary(data.equipment.get(it.name))}）` : ""}</span><span>原价 {it.price} 金</span>
                    </div>
                  )) : sellList.length > 0 ? sellList.map((entry, i) => (
                    <div
                      key={`${entry.member}-${entry.name}`}
                      data-km-cursor={(s.shop?.sellCursor ?? 0) === i ? "1" : undefined}
                      className={`${styles.listRow} ${(s.shop?.sellCursor ?? 0) === i ? styles.rowOn : ""}`}
                      onClick={() => {
                        mutate((prev) => prev.shop ? { ...prev, shop: { ...prev.shop, mode: "sell", sellCursor: i } } : prev);
                        fireKey("KeyJ");
                      }}
                    >
                      <span>{s.party[entry.member]?.name ?? ""} · {entry.name} × {entry.count}</span><span>原价 {entry.origPrice} 金　售价 <Money amount={entry.price} /></span>
                    </div>
                  )) : <p className={styles.emptyText}>武将身上没有可出售的物品</p>}
                  {s.shop.note && <p className={styles.vendorNote}>{s.shop.note}</p>}
                </div>
                <div className={styles.panelFoot}>
                  {mode === "buy" ? "J 购买　A/D 出售随身物品　K 离开" : "出售价 = 原价 30%　W/S 选择　J 出售 1 件　K 返回购买"}
                </div>
              </div>
            </div>
          );
        })()}

        {s.coupon && (
          <div className={styles.panelLayer}>
            <div className={`${styles.shopBox} ${styles.couponBox}`}>
              <div className={styles.panelHead}>
                <h2>{sceneLabel(s.scene) || "徐州券房"}</h2>
                <span>所持 <Money amount={s.money} />{activity ? <> · {activity.couponName} <Money kind="coupon" amount={couponTickets} /></> : ""}</span>
              </div>
              <div className={`${styles.panelBody} ${styles.couponColumns}`}>
                {!activity ? (
                  <p className={styles.emptyText}>
                    券房只接待登录将军。请先<a className={styles.vendorLogin} href="/login">登录</a>后再来交易。
                  </p>
                ) : activity.status !== "active" ? (
                  <p className={styles.emptyText}>
                    当前不在孔明传活动期（{activity.status === "pending" ? "尚未开始" : activity.status === "ended" ? "已结束" : "未开启"}）。
                  </p>
                ) : (
                  <>
                    <section className={`${styles.couponColumn} ${s.coupon!.tab === "coupon" ? styles.couponColumnOn : ""}`}>
                      <header>
                        <h3>活动券换金</h3>
                        <p>本期 {activity.couponName} · 现有 <Money kind="coupon" amount={couponTickets} /></p>
                      </header>
                      {couponGoldOffers.map((offer, index) => (
                        <button
                          key={`coupon-${index}`}
                          type="button"
                          className={`${styles.couponOffer} ${s.coupon!.tab === "coupon" && s.coupon!.tickets === index ? styles.couponOfferOn : ""}`}
                          disabled={s.coupon!.busy || couponTickets < offer.tickets}
                          onClick={() => {
                            mutate((prev) => prev.coupon ? {
                              ...prev,
                              coupon: { ...prev.coupon, tab: "coupon", tickets: index, note: null },
                            } : prev);
                            void redeemCouponsAtVendor(index);
                          }}
                        >
                          <span><Money kind="coupon" amount={offer.tickets} /> {activity.couponName}</span>
                          <b><Money amount={offer.gold} /></b>
                          <small>{couponTickets < offer.tickets ? "券不足" : "点击兑换"}</small>
                        </button>
                      ))}
                    </section>

                    <section className={`${styles.couponColumn} ${s.coupon!.tab === "tcr" ? styles.couponColumnOn : ""}`}>
                      <header>
                        <h3>金换 tcr</h3>
                        <p>现有 <Money amount={s.money} /> · 今日可用 <Money amount={s.coupon!.dailyGoldLeft} /></p>
                      </header>
                      {goldTcrOffers.map((offer, index) => (
                        <button
                          key={`tcr-${index}`}
                          type="button"
                          className={`${styles.couponOffer} ${s.coupon!.tab === "tcr" && s.coupon!.gold === index ? styles.couponOfferOn : ""}`}
                          disabled={
                            s.coupon!.busy ||
                            s.money < offer.gold ||
                            s.coupon!.dailyGoldLeft < offer.gold
                          }
                          onClick={() => {
                            mutate((prev) => prev.coupon ? {
                              ...prev,
                              coupon: { ...prev.coupon, tab: "tcr", gold: index, note: null },
                            } : prev);
                            void exchangeTcrAtVendor(index);
                          }}
                        >
                          <span><Money amount={offer.gold} /></span>
                          <b>{offer.tcr} tcr</b>
                          <small>{s.coupon!.dailyGoldLeft < offer.gold ? "超出今日上限" : "点击兑换"}</small>
                        </button>
                      ))}
                    </section>
                    <p className={styles.couponCurrencyNote}>
                      交易货币：<Money kind="coupon" amount={couponTickets} /> · <Money amount={s.money} />；<Money amount={goldPerTcr} /> = 1 tcr，到账后 {tcrValidDays} 天有效。
                      <br />
                      本档活动累计：充值（券换金）<Money amount={s.activityRechargeGold ?? 0} /> · 消费（金币交易）<Money amount={s.activityConsumeGold ?? 0} />
                    </p>
                  </>
                )}
                {s.coupon.note && <p className={styles.vendorNote}>{s.coupon.note}</p>}
              </div>
              <div className={styles.panelFoot}>K 离开　点击商品成交</div>
            </div>
          </div>
        )}

        {s.room && (() => {
          const r = s.room;
          const member = s.party[r.member] ?? s.party[0];
          const bag = normalizeBag(member?.bag);
          return (
            <div className={styles.panelLayer}>
              <div className={`${styles.shopBox} ${styles.couponBox}`}>
                <div className={styles.panelHead}>
                  <h2>券房 · 寄存柜台</h2>
                  <span>寄存 {s.storage.length} 件 · 常驻招募请从顶部「召唤」进入</span>
                </div>
                <div className={styles.memberTabs}>
                  <span
                    className={r.storageMode === "deposit" ? styles.tabOn : undefined}
                    onClick={() => mutate((prev) => prev.room ? { ...prev, room: { ...prev.room, storageMode: "deposit", cursor: 0, note: null } } : prev)}
                  >寄存物品</span>
                  <span
                    className={r.storageMode === "withdraw" ? styles.tabOn : undefined}
                    onClick={() => mutate((prev) => prev.room ? { ...prev, room: { ...prev.room, storageMode: "withdraw", cursor: 0, note: null } } : prev)}
                  >取回物品</span>
                  <small>A/D 切换页签　K 离开</small>
                </div>
                {r.storageMode === "deposit" ? (
                  <div className={styles.panelBody} data-km-scroll="1">
                    <div className={styles.memberTabs}>
                      {s.party.map((m, i) => (
                        <span
                          key={m.key}
                          role="button"
                          tabIndex={0}
                          className={r.member === i ? styles.tabOn : undefined}
                          onClick={() => mutate((prev) => prev.room ? { ...prev, room: { ...prev.room, member: i, cursor: 0, note: null } } : prev)}
                        >{m.name}</span>
                      ))}
                      <small>Q/E 切换武将</small>
                    </div>
                    {!member ? <p className={styles.emptyText}>尚无武将</p> : bag.length === 0 ? (
                      <p className={styles.emptyText}>{member.name} 的随身物品栏为空</p>
                    ) : bag.map((it, i) => (
                      <div
                        key={it.name}
                        data-km-cursor={r.cursor === i ? "1" : undefined}
                        style={{ paddingRight: 72 }}
                        className={`${styles.listRow} ${r.cursor === i ? styles.rowOn : ""}`}
                        onClick={() => depositToStorage(r.member, i)}
                      >
                        <span>{it.name}{shopBasePrice(data, it.name) > 0 ? `（原价 ${shopBasePrice(data, it.name)} 金）` : ""}</span><span>× {it.count}　寄存 1 件</span>
                      </div>
                    ))}
                    {r.note && <p className={styles.vendorNote}>{r.note}</p>}
                  </div>
                ) : (
                  <div className={styles.panelBody} data-km-scroll="1">
                    {s.storage.length === 0 ? <p className={styles.emptyText}>寄存处空空如也</p> : s.storage.map((it, i) => (
                      <div
                        key={`${it.name}-${i}`}
                        data-km-cursor={r.cursor === i ? "1" : undefined}
                        style={{ paddingRight: 72 }}
                        className={`${styles.listRow} ${r.cursor === i ? styles.rowOn : ""}`}
                        onClick={() => withdrawFromStorage(i)}
                      >
                        <span>{it.name}{shopBasePrice(data, it.name) > 0 ? `（原价 ${shopBasePrice(data, it.name)} 金）` : ""}</span><span>× {it.count}　取回 1 件</span>
                      </div>
                    ))}
                    {r.note && <p className={styles.vendorNote}>{r.note}</p>}
                  </div>
                )}
                <div className={styles.panelFoot}>
                  {r.storageMode === "deposit"
                    ? "Q/E 切换武将　W/S 选择物品　J 寄存 1 件　A/D 切换页签　K 离开"
                    : "W/S 选择物品　J 取回 1 件　A/D 切换页签　K 离开"}
                </div>
              </div>
            </div>
          );
        })()}

        {s.dialogue && (
          <div
            className={styles.dialogueLayer}
            onClick={(e) => {
              // 必须用 click（而不是 pointerdown）：pointerdown 会立刻卸载对话框，触屏随后合成的 click
              // 会落到下层底部功能栏/按钮上，导致讲完台词时误开存档等面板、战斗开始后被盖住像卡死。
              e.stopPropagation();
              if (!s.dialogue?.ask) finishDialogue(true);
            }}
          >
            <div className={styles.dialogueBox} />
            {showDialoguePortrait && (
              <div className={styles.dialoguePortrait}>
                <img
                  className={styles.dialogueFace}
                  src={dialogueFace ?? "/game-assets/kongming/ui/DialogueDefault.png"}
                  alt=""
                  onError={(event) => {
                    const fallback = "/game-assets/kongming/ui/DialogueDefault.png";
                    if (!event.currentTarget.src.endsWith(fallback)) event.currentTarget.src = fallback;
                  }}
                />
                <img className={styles.dialogueFaceBoard} src="/game-assets/kongming/ui/DialogueBoard.png" alt="" />
              </div>
            )}
            {s.dialogue.name && <div className={styles.dialogueName}>{s.dialogue.name}</div>}
            <div className={`${styles.dialogueTextBox} ${showDialoguePortrait ? "" : styles.noPortrait}`}>
              <p className={styles.dialogueText}>{renderCurrencyText(s.dialogue.text)}</p>
              {s.dialogue.ask && (
                <div className={styles.choices}>
                  {["是", "否"].map((label, i) => (
                    <span
                      key={label}
                      role="button"
                      tabIndex={0}
                      className={s.dialogue?.choice === i ? styles.choiceOn : undefined}
                      onClick={(e) => { e.stopPropagation(); finishDialogue(i === 0); }}
                    >
                      {s.dialogue?.choice === i ? "◆ " : ""}{renderCurrencyText(label)}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {!s.dialogue.ask && (
              <div className={styles.dialogueNext}>
                <img src="/game-assets/kongming/ui/DialogueNext.png" alt="" />
              </div>
            )}
          </div>
        )}

        {s.banner && <div className={styles.banner}>{s.banner}</div>}
        {s.toast && <div className={styles.toast}>{s.toast}</div>}
        {/* 战斗画面被剧情黑幕盖住时（Fade(true) 后接续的战斗）允许战斗屏正常显示，避免整屏黑屏无法操作。 */}
        {s.faded && s.screen !== "battle" && <div className={styles.fade} />}
        {sceneLoading && (
          <SceneLoadingOverlay
            sceneName={sceneLoading.name}
            heroName={sceneLoading.heroName}
            profile={sceneLoading.profile}
            model={sceneLoading.model}
          />
        )}
        {battleLoading && (
          <BattleLoadingOverlay
            heroName={battleLoading.heroName}
            profile={battleLoading.profile}
            model={battleLoading.model}
            enemyName={battleLoading.enemyName}
            enemyCount={battleLoading.enemyCount}
          />
        )}
        <BattleStartWipe active={battleStartWipe} />
        {(s.screen === "field" || s.screen === "battle" || s.screen === "title" || s.screen === "prologue") && !s.hanjuScene && (
          <div className={styles.touchControls} data-touch={touchMode ? "1" : "0"} data-panel={s.panel ? "1" : "0"}>
            {(s.screen === "field" || s.screen === "battle" || s.screen === "title") && (
              <div className={styles.touchDpad}>
                {(s.screen !== "title" || s.panel) && <button type="button" aria-label="向上" className={`${styles.touchKey} ${styles.touchUp}`} onPointerDown={(e) => virtualPress(e, "KeyW", true)} onPointerUp={stopVirtual} onPointerLeave={stopVirtual} onPointerCancel={stopVirtual}>W</button>}
                <button type="button" aria-label="向左" className={`${styles.touchKey} ${styles.touchLeft}`} onPointerDown={(e) => virtualPress(e, "KeyA", true)} onPointerUp={stopVirtual} onPointerLeave={stopVirtual} onPointerCancel={stopVirtual}>A</button>
                {(s.screen !== "title" || s.panel) && <button type="button" aria-label="向下" className={`${styles.touchKey} ${styles.touchDown}`} onPointerDown={(e) => virtualPress(e, "KeyS", true)} onPointerUp={stopVirtual} onPointerLeave={stopVirtual} onPointerCancel={stopVirtual}>S</button>}
                <button type="button" aria-label="向右" className={`${styles.touchKey} ${styles.touchRight}`} onPointerDown={(e) => virtualPress(e, "KeyD", true)} onPointerUp={stopVirtual} onPointerLeave={stopVirtual} onPointerCancel={stopVirtual}>D</button>
              </div>
            )}
            {virtualExtras.length > 0 && (
              <div className={styles.touchExtras}>
                {virtualExtras.map((k) => (
                  <button
                    key={k.code}
                    type="button"
                    aria-label={`${k.sub} ${k.label}`}
                    className={`${styles.touchKey} ${styles.touchExtraKey}`}
                    onPointerDown={(e) => virtualPress(e, k.code)}
                  >
                    {k.label}<small>{k.sub}</small>
                  </button>
                ))}
              </div>
            )}
            <div className={styles.touchActions}>
              <button type="button" aria-label="确认" className={`${styles.touchKey} ${styles.touchJ}`} onPointerDown={(e) => virtualPress(e, "KeyJ")}>J<small>{s.screen === "title" ? "确认" : s.screen === "prologue" ? "继续" : "确认"}</small></button>
              {(s.screen !== "title" || s.panel) && (
                <button type="button" aria-label="取消" className={`${styles.touchKey} ${styles.touchK}`} onPointerDown={(e) => virtualPress(e, "KeyK")}>K<small>{s.screen === "prologue" ? "跳过" : "取消"}</small></button>
              )}
            </div>
          </div>
        )}
      </div>
      {!s.hanjuScene && (
        <button type="button" className={styles.fullscreenToggle} onClick={() => void toggleFullscreen()}>
          {fullscreenView ? "退出全屏" : "全屏"}
        </button>
      )}
      </div>
      {activity ? (
        <div className={styles.couponWrap}>
          <KongmingCouponPanel
            activity={activity}
            couponGoldOffers={couponGoldOffers}
            onGold={receiveGold}
          />
        </div>
      ) : null}
    </div>
  );
}
