/**
 * 限时活动「半熟英雄」规则（纯函数，无 React 依赖，可单测）。
 *
 * 参考 FC《半熟英雄》的将军队制与攻城战：
 *  - 开局随机点出 3 名武将，每将自带 4 名杂兵（一队 = 主将 + 4 杂兵）；
 *  - 荆州九城沙盘：我方「半熟军」与「全熟军」「夹生军」各据一城，其余六城无主（有乡勇守军）；
 *  - 每回合我方每将可行动一次：移到相邻己方城 / 攻打相邻敌城或无主城 / 休整（+1 杂兵、回复 4 成兵力）；
 *  - 攻城要先击败城中每一名守将（无主城则打退乡勇）；守方享有城防加成（城等级越高越硬）；
 *  - 敌势力回合会自己攻城、占城、互相攻伐，也会来打我方城池（守城战，我方同样吃城防加成）；
 *  - 任意势力占满全部 9 城即获胜；我方失尽全部城池则败北。败将退回最近的己方城池（无城可退则下野）。
 *
 * 存档结构 `HanjuState` 直接写进存档载荷（SavePayload.hanju），读档时经 `normalizeHanjuState` 校验。
 */

export type HanjuFaction = "player" | "full" | "half";
export type HanjuOwner = HanjuFaction | "neutral";
export type HanjuStatus = "playing" | "won" | "lost";

/** 每将最多带的杂兵数（原版「城内自动补满 4 名士兵」）。 */
export const HANJU_SQUAD_MAX = 4;
/** 每个势力开局随机点出的武将数。 */
export const HANJU_GENERALS_PER_FACTION = 3;
export const HANJU_FACTION_ORDER: HanjuFaction[] = ["player", "full", "half"];
export const HANJU_FACTION_NAMES: Record<HanjuFaction, string> = {
  player: "半熟军",
  full: "全熟军",
  half: "夹生军",
};
export const HANJU_OWNER_NAMES: Record<HanjuOwner, string> = {
  ...HANJU_FACTION_NAMES,
  neutral: "无主",
};

/** 通关奖励（本期首次占满全部城池发放一次，同黄巾起义口径）。 */
export const HANJU_CLEAR_MONEY = 700;
export const HANJU_CLEAR_ITEMS: { name: string; count: number }[] = [
  { name: "金仙丹", count: 1 },
  { name: "招魂丹", count: 2 },
  { name: "银仙丹", count: 2 },
];
/** 玩家首次攻占一座城池的赏金。 */
export const HANJU_CITY_MONEY = 60;

/** 杂兵（每名武将最多带 4 名，数值固定）。 */
export const HANJU_SOLDIER = { hp: 150, atk: 30, def: 10, spd: 30 } as const;
const SOLDIER_POWER = HANJU_SOLDIER.hp * HANJU_SOLDIER.atk;

/* ------------------------------ 荆州九城 ------------------------------ */

export interface HanjuCityDef {
  id: string;
  name: string;
  /** 3×3 沙盘格：col 0→2 左到右，row 0→2 上到下。 */
  col: number;
  row: number;
  /** 城等级 1–3：守方享受 城防 ×(1+0.12×(lv-1)) 兵力、×(1+0.10×(lv-1)) 攻击；守将每折一人降 1 级。 */
  level: number;
}

export const HANJU_CITIES: HanjuCityDef[] = [
  { id: "wuling", name: "武陵", col: 0, row: 0, level: 1 },
  { id: "lingling", name: "零陵", col: 1, row: 0, level: 1 },
  { id: "guiyang", name: "桂阳", col: 2, row: 0, level: 1 },
  { id: "jiangling", name: "江陵", col: 0, row: 1, level: 2 },
  { id: "xiangyang", name: "襄阳", col: 1, row: 1, level: 3 },
  { id: "jiangxia", name: "江夏", col: 2, row: 1, level: 2 },
  { id: "nanyang", name: "南阳", col: 0, row: 2, level: 2 },
  { id: "xinye", name: "新野", col: 1, row: 2, level: 1 },
  { id: "changsha", name: "长沙", col: 2, row: 2, level: 2 },
];

export const HANJU_CITY_BY_ID: Record<string, HanjuCityDef> = Object.fromEntries(
  HANJU_CITIES.map((c) => [c.id, c]),
);

/** 相邻关系：3×3 沙盘上下左右四连通（路网）。 */
export const HANJU_NEIGHBORS: Record<string, string[]> = Object.fromEntries(
  HANJU_CITIES.map((c) => [
    c.id,
    HANJU_CITIES
      .filter((o) => o.id !== c.id && Math.abs(o.col - c.col) + Math.abs(o.row - c.row) === 1)
      .map((o) => o.id),
  ]),
);

/** 三势力开局据点：半熟军 新野 / 全熟军 襄阳 / 夹生军 江夏。 */
export const HANJU_CAPITALS: Record<HanjuFaction, string> = {
  player: "xinye",
  full: "xiangyang",
  half: "jiangxia",
};

/** 无主城池的乡勇数量：城等级 1/2/3 → 4/6/8 名杂兵。 */
export function hanjuMilitiaOf(level: number): number {
  const lv = Math.max(1, Math.min(3, Math.round(Number(level) || 1)));
  return 2 + lv * 2;
}

/** 城防加成：守方（无论敌我）按城等级获得兵力 / 攻击倍率（Lv2 ×1.12/×1.10，Lv3 ×1.24/×1.20）。 */
export function hanjuCityDefBonus(level: number): { hp: number; atk: number } {
  const lv = Math.max(1, Math.min(3, Math.round(Number(level) || 1)));
  return { hp: 1 + 0.12 * (lv - 1), atk: 1 + 0.10 * (lv - 1) };
}

