"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  attackFrameForModel,
  attackSequenceForModel,
  battleReadyFrameForModel,
  deathSpriteForModel,
  faceForProfile,
  spriteForModel,
  walkStripForModel,
  type GameData,
  type ModelPalette,
} from "@/lib/kongming/data";
import { TintedSprite } from "./tinted-sprite";
import * as HJ from "@/lib/kongming/hanju";
import s from "./hanju-stage.module.css";

/* ============================================================================
 * 限时活动「半熟英雄」地图场景（v0.108.75）
 * 荆州九城舆图 + 实时匀速行军 + 常规战斗页式攻城/野战 + 5 分钟一月的月末庆典 & 内政管理
 * ========================================================================== */

export interface HanjuStageProps {
  initial: HJ.HanjuState;
  data: GameData;
  seasonLabel?: string;
  /** 统一赛季结算说明（顶部展示：按占据城池数发档位奖励，赛季结束清档重开）。 */
  seasonNote?: string;
  /** 节流持久化（写回存档）。 */
  onPersist: (st: HJ.HanjuState) => void;
  /** 达成「九城一统」时由父组件发放通关奖励（金 350 + 物品；不设首通限制）。 */
  onWin: (st: HJ.HanjuState) => void;
  /** 重新开局：父组件用本期期号开全新对局（数据未就绪返回 null）。 */
  onRestart: () => HJ.HanjuState | null;
  /** 返回大地图（退出活动场景）。 */
  onClose: (st: HJ.HanjuState) => void;
}

const WORLD_W = HJ.HANJU_WORLD_W;
const WORLD_H = HJ.HANJU_WORLD_H;

const ENEMY_COLORS = ["#ff9f5a", "#e46a6a", "#c78bff", "#f2c14e", "#6ab7ff", "#ff7fb0", "#9be36a", "#ffb86b", "#77d0e0"];
const CITY_INDEX: Record<string, number> = Object.fromEntries(HJ.HANJU_CITIES.map((c, i) => [c.id, i]));

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function factionColor(faction: string | null | undefined): string {
  if (!faction || faction === HJ.HANJU_WANDER) return "#9a9582";
  if (faction === HJ.HANJU_PLAYER) return "#5fe0c8";
  const cid = faction.startsWith("c:") ? faction.slice(2) : faction;
  return ENEMY_COLORS[(CITY_INDEX[cid] ?? 0) % ENEMY_COLORS.length];
}

interface Look {
  face: string | null;
  sprite: string | null;
  /** 原版角色模型号（行走条带 / 战斗帧 / 死亡帧都按它取）。 */
  model: string | null;
  /** 原版行走条带：8 帧 × 64px（下/上/左/右 各两帧，方向顺序与常规剧情行走一致）。 */
  walkStrip: string | null;
  /** 原版战斗待机两帧（朝右，敌方镜像）。 */
  battleReady: string[];
  deadSprite: string | null;
  palette: ModelPalette | null;
}

/** 模型 07（夫人/马云鹭）原版没有导出任何单位贴图，回退到头像。 */
const MODELS_WITHOUT_UNIT_ART = new Set(["07"]);

function buildLook(data: GameData, name: string): Look {
  const ch = data.characters.get(name);
  const rawModel = ch?.modelTexture ?? null;
  const model = rawModel && !MODELS_WITHOUT_UNIT_ART.has(rawModel) ? rawModel : null;
  const face = ch?.profile ? faceForProfile(ch.profile) : null;
  const sprite = spriteForModel(model);
  const palette = data.palettes.get(name) ?? data.palettes.get(ch?.profile ?? "") ?? null;
  const walkStrip = model ? walkStripForModel(model) : null;
  const battleReady = model ? [0, 1].map((f) => battleReadyFrameForModel(model, f)).filter((src): src is string => Boolean(src)) : [];
  const deadSprite = model ? deathSpriteForModel(model) : null;
  return { face, sprite, model, walkStrip, battleReady, deadSprite, palette };
}

/* 行走朝向与 8 帧条带切帧统一由 HJ.hanjuFacingForVector / HJ.hanjuWalkFrameForFacing 提供（与常规剧情 frameForDir 同序）。 */

/** 战斗杂兵沿用原版「兵士」模型（52）：两帧待机 + 死亡帧。 */
const SOLDIER_MODEL = "52";
const SOLDIER_READY = [0, 1].map((f) => battleReadyFrameForModel(SOLDIER_MODEL, f)).filter((src): src is string => Boolean(src));
const SOLDIER_DEAD = deathSpriteForModel(SOLDIER_MODEL);
/** 流水 4 帧波光叠层（半透明高光，与底图同尺寸 1660×2820，逐帧错位形成流动）。 */
const WATER_FRAMES = [0, 1, 2, 3].map((i) => `/game-assets/kongming/hanju/hanju-water-${i}.png`);
/** 原版大地图城外立绘（原版世界地图城镇图标 32×25，按原图 1× 世界像素绘制，不再放大）。 */
const CITY_ART = "/game-assets/kongming/hanju/cities/castle.png";

/** 我方触发战斗时的军情急报文案：「xxx城防，xxx敌军xxx来了！」 */
function battleAlertText(b: HJ.HanjuBattleState): string {
  const cityName = b.cityId ? HJ.hanjuCityName(b.cityId) : "";
  const defName = b.defenderFaction === HJ.HANJU_PLAYER ? "半熟军" : HJ.hanjuFactionName(b.defenderFaction);
  const attName = b.attackerFaction === HJ.HANJU_PLAYER ? "半熟军" : HJ.hanjuFactionName(b.attackerFaction);
  if (b.kind === "defend") {
    return `${cityName}城防 Lv${b.cityDefense}，${attName}敌军${b.attackerName}来了！`;
  }
  if (b.kind === "siege") {
    return `${cityName}城防 Lv${b.cityDefense}，${defName}敌军${b.defenderName}来了！`;
  }
  return `野外遭遇，${attName}敌军${b.attackerName}来了！`;
}

