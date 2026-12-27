import type { ModelPalette } from "./data";

/**
 * 原版城镇 / 村庄底图里烘焙的静态路人（补全项，非剧情事件）。
 * 对应的底图静态贴图已擦除，运行时按这里的站位、条带与配色绘制成
 * 会走动、会播放动画帧的动态 NPC。键为场景 level。
 */
export interface CompletionNpc {
  event: string;
  pos: [number, number];
  strip: string;
  palette: "green" | "blue" | "pink";
}

export const COMPLETION_PALETTES: Record<CompletionNpc["palette"], ModelPalette> = {
  green: { first: [0.4392, 0.8784, 0.4471, 1], second: [0.4706, 0.251, 0, 1], three: [0, 0, 0, 0], use3: false },
  blue: { first: [1, 0.6275, 0, 1], second: [0.1255, 0, 0.6902, 1], three: [0, 0, 0, 0], use3: false },
  pink: { first: [1, 1, 1, 1], second: [0.8471, 0.251, 0.3765, 1], three: [0, 0, 0, 0], use3: false },
};

// 21（周仓山寨）底图上的 3 个烘焙小人就是 51201/51202/51203 三名山贼，
// 剧情事件本身已有动态行走数据，擦净底图后不再补额外路人，避免与山贼重叠。
export const COMPLETION_NPCS: Record<number, CompletionNpc[]> = {
  22: [
    { event: "72200", pos: [4, -3], strip: "女子2", palette: "green" },
    { event: "72201", pos: [3, -5], strip: "中年", palette: "green" },
    { event: "72202", pos: [-4, -8], strip: "妇女2", palette: "pink" },
  ],
  41: [
    { event: "74100", pos: [10, 0], strip: "妇女2", palette: "pink" },
    { event: "74101", pos: [6, -1], strip: "青年2", palette: "blue" },
    { event: "74102", pos: [17, -1], strip: "女子", palette: "pink" },
  ],
};

export function completionNpcFor(level: number | null | undefined, eventId: string | null | undefined) {
  if (level == null || !eventId) return null;
  return COMPLETION_NPCS[level]?.find((n) => n.event === String(eventId)) ?? null;
}