/** 随机武将池剔除名单：杂兵 / 剧情专属 / 重名占位。 */
export const HANJU_EXCLUDED = new Set<string>([
  "兵士", "山贼", "海贼", "盗贼", "黄巾贼", "蛇", "大蛇", "夫人", "神秘将军", "吕虔2", "文聘2",
]);

/* ------------------------------ 状态结构 ------------------------------ */

export interface HanjuGeneral {
  id: string;
  name: string;
  faction: HanjuFaction;
  cityId: string;
  /** 0–4 名杂兵：阵亡不补，休整每回合 +1。 */
  soldiers: number;
  hp: number;
  maxHp: number;
  /** 半熟英雄里的将面数值（由原版武 / 智 / 速折算，见 hanjuGeneralStats）。 */
  str: number;
  ler: number;
  spd: number;
  atk: number;
  def: number;
  /** 本回合已行动（移动 / 攻城 / 休整都算）。 */
  acted: boolean;
  /** false = 败退后无城可退，已下野退出沙盘。 */
  alive: boolean;
}

export interface HanjuCityState {
  id: string;
  owner: HanjuOwner;
  /** 当前城等级 1–3（原版「守将每阵亡一人，城等级降一级」）：被攻破的城防可以越磨越薄。 */
  level: number;
  /** 无主城剩余乡勇数（有主城恒为 0）。 */
  militia: number;
  /** 玩家是否曾占领过（首占赏金只发一次）。 */
  playerCaptured?: boolean;
}

export interface HanjuLogEntry {
  turn: number;
  text: string;
  tone: "good" | "bad" | "info";
}

export interface HanjuSegment {
  /** 守将名；无主城为「XX乡勇」。 */
  defender: string;
  winner: "att" | "def";
  lines: string[];
  attHp: number;
  attMaxHp: number;
  attSoldiers: number;
  defHp: number;
  defMaxHp: number;
  defSoldiers: number;
}

export interface HanjuBattleReport {
  attackerName: string;
  attackerFaction: HanjuFaction;
  defenderFaction: HanjuOwner;
  cityId: string;
  cityName: string;
  cityLevel: number;
  segments: HanjuSegment[];
  captured: boolean;
  /** 玩家首占该城得的赏金（非首占 / AI 占城为 0）。 */
  money: number;
  title: string;
  summary: string;
}

export interface HanjuState {
  v: 1;
  /** 活动期号（与千层塔 / 黄巾起义同一套 14 天周期）。 */
  season: string;
  seed: number;
  turn: number;
  status: HanjuStatus;
  cities: HanjuCityState[];
  generals: HanjuGeneral[];
  log: HanjuLogEntry[];
  /** 本期通关奖励是否已发放。 */
  rewardClaimed?: boolean;
  /** 最近一场待确认的战报（面板里以战报卡展示，确认后清空）。 */
  report?: HanjuBattleReport | null;
}

export interface HanjuChar {
  name: string;
  str: number;
  ler: number;
  spd: number;
}

/* ------------------------------ 随机数 ------------------------------ */