function hexToRgb01(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [1, 1, 1];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** 用势力色替换原版调色板的黑色通道（白→first、黑→second），给杂兵/无专属调色板的武将着色。 */
function paletteWithSecond(base: ModelPalette | null | undefined, secondHex: string): ModelPalette {
  const [r, g, b] = hexToRgb01(secondHex);
  return {
    first: base?.first?.length ? [...base.first] : [1, 1, 1, 1],
    second: [r, g, b, 1],
    use3: false,
    three: [0, 0, 0, 0],
  };
}

function fmtClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

/* 舆图底图：`public/game-assets/kongming/hanju/hanju-world.png`（原版野外草地/水/森林/沙路图块拼成）。 */

/* -------------------------------------------------------------------------- */

export function HanjuStage(props: HanjuStageProps) {
  const { initial, data, seasonLabel, seasonNote } = props;
  const onPersistRef = useRef(props.onPersist);
  const onWinRef = useRef(props.onWin);
  const onRestartRef = useRef(props.onRestart);
  const onCloseRef = useRef(props.onClose);
  onPersistRef.current = props.onPersist;
  onWinRef.current = props.onWin;
  onRestartRef.current = props.onRestart;
  onCloseRef.current = props.onClose;

  const [st, setSt] = useState<HJ.HanjuState>(initial);
  const stRef = useRef(st);
  stRef.current = st;

  /* ---------------- 视野 / 相机 ---------------- */
  const viewRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState({ w: 1000, h: 580 });
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 20 && r.height > 20) {
        setView((prev) => (Math.abs(prev.w - r.width) < 2 && Math.abs(prev.h - r.height) < 2 ? prev : { w: Math.round(r.width), h: Math.round(r.height) }));
      }
    };
    measure();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const startCity = HJ.HANJU_CITY_BY_ID[HJ.HANJU_START_CITY];
  const [cam, setCam] = useState<{ x: number; y: number }>(() => ({ x: startCity.x + 50, y: startCity.y + 20 }));
  const narrow = view.w < 640;
  // 游玩视野收紧：桌面一屏约 42 格宽（500 世界px；原 1150），窄屏约 26 格宽（320 世界px）。
  const scale = narrow ? clamp(view.w / 320, 1.05, 1.85) : clamp(view.w / 500, 0.9, 2.6);
  const invScale = 1 / scale;
  const clampCam = useCallback(
    (c: { x: number; y: number }) => {
      const hw = Math.min(WORLD_W / 2, view.w / 2 / scale);
      const hh = Math.min(WORLD_H / 2, view.h / 2 / scale);
      return { x: clamp(c.x, hw, WORLD_W - hw), y: clamp(c.y, hh, WORLD_H - hh) };
    },
    [view.w, view.h, scale],
  );
  const camView = clampCam(cam);
  const camRef = useRef(camView);
  camRef.current = camView;
  const clampCamRef = useRef(clampCam);
  clampCamRef.current = clampCam;
  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  /* ---------------- 交互状态 ---------------- */
  const [panelCity, setPanelCity] = useState<string | null>(HJ.HANJU_START_CITY);
  const panelCityRef = useRef(panelCity);
  panelCityRef.current = panelCity;
  const [dispatchGen, setDispatchGen] = useState<string | null>(null);
  const dispatchGenRef = useRef(dispatchGen);
  dispatchGenRef.current = dispatchGen;
  const [hoverCity, setHoverCity] = useState<string | null>(null);
  const hoverCityRef = useRef(hoverCity);
  hoverCityRef.current = hoverCity;
  const [miniFocus, setMiniFocus] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);
  useEffect(() => () => { if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current); }, []);

  /* ---------------- 主循环：50ms 步进 ---------------- */
  const paused = st.status !== "playing" || !!st.pendingBattle || !!st.festival || !!st.domestic;
  const dirtyRef = useRef(false);
  useEffect(() => {
    if (paused) return;
    let last = typeof performance !== "undefined" ? performance.now() : Date.now();
    const id = window.setInterval(() => {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      const dt = Math.min(400, Math.max(0, now - last));
      last = now;
      if (dt <= 0) return;
      dirtyRef.current = true;
      setSt((prev) => {
        if (prev.status !== "playing" || prev.pendingBattle || prev.festival || prev.domestic) return prev;
        const next = HJ.hanjuStep(prev, dt);
        return next === prev ? prev : next;
      });
    }, HJ.HANJU_STEP_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  /* ---------------- 持久化（节流 2.5s + 离散变化立即 + 卸载） ---------------- */
  useEffect(() => {
    const id = window.setInterval(() => {
      if (dirtyRef.current) {
        dirtyRef.current = false;
        onPersistRef.current(stRef.current);
      }
    }, 2500);
    return () => window.clearInterval(id);
  }, []);
  const discreteKey = `${st.status}|${st.pendingBattle?.id ?? ""}|${st.pendingBattle?.result ?? ""}|${st.festival ? `${st.festival.month}:${st.festival.stage}:${st.festival.cursor}:${st.festival.events[st.festival.cursor]?.picked ?? ""}` : ""}|${st.domestic ? `${st.domestic.month}:${st.domestic.dismissed.length}:${st.domestic.salaryTotal}` : ""}|${st.month}`;
  useEffect(() => {
    dirtyRef.current = false;
    onPersistRef.current(stRef.current);
  }, [discreteKey]);
  useEffect(
    () => () => {
      onPersistRef.current(stRef.current);
    },
    [],
  );

  /* ---------------- 胜利：发通关奖励（不设首通限制，每次通关均可领取） ---------------- */
  useEffect(() => {
    if (st.status === "won" && !st.rewardClaimed) {
      const claimed: HJ.HanjuState = { ...stRef.current, rewardClaimed: true };
      stRef.current = claimed;
      onWinRef.current(claimed);
      setSt((prev) => (prev.rewardClaimed ? prev : { ...prev, rewardClaimed: true }));
    }
  }, [st.status, st.rewardClaimed]);

  /* ---------------- 调试桥（探针用）：读实时状态 / 快进模拟 / 写回存档 ---------------- */
  useEffect(() => {
    const w = window as unknown as {
      __kmHanju?: {
        get: () => HJ.HanjuState;
        advance: (ms: number) => HJ.HanjuState;
        set: (next: HJ.HanjuState) => void;
        persist: () => void;
      };
    };
    const api = {
      get: () => stRef.current,
      advance: (ms: number) => {
        let cur = stRef.current;
        let left = Math.max(0, Math.floor(Number(ms) || 0));
        while (left > 0 && cur.status === "playing" && !cur.pendingBattle && !cur.festival && !cur.domestic) {
          const step = Math.min(4000, left);
          const next = HJ.hanjuStep(cur, step);
          left -= step;
          if (next === cur) break;
          cur = next;
        }
        stRef.current = cur;
        dirtyRef.current = true;
        setSt(cur);
        return cur;
      },
      set: (next: HJ.HanjuState) => {
        stRef.current = next;
        dirtyRef.current = true;
        setSt(next);
      },
      persist: () => onPersistRef.current(stRef.current),
    };
    w.__kmHanju = api;
    return () => {
      if (w.__kmHanju === api) delete w.__kmHanju;
    };
  }, []);

  /* ---------------- 进入战斗/庆典/内政时收起派遣状态 ---------------- */
  const overlayActive = !!st.pendingBattle || !!st.festival || !!st.domestic || st.status !== "playing";
  useEffect(() => {
    if (overlayActive) {
      setDispatchGen(null);
      setHoverCity(null);
    }
  }, [overlayActive]);

  /* ---------------- 舆图流水动画：4 帧循环 ---------------- */
  const [waterFrame, setWaterFrame] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setWaterFrame((f) => (f + 1) % WATER_FRAMES.length), 750);
    return () => window.clearInterval(id);
  }, []);

  /* ---------------- 战斗急报：我方触发战斗时视野切到对应城池，先提示再进战斗 ---------------- */
  const [battleIntro, setBattleIntro] = useState<{ id: string; text: string } | null>(null);
  const introBattleIdRef = useRef<string | null>(null);
  useEffect(() => {
    const b = st.pendingBattle;
    if (!b || st.status !== "playing" || st.festival || st.domestic) {
      if (!b) {
        introBattleIdRef.current = null;
        setBattleIntro(null);
      }
      return;
    }
    if (introBattleIdRef.current === b.id) return;
    introBattleIdRef.current = b.id;
    // 自动切换视野：攻城/守城居中到对应城池，野战居中到遭遇点
    const cityDef = b.cityId ? HJ.HANJU_CITY_BY_ID[b.cityId] : null;
    if (cityDef) {
      setCam(clampCamRef.current({ x: cityDef.x + 50, y: cityDef.y + 20 }));
    } else if (typeof b.x === "number" && typeof b.y === "number") {
      setCam(clampCamRef.current({ x: b.x, y: b.y }));
    }
    setBattleIntro({ id: b.id, text: battleAlertText(b) });
    const t = window.setTimeout(() => setBattleIntro((prev) => (prev && prev.id === b.id ? null : prev)), 1800);
    return () => window.clearTimeout(t);
  }, [st.pendingBattle, st.status, st.festival, st.domestic]);

  /* ---------------- 世界拖拽 ---------------- */
  const dragRef = useRef<{ id: number; x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(0);
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved) {
        if (Math.hypot(dx, dy) < 6) return;
        d.moved = true;
        setDragging(true);
      }
      setCam(clampCamRef.current({ x: d.cx - dx / scaleRef.current, y: d.cy - dy / scaleRef.current }));
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.id) return;
      dragRef.current = null;
      if (d.moved) suppressClickRef.current = Date.now();
      setDragging(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);
  const onViewPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // 派遣选目标期间锁定舆图：不能拖动平移（避免误拖导致点不到目标城）；小地图仍可定位
    if (dispatchGenRef.current) return;
    dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: camRef.current.x, cy: camRef.current.y, moved: false };
  };

  const draggedRecently = () => Date.now() - suppressClickRef.current < 260;

  const centerOnCity = useCallback((cityId: string) => {
    const def = HJ.HANJU_CITY_BY_ID[cityId];
    if (!def) return;
    setCam(clampCamRef.current({ x: def.x + 50, y: def.y + 20 }));
  }, []);

  /* ---------------- 小地图 ---------------- */
  const miniRef = useRef<HTMLDivElement | null>(null);
  const miniStartRef = useRef<{ x: number; y: number } | null>(null);
  const miniMoveTo = (clientX: number, clientY: number) => {
    const el = miniRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    const wx = clamp((clientX - r.left) / r.width, 0, 1) * WORLD_W;
    const wy = clamp((clientY - r.top) / r.height, 0, 1) * WORLD_H;
    setCam(clampCamRef.current({ x: wx, y: wy }));
  };
  // 相机视野中心落在某城附近 → 小地图信息卡显示该城 城防/收入/守将
  const miniNear = useMemo(() => {
    if (overlayActive) return null;
    let best: string | null = null;
    let dist = 235;
    for (const c of HJ.HANJU_CITIES) {
      const d = Math.hypot(c.x - camView.x, c.y - camView.y);
      if (d < dist) {
        dist = d;
        best = c.id;
      }
    }
    return best;
  }, [camView.x, camView.y, overlayActive]);
  useEffect(() => {
    setMiniFocus(miniNear);
  }, [miniNear]);
  const onMiniDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    miniStartRef.current = { x: e.clientX, y: e.clientY };
    miniMoveTo(e.clientX, e.clientY);
  };
  const onMiniMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!miniStartRef.current) return;
    e.stopPropagation();
    miniMoveTo(e.clientX, e.clientY);
  };
  const onMiniUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = miniStartRef.current;
    miniStartRef.current = null;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) {
      const city = miniNear ?? miniFocus;
      if (city) {
        centerOnCity(city);
        setPanelCity(city);
      }
    }
  };

  /* ---------------- 派遣 ---------------- */
  const doDispatch = useCallback(
    (targetCityId: string) => {
      const gid = dispatchGenRef.current;
      if (!gid) return;
      const cur = stRef.current;
      const gen = HJ.hanjuGeneral(cur, gid);
      const target = HJ.hanjuCity(cur, targetCityId);
      if (!gen || !target) return;
      if (gen.cityId === targetCityId) {
        showToast(`${gen.name} 已驻守 ${HJ.hanjuCityName(targetCityId)}`);
        return;
      }
      const res = HJ.hanjuDispatch(cur, gid, targetCityId);
      if (!res.ok) {
        showToast(res.message);
        return;
      }
      setSt(res.state);
      setDispatchGen(null);
      setPanelCity(targetCityId);
      setHoverCity(null);
      showToast(res.message);
    },
    [showToast],
  );

  const onCityClick = (cityId: string) => {
    if (draggedRecently()) return;
    if (dispatchGenRef.current) {
      doDispatch(cityId);
      return;
    }
    setPanelCity((prev) => (prev === cityId ? null : cityId));
  };

  /* ---------------- 重开 / 返回 ---------------- */
  const doClose = useCallback(() => {
    onPersistRef.current(stRef.current);
    onCloseRef.current(stRef.current);
  }, []);
  const doRestart = () => {
    const fresh = onRestartRef.current();
    setConfirmRestart(false);
    if (!fresh) {
      showToast("武将数据尚未就绪，请稍后再试");
      return;
    }
    setSt(fresh);
    setPanelCity(HJ.HANJU_START_CITY);
    setDispatchGen(null);
    setHoverCity(null);
    setMiniFocus(null);
    const def = HJ.HANJU_CITY_BY_ID[HJ.HANJU_START_CITY];
    setCam(clampCamRef.current({ x: def.x + 50, y: def.y + 20 }));
    dirtyRef.current = false;
    onPersistRef.current(fresh);
    showToast("重新开局：半熟军 起于 新野");
  };

  /* ---------------- 键盘（地图层；战斗/庆典/内政由子层接管） ---------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const cur = stRef.current;
      const code = e.code;
      if (confirmRestart) {
        if (code === "Escape") setConfirmRestart(false);
        return;
      }
      if (cur.pendingBattle || cur.festival || cur.domestic) return;
      if (code === "Escape") {
        e.preventDefault();
        if (dispatchGenRef.current) {
          setDispatchGen(null);
          showToast("已取消派遣");
        } else if (panelCityRef.current) {
          setPanelCity(null);
        } else {
          doClose();
        }
        return;
      }
      if (code === "KeyK") {
        e.preventDefault();
        doClose();
        return;
      }
      if (cur.status !== "playing") return;
      // 派遣选目标时同样禁用键盘平移（WASD/方向键），防止选城时视野滑动
      if (dispatchGenRef.current) return;
      const step = 130 / scaleRef.current;
      let dx = 0;
      let dy = 0;
      if (code === "ArrowLeft" || code === "KeyA") dx = -step;
      else if (code === "ArrowRight" || code === "KeyD") dx = step;
      else if (code === "ArrowUp" || code === "KeyW") dy = -step;
      else if (code === "ArrowDown" || code === "KeyS") dy = step;
      if (dx || dy) {
        e.preventDefault();
        setCam((prev) => clampCamRef.current({ x: prev.x + dx, y: prev.y + dy }));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmRestart, doClose, showToast]);

  /* ---------------- 派生数据 ---------------- */
  const counts = HJ.hanjuCityCounts(st);
  const playerGens = st.generals.filter((g) => g.faction === "player");
  const monthLeft = Math.max(0, HJ.HANJU_MONTH_MS - st.clock);
  const monthPct = clamp((st.clock / HJ.HANJU_MONTH_MS) * 100, 0, 100);

  const previewPath = useMemo(() => {
    if (!dispatchGen || !hoverCity || overlayActive) return null;
    const g = HJ.hanjuGeneral(st, dispatchGen);
    if (!g || hoverCity === g.cityId) return null;
    return HJ.hanjuPath(g.cityId, hoverCity);
  }, [dispatchGen, hoverCity, st, overlayActive]);

  const dispatchGenObj = dispatchGen ? HJ.hanjuGeneral(st, dispatchGen) ?? null : null;

  const worldStyle: CSSProperties = {
    width: WORLD_W,
    height: WORLD_H,
    transform: `translate(${Math.round(view.w / 2 - camView.x * scale)}px, ${Math.round(view.h / 2 - camView.y * scale)}px) scale(${scale})`,
    ["--hs" as string]: scale,
    ["--inv" as string]: invScale,
  } as CSSProperties;

  const focusedCity = miniNear ? HJ.hanjuCity(st, miniNear) : null;
  const focusedDef = miniNear ? HJ.HANJU_CITY_BY_ID[miniNear] : null;

  return (
    <div className={`${s.stage}${panelCity && !overlayActive ? ` ${s.stagePanel}` : ""}`} data-hanju-stage data-narrow={narrow ? "1" : "0"}>
      {/* ================= 顶栏 ================= */}
      <div className={s.topbar} data-hanju-topbar>
        <h3 className={s.topTitle}>
          半熟英雄
          <small>{seasonLabel ? `限时赛季 · ${seasonLabel}` : "限时赛季"} · 武将 Lv1–12</small>
          {seasonNote && <small style={{ marginLeft: 10, opacity: 0.85, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{seasonNote}</small>}
        </h3>
        <div className={s.topStats}>
          <span className={`${s.coinChip}${st.coins < 0 ? ` ${s.neg}` : ""}`}>
            半熟币 <b>{st.coins}</b>
          </span>
          <span className={s.cityChip}>
            城池 <b>{counts.player}/9</b>
          </span>
          <span>
            武将 <b>{playerGens.length}</b>
          </span>
        </div>
        <div className={`${s.cdWrap}${monthLeft <= 60000 ? ` ${s.eminent}` : ""}`}>
          <span>距月末庆典</span>
          <div className={s.cdBar}>
            <i style={{ width: `${monthPct}%` }} />
          </div>
          <b>{fmtClock(monthLeft)}</b>
        </div>
        <button type="button" className={s.topBtn} onClick={() => setConfirmRestart(true)}>
          重开
        </button>
        <button type="button" className={s.topBtn} onClick={doClose}>
          返回<kbd>K</kbd>
        </button>
      </div>

      {/* ================= 舆图视口 ================= */}
      <div
        ref={viewRef}
        className={`${s.viewport}${dragging ? ` ${s.dragging}` : ""}${dispatchGen && !overlayActive ? ` ${s.locked}` : ""}`}
        onPointerDown={onViewPointerDown}
      >
        <div className={s.world} style={worldStyle}>
          <img className={s.worldBg} src="/game-assets/kongming/hanju/hanju-world.png" alt="" draggable={false} />
          {WATER_FRAMES.map((src, i) => (
            <img
              key={src}
              className={s.worldWater}
              data-active={i === waterFrame ? "1" : "0"}
              src={src}
              alt=""
              draggable={false}
            />
          ))}
          <svg className={s.roads} width={WORLD_W} height={WORLD_H} viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}>
            <text className={s.worldLabel} x={WORLD_W / 2} y={WORLD_H - 56} textAnchor="middle">
              荆 襄 九 城
            </text>
            {previewPath && previewPath.length > 1 && (() => {
              const pts = HJ.hanjuPathPoints(previewPath);
              const str = pts.map((p) => `${p.x},${p.y}`).join(" ");
              return (
                <>
                  <polyline className={s.routePreviewBase} points={str} style={{ strokeWidth: 16 / scale }} />
                  <polyline
                    className={s.routePreview}
                    points={str}
                    style={{ strokeWidth: 9 / scale, strokeDasharray: `${22 / scale} ${16 / scale}` }}
                  />
                </>
              );
            })()}
          </svg>

          {/* 城池节点 */}
          {st.cities.map((c) => {
            const def = HJ.HANJU_CITY_BY_ID[c.id];
            if (!def) return null;
            const color = factionColor(c.owner);
            const garrison = HJ.hanjuGarrison(st, c.id, c.owner);
            const income = HJ.hanjuCityMonthlyIncome(st, c.id);
            const isSel = panelCity === c.id;
            const isTarget = !!dispatchGen && hoverCity === c.id;
            const isHover = hoverCity === c.id || miniFocus === c.id;
            const isHere = dispatchGenObj?.cityId === c.id;
            const style: CSSProperties = { left: def.x, top: def.y, ["--fc" as string]: color } as CSSProperties;
            return (
              <button
                key={c.id}
                type="button"
                className={`${s.city}${isSel ? ` ${s.citySel}` : ""}${isTarget ? ` ${s.cityTarget}` : ""}${isHover && !isTarget ? ` ${s.cityHover}` : ""}`}
                style={style}
                data-city={c.id}
                data-owner={c.owner === HJ.HANJU_PLAYER ? "player" : "enemy"}
                onClick={(e) => {
                  e.stopPropagation();
                  onCityClick(c.id);
                }}
                onPointerEnter={() => setHoverCity(c.id)}
                onPointerLeave={() => setHoverCity((prev) => (prev === c.id ? null : prev))}
              >
                <span className={s.cityArt}>
                  <img src={CITY_ART} alt="" draggable={false} />
                </span>
                <span className={s.cityUI}>
                  <span className={s.cityFlag} />
                  {isTarget && <span className={s.cityTargetBadge}>▶ 派往</span>}
                  <span className={s.cityPlate}>
                    <span className={s.cityHead}>
                      <span className={s.cityName}>{def.name}</span>
                      <i className={s.cityLv}>Lv{c.defense}</i>
                      <span className={s.cityPips}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <i key={n} data-on={n <= c.defense ? "1" : "0"} />
                        ))}
                      </span>
                    </span>
                    <span className={s.cityFaces}>
                      {garrison.length === 0 ? (
                        <em className={s.cityEmpty}>空城</em>
                      ) : (
                        garrison.slice(0, HJ.HANJU_GARRISON_MAX).map((g) => {
                          const look = buildLook(data, g.name);
                          return (
                            <span key={g.id} className={s.cityFace} data-mine={g.faction === HJ.HANJU_PLAYER ? "1" : "0"} title={`${g.name} Lv${g.level}（经验 ${g.exp}/${HJ.HANJU_LEVEL_EXP}）兵${g.hp}/${g.maxHp} 杂兵×${g.soldiers}`}>
                              {look.face ? <img src={look.face} alt={g.name} loading="lazy" draggable={false} /> : <i style={{ ["--fc" as string]: color }}>{g.name.slice(0, 1)}</i>}
                            </span>
                          );
                        })
                      )}
                    </span>
                    <span className={s.cityFoot}>
                      <em>{c.owner === HJ.HANJU_PLAYER ? "半熟军" : HJ.hanjuFactionName(c.owner)}</em>
                      <em className={s.cityIncome}>
                        +{income}
                        {c.incomeMul !== 1 ? `×${c.incomeMul}` : ""}/月
                      </em>
                    </span>
                  </span>
                  {c.lastEvent && <span className={s.cityEvent} data-kind={c.lastEvent}>{c.lastEvent}</span>}
                  {isHere && <span className={s.cityHere}>◆ 出发地</span>}
                </span>
              </button>
            );
          })}

          {/* 行军单位 */}
          {st.marches.map((m) => {
            const g = HJ.hanjuGeneral(st, m.generalId);
            if (!g) return null;
            const def = HJ.HANJU_CITY_BY_ID[m.targetCityId];
            const pos = HJ.hanjuMarchPosition(m.path, m.departAt, st.clock);
            const look = buildLook(data, g.name);
            const color = factionColor(m.faction);
            const pct = Math.max(0, Math.min(100, (g.hp / Math.max(1, g.maxHp)) * 100));
            // 常规剧情行走条带：按当前路段行进朝向切帧（上 0/1、下 2/3、左 4/5、右 6/7），每 120ms 两帧交替
            const facing = pos.facing;
            const walkPhase = Math.floor(st.clock / 120);
            const walkFrame = look.walkStrip ? HJ.hanjuWalkFrameForFacing(facing, walkPhase) : 0;
            const flip = !look.walkStrip && facing === "left";
            const walkStyle = { ["--f" as string]: walkFrame } as CSSProperties;
            const style: CSSProperties = { left: pos.x, top: pos.y, ["--fc" as string]: color } as CSSProperties;
            const mine = m.faction === HJ.HANJU_PLAYER;
            return (
              <div
                key={m.id}
                className={`${s.march}${mine ? ` ${s.marchMine}` : ""}${flip ? ` ${s.marchFlip}` : ""}`}
                style={style}
                data-march={m.id}
                data-mine={mine ? "1" : "0"}
                data-facing={facing}
                data-frame={look.walkStrip ? walkFrame : undefined}
                title={`${g.name} → ${def?.name ?? ""}`}
              >
                <span className={s.marchFlag} />
                <div className={s.marchBody}>
                  {look.walkStrip ? (
                    <span className={s.marchWalk} style={walkStyle}>
                      <TintedSprite src={look.walkStrip} palette={look.palette} className={s.marchWalkImg} alt="" />
                    </span>
                  ) : look.sprite ? (
                    <TintedSprite src={look.sprite} palette={look.palette} className={s.marchSprite} alt="" />
                  ) : look.face ? (
                    <span className={s.marchFace}>
                      <img src={look.face} alt="" draggable={false} />
                    </span>
                  ) : null}
                </div>
                <span className={s.marchName}>
                  {g.name} <em className={s.marchLv}>Lv{g.level}</em>
                  {mine && <span className={s.marchTag}>{def?.name ?? ""}</span>}
                </span>
                <span className={s.marchHp}>
                  <i style={{ width: `${pct}%` }} />
                </span>
              </div>
            );
          })}
        </div>

        {/* 最近一次战斗结算战报（城收入 / 经验 / 升级 / 战败降级） */}
        {st.lastBattleReward && !overlayActive && (
          <div className={s.rewardBanner} data-battle-reward>
            <b>战报 · {st.lastBattleReward.title}</b>
            <span>
              {st.lastBattleReward.cityIncome > 0 && <>城收入 <em>+{st.lastBattleReward.cityIncome}</em> 半熟币　</>}
              {st.lastBattleReward.exp > 0 && <>主将经验 <em>+{st.lastBattleReward.exp}</em>（每级 {HJ.HANJU_LEVEL_EXP} 升级）</>}
              {st.lastBattleReward.levelUps.map((x) => `　${x.name} 升至 Lv${x.to}！`).join("")}
              {st.lastBattleReward.demotions.map((x) => `　${x.name} 战败下野，Lv${x.from}→Lv${x.to}`).join("")}
              {st.lastBattleReward.cityIncome === 0 && st.lastBattleReward.exp === 0 && st.lastBattleReward.demotions.length === 0 ? "未获战利" : ""}
            </span>
          </div>
        )}

        {/* 派遣提示条 */}
        {dispatchGenObj && !overlayActive && (
          <div className={s.hintBar}>
            <span>
              派遣 <b>{dispatchGenObj.name}</b>（自 {HJ.hanjuCityName(dispatchGenObj.cityId)}）
            </span>
            {previewPath && hoverCity ? (
              <em>
                → {HJ.hanjuCityName(hoverCity)} · {previewPath.map((id) => HJ.hanjuCityName(id)).join("→")} · 约 {Math.round(HJ.hanjuMarchDuration(previewPath) / 1000)} 秒
              </em>
            ) : (
              <em>点击目标城池出兵 / 移防</em>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDispatchGen(null);
              }}
            >
              取消 Esc
            </button>
          </div>
        )}

        {/* 城池面板 */}
        {panelCity && !overlayActive && (
          <CityPanel
            state={st}
            cityId={panelCity}
            data={data}
            dispatchGen={dispatchGen}
            onClose={() => setPanelCity(null)}
            onQuickDispatch={(gid) => {
              setDispatchGen(gid);
              setPanelCity(null);
              showToast("请点地图上的目标城池出兵（点「取消」放弃）");
            }}
          />
        )}

        {/* 小地图 */}
        <div className={s.miniWrap}>
          <div ref={miniRef} className={s.minimap} data-hanju-minimap onPointerDown={onMiniDown} onPointerMove={onMiniMove} onPointerUp={onMiniUp} onPointerCancel={onMiniUp}>
            <img className={s.miniBg} src="/game-assets/kongming/hanju/hanju-world.png" alt="" draggable={false} />
            <img className={s.miniBg} data-active="1" src={WATER_FRAMES[waterFrame]} alt="" draggable={false} />
            <svg viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} preserveAspectRatio="none">
              {st.cities.map((c) => {
                const def = HJ.HANJU_CITY_BY_ID[c.id];
                return (
                  <circle
                    key={c.id}
                    className={`${s.miniDot}${miniFocus === c.id ? ` ${s.miniDotFocus}` : ""}`}
                    cx={def.x}
                    cy={def.y}
                    r={miniFocus === c.id ? 40 : 28}
                    fill={factionColor(c.owner)}
                  />
                );
              })}
              {st.marches.map((m) => {
                const pos = HJ.hanjuMarchPosition(m.path, m.departAt, st.clock);
                const mine = m.faction === HJ.HANJU_PLAYER;
                return (
                  <circle
                    key={m.id}
                    className={s.miniMarch}
                    data-mine={mine ? "1" : "0"}
                    cx={pos.x}
                    cy={pos.y}
                    r={mine ? 22 : 18}
                    fill={factionColor(m.faction)}
                    stroke={mine ? "#ffffff" : "#0a0f10"}
                    strokeWidth={mine ? 9 : 6}
                  />
                );
              })}
              <rect
                className={s.miniView}
                x={camView.x - view.w / 2 / scale}
                y={camView.y - view.h / 2 / scale}
                width={view.w / scale}
                height={view.h / scale}
                strokeWidth={18}
              />
            </svg>
            <span className={s.miniCap}>舆图</span>
          </div>
          {miniFocus && focusedCity && focusedDef && (
            <div className={s.miniInfo} data-mini-info={focusedCity.id} style={{ ["--fc" as string]: factionColor(focusedCity.owner) } as CSSProperties}>
              <h5>
                <i />
                {focusedDef.name}
                <em>{focusedCity.owner === HJ.HANJU_PLAYER ? "半熟军" : HJ.hanjuFactionName(focusedCity.owner)}</em>
              </h5>
              <p>
                <span>城防</span>
                <b>
                  Lv{focusedCity.defense}（最高 5）· 当前半熟币 <em>{st.coins}</em>
                </b>
              </p>
              <p className={s.miniIncome}>
                <span>城收入</span>
                <b>
                  +{HJ.hanjuCityMonthlyIncome(st, focusedCity.id)}
                  {focusedCity.incomeMul !== 1 ? ` ×${focusedCity.incomeMul}` : ""} 半熟币/月
                </b>
              </p>
              <p>
                <span>驻守</span>
                <b>
                  {HJ.hanjuGarrison(st, focusedCity.id, focusedCity.owner).length}/{HJ.HANJU_GARRISON_MAX} 将
                </b>
              </p>
              <p>
                <span>可征募</span>
                <b>
                  城防 Lv{focusedCity.defense} × 8 = {HJ.hanjuRecruitCap(focusedCity.defense)} 名/月
                </b>
              </p>
              {focusedCity.owner === HJ.HANJU_PLAYER && (
                <p>
                  <span>预备兵士</span>
                  <b>
                    {(focusedCity.reserve ?? 0)}/{HJ.HANJU_RESERVE_MAX}（出城前 / 守城战前自动补满）
                  </b>
                </p>
              )}
            </div>
          )}
        </div>

        {/* 军情（完整显示，最新在上，可滚动回看） */}
        <div className={s.bottomBar} data-hanju-log>
          <h6>
            军情<small>共 {st.log.length} 条</small>
          </h6>
          <ul>
            {st.log.map((l, i) => (
              <li key={`${l.month}-${l.clock}-${i}`} data-tone={l.tone}>
                <small>第{l.month}月</small>
                {l.text}
              </li>
            ))}
          </ul>
        </div>

        {toastMsg && <div className={s.toastMsg}>{toastMsg}</div>}
      </div>

      {/* ================= 战斗急报（切镜提示，1.8s 后进入战斗层） ================= */}
      {battleIntro && st.pendingBattle && st.pendingBattle.id === battleIntro.id && st.status === "playing" && !st.festival && !st.domestic && (
        <div className={s.battleAlert} data-hanju-alert data-city={st.pendingBattle.cityId ?? ""}>
          <span>军情急报</span>
          <b>{battleIntro.text}</b>
        </div>
      )}

      {/* ================= 战斗层 ================= */}
      {st.pendingBattle && st.status === "playing" && !st.festival && !st.domestic && !(battleIntro && battleIntro.id === st.pendingBattle.id) && (
        <BattleOverlay
          key={st.pendingBattle.id}
          battle={st.pendingBattle}
          data={data}
          onUpdate={(b) => setSt((prev) => (prev.pendingBattle && prev.pendingBattle.id === b.id ? { ...prev, pendingBattle: b } : prev))}
          onFinish={() => setSt((prev) => (prev.pendingBattle && prev.pendingBattle.result ? HJ.hanjuAfterBattle(prev) : prev))}
        />
      )}

      {/* ================= 月末庆典 ================= */}
      {st.festival && st.status === "playing" && (
        <FestivalOverlay
          state={st}
          data={data}
          onPick={(idx) => {
            const cur = stRef.current;
            const r = HJ.hanjuFestivalPick(cur, idx);
            if (r.ok) {
              setSt(r.state);
              showToast(r.message);
            } else {
              showToast(r.message);
            }
          }}
          onNext={() => {
            const cur = stRef.current;
            const next = HJ.hanjuFestivalNext(cur);
            if (next !== cur) {
              setSt(next);
            }
          }}
          onToDomestic={() => {
            setSt((prev) => HJ.hanjuFestivalToDomestic(prev));
          }}
        />
      )}

      {/* ================= 内政管理 ================= */}
      {st.domestic && st.status === "playing" && !st.festival && (
        <DomesticOverlay
          state={st}
          data={data}
          onDismiss={(gid) => {
            const r = HJ.hanjuDomesticDismiss(stRef.current, gid);
            if (r.ok) setSt(r.state);
            showToast(r.message);
          }}
          onRecruit={(cityId, gid) => {
            const r = HJ.hanjuDomesticRecruit(stRef.current, cityId, gid);
            if (r.ok) setSt(r.state);
            showToast(r.message);
          }}
          onFortify={(cityId) => {
            const r = HJ.hanjuDomesticFortify(stRef.current, cityId);
            if (r.ok) setSt(r.state);
            showToast(r.message);
          }}
          onEnd={() => {
            const r = HJ.hanjuDomesticEnd(stRef.current);
            if (r.ok) {
              setSt(r.state);
              showToast(r.message);
              const first = HJ.hanjuOwnedCities(r.state, HJ.HANJU_PLAYER)[0];
              if (first) centerOnCity(first.id);
            } else {
              showToast(r.message);
            }
          }}
        />
      )}

      {/* ================= 胜负结算 ================= */}
      {st.status !== "playing" && !st.festival && !st.domestic && (
        <div className={s.modalLayer}>
          <div className={`${s.modalCard} ${s.endCard}`}>
            <div className={s.modalHead}>
              <h3>{st.status === "won" ? "半熟英雄 · 九城一统" : "半熟英雄 · 败北"}</h3>
              <span className={s.mSub}>历经 {st.month} 月</span>
            </div>
            <div className={s.modalBody}>
              <h2 className={s.endTitle} data-kind={st.status}>
                {st.status === "won" ? "九州归心，半熟军一统荆襄！" : "半熟军失去了最后的城池…"}
              </h2>
              {st.status === "won" ? (
                <>
                  <p className={s.endText}>荆州九城尽入半熟军麾下。通关奖励已发放至存档（不设首通限制，每次通关均可领取）：</p>
                  <div className={s.endRewards}>
                    <span>
                      <em>金</em>
                      {HJ.HANJU_CLEAR_MONEY}
                    </span>
                    {HJ.HANJU_CLEAR_ITEMS.map((it) => (
                      <span key={it.name}>
                        <em>{it.name}</em>×{it.count}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <p className={s.endText}>城池尽失，半熟军的旗帜倒在了荆襄大地上。可以重新开局，再图霸业。</p>
              )}
              <div className={s.endBtns}>
                <button type="button" className={`${s.mBtn} ${s.mBtnMain}`} onClick={doRestart}>
                  重新开局
                </button>
                <button type="button" className={s.mBtn} onClick={doClose}>
                  返回<Kbd />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= 重开确认 ================= */}
      {confirmRestart && (
        <div className={s.modalLayer}>
          <div className={`${s.modalCard} ${s.endCard}`}>
            <div className={s.modalHead}>
              <h3>重新开局？</h3>
            </div>
            <div className={s.modalBody}>
              <p className={s.endText}>
                当前第 {st.month} 月的进度（{(counts.player ?? 0)} 城 / {playerGens.length} 将）将清空，回到第 1 月的新野重新开始。
                {st.rewardClaimed ? "本期通关奖励已领取，不影响。" : ""}
              </p>
              <div className={s.endBtns}>
                <button type="button" className={`${s.mBtn} ${s.mBtnDanger}`} onClick={doRestart}>
                  确认重开
                </button>
                <button type="button" className={s.mBtn} onClick={() => setConfirmRestart(false)}>
                  取消
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Kbd() {
  return <kbd style={{ font: "inherit", opacity: 0.7, marginLeft: "0.25em" }}>K</kbd>;
}

/* ============================================================================
 * 城池信息面板
 * ========================================================================== */

function CityPanel({
  state,
  cityId,
  data,
  dispatchGen,
  onClose,
  onQuickDispatch,
}: {
  state: HJ.HanjuState;
  cityId: string;
  data: GameData;
  dispatchGen: string | null;
  onClose: () => void;
  onQuickDispatch: (gid: string) => void;
}) {
  const def = HJ.HANJU_CITY_BY_ID[cityId];
  const city = HJ.hanjuCity(state, cityId);
  if (!def || !city) return null;
  const color = factionColor(city.owner);
  const mine = city.owner === HJ.HANJU_PLAYER;
  const garrison = HJ.hanjuGarrison(state, cityId, city.owner);
  const income = HJ.hanjuCityMonthlyIncome(state, cityId);
  const marchingIn = state.marches.filter((m) => m.path[m.path.length - 1] === cityId);
  const marchingFrom = mine ? state.marches.filter((m) => m.faction === HJ.HANJU_PLAYER && m.path[0] === cityId) : [];
  return (
    <div className={s.cityPanel} data-city-panel style={{ ["--fc" as string]: color } as CSSProperties} data-panel={cityId}>
      <div className={s.cpHead}>
        <h4>{def.name}</h4>
        <em>{mine ? "半熟军" : HJ.hanjuFactionName(city.owner)}</em>
        <button type="button" className={s.cpClose} onClick={onClose}>
          ✕
        </button>
      </div>
      <div className={s.cpBody}>
        <dl className={s.cpFacts}>
          <dt>城防</dt>
          <dd>
            <b>Lv{city.defense}</b>
            <span className={s.cpPips}>
              {[1, 2, 3, 4, 5].map((n) => (
                <i key={n} data-on={n <= city.defense ? "1" : "0"} />
              ))}
            </span>
            <span className={s.cpNoteLine}>（最高 5）</span>
          </dd>
          <dt>当前半熟币</dt>
          <dd data-city-coins={cityId}>
            <b className="gold">{state.coins}</b>
            <span className={s.cpNoteLine}>半熟军当前剩余（各城防共用；城战胜利结算城收入）</span>
          </dd>
          <dt>城收入</dt>
          <dd>
            <b className="gold">+{income}</b>
            <span className={s.cpNoteLine}>
              半熟币/月{city.incomeMul !== 1 ? ` · 本月 ×${city.incomeMul}` : ""}
            </span>
          </dd>
          <dt>驻守</dt>
          <dd>
            <b>
              {garrison.length}/{HJ.HANJU_GARRISON_MAX}
            </b>
            <span className={s.cpNoteLine}>将 · 每将带 4 名杂兵</span>
          </dd>
          {mine && (
            <>
              <dt>可征募</dt>
              <dd>
                <b>城防 Lv{city.defense} × 8 = {HJ.hanjuRecruitCap(city.defense)} 名/月</b>
                <span className={s.cpNoteLine}>内政时可征募；多出的兵士存为预备兵士，出城前 / 守城战前自动补满 4 个杂兵位</span>
              </dd>
              <dt>预备兵士</dt>
              <dd>
                <b>{city.reserve ?? 0}/{HJ.HANJU_RESERVE_MAX}</b>
                <span className={s.cpNoteLine}>本月剩余名额 {city.recruitLeft ?? 0} 名</span>
              </dd>
            </>
          )}
        </dl>

        {mine ? (
          <>
            <div className={s.cpSection}>驻守武将</div>
            <div className={s.cpGenList}>
              {garrison.length === 0 && <div className={s.cpEmpty}>城中无待命武将</div>}
              {garrison.map((g) => {
                const look = buildLook(data, g.name);
                const hpPct = Math.round((g.hp / Math.max(1, g.maxHp)) * 100);
                const selected = dispatchGen === g.id;
                return (
                  <div key={g.id} className={s.cpGen} data-sel={selected ? "1" : "0"}>
                    <span className={s.cpGenFace}>
                      {look.face ? <img src={look.face} alt={g.name} draggable={false} /> : <i style={{ ["--fc" as string]: color }}>{g.name.slice(0, 1)}</i>}
                    </span>
                    <div className={s.cpGenInfo}>
                      <div className={s.cpGenName}>
                        {g.name}
                        <small>Lv{g.level} · 经验 {g.exp}/{HJ.HANJU_LEVEL_EXP} · 武 {g.str} 智 {g.ler} 速 {g.spd}</small>
                      </div>
                      <div className={s.cpGenMeta}>
                        <span>兵 {g.hp}/{g.maxHp}</span>
                        <span className={s.cpHpBar}>
                          <i style={{ width: `${hpPct}%` }} />
                        </span>
                        <span className={s.cpPips4}>
                          {[0, 1, 2, 3].map((n) => (
                            <i key={n} data-on={n < g.soldiers ? "1" : "0"} />
                          ))}
                        </span>
                      </div>
                      <div className={s.cpGenMeta}>
                        <span>俸禄 {g.salary}/月</span>
                        <span>攻 {g.atk} 防 {g.def}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={s.cpGenBtn}
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickDispatch(g.id);
                      }}
                    >
                      {selected ? "已选 · 点地图城" : "派遣 →"}
                    </button>
                  </div>
                );
              })}
            </div>
            {garrison.length > 0 && <div className={s.cpTip}>点「派遣 →」后点击舆图上的目标城：己方城移防，敌城则到城下攻城。</div>}
            {marchingFrom.length > 0 && (
              <>
                <div className={s.cpSection}>自本城出征中</div>
                <div className={s.cpGenList}>
                  {marchingFrom.map((m) => {
                    const g = HJ.hanjuGeneral(state, m.generalId);
                    if (!g) return null;
                    return (
                      <div key={m.id} className={s.cpGen} style={{ ["--fc" as string]: color } as CSSProperties}>
                        <span className={s.cpGenFace}>
                          <i>{g.name.slice(0, 1)}</i>
                        </span>
                        <div className={s.cpGenInfo}>
                          <div className={s.cpGenName}>
                            {g.name}
                            <small>Lv{g.level} · 行军中</small>
                          </div>
                          <div className={s.cpGenMeta}>
                            <span>
                              → {HJ.hanjuCityName(m.targetCityId)}（{m.path.map((id) => HJ.hanjuCityName(id)).join("→")}）
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <div className={s.cpSection}>守军</div>
            <div className={s.cpGenList}>
              {garrison.length === 0 && <div className={s.cpEmpty}>空城（可直接进占）</div>}
              {garrison.map((g) => {
                const look = buildLook(data, g.name);
                const hpPct = Math.round((g.hp / Math.max(1, g.maxHp)) * 100);
                return (
                  <div key={g.id} className={s.cpGen}>
                    <span className={s.cpGenFace}>
                      {look.face ? <img src={look.face} alt={g.name} draggable={false} /> : <i style={{ ["--fc" as string]: color }}>{g.name.slice(0, 1)}</i>}
                    </span>
                    <div className={s.cpGenInfo}>
                      <div className={s.cpGenName}>
                        {g.name}
                        <small>Lv{g.level} · 经验 {g.exp}/{HJ.HANJU_LEVEL_EXP} · 武 {g.str} 智 {g.ler} 速 {g.spd}</small>
                      </div>
                      <div className={s.cpGenMeta}>
                        <span>兵 {g.hp}/{g.maxHp}</span>
                        <span className={s.cpHpBar}>
                          <i style={{ width: `${hpPct}%` }} />
                        </span>
                        <span className={s.cpPips4}>
                          {[0, 1, 2, 3].map((n) => (
                            <i key={n} data-on={n < g.soldiers ? "1" : "0"} />
                          ))}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {marchingIn.length > 0 && (
              <>
                <div className={s.cpSection}>正在逼近</div>
                <div className={s.cpGenList}>
                  {marchingIn.map((m) => {
                    const g = HJ.hanjuGeneral(state, m.generalId);
                    if (!g) return null;
                    const secs = Math.max(0, Math.round((HJ.hanjuMarchDuration(m.path) - (state.clock - m.departAt)) / 1000));
                    return (
                      <div key={m.id} className={s.cpGen}>
                        <div className={s.cpGenInfo}>
                          <div className={s.cpGenName}>
                            {g.name}
                            <small>Lv{g.level} · {HJ.hanjuFactionName(m.faction)}</small>
                          </div>
                          <div className={s.cpGenMeta}>
                            <span>约 {secs} 秒后抵达</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {dispatchGen && <div className={s.cpTip}>已选中出发武将：点击本城可向此城派兵（抵达后攻城）。</div>}
          </>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 战斗层（常规战斗页式：我方在左 / 敌方在右，主将 + 4 杂兵，指令 攻击/突击/固守/撤退）
 * ========================================================================== */

function battleResultText(b: HJ.HanjuBattleState, playerSide: HJ.HanjuBattleSide): { win: boolean | "flee"; title: string; text: string } {
  if (b.result === "flee") {
    return { win: "flee", title: "撤 兵", text: `${b.attackerName} 自 ${b.cityId ? HJ.hanjuCityName(b.cityId) : "野战"} 城下撤兵，退回出发城。` };
  }
  const won = b.result === playerSide;
  if (b.kind === "field") {
    return won
      ? { win: true, title: "野战胜利", text: `${b.attackerName} 击退 ${b.defenderName}，继续向目标进军。` }
      : { win: false, title: "野战失利", text: `${b.attackerName} 不敌 ${b.defenderName}，败退下野。` };
  }
  if (b.kind === "siege") {
    if (!won) return { win: false, title: "攻城失利", text: `${b.attackerName} 败于 ${b.defenderName} 麾下，下野。` };
    const wave = b.wave ?? 1;
    const total = Math.max(wave, b.wavesTotal ?? 1);
    const cityName = HJ.hanjuCityName(b.cityId);
    if (wave < total) {
      return {
        win: true,
        title: `第 ${wave}/${total} 战 告捷`,
        text: `击破 守将 ${b.defenderName}！${cityName} 仍有守将出战，继续第 ${wave + 1} 战。`,
      };
    }
    return {
      win: true,
      title: "破 城",
      text: `击破 ${cityName} 最后一员守将 ${b.defenderName}${total > 1 ? `（第 ${total}/${total} 战）` : ""}，${cityName} 城破易主！`,
    };
  }
  const dw = b.wave ?? 1;
  const dt = Math.max(dw, b.wavesTotal ?? 1);
  const dCity = HJ.hanjuCityName(b.cityId);
  if (won) {
    return {
      win: true,
      title: "守 城 成 功",
      text: `击退 ${HJ.hanjuFactionName(b.attackerFaction)} ${b.attackerName}，守住了 ${dCity}${dt > 1 ? `（第 ${dw}/${dt} 战）` : ""}。`,
    };
  }
  return {
    win: false,
    title: "守 将 败 退",
    text:
      dw < dt
        ? `${b.defenderName} 不敌 ${b.attackerName}，${dCity} 告急！继续第 ${dw + 1} 战（共 ${dt} 场）。`
        : `${b.defenderName} 不敌 ${b.attackerName}，${dCity} 城破！城中守将全部下野。`,
  };
}

function BattleOverlay({
  battle,
  data,
  onUpdate,
  onFinish,
}: {
  battle: HJ.HanjuBattleState;
  data: GameData;
  onUpdate: (b: HJ.HanjuBattleState) => void;
  onFinish: () => void;
}) {
  const [anim, setAnim] = useState<{ events: HJ.HanjuBattleEvent[]; idx: number; base: Record<string, number> } | null>(null);
  /** 原版战斗待机两帧：每 500ms 切一次（阵亡后停用）。 */
  const [animFrame, setAnimFrame] = useState(0);
  /** 攻击帧：演出轮到某单位出手时按原版攻击帧序 ~120ms 切帧（主将用角色模型，杂兵用兵士模型 52）。 */
  const [atkTick, setAtkTick] = useState(0);
  /** 战斗指令子菜单：主菜单 / 计谋 / 阵形（仅智将显示）。 */
  const [menuMode, setMenuMode] = useState<"main" | "skill" | "formation">("main");
  const actorEvent = anim && anim.idx >= 0 ? anim.events[anim.idx] : null;
  useEffect(() => {
    if (!actorEvent) return;
    setAtkTick(0);
    const t = window.setInterval(() => setAtkTick((v) => v + 1), 120);
    return () => window.clearInterval(t);
  }, [actorEvent]);
  const battleRef = useRef(battle);
  battleRef.current = battle;
  const animRef = useRef(anim);
  animRef.current = anim;
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const menuModeRef = useRef(menuMode);
  menuModeRef.current = menuMode;

  useEffect(() => {
    if (battle.result) return;
    const t = window.setInterval(() => setAnimFrame((f) => (f + 1) % 2), 500);
    return () => window.clearInterval(t);
  }, [battle.result]);

  // 逐条演出 lastEvents
  useEffect(() => {
    if (anim) setMenuMode("main");
  }, [anim]);

  useEffect(() => {
    if (!anim) return;
    if (anim.idx >= anim.events.length - 1) {
      const t = window.setTimeout(() => setAnim(null), 640);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => {
      setAnim((prev) => (prev ? { ...prev, idx: prev.idx + 1 } : prev));
    }, anim.idx < 0 ? 240 : 520);
    return () => window.clearTimeout(t);
  }, [anim]);

  const doOrder = useCallback((order: HJ.HanjuBattleOrder) => {
    const cur = battleRef.current;
    if (cur.result || animRef.current) return;
    const base: Record<string, number> = {};
    cur.units.forEach((u) => {
      base[u.key] = u.hp;
    });
    const next = HJ.hanjuBattleRound(cur, order);
    setMenuMode("main");
    onUpdateRef.current(next);
    setAnim({ events: next.lastEvents ?? [], idx: -1, base });
  }, []);

  /** 智将施放「5级内计谋」：消耗谋略点，施术主将不普攻，其余单位照常行动。 */
  const doCast = useCallback((skillName: string) => {
    const cur = battleRef.current;
    if (cur.result || animRef.current) return;
    if (!HJ.hanjuBattleCanCast(cur, skillName).ok) return;
    const base: Record<string, number> = {};
    cur.units.forEach((u) => {
      base[u.key] = u.hp;
    });
    const next = HJ.hanjuBattleCast(cur, skillName);
    setMenuMode("main");
    onUpdateRef.current(next);
    if (next.lastEvents && next.lastEvents.length > 0) {
      setAnim({ events: next.lastEvents, idx: -1, base });
    }
  }, []);

  /** 智将变阵：消耗谋略点，立即生效（不推进回合）。 */
  const doFormation = useCallback((formationName: string) => {
    const cur = battleRef.current;
    if (cur.result || animRef.current) return;
    if (!HJ.hanjuBattleCanSetFormation(cur, formationName).ok) return;
    const next = HJ.hanjuBattleSetFormation(cur, formationName);
    if (next === cur) return;
    setMenuMode("main");
    onUpdateRef.current(next);
  }, []);

  const doFlee = useCallback(() => {
    const cur = battleRef.current;
    if (cur.result || animRef.current || cur.kind === "defend") return;
    onUpdateRef.current({ ...cur, result: "flee" });
  }, []);

  // 键盘：J = 攻击 / 继续；Space/Enter = 继续 / 跳过演出
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const code = e.code;
      if (code !== "KeyJ" && code !== "Space" && code !== "Enter") return;
      e.preventDefault();
      e.stopPropagation();
      if (animRef.current) {
        setAnim(null);
        return;
      }
      const cur = battleRef.current;
      if (cur.result) {
        onFinishRef.current();
        return;
      }
      if (code === "KeyJ") {
        if (menuModeRef.current !== "main") {
          setMenuMode("main");
          return;
        }
        doOrder("attack");
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [doOrder]);

  const playerSide: HJ.HanjuBattleSide = battle.kind === "defend" ? "def" : "att";
  const sortSide = (arr: HJ.HanjuBattleUnit[]) =>
    arr
      .slice()
      .sort((a, c) => {
        if (a.kind !== c.kind) return a.kind === "general" ? -1 : 1;
        return a.key.localeCompare(c.key);
      });
  const mineUnits = sortSide(battle.units.filter((u) => u.side === playerSide));
  const foeUnits = sortSide(battle.units.filter((u) => u.side !== playerSide));

  const hpOf = (u: HJ.HanjuBattleUnit) => {
    if (!anim) return u.hp;
    let hp = anim.base[u.key] ?? u.hp;
    for (let i = 0; i <= anim.idx && i < anim.events.length; i++) {
      if (anim.events[i].target === u.key) hp = anim.events[i].hpAfter;
    }
    return hp;
  };
  const curEv = anim && anim.idx >= 0 ? anim.events[anim.idx] : null;
  const lastEv = !anim && battle.lastEvents && battle.lastEvents.length ? battle.lastEvents[battle.lastEvents.length - 1] : null;

  const resetResult = battle.result;
  const resultInfo = resetResult ? battleResultText(battle, playerSide) : null;
  const canFlee = battle.kind !== "defend";
  /** 城战（攻城/守城）显示原版城战地形立绘；野战使用林地地形立绘（放在 game-assets 下，避免登录中间件拦截静态图）。 */
  const terrainArt = battle.kind === "field" ? "/game-assets/kongming/hanju/terrain/forest.png" : "/game-assets/kongming/hanju/terrain/city.png";
  const terrainKey = battle.kind === "field" ? "forest" : "city";

  const renderUnit = (u: HJ.HanjuBattleUnit, side: "mine" | "foe") => {
    const hp = hpOf(u);
    const pct = Math.max(0, Math.min(100, (hp / Math.max(1, u.maxHp)) * 100));
    const dead = hp <= 0;
    const isActor = !!curEv && curEv.actor === u.key;
    const isTarget = !!curEv && curEv.target === u.key;
    const showNum = isTarget && !!curEv && curEv.effect !== "debuff" && curEv.dmg > 0;
    const look = u.kind === "general" ? buildLook(data, u.name) : null;
    // 战斗 Sprite + 着色：主将用角色模型战斗帧（朝右，敌侧镜像）+ 角色调色板；杂兵用兵士模型 + 兵士调色板，黑色通道换成本方势力色
    const sideFlag = u.side === "att" ? battle.attackerFaction : battle.defenderFaction;
    const factionHex = factionColor(sideFlag);
    const palette: ModelPalette =
      u.kind === "general" && look?.palette
        ? look.palette
        : u.kind === "soldier"
          ? paletteWithSecond(data.palettes.get("兵士") ?? null, factionHex)
          : paletteWithSecond(null, factionHex);
    const readyFrames = u.kind === "general" ? look?.battleReady ?? [] : SOLDIER_READY;
    const deadArt = u.kind === "general" ? look?.deadSprite ?? null : SOLDIER_DEAD;
    const fieldArt = u.kind === "general" ? look?.sprite ?? null : spriteForModel(SOLDIER_MODEL);
    // 攻击帧：轮到该单位出手的一轮演出里按原版攻击帧序切图（主将用角色模型，杂兵用兵士模型 52）；无攻击帧则回退待机
    const unitModel = u.kind === "general" ? look?.model ?? null : SOLDIER_MODEL;
    const atkSeq = attackSequenceForModel(unitModel);
    const atkFrame = isActor && !dead && atkSeq.length ? atkSeq[atkTick % atkSeq.length] : null;
    const atkSrc = atkFrame != null ? attackFrameForModel(unitModel, atkFrame) : null;
    const readySrc = readyFrames.length ? readyFrames[animFrame % readyFrames.length] : null;
    const spriteSrc = (dead ? deadArt : null) ?? (atkSrc ? atkSrc : null) ?? readySrc ?? fieldArt;
    const spriteKind = dead && deadArt ? "dead" : atkSrc ? "attack" : readySrc ? "ready" : fieldArt ? "field" : "face";
    const shownFrame = atkFrame != null ? atkFrame : animFrame;
    return (
      <div
        key={`${u.key}-${isTarget && curEv ? anim?.idx ?? 0 : "s"}`}
        className={`${s.battleUnit}${u.kind === "general" ? ` ${s.unitGeneral}` : ` ${s.unitSoldier}`}${dead ? ` ${s.unitDead}` : ""}${isActor ? ` ${s.unitActor}` : ""}${isTarget ? ` ${s.unitHit}` : ""}`}
        data-unit={u.key}
        data-lv={u.level ?? 1}
      >
        <span className={`${s.unitFace}${u.kind === "soldier" ? ` ${s.unitFaceSoldier}` : ""}`} data-sprite={spriteKind} data-side={side} data-frame={shownFrame}>
          {spriteSrc ? (
            <TintedSprite
              src={spriteSrc}
              palette={palette}
              className={`${s.unitSpriteImg}${side === "foe" && !dead ? ` ${s.unitSpriteFlip}` : ""}`}
              alt={u.kind === "general" ? u.name : "杂兵"}
            />
          ) : u.kind === "general" && look?.face ? (
            <img src={look.face} alt={u.name} draggable={false} />
          ) : u.kind === "general" ? (
            u.name.slice(0, 1)
          ) : (
            "兵"
          )}
        </span>
        <div className={s.unitInfo}>
          <div className={s.unitName}>
            <em className={s.unitLv}>LV {u.level ?? 1}</em>
            <b>{u.kind === "general" ? u.name : "杂兵"}</b>
            <span>
              {Math.max(0, Math.round(hp))}/{u.maxHp}
            </span>
          </div>
          <div className={s.unitBar}>
            <i style={{ width: `${pct}%` }} />
          </div>
        </div>
        {showNum && curEv && (
          <span className={s.hitNum} data-crit={curEv.crit ? "1" : "0"} data-effect={curEv.effect ?? "attack"}>
            {curEv.effect === "heal" ? `+${curEv.dmg}` : `${curEv.crit ? "会心 " : ""}-${curEv.dmg}`}
            {curEv.killed ? " 倒" : ""}
          </span>
        )}
      </div>
    );
  };

  const generalUnit = battle.units.find((u) => u.key === `${playerSide}:gen`);
  const soldierSample = generalUnit
    ? battle.units.find((u) => u.side === playerSide && u.kind === "soldier" && u.maxHp > 0)
    : null;
  const playerWise = HJ.hanjuBattleWise(battle, playerSide);
  const foeSide: HJ.HanjuBattleSide = playerSide === "att" ? "def" : "att";
  const foeWise = HJ.hanjuBattleWise(battle, foeSide);
  const playerGenLv = generalUnit?.level ?? playerWise.level ?? 1;
  const foeGenUnit = foeUnits.find((u) => u.kind === "general");
  const foeGenLv = foeGenUnit?.level ?? foeWise.level ?? 1;
  const lastOrderLabel =
    battle.lastOrder === "skill"
      ? `计谋${battle.lastSkill ? `·${battle.lastSkill}` : ""}`
      : battle.lastOrder === "assault"
        ? "突击"
        : battle.lastOrder === "guard"
          ? "固守"
          : battle.lastOrder === "attack"
            ? "攻击"
            : "";

  return (
    <div className={s.battleOverlay} data-hanju-battle={battle.kind}>
      <div className={s.battleBg} data-terrain={terrainKey} data-terrain-art={terrainArt}>
        {/* 原版地形条带（328×24）横向平铺在战场地平线，像素放大保持原版风味 */}
        <div
          className={s.battleTerrain}
          data-battle-terrain={terrainKey}
          style={{ backgroundImage: `url("${terrainArt}")` }}
        />
      </div>
      <div className={s.battleHead}>
        <h3>{battle.title}</h3>
        <span className={s.roundTag} data-wise={playerWise.wise ? "1" : "0"} data-sp={playerWise.mp}>
          第 {battle.round} 回合{lastOrderLabel ? ` · 上回合 ${lastOrderLabel}` : ""} · 阵形 {playerWise.formation}
          {playerWise.wise ? ` · 谋略 ${playerWise.mp}/${playerWise.maxMp}` : ""}
        </span>
      </div>

      <div className={s.battleArena} data-battle-arena>
        <div className={`${s.battleSide} ${s.sideMine}`}>
          <div className={s.battleSideTag}>
            半熟军 · {battle.kind === "defend" ? `守城（${HJ.hanjuCityName(battle.cityId)} 城防 Lv${battle.cityDefense}）` : battle.attackerName}
            {` · 主将 Lv${playerGenLv}`}
            {playerWise.wise ? " · 智将" : ""}
            {playerWise.formation !== "散开阵" ? ` · ${playerWise.formation}` : ""}
          </div>
          {mineUnits.map((u) => renderUnit(u, "mine"))}
        </div>
        <div className={`${s.battleSide} ${s.sideFoe}`}>
          <div className={s.battleSideTag}>
            {battle.kind === "defend" ? HJ.hanjuFactionName(battle.attackerFaction) : battle.defenderFaction === HJ.HANJU_PLAYER ? "半熟军" : HJ.hanjuFactionName(battle.defenderFaction)}
            {` · 主将 Lv${foeGenLv}`}
            {foeWise.wise ? " · 智将" : ""}
            {foeWise.formation !== "散开阵" ? ` · ${foeWise.formation}` : ""}
            {battle.cityDefense > 0 && battle.kind !== "defend" ? ` · ${HJ.hanjuCityName(battle.cityId)} 城防 Lv${battle.cityDefense}` : ""}
          </div>
          {foeUnits.map((u) => renderUnit(u, "foe"))}
        </div>
      </div>

      <div className={s.battleLog}>
        {curEv ? (
          <p>{curEv.text}</p>
        ) : anim ? (
          <p>{battle.round > 1 ? `第 ${battle.round - 1} 回合结束` : "两军对垒，号角响起…"}</p>
        ) : lastEv ? (
          <p>{lastEv.text}</p>
        ) : (
          <p>两军对垒，请下令（杂兵攻防受主将影响）。</p>
        )}
      </div>

      {!battle.result && !anim && (
        <div className={s.battleMenu} data-battle-menu={menuMode} data-wise={playerWise.wise ? "1" : "0"}>
          {menuMode === "main" && (
            <>
              <button type="button" className={`${s.bCmd} ${s.bCmdMain}`} onClick={() => doOrder("attack")}>
                攻击<small>J · 稳扎稳打</small>
              </button>
              <button type="button" className={s.bCmd} onClick={() => doOrder("assault")}>
                突击<small>攻 ×1.2 防 ×0.85</small>
              </button>
              <button type="button" className={s.bCmd} onClick={() => doOrder("guard")}>
                固守<small>攻 ×0.85 防 ×1.5</small>
              </button>
              {playerWise.wise && (
                <button type="button" className={`${s.bCmd} ${s.bCmdWise}`} data-battle-menu="skill" onClick={() => setMenuMode("skill")}>
                  计谋<small>谋略 {playerWise.mp}/{playerWise.maxMp}</small>
                </button>
              )}
              {playerWise.wise && (
                <button type="button" className={`${s.bCmd} ${s.bCmdWise}`} data-battle-menu="formation" onClick={() => setMenuMode("formation")}>
                  阵形<small>当前 {playerWise.formation}</small>
                </button>
              )}
              {canFlee && (
                <button type="button" className={`${s.bCmd} ${s.bCmdFlee}`} onClick={doFlee}>
                  撤退<small>退回出发城</small>
                </button>
              )}
              <p className={s.battleTip}>
                {playerWise.wise
                  ? `智将（智 ${playerWise.ler ?? "?"} 高于武力，Lv${playerWise.level ?? playerGenLv}）可用计谋与变阵：计谋随 Lv1–5 解锁，阵形随 Lv1–12 解锁（最高 Lv${HJ.HANJU_LEVEL_MAX}）；谋略点每场重置。`
                  : `武力高于或等于智力：仅可普攻 / 突击 / 固守；智将（智力高于武力）随等级解锁 5 级内计谋与阵形。`}
                {playerWise.wise && playerWise.formation !== "散开阵" ? ` 当前阵形：${playerWise.formation}。` : ""}
                {soldierSample
                  ? ` 我方杂兵：LV${soldierSample.level ?? playerGenLv} · 兵 ${soldierSample.maxHp} · 攻 ${soldierSample.atk} · 防 ${soldierSample.def} · 速 ${soldierSample.spd}（等级与属性随主将）`
                  : ""}
              </p>
            </>
          )}
          {menuMode === "skill" && (
            <div className={s.battleSub} data-battle-sub="skill">
              {playerWise.skills.map((name) => {
                const def = HJ.HANJU_WISE_SKILL_DEFS[name];
                const chk = HJ.hanjuBattleCanCast(battle, name);
                if (!def) return null;
                const needLv = HJ.hanjuWiseSkillUnlockLevel(name);
                const lvLocked = needLv > (playerWise.level ?? playerGenLv);
                return (
                  <button
                    key={name}
                    type="button"
                    className={`${s.bCmd} ${s.bCmdSkill}${lvLocked ? ` ${s.bCmdLock}` : ""}`}
                    data-skill={name}
                    data-unlock-lv={needLv}
                    data-locked={lvLocked ? "1" : "0"}
                    disabled={!chk.ok}
                    title={chk.ok ? def.desc : chk.reason}
                    onClick={() => doCast(name)}
                  >
                    {name}
                    <small>{chk.ok ? def.desc : lvLocked ? `需武将 Lv${needLv} 解锁（当前 Lv${playerWise.level ?? playerGenLv}）` : chk.reason}</small>
                  </button>
                );
              })}
              <button type="button" className={s.bCmd} onClick={() => setMenuMode("main")}>
                返回<small>不施计谋</small>
              </button>
              <p className={s.battleTip}>计谋消耗谋略点（当前 {playerWise.mp}/{playerWise.maxMp}）；施计主将本回合不普攻，其余单位照常行动。</p>
            </div>
          )}
          {menuMode === "formation" && (
            <div className={s.battleSub} data-battle-sub="formation">
              {playerWise.formations.map((name) => {
                const def = HJ.HANJU_FORMATIONS.find((f) => f.name === name);
                const chk = HJ.hanjuBattleCanSetFormation(battle, name);
                if (!def) return null;
                const cur = playerWise.formation === name;
                const needLv = HJ.hanjuFormationUnlockLevel(name);
                const lvLocked = needLv > (playerWise.level ?? playerGenLv);
                return (
                  <button
                    key={name}
                    type="button"
                    className={`${s.bCmd} ${s.bCmdForm}${lvLocked ? ` ${s.bCmdLock}` : ""}`}
                    data-formation={name}
                    data-unlock-lv={needLv}
                    data-locked={lvLocked ? "1" : "0"}
                    data-current={cur ? "1" : "0"}
                    disabled={cur || !chk.ok}
                    title={cur ? `当前阵形：${def.note}` : chk.ok ? `${def.note}（谋略点 -${def.cost}）` : chk.reason}
                    onClick={() => doFormation(name)}
                  >
                    {name}
                    <small>
                      {cur ? "当前阵形" : lvLocked ? `需武将 Lv${needLv} 解锁（当前 Lv${playerWise.level ?? playerGenLv}）` : `${def.note} · 谋略 ${def.cost}`}
                    </small>
                  </button>
                );
              })}
              <button type="button" className={s.bCmd} onClick={() => setMenuMode("main")}>
                返回<small>不变阵</small>
              </button>
              <p className={s.battleTip}>变阵消耗谋略点并立即生效（不推进回合）；阵形按武将等级解锁（当前 Lv{playerWise.level ?? playerGenLv}，最高 Lv{HJ.HANJU_LEVEL_MAX}）。</p>
            </div>
          )}
        </div>
      )}

      {anim && (
        <div className={s.battleMenu}>
          <button
            type="button"
            className={s.bCmd}
            onClick={() => {
              setAnim(null);
            }}
          >
            跳过演出<small>Space</small>
          </button>
        </div>
      )}

      {battle.result && !anim && resultInfo && (
        <div className={s.battleResult}>
          <div className={s.battleResultCard}>
            <h2 data-win={resultInfo.win === true ? "1" : resultInfo.win === false ? "0" : "flee"}>{resultInfo.title}</h2>
            <p>{resultInfo.text}</p>
            <button type="button" className={`${s.bCmd} ${s.bCmdMain}`} onClick={onFinish}>
              继续<small>J / Space</small>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// 占位（避免未使用变量的严格检查）

/* ============================================================================
 * 月末庆典
 * ========================================================================== */

function FestivalOverlay({
  state,
  data,
  onPick,
  onNext,
  onToDomestic,
}: {
  state: HJ.HanjuState;
  data: GameData;
  onPick: (index: number) => void;
  onNext: () => void;
  onToDomestic: () => void;
}) {
  const f = state.festival!;
  const ev = f.events[f.cursor] ?? null;
  const nextRef = useRef(onNext);
  nextRef.current = onNext;
  const domRef = useRef(onToDomestic);
  domRef.current = onToDomestic;
  const stateRef = useRef(state);
  stateRef.current = state;
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  /* ---------------- 三选一：介绍 → 自动洗牌（立绘随卡一致移动）→ 停稳抽取 → 真实立绘揭晓 ---------------- */
  type FestPhase = "intro" | "shuffling" | "picking" | "done";
  const [phase, setPhase] = useState<FestPhase>("intro");
  const [slots, setSlots] = useState<number[]>([0, 1, 2]);
  const [moving, setMoving] = useState<number[]>([]);
  const phaseRef = useRef<FestPhase>(phase);
  phaseRef.current = phase;
  const slotsRef = useRef<number[]>(slots);
  slotsRef.current = slots;
  const candKey = ev?.kind === "draw" && ev.candidates ? ev.candidates.map((c) => c.name).join("\u0001") : "";
  const eventKey = `${f.stage}:${f.month}:${f.cursor}:${candKey}`;
  const drawCount = ev?.kind === "draw" && ev.candidates ? ev.candidates.length : 0;
  const resolvedFlag = Boolean(ev?.resolved);

  useEffect(() => {
    if (!ev || ev.kind !== "draw" || !ev.candidates || ev.resolved) {
      setSlots(ev?.candidates ? ev.candidates.map((_, i) => i) : [0, 1, 2]);
      setMoving([]);
      setPhase(ev?.resolved ? "done" : "intro");
      return;
    }
    const n = ev.candidates.length;
    const initial = ev.candidates.map((_, i) => i);
    setSlots(initial);
    setMoving([]);
    if (n < 2) {
      setPhase("picking");
      return;
    }
    const INTRO_MS = 1100;
    // 介绍完毕先翻到背面（FLIP_MS），再在背面状态下交换位置；抽选阶段保持背面不可见，选中后才揭晓。
    const FLIP_MS = 280;
    const SWAP_MS = 400;
    const steps = n === 3 ? [[0, 1], [1, 2], [0, 2], [0, 1], [1, 2]] : [[0, 1], [1, 0], [0, 1]];
    const timers: number[] = [];
    setPhase("intro");
    timers.push(window.setTimeout(() => setPhase("shuffling"), INTRO_MS));
    steps.forEach((pair, k) => {
      timers.push(
        window.setTimeout(() => {
          const curSlots = slotsRef.current;
          setMoving([curSlots[pair[0]], curSlots[pair[1]]]);
          setSlots((prev) => {
            const next = prev.slice();
            [next[pair[0]], next[pair[1]]] = [next[pair[1]], next[pair[0]]];
            return next;
          });
        }, INTRO_MS + FLIP_MS + k * SWAP_MS + 10),
      );
    });
    timers.push(
      window.setTimeout(() => {
        setMoving([]);
        setPhase("picking");
      }, INTRO_MS + FLIP_MS + steps.length * SWAP_MS + 50),
    );
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventKey, resolvedFlag, drawCount]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const code = e.code;
      const cur = stateRef.current;
      const fest = cur.festival;
      if (!fest) return;
      if (code === "KeyJ" || code === "Space" || code === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        if (fest.stage === "income") domRef.current();
        else if (fest.stage === "events") {
          const curEv = fest.events[fest.cursor];
          if (curEv && curEv.kind === "draw" && !curEv.resolved) return;
          nextRef.current();
        }
      } else if (fest.stage === "events" && (code === "Digit1" || code === "Digit2" || code === "Digit3" || code === "Numpad1" || code === "Numpad2" || code === "Numpad3")) {
        const curEv = fest.events[fest.cursor];
        if (!curEv || curEv.kind !== "draw" || curEv.resolved || phaseRef.current !== "picking") return;
        // 数字键按「停稳后的左 / 中 / 右位置」抽武将，而不是候选原序号
        const slot = Number(code.slice(-1)) - 1;
        const candIdx = slotsRef.current[slot];
        if (curEv.candidates && typeof candIdx === "number" && curEv.candidates[candIdx]) {
          e.preventDefault();
          e.stopPropagation();
          onPickRef.current(candIdx);
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  if (f.stage === "income") {
    return (
      <div className={s.modalLayer}>
        <div className={`${s.modalCard} ${s.modalWide}`} data-hanju-festival="income">
          <div className={s.modalHead}>
            <h3>月末庆典 · 第 {f.month} 月 · 城收入结算</h3>
            <span className={s.mRight}>半熟币 {state.coins}</span>
          </div>
          <div className={s.modalBody}>
            {f.income.length === 0 ? (
              <p className={s.endText}>半熟军已无城池，本月没有城收入。</p>
            ) : (
              <ul className={s.incList}>
                {f.income.map((r) => (
                  <li key={r.cityId} className={s.incRow} data-mul={r.mul === 2 ? "2" : r.mul !== 1 ? "0.5" : "1"}>
                    <b>{r.cityName}</b>
                    <span>
                      基础 {r.base}
                      {r.mul !== 1 ? ` × ${r.mul}（${r.mul === 2 ? "丰收" : "欠收"}）` : ""}
                    </span>
                    <strong>+{r.coins}</strong>
                  </li>
                ))}
              </ul>
            )}
            {f.wanderJoins.length > 0 && (
              <p className={s.festWander}>
                <b>败将动向：</b>
                {f.wanderJoins.map((j) => `${j.name} 投奔 ${HJ.hanjuCityName(j.cityId)}`).join("、")}
              </p>
            )}
            <div className={s.incTotal}>
              城收入合计 <strong>+{f.incomeTotal}</strong> 半熟币 · 国库现有 {state.coins}
            </div>
          </div>
          <div className={s.modalFoot}>
            <span className={s.mNote}>
              接下来结算全军俸禄（每名在册武将按月支付），若为负需解雇武将补足财政。
            </span>
            <button type="button" className={`${s.mBtn} ${s.mBtnMain}`} onClick={onToDomestic}>
              进入内政管理<small>J</small>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!ev) {
    return (
      <div className={s.modalLayer}>
        <div className={s.modalCard} data-hanju-festival="events">
          <div className={s.modalHead}>
            <h3>月末庆典 · 第 {f.month} 月</h3>
          </div>
          <div className={s.modalBody}>
            <p className={s.endText}>月色如水，庆典将散。</p>
          </div>
          <div className={s.modalFoot}>
            <button type="button" className={`${s.mBtn} ${s.mBtnMain}`} onClick={onNext}>
              继续<small>J</small>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const wantPick = ev.kind === "draw" && !ev.resolved;
  const evColor = ev.owner === HJ.HANJU_PLAYER ? "#5fe0c8" : factionColor(ev.owner);
  const hasDraw = ev.kind === "draw" && !!ev.candidates && ev.candidates.length > 0;
  const drawActive = hasDraw && !ev.resolved;
  const drawPicking = drawActive && phase === "picking";
  // 洗牌开始即翻至背面：shuffling / picking 阶段 DOM 里不渲染候选姓名、立绘与数值，选中后才翻正揭晓。
  const backed = drawActive && phase !== "intro";
  const chosen = hasDraw && ev.resolved && typeof ev.picked === "number" && ev.picked >= 0 ? ev.candidates![ev.picked] : null;
  const chosenLook = chosen ? buildLook(data, chosen.name) : null;
  const pickNote = !wantPick
    ? f.cursor >= f.events.length - 1
      ? "这是本月最后一条庆典事件，之后结算城收入。"
      : "看完后进入下一条庆典事件。"
    : phase === "picking"
      ? "已停稳：三张卡均为背面，请凭直觉从左 / 中 / 右抽一位，或放弃。"
      : phase === "shuffling"
        ? "卡面已翻至背面，背后洗牌换位中；停稳后再抽。"
        : "三位武将介绍中，随后翻至背面并自动洗牌。";

  return (
    <div className={s.modalLayer}>
      <div className={s.modalCard} data-hanju-festival="events" data-fest-phase={drawActive ? phase : ev.resolved ? "resolved" : ev.kind}>
        <div className={s.modalHead}>
          <h3>月末庆典 · 第 {f.month} 月</h3>
          <span className={s.mSub}>
            第 {f.cursor + 1}/{f.events.length} 条
          </span>
          <span className={s.mRight}>半熟币 {state.coins}</span>
        </div>
        <div className={s.modalBody}>
          <div className={s.festCity} style={{ ["--fc" as string]: evColor } as CSSProperties}>
            <b>{ev.cityName}</b>
            <em>{ev.owner === HJ.HANJU_PLAYER ? "半熟军" : HJ.hanjuFactionName(ev.owner)}</em>
            <span>月末庆典</span>
          </div>
          <h4 className={s.festTitle} data-kind={ev.kind}>
            {ev.title}
          </h4>
          <p className={s.festText}>{ev.text}</p>

          {drawActive && (
            <p className={s.festPhaseHint} data-fest-phase={phase}>
              {phase === "intro"
                ? "三位武将已亮相，即将翻至背面并自动洗牌…"
                : phase === "shuffling"
                  ? "已翻至背面 · 洗牌换位中…"
                  : "已停稳 · 背面朝上：请从左 / 中 / 右抽一位武将"}
            </p>
          )}

          {drawActive && (
            <div className={s.festCands} data-phase={phase}>
              {ev.candidates!.map((c, i) => {
                const look = buildLook(data, c.name);
                const slot = Math.max(0, slots.indexOf(i));
                const posName = ["左", "中", "右"][slot] ?? String(slot + 1);
                return (
                  <button
                    key={i}
                    type="button"
                    className={s.festCand}
                    data-cand={i}
                    data-slot={slot}
                    data-backed={backed ? "1" : "0"}
                    data-moving={moving.includes(i) ? "1" : "0"}
                    style={{ transform: `translateX(calc(${slot * 100}% + ${slot * 0.4}em))` } as CSSProperties}
                    disabled={!drawPicking}
                    aria-label={backed ? `${posName}位：背面卡（不可见）` : `${posName}位：${c.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!drawPicking) return;
                      onPick(i);
                    }}
                  >
                    {backed ? (
                      <span className={s.festCandBack} aria-hidden="true">
                        <i>半</i>
                        <em>熟</em>
                      </span>
                    ) : (
                      <>
                        <span className={s.festCandFace}>
                          {look.face ? <img src={look.face} alt={c.name} draggable={false} /> : <i>{c.name.slice(0, 1)}</i>}
                        </span>
                        <b>{c.name}</b>
                        <span>
                          武 {c.str} · 智 {c.ler} · 速 {c.spd}
                        </span>
                        <em>俸禄 {HJ.hanjuSalaryOf(c)}/月</em>
                      </>
                    )}
                  </button>
                );
              })}
              {drawPicking && (
                <div className={s.festSlotLabels} aria-hidden="true">
                  <span>左</span>
                  <span>中</span>
                  <span>右</span>
                </div>
              )}
            </div>
          )}

          {chosen && chosenLook && (
            <div className={s.festReveal} data-fest-reveal={chosen.name} data-full-gift={ev.fullComp && ev.fullComp > 0 ? "1" : "0"}>
              <span className={s.festRevealFace}>
                {chosenLook.face ? <img src={chosenLook.face} alt={chosen.name} draggable={false} /> : <i>{chosen.name.slice(0, 1)}</i>}
              </span>
              <div className={s.festRevealInfo}>
                <b>{chosen.name}</b>
                <span>
                  武 {chosen.str} · 智 {chosen.ler} · 速 {chosen.spd} · 俸禄 {HJ.hanjuSalaryOf(chosen)}/月
                </span>
                {ev.fullComp && ev.fullComp > 0 ? (
                  <>
                    <p>各城驻守已满 {HJ.HANJU_GARRISON_MAX} 将，{chosen.name} 无法入城</p>
                    <p>留赠赏金 +{ev.fullComp} 半熟币</p>
                  </>
                ) : (
                  <p>{chosen.name} 很荣幸加入</p>
                )}
              </div>
            </div>
          )}
          {hasDraw && ev.resolved && ev.picked === -1 && <p className={s.festRevealSkip}>放弃了这次招揽。</p>}

          {drawActive && (
            <div className={s.festSkip}>
              <button type="button" className={s.mBtn} onClick={() => onPick(-1)} data-cand="skip" disabled={!drawPicking}>
                放弃这次招揽
              </button>
            </div>
          )}

          {f.wanderJoins.length > 0 && (
            <div>
              <p className={s.festWander}>
                <b>败将动向：</b>本月有 {f.wanderJoins.length} 名下野武将另投他处
              </p>
              <ul className={s.festJoinList}>
                {f.wanderJoins.map((j, i) => (
                  <li key={`${j.name}-${i}`}>
                    {j.name} → {HJ.hanjuCityName(j.cityId)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className={s.modalFoot}>
          <span className={s.mNote}>{pickNote}</span>
          <button type="button" className={`${s.mBtn} ${s.mBtnMain}`} onClick={onNext} disabled={wantPick} data-fest-next>
            {f.cursor >= f.events.length - 1 ? "结算城收入" : "下一条"}
            <small>J</small>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 内政管理
 * ========================================================================== */

function DomesticOverlay({
  state,
  data,
  onDismiss,
  onRecruit,
  onFortify,
  onEnd,
}: {
  state: HJ.HanjuState;
  data: GameData;
  onDismiss: (generalId: string) => void;
  onRecruit: (cityId: string, generalId?: string) => void;
  onFortify: (cityId: string) => void;
  onEnd: () => void;
}) {
  const d = state.domestic!;
  const deficit = state.coins < 0;
  const cities = HJ.hanjuOwnedCities(state, HJ.HANJU_PLAYER);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code !== "KeyJ" && e.code !== "Enter") return;
      const cur = stateRef.current;
      if (!cur.domestic || cur.coins < 0) return;
      e.preventDefault();
      e.stopPropagation();
      endRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  return (
    <div className={s.modalLayer}>
      <div className={`${s.modalCard} ${s.modalWide}`} data-hanju-domestic="1">
        <div className={s.modalHead}>
          <h3>内政管理 · 第 {d.month} 月</h3>
          <span className={s.mSub}>俸禄已发 -{d.salaryTotal}</span>
          <span className={s.mRight} style={deficit ? { color: "#ff8e70" } : undefined}>
            半熟币 {state.coins}
          </span>
        </div>
        <div className={s.modalBody}>
          {deficit && (
            <div className={s.domDeficit}>
              <b>财政赤字 {state.coins}！</b> 解雇驻城待命武将可立即补足（每名 +{HJ.HANJU_DISMISS_COINS} 半熟币），补足至 ≥ 0 才能结束内政。
              {d.dismissed.length > 0 && <> 已解雇：{d.dismissed.map((x) => `${x.name}(+${x.coins})`).join("、")}</>}
            </div>
          )}
          {cities.length === 0 && <div className={s.domDeficit}>半熟军名下已无城池。</div>}
          <div className={s.domGrid}>
            {cities.map((c) => {
              const def = HJ.HANJU_CITY_BY_ID[c.id]!;
              const garrison = HJ.hanjuGarrison(state, c.id, HJ.HANJU_PLAYER);
              const income = HJ.hanjuCityMonthlyIncome(state, c.id);
              const fortify = HJ.hanjuFortifyQuote(state, c.id);
              const fortifyCost = fortify.cost;
              const canFortify = c.defense < HJ.HANJU_MAX_DEFENSE && !c.fortified && state.coins >= fortifyCost;
              const recruitLeft = c.recruitLeft ?? 0;
              const recruitCap = HJ.hanjuRecruitCap(c.defense);
              const reserve = c.reserve ?? 0;
              const hasRoomGen = garrison.some((g) => g.soldiers < HJ.HANJU_SQUAD_MAX);
              const canRecruit = recruitLeft > 0 && state.coins >= HJ.HANJU_SOLDIER_COST && (hasRoomGen || reserve < HJ.HANJU_RESERVE_MAX);
              return (
                <section key={c.id} className={s.domCity} data-dom-city={c.id}>
                  <div className={s.domCityHead}>
                    <b>{def.name}</b>
                    <span className={s.domLv}>
                      城防 Lv{c.defense}
                      <span className={s.cpPips}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <i key={n} data-on={n <= c.defense ? "1" : "0"} />
                        ))}
                      </span>
                    </span>
                    <span className={s.domInc}>
                      +{income}
                      {c.incomeMul !== 1 ? `×${c.incomeMul}` : ""}/月
                    </span>
                  </div>
                  <div className={s.domFacts}>
                    <span data-dom-coins={c.id}>
                      当前半熟币 <b>{state.coins}</b>
                    </span>
                    <span>
                      本月可征募 <b>{recruitLeft}</b>/{recruitCap}（城防 Lv{c.defense}×8）
                    </span>
                    <span>
                      预备兵士 <b>{reserve}</b>/{HJ.HANJU_RESERVE_MAX}（出城前 / 守城战前自动补兵）
                    </span>
                    <span>
                      兵士 <b>{HJ.HANJU_SOLDIER_COST}</b>/名 · 每将 4 位
                    </span>
                    <span>
                      修缮 <b>{fortifyCost}</b>
                      {c.defense >= HJ.HANJU_MAX_DEFENSE
                        ? "（已满级）"
                        : c.fortified
                          ? "（本月已修）"
                          : fortify.discountPct > 0
                            ? `（最高智 ${fortify.intel} 减 ${fortify.discountPct}%，原价 ${fortify.base}）`
                            : "（城中无待命武将减免）"}
                    </span>
                  </div>
                  <div className={s.domOps}>
                    <button
                      type="button"
                      className={s.mBtn}
                      disabled={!canRecruit}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRecruit(c.id);
                      }}
                      data-dom-recruit={c.id}
                    >
                      征募兵士<small>-{HJ.HANJU_SOLDIER_COST}</small>
                    </button>
                    <button
                      type="button"
                      className={s.mBtn}
                      disabled={!canFortify}
                      onClick={(e) => {
                        e.stopPropagation();
                        onFortify(c.id);
                      }}
                      data-dom-fortify={c.id}
                    >
                      {c.defense >= HJ.HANJU_MAX_DEFENSE ? "城防已满" : c.fortified ? "本月已修缮" : "修缮城防"}
                      {c.defense < HJ.HANJU_MAX_DEFENSE && !c.fortified ? <small>-{fortifyCost}</small> : null}
                    </button>
                  </div>
                  <ul className={s.domGens}>
                    {garrison.length === 0 && <li className={s.domEmpty}>城中无待命武将</li>}
                    {garrison.map((g) => {
                      const look = buildLook(data, g.name);
                      const hpPct = Math.round((g.hp / Math.max(1, g.maxHp)) * 100);
                      const full = g.soldiers >= HJ.HANJU_SQUAD_MAX;
                      const canOne = recruitLeft > 0 && state.coins >= HJ.HANJU_SOLDIER_COST && !full;
                      return (
                        <li key={g.id} className={s.domGen}>
                          <span className={s.domGenFace}>
                            {look.face ? <img src={look.face} alt={g.name} draggable={false} /> : <i style={{ fontStyle: "normal" }}>{g.name.slice(0, 1)}</i>}
                          </span>
                          <div className={s.domGenInfo}>
                            <div className={s.domGenName}>
                              {g.name} <em className={s.domGenLv}>Lv{g.level}</em>
                              <small>经验 {g.exp}/{HJ.HANJU_LEVEL_EXP} · 俸禄 {g.salary}/月</small>
                            </div>
                            <div className={s.domGenMeta}>
                              <span>兵 {g.hp}/{g.maxHp}</span>
                              <span className={s.cpHpBar}>
                                <i style={{ width: `${hpPct}%` }} />
                              </span>
                              <span className={s.cpPips4}>
                                {[0, 1, 2, 3].map((n) => (
                                  <i key={n} data-on={n < g.soldiers ? "1" : "0"} />
                                ))}
                              </span>
                            </div>
                          </div>
                          {deficit ? (
                            <button
                              type="button"
                              className={`${s.mBtn} ${s.mBtnDanger}`}
                              style={{ padding: "0.16em 0.5em", fontSize: "0.92em" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDismiss(g.id);
                              }}
                              data-dom-fire={g.id}
                            >
                              解雇 +{HJ.HANJU_DISMISS_COINS}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={s.mBtn}
                              style={{ padding: "0.16em 0.5em", fontSize: "0.92em" }}
                              disabled={!canOne}
                              onClick={(e) => {
                                e.stopPropagation();
                                onRecruit(c.id, g.id);
                              }}
                              data-dom-recruit-gen={g.id}
                            >
                              {full ? "兵满" : "补 1 兵"}
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {state.marches.some((m) => m.faction === HJ.HANJU_PLAYER && m.path[0] === c.id) && (
                    <div className={s.domMarching}>
                      行军中：{state.marches.filter((m) => m.faction === HJ.HANJU_PLAYER && m.path[0] === c.id).map((m) => `${HJ.hanjuGeneral(state, m.generalId)?.name ?? ""}→${HJ.hanjuCityName(m.targetCityId)}`).join("、")}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
        <div className={s.modalFoot}>
          <span className={s.mNote}>
            {deficit
              ? `财政仍为负（${state.coins}），请解雇武将继续补足。`
              : `出城武将每月也需俸禄；结束内政后进入第 ${state.month + 1} 月，驻城武将回复 20% 兵力。`}
          </span>
          <button type="button" className={`${s.mBtn} ${s.mBtnMain}`} disabled={deficit} onClick={onEnd} data-dom-end>
            进入第 {state.month + 1} 月<small>J</small>
          </button>
        </div>
      </div>
    </div>
  );
}

export default HanjuStage;