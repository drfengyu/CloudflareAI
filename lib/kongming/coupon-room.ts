import type { Scene } from "./data";

/**
 * 活动期自建的「券房」不进原版 scene 数据，而是按城镇复制出来：
 * - 每个有「城镇民房」门的城镇，把第一间民房改成该城的券房入口；
 * - 房间沿用原版武器店的 16×15 小店布局（512×480）：上半为柜台墙面与一张
 *   加宽到 6 格的服务柜台，下半为 5 行高的紫砖地面，两位 NPC 并排站在柜台后，
 *   不再使用 25×18 的空旷大厅；
 * - 房内券商事件由 `executeLua` 专门处理，不写进 Lua 包。
 *
 * 徐州仍是 level 172，其余城镇依次排到 173 之后，避免和原版 169 个场景撞号。
 */
export const COUPON_ROOM_LEVEL = 172;
export const COUPON_EVENT_ID = "99001";
export const COUPON_ENTER_TAG = "徐州券房";
/** 两个柜台窗口的世界坐标：左券商 x=3、右掌柜 x=6，均站在柜台格 y=2 上。 */
export const COUPON_LEFT_CLERK: [number, number] = [3, 2];
export const COUPON_RIGHT_CLERK: [number, number] = [6, 2];
export const COUPON_DOOR_POS: [number, number] = [4.5, -5.99];

/**
 * 与 level172.png 对齐的 16×15 碰撞掩码：
 * 第 7 行只开放 cols 5..10（柜台前站位），第 10 行 col 4 / 12 是原版木箱，
 * 第 13、14 行只开放 cols 7..8 的门洞。
 */
export const COUPON_BLOCKED_MASK = "/////x/4AYABgAGA//8f+AGAAYARkAGAAYB//n/+";
/** 券商事件 id 前缀：99001、99002……，`executeLua` 只按这个前缀识别。 */
export const COUPON_EVENT_PREFIX = "990";
const COUPON_EVENT_PATTERN = /^990\d{2}r?$/;

export function isCouponEventId(id: string | null | undefined): boolean {
  return Boolean(id && COUPON_EVENT_PATTERN.test(String(id)));
}

export function isCouponRoomLevel(level: number | null | undefined): boolean {
  return level != null && level >= COUPON_ROOM_LEVEL;
}

function buildRoom(level: number, name: string, cityName: string, eventId: string, returnTag: string, base: Scene): Scene {
  return {
    ...base,
    level,
    id: `level${level}`,
    name,
    legacyName: undefined,
    // 券房复用 16×15 的原版小店格局：512×480 底图 + 左上前景「券」字招牌，
    // 柜台前加宽为 6 格，两位 NPC 并排站在柜台后，与武器店/道具店等房间一致。
    map: {
      src: "/game-assets/kongming/maps/level172.png",
      fg: "/game-assets/kongming/maps/level172-fg.png",
      x: -3,
      y: -6,
      w: 16,
      h: 15,
      scale: 32,
    },
    blockedMask: COUPON_BLOCKED_MASK,
    boxes: [],
    events: [
      {
        id: eventId,
        when: 2,
        pos: COUPON_LEFT_CLERK,
        go: 0,
        params: [],
        names: [{ name: "券商", profile: "券商" }],
        show: "",
        hide: "",
        chapter: null,
        battles: [],
        startHide: false,
        hideAfter: false,
        model: null,
      },
      {
        // 右柜台：只办理寄存/取回物品（id 后缀 r，executeLua 据此分流）；常驻招募在「召唤」面板。
        id: `${eventId}r`,
        when: 2,
        pos: COUPON_RIGHT_CLERK,
        go: 0,
        params: [],
        names: [{ name: "掌柜", profile: "券商" }],
        show: "",
        hide: "",
        chapter: null,
        battles: [],
        startHide: false,
        hideAfter: false,
        model: null,
      },
    ],
    npcs: [],
    transitions: [
      { pos: COUPON_DOOR_POS, type: 3, scene: cityName, tag: returnTag, destTag: 0, when: 1 },
    ],
    destinations: [{ pos: [5, -6], tag: `${cityName}券房`, destTag: 0, dir: [0, 1], perm: false }],
    chests: [],
    start: [4, 0],
    previous: cityName,
    isWorld: false,
    isCave: false,
    terrain: base.terrain,
    hasBoat: false,
  };
}

export function installCouponRoom(scenes: Scene[]): Scene[] {
  const base = scenes.find((s) => s.level === 5);
  if (!base) return scenes;
  const out = [...scenes];
  const added: Scene[] = [];
  let index = 0;

  for (const city of scenes) {
    // 只有「城镇民房」这种纯民居门才让出来；点和其它场景共用的门不动。
    // 同时必须限定 type === 0（普通门），否则会把密道里的同场景换层楼梯
    // （type=2，scene 也写「城镇民房」）误改成券房入口。
    const doors = city.transitions.filter((t) => t.type === 0 && t.scene === "城镇民房" && t.when === 1);
    if (!doors.length) continue;
    index += 1;
    const level = COUPON_ROOM_LEVEL + index - 1;
    if (scenes.some((s) => s.level === level)) continue;
    const door = doors[0];
    const roomName = `${city.name}券房`;
    const eventId = String(99000 + index);
    const dest = city.destinations.find((d) => d.pos[0] === door.pos[0] && d.pos[1] === door.pos[1]);
    if (dest) {
      dest.tag = roomName;
      // 出券房回城时落点在门洞前一格空地（而不是三面是墙的门洞本身）：
      // 否则回到城里只留下唯一可走的反方向，玩家很容易以为出门卡死。
      // 已核对全部 42 座有券房的城镇，门前这一格都在地图内且可通行。
      const [dx, dy] = dest.dir ?? [0, -1];
      const frontX = dest.pos[0] + dx;
      const frontY = dest.pos[1] + dy;
      if (
        city.map
        && frontX >= city.map.x && frontX <= city.map.x + city.map.w - 1
        && frontY >= city.map.y && frontY <= city.map.y + city.map.h - 1
      ) {
        dest.pos = [frontX, frontY];
      }
    }
    door.scene = roomName;
    door.tag = roomName;
    added.push(buildRoom(level, roomName, city.name, eventId, roomName, base));
  }

  return [...out, ...added];
}
