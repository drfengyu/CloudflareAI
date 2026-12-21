import type { Scene } from "./data";

/**
 * 活动期自建的「券房」不进原版 scene 数据，而是按城镇复制出来：
 * - 每个有「城镇民房」门的城镇，把第一间民房改成该城的券房入口；
 * - 房间全部借用原版「武」武器店的 18×17 柜台地图与碰撞，外观、
 *   门口与柜台都和武器店一致，牌匾换成「券」；
 * - 房内券商事件由 `executeLua` 专门处理，不写进 Lua 包。
 *
 * 徐州仍是 level 172，其余城镇依次排到 173 之后，避免和原版 169 个场景撞号。
 */
export const COUPON_ROOM_LEVEL = 172;
export const COUPON_EVENT_ID = "99001";
export const COUPON_ENTER_TAG = "徐州券房";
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
    // 券房使用自绘的「券」字底图，不能沿用武器店的 Foreground 牌匾覆盖层。
    map: { ...base.map!, src: "/game-assets/kongming/maps/level172.png", fg: undefined },
    // 原版 `level5` 的 TilemapCollider 没有把中央柜台单独标成障碍，玩家能
    // 直接跨到柜台后面。券房沿用同一地图，补一块和柜台等宽的阻挡盒。
    boxes: [[6.5, 3.5, 3.4, 1.1]],
    events: [
      {
        id: eventId,
        when: 2,
        pos: [2, -2],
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
        // 右柜台：寄存/取回物品 + 常驻武将招募（id 后缀 r，executeLua 据此分流）。
        id: `${eventId}r`,
        when: 2,
        pos: [8, -2],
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
      { pos: [4.43, -7.04], type: 3, scene: cityName, tag: returnTag, destTag: 0, when: 1 },
    ],
    destinations: [{ pos: [4, -5], tag: `${cityName}券房`, destTag: 0 }],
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
    if (dest) dest.tag = roomName;
    door.scene = roomName;
    door.tag = roomName;
    added.push(buildRoom(level, roomName, city.name, eventId, roomName, base));
  }

  return [...out, ...added];
}