function clampNum(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

/** FNV-1a：把期号 / 种子文本散列成 32 位种子。 */
export function hanjuHashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32：小而稳定的确定性随机数发生器。 */
function mulberry32(seed: number): () => number {
  let a = (seed || 1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ------------------------------ 将面数值 ------------------------------ */

export interface HanjuStatBlock {
  str: number;
  ler: number;
  spd: number;
  hp: number;
  atk: number;
  def: number;
}

/**
 * 把原版 武 / 智 / 速（30–255）压缩进 175–295：
 * 吕布、关羽这类名将明显更强，但随机到偏弱的武将也有一战之力（「半熟」也能翻盘）。
 */
export function hanjuGeneralStats(c: HanjuChar): HanjuStatBlock {
  const str = Math.round(150 + clampNum(Number(c.str) || 0, 20, 270) * 0.55);
  const ler = Math.round(150 + clampNum(Number(c.ler) || 0, 20, 270) * 0.55);
  const spd = Math.round(120 + clampNum(Number(c.spd) || 0, 10, 270) * 0.55);
  const maxHp = Math.round(300 + str * 2.2);
  const atk = Math.round(24 + str * 0.85);
  const def = Math.round(14 + (str + ler) * 0.055);
  return { str, ler, spd, hp: maxHp, atk, def };
}

/* ------------------------------ 开局 ------------------------------ */

/** 点将开局：按种子随机抽 9 名武将（三势力轮流各点 3 名），落位三座 capital，各带 4 杂兵。 */
export function createHanjuGame(seed: number, pool: HanjuChar[], season: string): HanjuState {
  const safeSeed = (seed >>> 0) || 1;
  const rng = mulberry32(safeSeed);
  const seen = new Set<string>();
  const candidates: HanjuChar[] = [];
  for (const c of pool ?? []) {
    const name = String(c?.name ?? "").trim();
    if (!name || seen.has(name) || HANJU_EXCLUDED.has(name)) continue;
    seen.add(name);
    candidates.push({ name, str: Number(c.str) || 0, ler: Number(c.ler) || 0, spd: Number(c.spd) || 0 });
  }
  const deck = shuffle(candidates, rng);

  const cities: HanjuCityState[] = HANJU_CITIES.map((def) => {
    const owner = HANJU_FACTION_ORDER.find((f) => HANJU_CAPITALS[f] === def.id) ?? "neutral";
    return {
      id: def.id,
      owner,
      level: def.level,
      militia: owner === "neutral" ? hanjuMilitiaOf(def.level) : 0,
      playerCaptured: false,
    };
  });

  const generals: HanjuGeneral[] = [];
  const picked: Record<HanjuFaction, string[]> = { player: [], full: [], half: [] };
  let idx = 0;
  for (let round = 0; round < HANJU_GENERALS_PER_FACTION; round++) {
    for (const faction of HANJU_FACTION_ORDER) {
      const c = idx < deck.length ? deck[idx] : null;
      idx += 1;
      const name = c?.name ?? `无名将${idx}`;
      const st = c ? hanjuGeneralStats(c) : { str: 200, ler: 200, spd: 200, hp: 740, atk: 194, def: 36 };
      generals.push({
        id: `${faction}-${round}`,
        name,
        faction,
        cityId: HANJU_CAPITALS[faction],
        soldiers: HANJU_SQUAD_MAX,
        hp: st.hp,
        maxHp: st.hp,
        str: st.str,
        ler: st.ler,
        spd: st.spd,
        atk: st.atk,
        def: st.def,
        acted: false,
        alive: true,
      });
      picked[faction].push(name);
    }
  }

  const log: HanjuLogEntry[] = [{
    turn: 1,
    tone: "info",
    text: `点将台：半熟军 点出 ${picked.player.join("、")}；全熟军 点出 ${picked.full.join("、")}；夹生军 点出 ${picked.half.join("、")}。三军各将带 4 名杂兵，抢占荆州九城！`,
  }];

  return {
    v: 1,
    season,
    seed: safeSeed,
    turn: 1,
    status: "playing",
    cities,
    generals,
    log,
    rewardClaimed: false,
    report: null,
  };
}

/* ------------------------------ 查询辅助 ------------------------------ */

export function hanjuCity(state: HanjuState, cityId: string): HanjuCityState | undefined {
  return state.cities.find((c) => c.id === cityId);
}

export function hanjuGeneral(state: HanjuState, id: string): HanjuGeneral | undefined {
  return state.generals.find((g) => g.id === id);
}

export function hanjuCityName(cityId: string): string {
  return HANJU_CITY_BY_ID[cityId]?.name ?? cityId;
}

export function hanjuAdjacent(a: string, b: string): boolean {
  return (HANJU_NEIGHBORS[a] ?? []).includes(b);
}

/** 城中存活的驻守武将（可按势力过滤）。 */
export function hanjuGarrison(state: HanjuState, cityId: string, faction?: HanjuFaction): HanjuGeneral[] {
  return state.generals.filter((g) => g.alive && g.cityId === cityId && (!faction || g.faction === faction));
}

export function hanjuFactionGenerals(state: HanjuState, faction: HanjuFaction): HanjuGeneral[] {
  return state.generals.filter((g) => g.faction === faction);
}

export function hanjuOwnerCounts(state: HanjuState): Record<HanjuOwner, number> {
  const counts: Record<HanjuOwner, number> = { player: 0, full: 0, half: 0, neutral: 0 };
  for (const c of state.cities) counts[c.owner] += 1;
  return counts;
}

/** 某将可攻击的相邻城池（非己方所有）。 */
export function hanjuAttackTargets(state: HanjuState, generalId: string): string[] {
  const g = hanjuGeneral(state, generalId);
  if (!g || !g.alive) return [];
  return (HANJU_NEIGHBORS[g.cityId] ?? []).filter((id) => hanjuCity(state, id)?.owner !== g.faction);
}

/** 某将可移防的相邻己方城池。 */
export function hanjuMoveTargets(state: HanjuState, generalId: string): string[] {
  const g = hanjuGeneral(state, generalId);
  if (!g || !g.alive) return [];
  return (HANJU_NEIGHBORS[g.cityId] ?? []).filter((id) => hanjuCity(state, id)?.owner === g.faction);
}

/** 一队（主将 + 杂兵）的综合战力：兵力 × 攻击 + 杂兵数 × 杂兵战力。 */
export function hanjuSquadPower(g: HanjuGeneral): number {
  return Math.max(0, g.hp) * g.atk + Math.max(0, g.soldiers) * SOLDIER_POWER;
}

/** 攻打某城的胜算估算（0–1，含城防加成；空城 = 1）。 */
export function hanjuAttackOdds(state: HanjuState, generalId: string, cityId: string): number {
  const g = hanjuGeneral(state, generalId);
  const city = hanjuCity(state, cityId);
  const def = HANJU_CITY_BY_ID[cityId];
  if (!g || !g.alive || !city || !def) return 0;
  const att = hanjuSquadPower(g);
  if (att <= 0) return 0;
  const defense = hanjuCityDefensePower(state, cityId);
  if (defense <= 0) return 1;
  return att / (att + defense);
}

export function hanjuOddsLabel(odds: number): string {
  if (odds >= 0.72) return "稳操胜券";
  if (odds >= 0.58) return "胜算较大";
  if (odds >= 0.45) return "胜负难料";
  if (odds > 0.2) return "凶多吉少";
  return "以卵击石";
}

/* ------------------------------ 状态克隆 / 日志 ------------------------------ */

function cloneState(state: HanjuState): HanjuState {
  return {
    ...state,
    cities: state.cities.map((c) => ({ ...c })),
    generals: state.generals.map((g) => ({ ...g })),
    log: state.log.slice(),
    report: state.report ?? null,
  };
}

function pushLog(state: HanjuState, tone: HanjuLogEntry["tone"], text: string) {
  state.log.push({ turn: state.turn, tone, text });
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
}

function refreshStatus(state: HanjuState) {
  const counts = hanjuOwnerCounts(state);
  const total = HANJU_CITIES.length;
  if (counts.player === total) state.status = "won";
  else if (counts.full === total || counts.half === total) state.status = "lost";
  else if (counts.player === 0) state.status = "lost";
  else state.status = "playing";
}

/** 从 fromCity 出发、经路网 BFS 找最近的己方城池（排除 exclude 内城池）。 */
function nearestOwnCity(state: HanjuState, faction: HanjuFaction, fromCityId: string, exclude: string[]): string | null {
  const blocked = new Set(exclude);
  const seen = new Set<string>([fromCityId]);
  const queue: { id: string; dist: number }[] = [{ id: fromCityId, dist: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.dist > 0 && !blocked.has(cur.id) && hanjuCity(state, cur.id)?.owner === faction) return cur.id;
    for (const nb of HANJU_NEIGHBORS[cur.id] ?? []) {
      if (seen.has(nb)) continue;
      seen.add(nb);
      queue.push({ id: nb, dist: cur.dist + 1 });
    }
  }
  return null;
}

/** 某城守军总战力（含城防加成；无主城按乡勇算）。 */
function hanjuCityDefensePower(state: HanjuState, cityId: string): number {
  const city = hanjuCity(state, cityId);
  if (!city) return 0;
  let defense = 0;
  if (city.owner === "neutral") {
    defense = Math.max(0, city.militia) * SOLDIER_POWER;
  } else {
    for (const d of state.generals) {
      if (d.alive && d.cityId === cityId && d.faction === city.owner) defense += hanjuSquadPower(d);
    }
  }
  const bonus = hanjuCityDefBonus(city.level);
  return defense * bonus.hp * bonus.atk;
}

/** 朝最近的己方前线城（有非己方邻城的己方城）前进一步：返回第一步要踏进的相邻城 id（只走己方城）。 */
function nextHopToFrontCity(state: HanjuState, faction: HanjuFaction, fromCityId: string): string | null {
  const isFront = (id: string) => (HANJU_NEIGHBORS[id] ?? []).some((nb) => hanjuCity(state, nb)?.owner !== faction);
  const prev = new Map<string, string | null>([[fromCityId, null]]);
  const queue: string[] = [fromCityId];
  let found: string | null = null;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur !== fromCityId && isFront(cur)) { found = cur; break; }
    for (const nb of HANJU_NEIGHBORS[cur] ?? []) {
      if (prev.has(nb)) continue;
      if (hanjuCity(state, nb)?.owner !== faction) continue;
      prev.set(nb, cur);
      queue.push(nb);
    }
  }
  if (!found) return null;
  let cur: string = found;
  while (prev.get(cur) && prev.get(cur) !== fromCityId) cur = prev.get(cur)!;
  return cur;
}

/* ------------------------------ 自动战斗（一队 vs 一队） ------------------------------ */

interface SimUnit {
  side: "att" | "def";
  role: "general" | "soldier";
  name: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
}

interface SquadSpec {
  lead: string;
  general?: { hp: number; maxHp: number; atk: number; def: number; spd: number };
  soldiers: number;
  /** 城防加成（只给守方）。 */
  bonus?: { hp: number; atk: number };
}

interface SimResult {
  winner: "att" | "def";
  lines: string[];
  attHp: number;
  attMaxHp: number;
  attSoldiers: number;
  defHp: number;
  defMaxHp: number;
  defSoldiers: number;
}

/** 一队 vs 一队回合制自动战斗：按速度出手，8% 暴击，12 合不分胜负则比残兵比例。 */
function simulateSquad(att: SquadSpec, def: SquadSpec, rng: () => number): SimResult {
  const build = (side: "att" | "def", spec: SquadSpec): SimUnit[] => {
    const out: SimUnit[] = [];
    const hpMul = spec.bonus?.hp ?? 1;
    const atkMul = spec.bonus?.atk ?? 1;
    if (spec.general) {
      const g = spec.general;
      out.push({
        side, role: "general", name: spec.lead,
        hp: Math.max(1, g.hp) * hpMul, maxHp: Math.max(1, g.maxHp) * hpMul,
        atk: g.atk * atkMul, def: g.def, spd: g.spd,
      });
    }
    for (let i = 0; i < spec.soldiers; i++) {
      out.push({
        side, role: "soldier", name: `${spec.lead}队的杂兵`,
        hp: HANJU_SOLDIER.hp * hpMul, maxHp: HANJU_SOLDIER.hp * hpMul,
        atk: HANJU_SOLDIER.atk * atkMul, def: HANJU_SOLDIER.def, spd: HANJU_SOLDIER.spd,
      });
    }
    return out;
  };
  const all = [...build("att", att), ...build("def", def)];
  const lines: string[] = [];
  let round = 0;
  const MAX_ROUNDS = 12;
  if (all.length === 0) {
    return { winner: "def", lines, attHp: 0, attMaxHp: 0, attSoldiers: 0, defHp: 0, defMaxHp: 0, defSoldiers: 0 };
  }
  while (round < MAX_ROUNDS) {
    round += 1;
    let dmgAtt = 0;
    let dmgDef = 0;
    let killsAtt = 0;
    let killsDef = 0;
    const order = all.slice().sort((a, b) => b.spd - a.spd);
    for (const u of order) {
      if (u.hp <= 0) continue;
      const foes = all.filter((t) => t.side !== u.side && t.hp > 0);
      if (foes.length === 0) break;
      const target = foes[Math.floor(rng() * foes.length)];
      const crit = rng() < 0.08;
      const dmg = Math.max(1, Math.round(u.atk * (0.85 + rng() * 0.3) * (crit ? 1.5 : 1) - target.def * 0.45));
      target.hp -= dmg;
      if (u.side === "att") dmgAtt += dmg;
      else dmgDef += dmg;
      if (target.hp <= 0) {
        target.hp = 0;
        if (u.side === "att") killsAtt += 1;
        else killsDef += 1;
      }
    }
    lines.push(
      `第 ${round} 合：${att.lead}队 输出 ${dmgAtt}${killsAtt > 0 ? `（击倒 ${killsAtt}）` : ""}　｜　${def.lead}队 输出 ${dmgDef}${killsDef > 0 ? `（击倒 ${killsDef}）` : ""}`,
    );
    const attAliveN = all.filter((u) => u.side === "att" && u.hp > 0).length;
    const defAliveN = all.filter((u) => u.side === "def" && u.hp > 0).length;
    if (attAliveN === 0 || defAliveN === 0) break;
  }
  const attAlive = all.filter((u) => u.side === "att" && u.hp > 0);
  const defAlive = all.filter((u) => u.side === "def" && u.hp > 0);
  let winner: "att" | "def";
  if (attAlive.length > 0 && defAlive.length === 0) winner = "att";
  else if (defAlive.length > 0 && attAlive.length === 0) winner = "def";
  else if (attAlive.length === 0 && defAlive.length === 0) winner = "def";
  else {
    const ratio = (us: SimUnit[]) => us.reduce((s, u) => s + u.hp, 0) / Math.max(1, us.reduce((s, u) => s + u.maxHp, 0));
    winner = ratio(attAlive) >= ratio(defAlive) ? "att" : "def";
    lines.push("鏖战逾时，按残兵多寡判胜负");
  }
  const attGeneral = all.find((u) => u.side === "att" && u.role === "general");
  const defGeneral = all.find((u) => u.side === "def" && u.role === "general");
  const attHp = winner === "att" && attGeneral ? Math.max(1, Math.round(attGeneral.hp)) : 0;
  const defHp = winner === "def" && defGeneral ? Math.max(1, Math.round(defGeneral.hp)) : 0;
  return {
    winner,
    lines,
    attHp,
    attMaxHp: att.general ? Math.round(att.general.maxHp) : 0,
    attSoldiers: winner === "att" ? attAlive.filter((u) => u.role === "soldier").length : 0,
    defHp,
    defMaxHp: def.general ? Math.round(def.general.maxHp) : 0,
    defSoldiers: winner === "def" ? defAlive.filter((u) => u.role === "soldier").length : 0,
  };
}

/* ------------------------------ 攻城结算 ------------------------------ */

function squadSpecOf(g: HanjuGeneral, bonus?: { hp: number; atk: number }): SquadSpec {
  return {
    lead: g.name,
    general: { hp: g.hp, maxHp: g.maxHp, atk: g.atk, def: g.def, spd: g.spd },
    soldiers: g.soldiers,
    bonus,
  };
}

/** 败将退回最近的己方城池（无城可退则下野）。 */
function retreatGeneral(state: HanjuState, g: HanjuGeneral, fromCityId: string): string {
  const dest = nearestOwnCity(state, g.faction, fromCityId, [fromCityId]);
  g.soldiers = 0;
  g.acted = true;
  if (dest) {
    g.cityId = dest;
    g.hp = Math.max(1, Math.round(g.maxHp * 0.15));
    g.alive = true;
    return `退回 ${hanjuCityName(dest)}`;
  }
  g.hp = 0;
  g.alive = false;
  return "无城可退，下野";
}

/**
 * 在 mutState 上直接结算一次攻城（g 从所在城出发攻打 targetCityId）：
 * 先打光无主城乡勇，或依次击败城中每一名守将，才能占城。
 */
function resolveAttack(mutState: HanjuState, g: HanjuGeneral, targetCityId: string, rng: () => number): HanjuBattleReport | null {
  const city = hanjuCity(mutState, targetCityId);
  const cityDef = HANJU_CITY_BY_ID[targetCityId];
  if (!city || !cityDef) return null;
  const originCityId = g.cityId;
  const defenderFaction = city.owner;
  const startLevel = city.level;
  const segments: HanjuSegment[] = [];
  const pushSegment = (defenderName: string, res: SimResult) => {
    segments.push({
      defender: defenderName,
      winner: res.winner,
      lines: res.lines,
      attHp: res.attHp,
      attMaxHp: res.attMaxHp,
      attSoldiers: res.attSoldiers,
      defHp: res.defHp,
      defMaxHp: res.defMaxHp,
      defSoldiers: res.defSoldiers,
    });
  };

  let lostFight = false;
  let captured = false;

  if (defenderFaction === "neutral") {
    // 无主城：只有乡勇（纯杂兵），吃城防加成
    const res = simulateSquad(squadSpecOf(g), { lead: `${cityDef.name}乡勇`, soldiers: city.militia, bonus: hanjuCityDefBonus(city.level) }, rng);
    pushSegment(`${cityDef.name}乡勇`, res);
    if (res.winner === "att") {
      g.hp = Math.max(1, Math.round(res.attHp));
      g.soldiers = res.attSoldiers;
      captured = true;
    } else {
      lostFight = true;
    }
  } else {
    const defenders = mutState.generals.filter((d) => d.alive && d.cityId === targetCityId && d.faction === defenderFaction);
    for (const d of defenders) {
      if (lostFight) break;
      const res = simulateSquad(squadSpecOf(g), squadSpecOf(d, hanjuCityDefBonus(city.level)), rng);
      pushSegment(d.name, res);
      if (res.winner === "att") {
        g.hp = Math.max(1, Math.round(res.attHp));
        g.soldiers = res.attSoldiers;
        d.hp = 0;
        d.soldiers = 0;
        const destNote = retreatGeneral(mutState, d, targetCityId);
        // 原版：守方每折损一名守将，城等级降 1 级（最低 1 级）——久攻之下城防越磨越薄。
        city.level = Math.max(1, city.level - 1);
        pushLog(mutState, d.faction === "player" ? "bad" : "info", `${d.name}（${HANJU_FACTION_NAMES[d.faction]}）失守 ${cityDef.name}，${destNote}；城防受损，${cityDef.name} 城等级降至 ${city.level}`);
      } else {
        lostFight = true;
      }
    }
    if (!lostFight && defenders.every((d) => !d.alive || d.cityId !== targetCityId)) captured = true;
  }

  if (lostFight) {
    g.hp = Math.max(1, Math.round(g.maxHp * 0.15));
    g.soldiers = 0;
  }
  g.acted = true;

  let money = 0;
  if (captured) {
    city.owner = g.faction;
    city.militia = 0;
    g.cityId = targetCityId;
    if (g.faction === "player" && !city.playerCaptured) {
      city.playerCaptured = true;
      money = HANJU_CITY_MONEY;
    }
  }
  refreshStatus(mutState);

  const counts = hanjuOwnerCounts(mutState);
  if (captured) {
    pushLog(
      mutState,
      g.faction === "player" ? "good" : "bad",
      `${g.name}（${HANJU_FACTION_NAMES[g.faction]}）攻占 ${cityDef.name}！${HANJU_FACTION_NAMES[g.faction]} 现有 ${counts[g.faction]} 城${money > 0 ? `，首占赏金 +${money} 金` : ""}`,
    );
  } else {
    pushLog(
      mutState,
      g.faction === "player" ? "bad" : "info",
      `${g.name}（${HANJU_FACTION_NAMES[g.faction]}）攻打 ${cityDef.name} 失利，败退回 ${hanjuCityName(originCityId)}休整`,
    );
  }

  const title = g.faction === "player"
    ? `${g.name} 攻城 · ${cityDef.name}${startLevel > 1 ? `（城防 ×${hanjuCityDefBonus(startLevel).hp.toFixed(2)}）` : ""}`
    : `${HANJU_FACTION_NAMES[g.faction]} ${g.name} ${defenderFaction === "player" ? "进犯" : "攻打"} ${cityDef.name}`;
  const summary = captured
    ? `${HANJU_FACTION_NAMES[g.faction]} 攻占 ${cityDef.name}${money > 0 ? ` · 首占赏金 +${money} 金` : ""}`
    : `${g.name} 兵败 ${cityDef.name} 城下，退回 ${hanjuCityName(originCityId)}`;

  return {
    attackerName: g.name,
    attackerFaction: g.faction,
    defenderFaction,
    cityId: targetCityId,
    cityName: cityDef.name,
    cityLevel: startLevel,
    segments,
    captured,
    money,
    title,
    summary,
  };
}

/* ------------------------------ 玩家操作 ------------------------------ */

export interface HanjuActionResult {
  state: HanjuState;
  report: HanjuBattleReport | null;
  message: string;
  ok: boolean;
}

function fail(state: HanjuState, message: string): HanjuActionResult {
  return { state, report: null, message, ok: false };
}

/** 休整：+1 杂兵（上限 4）并回复 4 成兵力，消耗本回合行动。 */
export function hanjuPlayerRest(state: HanjuState, generalId: string): HanjuActionResult {
  if (state.status !== "playing") return fail(state, "本局已结束，可点「重新开局」再战");
  const g = hanjuGeneral(state, generalId);
  if (!g || g.faction !== "player" || !g.alive) return fail(state, "找不到该武将");
  if (g.acted) return fail(state, `${g.name} 本回合已行动`);
  if (g.soldiers >= HANJU_SQUAD_MAX && g.hp >= g.maxHp) return fail(state, `${g.name} 兵强马壮，无需休整`);
  const next = cloneState(state);
  const t = hanjuGeneral(next, generalId)!;
  t.soldiers = Math.min(HANJU_SQUAD_MAX, t.soldiers + 1);
  t.hp = Math.min(t.maxHp, t.hp + Math.round(t.maxHp * 0.4));
  t.acted = true;
  next.report = null;
  pushLog(next, "info", `${t.name} 在 ${hanjuCityName(t.cityId)} 休整：兵力回复至 ${t.hp}/${t.maxHp}，杂兵 ${t.soldiers}/${HANJU_SQUAD_MAX}`);
  return { state: next, report: null, message: `${t.name} 休整完毕`, ok: true };
}

/** 移防：把武将调到相邻的己方城池，消耗本回合行动。 */
export function hanjuPlayerMove(state: HanjuState, generalId: string, cityId: string): HanjuActionResult {
  if (state.status !== "playing") return fail(state, "本局已结束，可点「重新开局」再战");
  const g = hanjuGeneral(state, generalId);
  if (!g || g.faction !== "player" || !g.alive) return fail(state, "找不到该武将");
  if (g.acted) return fail(state, `${g.name} 本回合已行动`);
  if (cityId === g.cityId) return hanjuPlayerRest(state, generalId);
  if (!hanjuAdjacent(g.cityId, cityId)) return fail(state, "只能移动到相邻城池");
  const city = hanjuCity(state, cityId);
  if (!city) return fail(state, "目标城池不存在");
  if (city.owner !== "player") return fail(state, `${hanjuCityName(cityId)} 不是己方城池，不能移防`);
  const next = cloneState(state);
  const t = hanjuGeneral(next, generalId)!;
  const from = t.cityId;
  t.cityId = cityId;
  t.acted = true;
  next.report = null;
  pushLog(next, "info", `${t.name} 移防：${hanjuCityName(from)} → ${hanjuCityName(cityId)}`);
  return { state: next, report: null, message: `${t.name} 移防至 ${hanjuCityName(cityId)}`, ok: true };
}

/** 攻城：攻打相邻的非己方城池（无主城打乡勇，敌城逐将击破），结算并返回战报。 */
export function hanjuPlayerAttack(state: HanjuState, generalId: string, cityId: string, rng: () => number = Math.random): HanjuActionResult {
  if (state.status !== "playing") return fail(state, "本局已结束，可点「重新开局」再战");
  const g = hanjuGeneral(state, generalId);
  if (!g || g.faction !== "player" || !g.alive) return fail(state, "找不到该武将");
  if (g.acted) return fail(state, `${g.name} 本回合已行动`);
  if (cityId === g.cityId) return hanjuPlayerRest(state, generalId);
  if (!hanjuAdjacent(g.cityId, cityId)) return fail(state, "只能攻打相邻城池");
  const city = hanjuCity(state, cityId);
  if (!city) return fail(state, "目标城池不存在");
  if (city.owner === "player") return fail(state, `${hanjuCityName(cityId)} 已是己方城池，可直接移防`);
  const next = cloneState(state);
  const t = hanjuGeneral(next, generalId)!;
  const report = resolveAttack(next, t, cityId, rng);
  if (!report) return fail(state, "攻城失败：目标城池异常");
  next.report = report;
  return { state: next, report, message: report.summary, ok: true };
}

/** 统一入口：对某城执行「移防 / 攻城 / 休整」（城 = 武将所在城时视为休整）。 */
export function hanjuPlayerAct(state: HanjuState, generalId: string, cityId: string, rng: () => number = Math.random): HanjuActionResult {
  const g = hanjuGeneral(state, generalId);
  if (!g) return fail(state, "找不到该武将");
  if (cityId === g.cityId) return hanjuPlayerRest(state, generalId);
  const city = hanjuCity(state, cityId);
  if (!city) return fail(state, "目标城池不存在");
  if (city.owner === "player") return hanjuPlayerMove(state, generalId, cityId);
  return hanjuPlayerAttack(state, generalId, cityId, rng);
}

/* ------------------------------ 敌势力回合 ------------------------------ */

/** 未行动的敌将收尾：在后方城就向最近的己方前线城靠拢（合兵）；在前线城或已无路可走就休整养兵。 */
function aiMoveOrRest(state: HanjuState, g: HanjuGeneral) {
  const atFront = (HANJU_NEIGHBORS[g.cityId] ?? []).some((nb) => hanjuCity(state, nb)?.owner !== g.faction);
  if (!atFront) {
    const hop = nextHopToFrontCity(state, g.faction, g.cityId);
    if (hop && hop !== g.cityId) {
      g.cityId = hop;
      g.acted = true;
      return;
    }
  }
  g.soldiers = Math.min(HANJU_SQUAD_MAX, g.soldiers + 1);
  g.hp = Math.min(g.maxHp, g.hp + Math.round(g.maxHp * 0.35));
  g.acted = true;
}

/**
 * 一个 AI 势力的回合：优先「合兵攻城」——把与目标城相邻的未行动武将战力合计起来算胜算，
 * 合计胜算过门槛就依次压上（前一个打残守军 / 磨掉城等级，后一个接着打）；
 * 没有值得打的城就向最近的前线城靠拢（合兵）或休整养兵。敌势力同理会互相攻伐。
 */
function aiFactionTurn(state: HanjuState, faction: HanjuFaction, rng: () => number, reports: HanjuBattleReport[]) {
  const attempted = new Set<string>();
  for (let guard = 0; guard < 8; guard++) {
    if (state.status !== "playing") return;
    const gens = state.generals.filter((g) => g.alive && g.faction === faction && !g.acted);
    if (gens.length === 0) return;
    let best: { cityId: string; attackers: HanjuGeneral[]; odds: number } | null = null;
    const seenTargets = new Set<string>();
    for (const g of gens) {
      for (const cid of HANJU_NEIGHBORS[g.cityId] ?? []) {
        if (seenTargets.has(cid) || attempted.has(cid)) continue;
        if (hanjuCity(state, cid)?.owner === faction) continue;
        seenTargets.add(cid);
        const attackers = gens
          .filter((a) => (HANJU_NEIGHBORS[a.cityId] ?? []).includes(cid))
          .sort((a, b) => hanjuSquadPower(b) - hanjuSquadPower(a));
        const attPower = attackers.reduce((sum, a) => sum + hanjuSquadPower(a), 0);
        if (attPower <= 0) continue;
        const defPower = hanjuCityDefensePower(state, cid);
        const odds = defPower <= 0 ? 1 : attPower / (attPower + defPower);
        if (!best || odds > best.odds) best = { cityId: cid, attackers, odds };
      }
    }
    if (!best) break;
    // 回合越久越敢打（每 4 回合门槛降 0.01，最低 0.46）：避免三家各据数城后互相干瞪眼。
    const bold = Math.min(0.12, Math.floor((Math.max(1, state.turn) - 1) / 4) * 0.01);
    const threshold = Math.max(0.46, 0.58 - bold);
    if (best.odds < threshold) break;
    attempted.add(best.cityId);
    for (const g of best.attackers) {
      const target = hanjuCity(state, best.cityId);
      if (!target || target.owner === faction || state.status !== "playing") break;
      if (g.acted || !g.alive) continue;
      const report = resolveAttack(state, g, best.cityId, rng);
      if (report) reports.push(report);
    }
  }
  for (const g of state.generals.filter((x) => x.alive && x.faction === faction && !x.acted)) {
    aiMoveOrRest(state, g);
  }
}

/**
 * 结束我方回合：全熟军、夹生军依次行动（攻城 / 行军 / 休整），随后回合 +1、全员恢复行动。
 * 返回本回合所有战报（含 AI 互攻、AI 来犯我方城池的守城战）。
 */
export function hanjuEndTurn(state: HanjuState, rng: () => number = Math.random): { state: HanjuState; reports: HanjuBattleReport[]; focus: HanjuBattleReport | null; message: string } {
  if (state.status !== "playing") {
    return { state, reports: [], focus: null, message: "本局已结束" };
  }
  const next = cloneState(state);
  next.report = null;
  const reports: HanjuBattleReport[] = [];
  for (const faction of ["full", "half"] as HanjuFaction[]) {
    aiFactionTurn(next, faction, rng, reports);
    if (next.status !== "playing") break;
  }
  if (next.status === "playing") {
    next.turn += 1;
    for (const g of next.generals) if (g.alive) g.acted = false;
    pushLog(next, "info", `第 ${next.turn} 回合开始：我军诸将可再次行动。`);
  }
  // 优先展示与我方有关的战报：我方受袭（守城战）优先，其次我方战报
  const focus = reports.find((r) => r.defenderFaction === "player")
    ?? reports.find((r) => r.attackerFaction === "player")
    ?? reports[0]
    ?? null;
  next.report = focus;
  const counts = hanjuOwnerCounts(next);
  const message = next.status === "won"
    ? "九城尽归半熟军！"
    : next.status === "lost"
      ? "我方城池尽失，半场败北……"
      : `第 ${next.turn} 回合：半熟军 ${counts.player} 城 · 全熟军 ${counts.full} 城 · 夹生军 ${counts.half} 城`;
  return { state: next, reports, focus, message };
}

/* ------------------------------ 读档校验 ------------------------------ */

function normalizeReport(raw: unknown): HanjuBattleReport | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const af = r.attackerFaction;
  const df = r.defenderFaction;
  if (af !== "player" && af !== "full" && af !== "half") return null;
  if (df !== "player" && df !== "full" && df !== "half" && df !== "neutral") return null;
  const segments: HanjuSegment[] = [];
  for (const s of Array.isArray(r.segments) ? r.segments : []) {
    if (!s || typeof s !== "object") continue;
    const o = s as Record<string, unknown>;
    segments.push({
      defender: String(o.defender ?? "守军"),
      winner: o.winner === "att" ? "att" : "def",
      lines: Array.isArray(o.lines) ? o.lines.map((x) => String(x)).slice(0, 24) : [],
      attHp: Math.max(0, Math.round(Number(o.attHp) || 0)),
      attMaxHp: Math.max(0, Math.round(Number(o.attMaxHp) || 0)),
      attSoldiers: Math.max(0, Math.floor(Number(o.attSoldiers) || 0)),
      defHp: Math.max(0, Math.round(Number(o.defHp) || 0)),
      defMaxHp: Math.max(0, Math.round(Number(o.defMaxHp) || 0)),
      defSoldiers: Math.max(0, Math.floor(Number(o.defSoldiers) || 0)),
    });
  }
  return {
    attackerName: String(r.attackerName ?? "武将"),
    attackerFaction: af,
    defenderFaction: df,
    cityId: String(r.cityId ?? ""),
    cityName: String(r.cityName ?? ""),
    cityLevel: Math.max(1, Math.min(3, Math.round(Number(r.cityLevel) || 1))),
    segments,
    captured: r.captured === true,
    money: Math.max(0, Math.floor(Number(r.money) || 0)),
    title: String(r.title ?? ""),
    summary: String(r.summary ?? ""),
  };
}

