import type { ModelPalette } from "./data";

/**
 * 原版城镇 / 村庄底图里烘焙的静态路人（补全项，非剧情事件）。
 * 这些小人原本直接画在底图上（不可动、不播放动画帧）；对应的底图静态贴图
 * 已擦除，运行时按这里的站位、条带与配色绘制成会走动、会播放动画帧的动态
 * NPC。键为场景 level，pos 为地图格坐标（由原烘焙贴图的像素位置反算）。
 *
 * 事件 id 统一用 `79xxxx`（790000 + level * 100 + 序号）命名，避免与
 * scenes.json 里原有的 QuestEvent id 冲突。
 */
export interface CompletionNpc {
  event: string;
  pos: [number, number];
  strip: string;
  palette: "green" | "blue" | "pink" | "black";
}

export const COMPLETION_PALETTES: Record<CompletionNpc["palette"], ModelPalette> = {
  green: { first: [0.4392, 0.8784, 0.4471, 1], second: [0.4706, 0.251, 0, 1], three: [0, 0, 0, 0], use3: false },
  blue: { first: [1, 0.6275, 0, 1], second: [0.1255, 0, 0.6902, 1], three: [0, 0, 0, 0], use3: false },
  pink: { first: [1, 1, 1, 1], second: [0.8471, 0.251, 0.3765, 1], three: [0, 0, 0, 0], use3: false },
  black: { first: [1, 0.6275, 0, 1], second: [0, 0, 0, 1], three: [0, 0, 0, 0], use3: false },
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
  19: [
    { event: "791900", pos: [-4.84, -6.38], strip: "妇女2", palette: "pink" },
    { event: "791901", pos: [-4.84, 0.62], strip: "小孩1", palette: "green" },
    { event: "791902", pos: [9.16, 2.06], strip: "妇女2", palette: "pink" },
  ],
  20: [
    { event: "792000", pos: [-11.94, -8.38], strip: "女子2", palette: "green" },
    { event: "792001", pos: [14.06, -4.38], strip: "青年2", palette: "blue" },
    { event: "792002", pos: [0.06, -2.38], strip: "青年", palette: "green" },
    { event: "792003", pos: [-4.94, -0.38], strip: "女子2", palette: "green" },
  ],
  23: [
    { event: "792300", pos: [-1.03, -1.97], strip: "妇女2", palette: "pink" },
  ],
  30: [
    { event: "793000", pos: [8.42, -17.42], strip: "女子", palette: "pink" },
    { event: "793001", pos: [-1.46, -9.42], strip: "妇女2", palette: "pink" },
    { event: "793002", pos: [20.33, -8.42], strip: "女子", palette: "pink" },
    { event: "793003", pos: [2.46, -2.42], strip: "妇女2", palette: "pink" },
    { event: "793004", pos: [-17.46, -0.46], strip: "老人", palette: "blue" },
    { event: "793005", pos: [14.42, 3.62], strip: "小孩2", palette: "green" },
  ],
  43: [
    { event: "794300", pos: [-10.28, 2.5], strip: "官员", palette: "green" },
  ],
  45: [
    { event: "794500", pos: [-7.97, 18.59], strip: "妇女2", palette: "pink" },
  ],
  46: [
    { event: "794600", pos: [3.62, 1.62], strip: "老人", palette: "blue" },
    { event: "794601", pos: [-15.33, 18.67], strip: "青年2", palette: "blue" },
    { event: "794602", pos: [-34.21, 19.67], strip: "青年2", palette: "blue" },
  ],
  55: [
    { event: "795500", pos: [-7.88, -1.28], strip: "青年", palette: "green" },
  ],
  59: [
    { event: "795900", pos: [-5.72, -8.44], strip: "小孩1", palette: "green" },
    { event: "795901", pos: [5.16, -2.44], strip: "老人", palette: "blue" },
    { event: "795902", pos: [7.16, 7.31], strip: "青年2", palette: "blue" },
  ],
  60: [
    { event: "796000", pos: [-8.84, -7.25], strip: "老人", palette: "blue" },
    { event: "796001", pos: [-0.84, -2.25], strip: "中年", palette: "green" },
    { event: "796002", pos: [11.16, 1.75], strip: "青年2", palette: "blue" },
  ],
  61: [
    { event: "796100", pos: [8.06, -11.31], strip: "男子", palette: "blue" },
    { event: "796101", pos: [-8.94, -6.31], strip: "老人", palette: "blue" },
    { event: "796102", pos: [-4.94, -0.31], strip: "男子", palette: "blue" },
    { event: "796103", pos: [4.06, 2.69], strip: "小孩1", palette: "green" },
    { event: "796104", pos: [-11.94, 9.69], strip: "中年", palette: "green" },
  ],
  62: [
    { event: "796200", pos: [12.09, -7.31], strip: "小孩1", palette: "green" },
    { event: "796201", pos: [-8.91, -4.31], strip: "女子", palette: "pink" },
    { event: "796202", pos: [3.09, -3.31], strip: "小孩2", palette: "green" },
    { event: "796203", pos: [8.09, 2.34], strip: "妇女2", palette: "pink" },
  ],
  64: [
    { event: "796400", pos: [-5.62, -10.33], strip: "书生", palette: "green" },
    { event: "796401", pos: [5.58, -1.38], strip: "老人", palette: "blue" },
  ],
  65: [
    { event: "796500", pos: [13.58, -5.17], strip: "中年", palette: "green" },
  ],
  81: [
    { event: "798100", pos: [-7.81, -2.34], strip: "妇女2", palette: "pink" },
    { event: "798101", pos: [-7.81, 0.66], strip: "小孩1", palette: "green" },
  ],
  83: [
    { event: "798300", pos: [3.16, -5.34], strip: "青年", palette: "green" },
    { event: "798301", pos: [1.16, -2.34], strip: "妇女2", palette: "pink" },
    { event: "798302", pos: [3.16, -0.34], strip: "青年", palette: "green" },
    { event: "798303", pos: [-0.84, 2.16], strip: "中年", palette: "green" },
  ],
  84: [
    { event: "798400", pos: [0.03, -9.28], strip: "小孩1", palette: "green" },
    { event: "798401", pos: [3.03, -1.53], strip: "青年2", palette: "blue" },
    { event: "798402", pos: [-2.97, 11.72], strip: "老人", palette: "blue" },
  ],
  85: [
    { event: "798500", pos: [5.09, -4.28], strip: "青年2", palette: "blue" },
    { event: "798501", pos: [2.09, 5.72], strip: "青年", palette: "green" },
  ],
  87: [
    { event: "798700", pos: [-10.94, -8.28], strip: "青年", palette: "green" },
    { event: "798701", pos: [9.06, -4.28], strip: "官员", palette: "green" },
    { event: "798702", pos: [-6.94, 5.72], strip: "老人", palette: "blue" },
  ],
  90: [
    { event: "799000", pos: [2.09, -1.44], strip: "中年", palette: "green" },
    { event: "799001", pos: [-5.91, 7.56], strip: "小孩1", palette: "green" },
    { event: "799002", pos: [6.09, 7.56], strip: "老人", palette: "blue" },
    { event: "799003", pos: [-6.91, 10.56], strip: "老人", palette: "blue" },
    { event: "799004", pos: [6.09, 10.56], strip: "老人", palette: "blue" },
  ],
  92: [
    { event: "799200", pos: [2.19, -11.34], strip: "青年", palette: "green" },
    { event: "799201", pos: [-10.81, -9.34], strip: "妇女2", palette: "pink" },
    { event: "799202", pos: [10.19, 6.66], strip: "老人", palette: "blue" },
    { event: "799203", pos: [0.31, 9.66], strip: "官员", palette: "green" },
  ],
  97: [
    { event: "799700", pos: [64.12, 27.38], strip: "妇女2", palette: "pink" },
    { event: "799701", pos: [63.12, 28.38], strip: "女子", palette: "pink" },
    { event: "799702", pos: [66.0, 28.38], strip: "女子3", palette: "black" },
  ],
  99: [
    { event: "799900", pos: [0.16, -4.41], strip: "小孩1", palette: "green" },
    { event: "799901", pos: [-6.84, -0.41], strip: "青年", palette: "green" },
    { event: "799902", pos: [-1.84, 0.59], strip: "老人", palette: "blue" },
  ],
  100: [
    { event: "800000", pos: [-2.97, 2.59], strip: "妇女2", palette: "pink" },
    { event: "800001", pos: [1.03, 5.59], strip: "青年", palette: "green" },
  ],
  102: [
    { event: "800200", pos: [-0.88, 2.56], strip: "青年", palette: "green" },
  ],
  109: [
    { event: "800900", pos: [-4.97, 4.59], strip: "妇女2", palette: "pink" },
  ],
  111: [
    { event: "801100", pos: [2.16, 0.72], strip: "青年", palette: "green" },
  ],
  112: [
    { event: "801200", pos: [6.22, -4.53], strip: "小孩1", palette: "green" },
    { event: "801201", pos: [-10.78, -2.53], strip: "老人", palette: "blue" },
    { event: "801202", pos: [10.22, 3.47], strip: "书生", palette: "green" },
  ],
  115: [
    { event: "801500", pos: [-8.03, -3.69], strip: "女子", palette: "pink" },
    { event: "801501", pos: [1.16, 7.75], strip: "老人", palette: "blue" },
  ],
  118: [
    { event: "801800", pos: [9.12, -3.44], strip: "官员", palette: "green" },
    { event: "801801", pos: [5.12, 0.56], strip: "老人", palette: "blue" },
    { event: "801802", pos: [1.81, 0.62], strip: "女子", palette: "pink" },
  ],
  120: [
    { event: "802000", pos: [10.16, -3.5], strip: "老人", palette: "blue" },
  ],
  121: [
    { event: "802100", pos: [5.19, -3.5], strip: "女子2", palette: "green" },
  ],
  123: [
    { event: "802300", pos: [-10.81, -4.5], strip: "小孩3", palette: "pink" },
    { event: "802301", pos: [5.19, -3.5], strip: "女子2", palette: "green" },
  ],
  125: [
    { event: "802500", pos: [6.16, -6.28], strip: "老人", palette: "blue" },
    { event: "802501", pos: [4.16, 4.72], strip: "小孩1", palette: "green" },
  ],
  127: [
    { event: "802700", pos: [7.12, -6.28], strip: "书生", palette: "green" },
    { event: "802701", pos: [-7.88, -1.28], strip: "青年", palette: "green" },
    { event: "802702", pos: [-9.88, 5.72], strip: "青年2", palette: "blue" },
  ],
  128: [
    { event: "802800", pos: [-2.03, -16.41], strip: "女子", palette: "pink" },
    { event: "802801", pos: [13.09, -9.41], strip: "官员", palette: "green" },
    { event: "802802", pos: [-1.91, 2.59], strip: "老人", palette: "blue" },
  ],
  136: [
    { event: "803600", pos: [6.12, -11.28], strip: "青年", palette: "green" },
    { event: "803601", pos: [9.09, -6.28], strip: "女子2", palette: "green" },
    { event: "803602", pos: [-8.88, -5.28], strip: "女子", palette: "pink" },
    { event: "803603", pos: [6.12, -1.28], strip: "妇女2", palette: "pink" },
  ],
  140: [
    { event: "804000", pos: [13.16, -0.28], strip: "青年", palette: "green" },
    { event: "804001", pos: [-3.84, 0.72], strip: "女子", palette: "pink" },
    { event: "804002", pos: [3.16, 1.72], strip: "中年", palette: "green" },
  ],
  141: [
    { event: "804100", pos: [-0.84, -11.28], strip: "小孩1", palette: "green" },
    { event: "804101", pos: [-9.84, -9.28], strip: "青年", palette: "green" },
    { event: "804102", pos: [-5.84, -4.09], strip: "中年", palette: "green" },
    { event: "804103", pos: [8.19, -2.53], strip: "妇女2", palette: "pink" },
  ],
  142: [
    { event: "804200", pos: [-0.88, -1.38], strip: "青年", palette: "green" },
  ],
  147: [
    { event: "804700", pos: [13.12, -4.31], strip: "官员", palette: "green" },
    { event: "804701", pos: [6.12, -1.31], strip: "老人", palette: "blue" },
  ],
  148: [
    { event: "804800", pos: [-1.88, 2.53], strip: "青年", palette: "green" },
  ],
  149: [
    { event: "804900", pos: [3.16, -3.66], strip: "妇女2", palette: "pink" },
    { event: "804901", pos: [-6.84, -1.66], strip: "小孩1", palette: "green" },
    { event: "804902", pos: [6.19, 4.09], strip: "妇女2", palette: "pink" },
  ],
  153: [
    { event: "805300", pos: [0.12, -1.31], strip: "老人", palette: "blue" },
    { event: "805301", pos: [-4.88, 5.62], strip: "妇女2", palette: "pink" },
    { event: "805302", pos: [-1.81, 7.62], strip: "妇女2", palette: "pink" },
  ],
  156: [
    { event: "805600", pos: [-7.97, -7.41], strip: "书生", palette: "green" },
    { event: "805601", pos: [8.03, -3.41], strip: "老人", palette: "blue" },
    { event: "805602", pos: [2.03, -0.41], strip: "青年", palette: "green" },
  ],
  157: [
    { event: "805700", pos: [-0.88, 2.62], strip: "青年", palette: "green" },
  ],
  164: [
    { event: "806400", pos: [11.12, -1.47], strip: "青年", palette: "green" },
    { event: "806401", pos: [-10.88, 1.53], strip: "小孩2", palette: "green" },
    { event: "806402", pos: [13.12, 6.53], strip: "女子", palette: "pink" },
    { event: "806403", pos: [-16.88, 8.53], strip: "老人", palette: "blue" },
  ],
  900: [
    { event: "880000", pos: [1.31, -8.44], strip: "妇女2", palette: "pink" },
  ],
};

export function completionNpcFor(level: number | null | undefined, eventId: string | null | undefined) {
  if (level == null || !eventId) return null;
  return COMPLETION_NPCS[level]?.find((n) => n.event === String(eventId)) ?? null;
}