/** 读档时校验并重建 HanjuState（结构不符返回 null，不抛异常）。 */
export function normalizeHanjuState(raw: unknown): HanjuState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1) return null;
  const season = typeof r.season === "string" ? r.season : "";
  const citiesRaw = Array.isArray(r.cities) ? r.cities : [];
  const cities: HanjuCityState[] = [];
  for (const def of HANJU_CITIES) {
    const found = citiesRaw.find((x) => x && typeof x === "object" && (x as { id?: string }).id === def.id) as Record<string, unknown> | undefined;
    if (!found) return null;
    const owner = found.owner;
    if (owner !== "player" && owner !== "full" && owner !== "half" && owner !== "neutral") return null;
    cities.push({
      id: def.id,
      owner,
      level: Math.max(1, Math.min(3, Math.round(Number(found.level) || def.level))),
      militia: Math.max(0, Math.floor(Number(found.militia) || 0)),
      playerCaptured: found.playerCaptured === true,
    });
  }
  const gensRaw = Array.isArray(r.generals) ? r.generals : null;
  if (!gensRaw) return null;
  const generals: HanjuGeneral[] = [];
  for (const item of gensRaw) {
    if (!item || typeof item !== "object") return null;
    const o = item as Record<string, unknown>;
    const faction = o.faction;
    if (faction !== "player" && faction !== "full" && faction !== "half") return null;
    const cityId = String(o.cityId ?? "");
    if (!HANJU_CITY_BY_ID[cityId]) return null;
    const num = (key: string, dflt = 0) => {
      const n = Number(o[key]);
      return Number.isFinite(n) ? n : dflt;
    };
    const maxHp = Math.max(1, Math.round(num("maxHp", 1)));
    generals.push({
      id: String(o.id ?? `${faction}-${generals.length}`),
      name: String(o.name ?? "武将"),
      faction,
      cityId,
      soldiers: Math.max(0, Math.min(HANJU_SQUAD_MAX, Math.floor(num("soldiers")))),
      hp: Math.max(0, Math.min(maxHp, Math.round(num("hp")))),
      maxHp,
      str: Math.round(num("str")),
      ler: Math.round(num("ler")),
      spd: Math.round(num("spd")),
      atk: Math.max(1, Math.round(num("atk", 1))),
      def: Math.max(1, Math.round(num("def", 1))),
      acted: o.acted === true,
      alive: o.alive !== false,
    });
  }
  if (!generals.some((g) => g.faction === "player")) return null;
  const status: HanjuStatus = r.status === "won" || r.status === "lost" ? r.status : "playing";
  const log: HanjuLogEntry[] = [];
  for (const item of Array.isArray(r.log) ? r.log.slice(-80) : []) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const text = String(o.text ?? "").slice(0, 300);
    if (!text) continue;
    log.push({
      turn: Math.max(1, Math.floor(Number(o.turn) || 1)),
      tone: o.tone === "good" || o.tone === "bad" ? o.tone : "info",
      text,
    });
  }
  return {
    v: 1,
    season,
    seed: Math.max(0, Math.floor(Number(r.seed) || 0)),
    turn: Math.max(1, Math.floor(Number(r.turn) || 1)),
    status,
    cities,
    generals,
    log,
    rewardClaimed: r.rewardClaimed === true,
    report: normalizeReport(r.report),
  };
}