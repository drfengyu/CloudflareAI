#!/usr/bin/env python3
"""《黄巾起义 · 乱世浮沉》活动资源构建脚本。

一次生成：
  public/game-assets/kongming/yt/maps/levelNNN.png   8 张活动地图（原版图块拼搭）
  public/game-assets/kongming/yt/scenes.json         场景/事件/出口（level 901-903, 910-914）
  public/game-assets/kongming/yt/lua.json            剧情脚本（93001-93999）
  public/game-assets/kongming/yt/content-patch.json  角色/装备/物品/战斗/敌军配置
  public/game-assets/kongming/yt/battle-events.json  战前/战后对话事件

地图完全由原版 32px 图块重新拼搭（不复制原版整图），blockedMask 由布局里的阻挡格计算，
保证「无预烘焙小人、无残留静态贴图」。
"""
from __future__ import annotations

import base64
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
OUT_DIR = ROOT / "public" / "game-assets" / "kongming" / "yt"
MAP_DIR = OUT_DIR / "maps"
SRC_MAPS = ROOT / "public" / "game-assets" / "kongming" / "maps"
TILE = 32

_src_cache: dict[int, Image.Image] = {}


def src(lv: int) -> Image.Image:
    if lv not in _src_cache:
        _src_cache[lv] = Image.open(SRC_MAPS / f"level{lv}.png").convert("RGB")
    return _src_cache[lv]


def crop_tile(lv: int, i: int, j: int, w: int = 1, h: int = 1) -> Image.Image:
    return src(lv).crop((i * TILE, j * TILE, (i + w) * TILE, (j + h) * TILE))


def clean_tent_tile(i: int, j: int, w: int = 4, h: int = 3) -> Image.Image:
    """从原版 level21 裁出白色军帐，只保留帐篷自身（白帐+黑描边+帐门），
    其余底纹换成本次营地统一的 camp_dirt 泥地，去掉原图裁块带进来的黑影/杂色。"""
    import numpy as np
    arr = np.array(crop_tile(21, i, j, w, h).convert("RGB"))
    bright = (arr[:, :, 0] > 195) & (arr[:, :, 1] > 155) & (arr[:, :, 2] > 60)
    tile = np.array(crop_tile(*TILES["camp_dirt"]).convert("RGB"))
    out = np.tile(tile, (h, w, 1)).copy()
    rows = np.where(bright.any(axis=1))[0]
    if len(rows) > 0:
        y0 = max(0, int(rows.min()) - 3)
        y1 = min(h * TILE, int(rows.max()) + 4)
        for yy in range(y0, y1):
            xs = np.where(bright[yy])[0]
            if len(xs) == 0:
                continue
            x0 = max(0, int(xs.min()) - 5)
            x1 = min(w * TILE, int(xs.max()) + 6)
            out[yy, x0:x1] = arr[yy, x0:x1]
    return Image.fromarray(out)


class MapCanvas:
    """按世界坐标摆放原版图块；同时记录不可通行格。"""

    def __init__(self, level: int, name: str, w: int, h: int, base: tuple[int, int, int] = (47, 15, 6)):
        self.level = level
        self.name = name
        self.w = w
        self.h = h
        self.x0 = -(w // 2)
        self.y0 = -(h // 2)
        self.x1 = self.x0 + w - 1
        self.y1 = self.y0 + h - 1
        self.img = Image.new("RGB", (w * TILE, h * TILE))
        self.blocked: set[tuple[int, int]] = set()
        self.base = base
        self.fill_rect(self.x0, self.y0, self.x1, self.y1, *base)

    # -- coordinate helpers -------------------------------------------------
    def tcol(self, x: int) -> int:
        return x - self.x0

    def trow(self, y: int) -> int:
        """世界 y（向上增大）→ PNG 行号（0 在顶部）。"""
        return self.y1 - y

    def fill_rect(self, xa: int, ya: int, xb: int, yb: int, lv: int, i: int, j: int) -> None:
        tile = crop_tile(lv, i, j)
        for y in range(min(ya, yb), max(ya, yb) + 1):
            for x in range(min(xa, xb), max(xa, xb) + 1):
                if not (self.x0 <= x <= self.x1 and self.y0 <= y <= self.y1):
                    continue
                self.img.paste(tile, (self.tcol(x) * TILE, self.trow(y) * TILE))

    def put(self, x_left: int, y_bottom: int, lv: int, i: int, j: int, w: int = 1, h: int = 1, block: bool = True) -> None:
        """把源图块区域(宽 w 高 h)贴到世界坐标，x_left 为最左列，y_bottom 为最下行。"""
        img = crop_tile(lv, i, j, w, h)
        self.img.paste(img, (self.tcol(x_left) * TILE, self.trow(y_bottom + h - 1) * TILE))
        if block:
            self.block_rect(x_left, y_bottom, x_left + w - 1, y_bottom + h - 1)

    def put_raw(self, x_left: int, y_bottom: int, img: Image.Image, block: bool = True) -> None:
        w, h = img.size[0] // TILE, img.size[1] // TILE
        self.img.paste(img, (self.tcol(x_left) * TILE, self.trow(y_bottom + h - 1) * TILE))
        if block:
            self.block_rect(x_left, y_bottom, x_left + w - 1, y_bottom + h - 1)

    def cell(self, x: int, y: int, lv: int, i: int, j: int, block: bool = False) -> None:
        self.put(x, y, lv, i, j, 1, 1, block)

    def block(self, x: int, y: int) -> None:
        self.blocked.add((x, y))

    def block_rect(self, xa: int, ya: int, xb: int, yb: int) -> None:
        for y in range(min(ya, yb), max(ya, yb) + 1):
            for x in range(min(xa, xb), max(xa, xb) + 1):
                self.blocked.add((x, y))

    def unblock(self, x: int, y: int) -> None:
        self.blocked.discard((x, y))

    def unblock_rect(self, xa: int, ya: int, xb: int, yb: int) -> None:
        for y in range(min(ya, yb), max(ya, yb) + 1):
            for x in range(min(xa, xb), max(xa, xb) + 1):
                self.blocked.discard((x, y))

    # -- tiles --------------------------------------------------------------
    def ground(self, xa: int, ya: int, xb: int, yb: int, kind: str = "dirt") -> None:
        lv, i, j = TILES[kind]
        self.fill_rect(xa, ya, xb, yb, lv, i, j)

    def tree(self, x: int, y: int, variant: int = 0, block: bool = True) -> None:
        lv, i, j = TILES["tree" if variant % 2 == 0 else "tree2"]
        self.cell(x, y, lv, i, j, block=block)

    def bush(self, x: int, y: int) -> None:
        lv, i, j = TILES["bush"]
        self.cell(x, y, lv, i, j, block=True)

    def house(self, x_left: int, y_bottom: int, kind: str = "house102") -> None:
        lv, i, j = TILES[kind]
        self.put(x_left, y_bottom, lv, i, j, 4, 2, block=True)

    def fence_h(self, xa: int, xb: int, y: int) -> None:
        lv, i, j = TILES["fence"]
        for x in range(xa, xb + 1):
            self.cell(x, y, lv, i, j, block=True)

    def fence_v(self, x: int, ya: int, yb: int) -> None:
        lv, i, j = TILES["fence"]
        for y in range(ya, yb + 1):
            self.cell(x, y, lv, i, j, block=True)

    def palisade(self, xa: int, ya: int, xb: int, yb: int) -> None:
        lv, i, j = TILES["palisade"]
        for y in range(ya, yb + 1):
            for x in range(xa, xb + 1):
                self.cell(x, y, lv, i, j, block=True)

    def ring(self, kind: str, skip: set[tuple[int, int]] | None = None) -> None:
        skip = skip or set()
        lv, i, j = TILES[kind]
        for y in range(self.y0, self.y1 + 1):
            for x in range(self.x0, self.x1 + 1):
                if x in (self.x0, self.x1) or y in (self.y0, self.y1):
                    if (x, y) in skip:
                        continue
                    self.cell(x, y, lv, i, j, block=True)

    def encode_mask(self) -> str:
        size = (self.w * self.h + 7) // 8
        data = bytearray(size)
        for (x, y) in self.blocked:
            if not (self.x0 <= x <= self.x1 and self.y0 <= y <= self.y1):
                continue
            ix = x - self.x0
            iy = self.y1 - y
            bit = iy * self.w + ix
            data[bit >> 3] |= 1 << (bit & 7)
        return base64.b64encode(bytes(data)).decode("ascii")

    def save(self) -> None:
        MAP_DIR.mkdir(parents=True, exist_ok=True)
        self.img.save(MAP_DIR / f"level{self.level}.png", optimize=True)

    def meta(self) -> dict:
        return {
            "level": self.level,
            "name": self.name,
            "x": self.x0,
            "y": self.y0,
            "w": self.w,
            "h": self.h,
            "blockedMask": self.encode_mask(),
        }

    def world(self, x: int, y: int, dir_: list[int] | None = None, tag: str | None = None) -> dict:
        return {"x": x, "y": y}


# 原版图块字典：(来源场景, 图块列, 图块行)
TILES = {
    "dirt": (47, 15, 6),
    "sand": (47, 1, 2),
    "dirt2": (102, 20, 3),
    "tree": (47, 5, 6),
    "tree2": (47, 3, 8),
    "tree102": (102, 3, 5),
    "bush": (47, 5, 3),
    "house47": (47, 9, 5),
    "house39": (39, 7, 2),
    "house102": (102, 11, 9),
    "well": (47, 14, 5),
    "fence": (47, 7, 10),
    "field": (47, 8, 11),
    "palisade": (102, 5, 13),
    "floor37": (37, 6, 4),
    "floor76": (76, 6, 4),
    "floor33": (33, 3, 2),
    "mat33": (33, 4, 4),
    "stool33": (33, 4, 6),
    "road11": (11, 14, 3),
    "grass11": (11, 17, 3),
    "wall11": (11, 5, 0),
    "smalltree11": (11, 14, 7),
    # 黄巾前哨营寨用原版 level21 的白帐/营地泥地/粮草堆（与原版营寨质感一致）
    "camp_tent1": (21, 5, 5),
    "camp_tent2": (21, 11, 7),
    "camp_tent3": (21, 7, 11),
    "camp_tent4": (21, 7, 16),
    "camp_supply": (21, 12, 10),
    "camp_dirt": (21, 10, 7),
}

# 世界坐标 → 场景里使用的坐标列表（供场景/事件共用）
SCENE_LAYOUTS: dict[int, dict] = {}


# ---------------------------------------------------------------------------
# 各场景地图拼搭
# ---------------------------------------------------------------------------


def build_910() -> MapCanvas:
    m = MapCanvas(910, "楼桑村", 22, 18)
    m.ring("bush", skip={(10, -6), (-9, -6), (-10, -6), (-9, -7)})
    # 村外西侧缓坡：让西边来的流民/道童/游侠有落脚处
    m.unblock_rect(-10, -7, -10, -5)
    m.ground(-10, -7, -8, -5, "dirt")
    # 主路：东西向黄土大道 + 进村支路
    m.ground(-10, -6, 10, -6, "dirt2")
    m.ground(0, -6, 1, 2, "dirt2")
    m.ground(1, 1, 6, 1, "dirt2")
    # 村中空地
    m.ground(-5, -4, 4, 2, "dirt2")
    # 五户人家
    m.house(-8, 3, "house47")     # 刘老伯家（左上）
    m.house(4, 3, "house102")     # 刘家草庐（右上，可进入 911）
    m.house(-9, -1, "house39")    # 西头张婶家
    m.house(5, -1, "house47")     # 东头猎户家
    m.house(-4, -3, "house102")   # 村南空屋
    # 老桑树（刘备关羽张飞歇脚处）
    for (tx, ty) in [(2, 3), (3, 3), (2, 2), (3, 2)]:
        m.tree(tx, ty, variant=(tx + ty) % 2)
    # 村西篱笆根：加一截篱笆作为猎叉事件的可辨认标记
    m.cell(-9, 2, 47, 7, 10, block=True)
    # 水井、篱笆菜园（东头猎户家门前留一条南北土路，出门可直接下到村道）
    m.put(-3, 2, 47, 14, 5, 1, 1, block=True)
    m.ground(6, -5, 6, -3, "dirt2")
    m.fence_h(3, 5, -3)
    m.fence_h(7, 8, -3)
    m.fence_h(3, 5, -5)
    m.fence_h(7, 8, -5)
    m.fence_v(3, -5, -3)
    m.fence_v(8, -5, -3)
    for gx in (4, 5, 7):
        for gy in range(-4, -4 + 1):
            m.cell(gx, gy, 47, 8, 11, block=True)
    # 零散树木
    for (tx, ty) in [(-10, 4), (-9, 5), (9, 4), (9, 3), (-9, -7), (8, -7), (-2, 5), (7, 5), (-10, -2), (9, 1)]:
        if (tx, ty) not in m.blocked:
            m.tree(tx, ty, variant=(tx * 3 + ty) % 2)
    # 村口栅栏（游骑挡道处）
    m.cell(7, -5, 47, 7, 13, block=True)
    m.cell(8, -7, 47, 7, 13, block=True)
    # 关键格强制可通行
    for p in [(-2, -1), (-2, 1), (-1, 1), (0, 1), (5, 1), (5, 2), (-6, 1), (-5, -2), (-4, 1),
              (7, -6), (9, -6), (10, -6), (-9, -6), (2, 1), (3, 1), (4, 1), (1, -2), (0, -2), (-1, -2),
              (0, 0), (0, 1), (0, 2), (1, 2), (1, 3), (-8, 2), (-8, 1),
              (-7, 2), (-7, 1), (-8, -2), (-8, -3), (6, -2), (6, -3), (6, -4), (6, -5), (-3, -4), (-3, -5)]:
        m.unblock(*p)
    # 草庐门（(5,2)）与入口之间的格子不能挡
    m.unblock_rect(4, 1, 6, 2)
    return m


def build_911() -> MapCanvas:
    m = MapCanvas(911, "刘家草庐", 14, 10)
    # 外圈墙 + 暖色木纹地板取自原版农舍（level76，同为 14×10），比原先的绿色玉砖更像草庐
    for iy in range(10):
        for ix in range(14):
            wx, wy = m.x0 + ix, m.y1 - iy
            if ix in (0, 13) or iy in (0, 1, 8, 9):
                tile = crop_tile(76, ix, iy)
                m.img.paste(tile, (ix * TILE, iy * TILE))
                if not (iy == 9 and ix in (3, 4, 5, 6)):
                    m.block(wx, wy)
            else:
                tile = crop_tile(*TILES["floor76"])
                m.img.paste(tile, (ix * TILE, iy * TILE))
    # 草庐陈设全部取自同色木地板的 level76，避免把绿色地砖带进来
    m.put(-5, 1, 76, 1, 2, 2, 1, block=True)      # 草案与草筐（2 格宽）
    m.put(-2, 1, 76, 4, 3, 1, 1, block=True)      # 陶罐
    m.put(4, 1, 76, 10, 7, 2, 1, block=True)      # 织席机与草垛
    # 门洞（底边中间）
    for wx in (-3, -2, -1):
        m.unblock(wx, -5)
    for p in [(-3, -4), (-2, -4), (-1, -4), (2, 1), (-4, 1), (-4, 0), (2, 0), (1, 1), (0, 1)]:
        m.unblock(*p)
    # 织席机事件格 (2,1) 放一只草筐做可辨认标记（踩格先触发事件再判阻挡）
    m.put(2, 1, 76, 1, 2, 1, 1, block=True)
    return m


def build_house_interior(level: int, name: str, variant: int) -> MapCanvas:
    """楼桑村民居内饰（14×10）：沿用 level76 木地板 / 墙体，与刘家草庐同规格可进出。"""
    m = MapCanvas(level, name, 14, 10)
    for iy in range(10):
        for ix in range(14):
            wx, wy = m.x0 + ix, m.y1 - iy
            if ix in (0, 13) or iy in (0, 1, 8, 9):
                tile = crop_tile(76, ix, iy)
                m.img.paste(tile, (ix * TILE, iy * TILE))
                if not (iy == 9 and ix in (3, 4, 5)):
                    m.block(wx, wy)
            else:
                tile = crop_tile(*TILES["floor76"])
                m.img.paste(tile, (ix * TILE, iy * TILE))
    layouts = [
        [(-5, 1, 76, 1, 2, 2, 1), (-2, 1, 76, 4, 3, 1, 1), (4, 1, 76, 10, 7, 2, 1)],   # 917 刘老伯家
        [(-6, 1, 76, 10, 7, 2, 1), (0, 1, 76, 4, 3, 1, 1), (3, 1, 76, 1, 2, 2, 1)],     # 918 张婶家
        [(-5, 1, 76, 4, 3, 1, 1), (0, 1, 76, 10, 7, 2, 1), (4, 1, 76, 1, 2, 2, 1)],     # 919 猎户家
        [(-5, 1, 76, 1, 2, 2, 1), (3, 1, 76, 4, 3, 1, 1)],                                # 920 村南空屋
    ]
    for (px, py, lv, i, j, w, h) in layouts[variant % len(layouts)]:
        m.put(px, py, lv, i, j, w, h, block=True)
    # 门洞（底边中间，与 911 刘家草庐一致：到达点 (-3,-4)，向下踩 (-3,-5) 出门）
    for wx in (-3, -2, -1):
        m.unblock(wx, -5)
    m.unblock(-3, -4)
    return m


def build_917() -> MapCanvas:
    return build_house_interior(917, "刘老伯家", 0)


def build_918() -> MapCanvas:
    return build_house_interior(918, "张婶家", 1)


def build_919() -> MapCanvas:
    return build_house_interior(919, "猎户家", 2)


def build_920() -> MapCanvas:
    return build_house_interior(920, "村南空屋", 3)


def build_912() -> MapCanvas:
    m = MapCanvas(912, "涿郡官道", 26, 16)
    m.ring("bush", skip={(-9, -8), (-8, -8), (5, 7), (6, 7)})
    # 官道：南口 → 岔路 → 东北隘口
    m.ground(-9, -8, -8, -2, "dirt2")
    m.ground(-9, -3, 6, -2, "dirt2")
    m.ground(5, -2, 6, 7, "dirt2")
    m.ground(6, -4, 9, -4, "dirt2")
    # 路边草地/缓坡
    m.ground(-12, -5, -10, 2, "dirt")
    m.ground(-12, 3, -5, 6, "bush")
    m.block_rect(-12, 3, -5, 6)   # 灌木坡不可通行
    # 水塘（原版整块 5×5）
    pond = crop_tile(39, 4, 5, 5, 5)
    m.put_raw(-12, 1, pond, block=True)
    # 树丛 & 石块
    for (tx, ty) in [(-12, -7), (-11, 3), (-6, 6), (-5, 5), (-4, 6), (0, 6), (1, 5), (2, 6), (9, 6),
                     (10, 5), (11, 4), (-4, -7), (-1, -7), (1, -7), (3, -7), (8, -7), (10, -7), (11, 0),
                     (10, 1), (11, 2), (-12, 0), (-11, -1), (-11, -4), (2, 4), (9, 4)]:
        if m.x0 < tx < m.x1 and m.y0 < ty < m.y1 and (tx, ty) not in m.blocked:
            if (tx, ty) == (8, -4) or (tx, ty) == (9, -4):
                continue
            m.tree(tx, ty, variant=(tx + ty) % 2)
    # 破车/路牌：用原版陶罐/木桩位置感
    m.cell(3, -3, 47, 7, 13, block=True)
    m.cell(-3, 2, 47, 7, 13, block=True)
    # 确保关键格可走
    for p in [(-8, -7), (-8, -6), (-5, -3), (0, -4), (2, -3), (9, -4), (8, -4), (7, -4), (6, -4), (6, 5), (6, 6),
              (5, 6), (5, 7), (6, 7), (-9, -8), (-8, -8)]:
        m.unblock(*p)
    return m


def build_915() -> MapCanvas:
    """涿郡北道：官道通往幽州古道的野外过渡路，S 形土路穿过疏林与池塘。"""
    m = MapCanvas(915, "涿郡北道", 26, 16)
    m.ring("bush", skip={(-8, -8), (-7, -8), (7, 7), (8, 7)})
    # 开阔野地
    m.ground(-12, -7, 11, 6, "dirt")
    # 南口 → 西侧林间 → 岔路 → 东侧高坡 → 北口
    path_rects = [
        (-8, -8, -7, -3),
        (-8, -3, -2, -2),
        (-3, -2, -2, 2),
        (-3, 2, 3, 3),
        (2, -2, 3, 3),
        (2, -2, 8, -1),
        (7, -1, 8, 7),
    ]
    for rect in path_rects:
        m.ground(*rect, "dirt2")
    # 水塘与木牌
    pond = crop_tile(39, 4, 5, 5, 5)
    m.put_raw(2, -7, pond, block=True)
    m.cell(-6, -1, 47, 7, 13, block=True)
    # 疏林、灌木与坡石（避开道路）
    for (tx, ty) in [(-12, -6), (-12, -5), (-11, -4), (-10, -3), (-6, -7), (-4, -7), (-2, -7), (0, -7),
                     (9, -7), (10, -4), (11, -2), (-11, 1), (-10, 0), (-9, 4), (-8, 5), (-5, 5),
                     (-4, 1), (-1, 5), (0, 0), (0, 1), (4, 0), (5, 4), (9, 3), (10, 4), (-6, 0),
                     (-5, -6), (-3, -6), (-4, 5), (-3, 6), (4, -6), (5, -5), (9, 0), (10, 1)]:
        if (tx, ty) not in m.blocked:
            m.tree(tx, ty, variant=(tx * 3 + ty) % 2)
    for (bx, by) in [(-9, -4), (-10, 4), (1, 6), (5, 1), (10, -6), (-5, -4), (-3, 1), (9, 5)]:
        if (bx, by) not in m.blocked and not any(
            ra <= bx <= rc and rb <= by <= rd for ra, rb, rc, rd in path_rects
        ):
            m.bush(bx, by)
    # 清障：道路与出入口
    for rect in path_rects:
        m.unblock_rect(*rect)
    m.unblock_rect(-8, -8, -7, -8)
    m.unblock_rect(7, 7, 8, 7)
    return m


def build_916() -> MapCanvas:
    """幽州古道：林间古道，S 形土路绕过树丛、池塘与山石，通往前哨前最后一段野外路。"""
    m = MapCanvas(916, "幽州古道", 26, 16)
    m.ring("bush", skip={(-8, -8), (-7, -8), (2, 7), (3, 7)})
    m.ground(-12, -7, 11, 6, "dirt")
    path_rects = [
        (-8, -8, -7, -4),
        (-8, -4, -2, -3),
        (-3, -3, -2, 1),
        (-10, 0, -3, 1),
        (-10, 0, -9, 4),
        (-10, 3, 3, 4),
        (2, 3, 3, 7),
    ]
    for rect in path_rects:
        m.ground(*rect, "dirt2")
    # 林间空地（死路探索区，不影响主路）
    clearings = [(-8, 5, -5, 6), (5, -6, 8, -4)]
    m.ground(-8, 5, -5, 6, "dirt")
    m.ground(5, -6, 8, -4, "dirt")
    # 水塘（东南）
    pond = crop_tile(39, 4, 5, 5, 5)
    m.put_raw(7, -5, pond, block=True)
    # 古道木牌
    m.cell(-10, 2, 47, 7, 13, block=True)

    def on_path(tx: int, ty: int) -> bool:
        return any(ra <= tx <= rc and rb <= ty <= rd for ra, rb, rc, rd in path_rects) or any(
            ra <= tx <= rc and rb <= ty <= rd for ra, rb, rc, rd in clearings
        ) or (tx, ty) == (-10, 2)

    # 沿路两侧的树丛/灌木带，留出 S 形通行走廊
    clusters = [
        (-12, -7, -10, -5), (-6, -7, -4, -5), (-1, -7, 1, -5),
        (-12, 2, -11, 6), (-9, 2, -8, 2), (-7, 2, -4, 2),
        (-1, 2, 1, 2), (5, 2, 11, 2), (4, 5, 11, 6),
        (-4, 5, -1, 6), (-12, -3, -11, -1), (-6, -2, -4, -2),
        (-1, -2, 1, -2), (4, -3, 6, -2), (9, -3, 11, -2),
        (-12, 5, -9, 6), (4, -7, 6, -6),
    ]
    for (xa, ya, xb, yb) in clusters:
        for ty in range(ya, yb + 1):
            for tx in range(xa, xb + 1):
                if tx <= m.x0 or tx >= m.x1 or ty <= m.y0 or ty >= m.y1 or on_path(tx, ty):
                    continue
                if (tx, ty) in m.blocked:
                    continue
                if (tx + ty) % 3 == 0:
                    m.bush(tx, ty)
                else:
                    m.tree(tx, ty, variant=(tx + ty) % 2)
    m.unblock_rect(-8, -8, -7, -8)
    m.unblock_rect(2, 7, 3, 7)
    return m


def build_913() -> MapCanvas:
    m = MapCanvas(913, "黄巾前哨", 24, 20)
    # 外围密林（南门留口）
    skip = {(-9, -10), (-8, -10)}
    m.ring("bush", skip=skip)
    # 前哨营地铺原版营寨泥地（与帐篷裁块无缝），南口到寨门铺土路
    m.ground(-10, -8, 9, 7, "camp_dirt")
    m.ground(-9, -10, -8, -8, "camp_dirt")
    # 木栅栏围墙（南面留寨门）
    m.palisade(-11, -9, 10, -9)
    m.unblock_rect(-9, -9, -8, -9)
    m.palisade(-11, -9, -11, 8)
    m.palisade(10, -9, 10, 8)
    m.palisade(-11, 8, 10, 8)
    m.unblock_rect(-9, -10, -8, -10)
    # 原版 level21 白色军帐：主帐在北面中央（帐前门格 (0,4)）
    m.put_raw(-2, 5, clean_tent_tile(11, 7, 4, 3), block=True)
    # 西侧帐（被掳村妇李婶在帐前）、东侧卒帐、东南什长帐
    m.put_raw(-9, 2, clean_tent_tile(5, 5, 4, 3), block=True)
    m.put_raw(3, 1, clean_tent_tile(7, 11, 4, 3), block=True)
    m.put_raw(6, -4, clean_tent_tile(7, 16, 4, 3), block=True)
    # 粮草堆（原版白色物资垛）
    m.put_raw(5, 4, crop_tile(*TILES["camp_supply"], 4, 2), block=True)
    # 寨外坡地零星树木
    for (tx, ty) in [(-12, 7), (11, 6), (-12, -3), (11, -6)]:
        if (m.x0 < tx < m.x1 and m.y0 < ty < m.y1) and (tx, ty) not in m.blocked:
            m.tree(tx, ty, variant=(tx + ty) % 2)
    # 关键格清障（起点/出口/NPC/帐门/哨兵/主路）
    for p in [(-8, -9), (-8, -8), (-6, -6), (-5, -6), (-4, -4), (-3, -4), (-2, -4),
              (2, 1), (1, 1), (0, 1), (0, 0), (0, -1), (0, -2),
              (-7, 1), (-6, 1), (-5, 1), (-5, 0), (-4, 1), (-4, 0),
              (0, 2), (0, 3), (0, 4), (-3, 3), (3, 0), (-5, 5), (2, 4),
              (-9, -10), (-8, -10)]:
        m.unblock(*p)
    return m


def build_914() -> MapCanvas:
    m = MapCanvas(914, "前哨帐内", 15, 13)
    # 外圈帐幔墙体沿用原版帐篷（15×13），地毯与陈设重新布置
    for iy in range(13):
        for ix in range(15):
            wx, wy = m.x0 + ix, m.y1 - iy
            if ix in (0, 1, 13, 14) or iy in (0, 1, 11, 12):
                tile = crop_tile(33, ix, iy)
                m.img.paste(tile, (ix * TILE, iy * TILE))
                if not (iy == 12 and ix in (6, 7, 8)):
                    m.block(wx, wy)
            elif ix in (2, 12) or iy in (2, 10):
                tile = crop_tile(*TILES["mat33"])
                m.img.paste(tile, (ix * TILE, iy * TILE))
                m.block(wx, wy)
            else:
                tile = crop_tile(*TILES["floor33"])
                m.img.paste(tile, (ix * TILE, iy * TILE))
    # 中央沙盘 & 两侧案几
    for (ix, iy) in [(6, 4), (7, 4), (6, 5), (7, 5)]:
        wx, wy = m.x0 + ix, m.y1 - iy
        m.block(wx, wy)
    for (ix, iy) in [(4, 3), (5, 3), (4, 4), (5, 4)]:
        wx, wy = m.x0 + ix, m.y1 - iy
        m.img.paste(crop_tile(33, 4, 4, 2, 2), (ix * TILE, iy * TILE))
        m.block(wx, wy)
    for (ix, iy) in [(9, 3), (10, 3), (9, 4), (10, 4)]:
        wx, wy = m.x0 + ix, m.y1 - iy
        m.img.paste(crop_tile(33, 4, 4, 2, 2), (ix * TILE, iy * TILE))
        m.block(wx, wy)
    # 门内通道清空
    m.unblock_rect(-1, -5, 1, -1)
    for p in [(0, -5), (0, -4), (0, -3), (0, -2), (0, -1)]:
        m.unblock(*p)
    return m


def build_901() -> MapCanvas:
    m = MapCanvas(901, "长社流民营", 20, 16)
    skip = {(0, 7), (1, 7)}
    m.ring("bush", skip=skip)
    m.ground(-8, -7, 7, 5, "dirt")
    m.ground(-7, -6, 6, 3, "dirt2")
    # 营栅横挡，北面留门
    m.palisade(-9, 4, 9, 4)
    m.unblock_rect(0, 4, 1, 4)
    m.palisade(-9, 4, -9, 6)
    m.palisade(9, 4, 9, 6)
    # 流民窝棚
    m.house(-8, -2, "house102")
    m.house(3, -2, "house102")
    m.house(-7, 2, "house47")
    m.house(4, 2, "house47")
    # 营中空桶/火堆 & 树
    m.put(-2, -5, 47, 14, 5, 1, 1, block=True)
    for (tx, ty) in [(7, -6), (-9, -4), (8, 1)]:
        if (tx, ty) not in m.blocked:
            m.tree(tx, ty, variant=(tx + ty) % 2)
    for p in [(-1, -4), (-4, -4), (0, 5), (0, 6), (1, 6), (2, 5), (1, 3), (0, 3), (0, 2), (-1, 1), (-1, 0), (-1, -1),
              (-1, 0), (0, 7), (1, 7)]:
        m.unblock(*p)
    m.unblock_rect(-1, -3, 1, 3)
    # 夜色：整体压暗偏蓝（保持像素风可读性）
    r, g, b = m.img.split()
    r = r.point(lambda v: int(v * 0.72))
    g = g.point(lambda v: int(v * 0.78))
    b = b.point(lambda v: int(v * 0.95))
    m.img = Image.merge("RGB", (r, g, b))
    return m


def build_902() -> MapCanvas:
    m = MapCanvas(902, "巨鹿道坛", 18, 16)
    m.ring("bush", skip={(0, -7), (0, -8)})
    m.ground(-7, -7, 6, 6, "dirt")
    m.ground(-6, -6, 5, 4, "dirt2")
    # 土台（三层台阶石台）
    m.fill_rect(-3, 4, 2, 5, 102, 5, 13)
    m.block_rect(-3, 4, 2, 5)
    # 道坛香炉（原版石炉/井）
    m.put(-2, 5, 47, 14, 5, 1, 1, block=True)
    m.put(1, 5, 47, 14, 5, 1, 1, block=True)
    # 道舍与粮棚（西侧粮棚挪到北面，棚前留可踩的查看格 (-6,1)）
    m.house(3, 1, "house39")
    m.house(-8, 2, "house102")
    # 粮棚前堆两袋粮，作为可辨认的粮棚标记
    m.put(-7, 1, 47, 14, 5, 1, 1, block=True)
    # 符幡/树木
    for (tx, ty) in [(-7, 5), (-6, 4), (4, 5), (5, 4), (-7, -5), (5, -5), (6, 0)]:
        if (tx, ty) not in m.blocked:
            m.tree(tx, ty, variant=(tx + ty) % 2)
    # 关键格
    for p in [(0, 5), (0, 4), (0, 3), (0, 2), (0, 1), (0, 0), (0, -1), (0, -2), (0, -3), (0, -4), (0, -5), (0, -6),
              (0, -7), (0, -8), (2, 1), (2, 2), (-6, 2), (-6, 1), (-5, 1), (-8, 1)]:
        m.unblock(*p)
    m.unblock_rect(-2, -5, 2, 2)
    return m


def build_903() -> MapCanvas:
    m = MapCanvas(903, "洛阳北寺门", 20, 16)
    m.ring("tree102")
    # 城内砖石广场 + 草地
    m.ground(-8, -7, 8, 4, "road11")
    m.ground(-8, -7, 8, -7, "road11")
    # 北面城墙（y=5..7），中间留城门
    for y in (5, 6, 7):
        for x in range(-8, 9):
            if x in (-1, 0) and y in (5, 6):
                m.cell(x, y, 11, 14, 1, block=False)   # 门洞石板
            else:
                m.cell(x, y, 11, 5, 0, block=True)
    # 东侧宅院、西侧摊位
    m.house(4, -3, "house102")
    m.house(-8, -2, "house47")
    m.put(3, 0, 33, 4, 4, 2, 2, block=True)     # 摊位长案
    m.put(-5, 1, 33, 4, 4, 2, 2, block=True)
    # 广场点缀小树
    for (tx, ty) in [(-6, 3), (5, 3), (7, -6), (-7, -6), (6, -6)]:
        if (tx, ty) not in m.blocked:
            m.tree(tx, ty, variant=(tx + ty) % 2)
    # 关键格
    for p in [(2, -4), (-1, 4), (0, 4), (0, 3), (0, 2), (-4, -2), (-3, -2), (-5, -2), (3, -1), (-3, 2),
              (-1, 5), (0, 5), (-2, 5), (1, 5), (0, 6), (0, 7)]:
        m.unblock(*p)
    m.unblock_rect(-5, -6, 3, 4)
    return m


def build_wild_generic(level: int, name: str, variant: int) -> MapCanvas:
    """第二至第五章的野外官道：南北贯通，可触发野外遭遇战，造型按 variant 轮换。"""
    m = MapCanvas(level, name, 26, 16)
    m.ring("bush", skip={(7, 7), (8, 7)})
    m.ground(-12, -7, 11, 6, "dirt")
    path_sets = [
        [(-8, -8, -7, -3), (-8, -3, -2, -2), (-3, -2, -2, 2), (-3, 2, 3, 3),
         (2, -2, 3, 3), (2, -2, 8, -1), (7, -1, 8, 7)],
        [(-8, -8, -7, -4), (-8, -4, -3, -3), (-4, -3, -3, 2), (-4, 2, 4, 3),
         (3, -2, 4, 3), (3, -2, 8, -1), (7, -1, 8, 7)],
        [(-8, -8, -7, -5), (-8, -5, -1, -4), (0, -4, 1, 1), (0, 1, 3, 2),
         (2, 2, 3, -2), (2, -2, -3, -1), (-4, -1, -3, 2), (-4, 2, 7, 3), (6, 3, 7, 7)],
        [(-8, -8, -7, -6), (-8, -6, 7, -5), (6, -5, 7, -2), (6, -2, -2, -1),
         (-3, -1, -2, 2), (-3, 2, 2, 3), (1, 3, 2, 0), (1, 0, 8, 1), (7, 1, 8, 7)],
    ]
    path_rects = path_sets[variant % len(path_sets)]
    for rect in path_rects:
        m.ground(*rect, "dirt2")
    m.fill_rect(7, 7, 8, 7, 102, 20, 3)
    pond_pos = [(2, -7), (4, -7), None, (-8, 3)][variant % 4]
    pond_rect = None
    if pond_pos:
        m.put_raw(pond_pos[0], pond_pos[1], crop_tile(39, 4, 5, 5, 5), block=True)
        pond_rect = (pond_pos[0], pond_pos[1], pond_pos[0] + 4, pond_pos[1] + 4)

    def on_path(tx: int, ty: int) -> bool:
        if any(ra <= tx <= rc and rb <= ty <= rd for ra, rb, rc, rd in path_rects):
            return True
        if pond_rect and pond_rect[0] <= tx <= pond_rect[2] and pond_rect[1] <= ty <= pond_rect[3]:
            return True
        return False

    for ty in range(-6, 6):
        for tx in range(-11, 11):
            if on_path(tx, ty):
                continue
            h = (tx * 7 + ty * 11 + level * 3) % 17
            if h in (0, 1, 2):
                m.tree(tx, ty, variant=(tx + ty) % 2)
            elif h == 3:
                m.bush(tx, ty)
    for rect in path_rects:
        m.unblock_rect(*rect)
    m.unblock_rect(7, 7, 8, 7)
    return m


def build_approach_generic(level: int, name: str, variant: int) -> MapCanvas:
    """营外/城郊过渡场景：南接官道、北通营门或城关，路径一线贯通。"""
    m = MapCanvas(level, name, 26, 16)
    m.ring("bush", skip={(-8, -8), (-7, -8), (7, 7), (8, 7)})
    m.ground(-12, -7, 11, 6, "dirt")
    path_rects = [(-8, -8, -7, -2), (-8, -2, 8, -1), (7, -1, 8, 7)]
    for rect in path_rects:
        m.ground(*rect, "dirt2")
    m.fill_rect(-8, -8, -7, -8, 102, 20, 3)
    m.fill_rect(7, 7, 8, 7, 102, 20, 3)
    house_sets = [
        [(-11, 3, "house47"), (-5, 3, "house102"), (1, 3, "house39"), (2, -7, "house102")],
        [(-11, 3, "house39"), (-4, 3, "house47"), (2, 3, "house102"), (-5, -7, "house47")],
        [(-11, 3, "house102"), (-3, 3, "house39"), (2, 3, "house47"), (1, -7, "house39")],
    ]
    houses = house_sets[variant % len(house_sets)]
    for (hx, hy, kind) in houses:
        m.house(hx, hy, kind)

    def reserved(tx: int, ty: int) -> bool:
        if any(ra <= tx <= rc and rb <= ty <= rd for ra, rb, rc, rd in path_rects):
            return True
        for (hx, hy, _kind) in houses:
            if hx <= tx <= hx + 3 and hy <= ty <= hy + 1:
                return True
        return False

    for ty in range(-6, 6):
        for tx in range(-11, 11):
            if reserved(tx, ty):
                continue
            h = (tx * 5 + ty * 13 + level * 2) % 19
            if h in (0, 1):
                m.tree(tx, ty, variant=(tx + ty) % 2)
            elif h == 2:
                m.bush(tx, ty)
    for rect in path_rects:
        m.unblock_rect(*rect)
    m.unblock_rect(-8, -8, -7, -8)
    m.unblock_rect(7, 7, 8, 7)
    return m


def build_camp_generic(level: int, name: str) -> MapCanvas:
    """黄巾军营寨：与 913 黄巾前哨同规格，主帐在北面中央，南门进出。"""
    m = MapCanvas(level, name, 24, 20)
    skip = {(-9, -10), (-8, -10)}
    m.ring("bush", skip=skip)
    m.ground(-10, -8, 9, 7, "camp_dirt")
    m.ground(-9, -10, -8, -8, "camp_dirt")
    m.palisade(-11, -9, 10, -9)
    m.unblock_rect(-9, -9, -8, -9)
    m.palisade(-11, -9, -11, 8)
    m.palisade(10, -9, 10, 8)
    m.palisade(-11, 8, 10, 8)
    m.unblock_rect(-9, -10, -8, -10)
    m.put_raw(-2, 5, clean_tent_tile(11, 7, 4, 3), block=True)
    m.put_raw(-9, 2, clean_tent_tile(5, 5, 4, 3), block=True)
    m.put_raw(3, 1, clean_tent_tile(7, 11, 4, 3), block=True)
    m.put_raw(6, -4, clean_tent_tile(7, 16, 4, 3), block=True)
    m.put_raw(5, 4, crop_tile(*TILES["camp_supply"], 4, 2), block=True)
    for (tx, ty) in [(-12, 7), (11, 6), (-12, -3), (11, -6)]:
        if (m.x0 < tx < m.x1 and m.y0 < ty < m.y1) and (tx, ty) not in m.blocked:
            m.tree(tx, ty, variant=(tx + ty) % 2)
    for p in [(-8, -9), (-8, -8), (-6, -6), (-5, -6), (-4, -4), (-3, -4), (-2, -4),
              (2, 1), (1, 1), (0, 1), (0, 0), (0, -1), (0, -2),
              (-7, 1), (-6, 1), (-5, 1), (-5, 0), (-4, 1), (-4, 0),
              (0, 2), (0, 3), (0, 4), (-3, 3), (3, 0), (-5, 5), (2, 4),
              (-9, -10), (-8, -10)]:
        m.unblock(*p)
    return m


def build_tent_generic(level: int, name: str) -> MapCanvas:
    """帐内：与 914 同规格的军帐内饰，门口在南侧中央。"""
    m = MapCanvas(level, name, 15, 13)
    for iy in range(13):
        for ix in range(15):
            wx, wy = m.x0 + ix, m.y1 - iy
            if ix in (0, 1, 13, 14) or iy in (0, 1, 11, 12):
                tile = crop_tile(33, ix, iy)
                m.img.paste(tile, (ix * TILE, iy * TILE))
                if not (iy == 12 and ix in (6, 7, 8)):
                    m.block(wx, wy)
            elif ix in (2, 12) or iy in (2, 10):
                tile = crop_tile(*TILES["mat33"])
                m.img.paste(tile, (ix * TILE, iy * TILE))
                m.block(wx, wy)
            else:
                tile = crop_tile(*TILES["floor33"])
                m.img.paste(tile, (ix * TILE, iy * TILE))
    for (ix, iy) in [(6, 4), (7, 4), (6, 5), (7, 5)]:
        wx, wy = m.x0 + ix, m.y1 - iy
        m.block(wx, wy)
    for (ix, iy) in [(4, 3), (5, 3), (4, 4), (5, 4)]:
        wx, wy = m.x0 + ix, m.y1 - iy
        m.img.paste(crop_tile(33, 4, 4, 2, 2), (ix * TILE, iy * TILE))
        m.block(wx, wy)
    for (ix, iy) in [(9, 3), (10, 3), (9, 4), (10, 4)]:
        wx, wy = m.x0 + ix, m.y1 - iy
        m.img.paste(crop_tile(33, 4, 4, 2, 2), (ix * TILE, iy * TILE))
        m.block(wx, wy)
    m.unblock_rect(-1, -5, 1, -1)
    for p in [(0, -5), (0, -4), (0, -3), (0, -2), (0, -1)]:
        m.unblock(*p)
    return m


def build_altar_generic(level: int, name: str, north_tent: bool = False) -> MapCanvas:
    """阳城妖坛 / 广宗祭坛：南门入坛，中央石台为 Boss 战场；north_tent 时北侧通大贤良师帐。"""
    m = MapCanvas(level, name, 24, 20)
    m.ring("bush", skip={(-9, -10), (-8, -10)})
    m.ground(-10, -8, 9, 7, "dirt")
    m.ground(-9, -10, -8, -8, "camp_dirt")
    m.fill_rect(-7, -3, 7, 5, 11, 14, 3)
    path_rects = [(-9, -10, -8, -3), (-9, -4, 1, -3), (0, -4, 1, 4)]
    for rect in path_rects:
        m.ground(*rect, "dirt2")
    # 祭坛火盆
    for (px, py) in [(-4, 2), (4, 2)]:
        m.put(px, py, 47, 14, 5, 1, 1, block=True)

    def on_path(tx: int, ty: int) -> bool:
        if any(ra <= tx <= rc and rb <= ty <= rd for ra, rb, rc, rd in path_rects):
            return True
        return -7 <= tx <= 7 and -3 <= ty <= 5

    for ty in range(-7, 7):
        for tx in range(-10, 10):
            if on_path(tx, ty):
                continue
            h = (tx * 7 + ty * 9 + level) % 15
            if h in (0, 1, 2):
                m.tree(tx, ty, variant=(tx + ty) % 2)
            elif h == 3:
                m.bush(tx, ty)
    for rect in path_rects:
        m.unblock_rect(*rect)
    m.unblock_rect(-9, -10, -8, -10)
    m.unblock(-8, -9)
    m.unblock(-9, -9)
    if north_tent:
        m.unblock_rect(0, 3, 1, 4)
    return m


def build_921() -> MapCanvas:
    m = build_wild_generic(921, "颍川官道", 0)
    # 西侧岔道 → 934 颍川密林
    m.ground(-12, -5, -9, -5, "dirt2")
    m.unblock_rect(-12, -5, -9, -5)
    return m


def build_922() -> MapCanvas:
    return build_approach_generic(922, "长社营外", 0)


def build_923() -> MapCanvas:
    return build_camp_generic(923, "波才大营")


def build_924() -> MapCanvas:
    return build_tent_generic(924, "波才中军帐")


def build_925() -> MapCanvas:
    m = build_wild_generic(925, "阳城古道", 1)
    # 西侧岔道 → 935 阳城荒村
    m.ground(-12, -3, -9, -3, "dirt2")
    m.unblock_rect(-12, -3, -9, -3)
    return m


def build_926() -> MapCanvas:
    return build_approach_generic(926, "阳城城下", 1)


def build_927() -> MapCanvas:
    return build_altar_generic(927, "阳城妖坛", False)


def build_928() -> MapCanvas:
    m = build_wild_generic(928, "广宗官道", 2)
    # 西侧岔道 → 936 广宗枯河
    m.ground(-12, 2, -5, 2, "dirt2")
    m.unblock_rect(-12, 2, -5, 2)
    return m


def build_929() -> MapCanvas:
    return build_altar_generic(929, "广宗祭坛", True)


def build_930() -> MapCanvas:
    return build_tent_generic(930, "大贤良师帐")


def build_931() -> MapCanvas:
    m = build_wild_generic(931, "宛城官道", 3)
    # 西侧岔道 → 937 宛城古战场
    m.ground(-12, -4, -6, -4, "dirt2")
    m.unblock_rect(-12, -4, -6, -4)
    return m


def build_932() -> MapCanvas:
    return build_approach_generic(932, "宛城外城", 2)


def build_933() -> MapCanvas:
    return build_house_interior(933, "宛城府衙", 2)


def _fill_wild_trees(m: MapCanvas, paths: list[tuple[int, int, int, int]], *, dense: int, bushes: int) -> None:
    """在非道路格按确定性哈希种树 / 灌木；已摆放的房屋、水池、营帐保持阻挡。"""
    def on_path(tx: int, ty: int) -> bool:
        return any(ra <= tx <= rc and rb <= ty <= rd for ra, rb, rc, rd in paths)

    for ty in range(-6, 6):
        for tx in range(-11, 11):
            if on_path(tx, ty) or (tx, ty) in m.blocked:
                continue
            h = (tx * 7 + ty * 11 + m.level * 3) % 17
            if h < dense:
                m.tree(tx, ty, variant=(tx + ty) % 2)
            elif h < dense + bushes:
                m.bush(tx, ty)
    for rect in paths:
        m.unblock_rect(*rect)


def build_934() -> MapCanvas:
    """颍川密林：官道西侧支线野外，密林、炭窑与林中水塘。"""
    m = MapCanvas(934, "颍川密林", 26, 16)
    m.ring("bush")
    paths = [
        (7, -6, 10, -4), (0, -6, 7, -4), (0, -6, 0, -1),
        (-6, -2, 0, -1), (-6, -2, -6, 4), (-9, 4, -3, 5),
    ]
    for rect in paths:
        m.ground(*rect, "dirt2")
    # 林中水塘与废弃炭窑，给密林一个可辨认的深处地标
    m.put_raw(3, 0, crop_tile(39, 4, 5, 5, 5), block=True)
    m.put_raw(-10, -2, clean_tent_tile(7, 16, 4, 3), block=True)
    m.house(-2, 5, "house47")
    m.put_raw(-10, 2, crop_tile(*TILES["camp_supply"], 1, 1), block=True)
    _fill_wild_trees(m, paths, dense=4, bushes=2)
    return m


def build_935() -> MapCanvas:
    """阳城荒村：被符教祸害的荒村，断门、枯井、荒田与村中水塘。"""
    m = MapCanvas(935, "阳城荒村", 26, 16)
    m.ring("bush")
    m.ground(-11, -7, 10, 6, "dirt")
    paths = [
        (7, -6, 10, -4), (1, -6, 7, -4), (1, -6, 1, 3),
        (-7, -2, 3, -1), (-7, -2, -7, 4), (-7, 4, -1, 5),
        (1, 2, 6, 3),
    ]
    for rect in paths:
        m.ground(*rect, "dirt2")
    m.house(-11, 2, "house47")
    m.house(-3, -7, "house102")
    m.house(4, 0, "house39")
    m.put(-4, -3, 47, 14, 5, 1, 1, block=True)
    m.put_raw(-12, -8, crop_tile(39, 4, 5, 5, 5), block=True)
    lv, i, j = TILES["field"]
    m.fill_rect(-6, -6, -4, -5, lv, i, j)
    _fill_wild_trees(m, paths, dense=2, bushes=2)
    return m


def build_936() -> MapCanvas:
    """广宗枯河：干涸河床、断木栅与黄巾援军残营。"""
    m = MapCanvas(936, "广宗枯河", 26, 16)
    m.ring("bush")
    m.ground(-12, -7, 11, 6, "dirt")
    m.ground(-12, -1, 11, 1, "sand")
    paths = [
        (7, -6, 10, -4), (4, -6, 7, -4), (4, -6, 4, 4),
        (-7, 3, 4, 4), (-7, 2, -6, 4), (4, 0, 9, 1),
    ]
    for rect in paths:
        m.ground(*rect, "dirt2")
    m.palisade(-11, -5, -8, -5)
    m.put_raw(-11, 3, clean_tent_tile(7, 11, 4, 3), block=True)
    m.put_raw(0, -5, crop_tile(*TILES["camp_supply"], 2, 2), block=True)
    m.put_raw(-12, -3, crop_tile(39, 4, 5, 5, 5), block=True)
    _fill_wild_trees(m, paths, dense=2, bushes=2)
    return m


def build_937() -> MapCanvas:
    """宛城古战场：旧营残帐、断栅、沙土战场与荒草。"""
    m = MapCanvas(937, "宛城古战场", 26, 16)
    m.ring("bush")
    m.ground(-12, -7, 11, 6, "dirt")
    m.ground(-9, -1, 9, 2, "sand")
    paths = [
        (7, -6, 10, -4), (-4, -6, 7, -4), (-4, -6, -4, 2),
        (-9, -1, 3, 2), (3, -1, 9, 1), (6, -1, 7, 4),
    ]
    for rect in paths:
        m.ground(*rect, "dirt2")
    m.put_raw(-11, 3, clean_tent_tile(7, 11, 4, 3), block=True)
    m.put_raw(0, 4, clean_tent_tile(7, 16, 4, 3), block=True)
    m.put_raw(-2, 3, crop_tile(*TILES["camp_supply"], 1, 1), block=True)
    m.palisade(-12, -3, -10, -3)
    m.palisade(8, -3, 10, -3)
    m.put_raw(-12, -8, crop_tile(39, 4, 5, 5, 5), block=True)
    _fill_wild_trees(m, paths, dense=1, bushes=3)
    return m


def build_all_maps():
    builders = [build_901, build_902, build_903, build_910, build_911, build_912, build_915, build_916, build_913, build_914,
                build_917, build_918, build_919, build_920,
                build_921, build_922, build_923, build_924, build_925, build_926, build_927,
                build_928, build_929, build_930, build_931, build_932, build_933,
                build_934, build_935, build_936, build_937]
    metas = []
    for fn in builders:
        m = fn()
        m.save()
        metas.append(m.meta())
    return metas


# ---------------------------------------------------------------------------
# 场景 / 事件 / 出口
# ---------------------------------------------------------------------------

def ev(id_, when, pos, *, names=None, battles=None, hide="", show="", startHide=False, hideAfter=None, model=None):
    if hideAfter is None:
        hideAfter = when != 2
    d = {
        "id": str(id_),
        "when": when,
        "pos": list(pos),
        "go": 0,
        "params": [],
        "names": names or [],
        "show": show,
        "hide": hide,
        "chapter": None,
        "battles": battles or [],
        "startHide": startHide,
        "hideAfter": hideAfter,
    }
    if model:
        d["model"] = model
    return d


def nm(name, profile=None):
    return {"name": name, "profile": profile}


def npc(id_, pos, name, profile=None, model=None):
    return ev(id_, 2, pos, names=[nm(name, profile)], model=model)


def trans(pos, scene, tag, when=1, type_=0, destTag=0):
    return {"pos": list(pos), "type": type_, "scene": scene, "tag": tag, "destTag": destTag, "when": when}


def dest(pos, tag, dir_, perm=False):
    return {"pos": list(pos), "tag": tag, "destTag": 0, "dir": list(dir_), "perm": perm}


def make_scene(meta, *, start, previous="", transitions=None, destinations=None, events=None, terrain=256, bgm="Village", wild=False):
    level = meta["level"]
    return {
        "level": level,
        "id": f"level{level}",
        "name": meta["name"],
        "map": {
            "src": f"/game-assets/kongming/yt/maps/level{level}.png",
            "x": meta["x"], "y": meta["y"], "w": meta["w"], "h": meta["h"], "scale": 32,
        },
        "blockedMask": meta["blockedMask"],
        "boxes": [],
        "events": events or [],
        "npcs": [],
        "transitions": transitions or [],
        "destinations": destinations or [],
        "chests": [],
        "start": list(start),
        "previous": previous,
        "isWorld": False,
        "isCave": False,
        "terrain": terrain,
        "wild": wild,
        "hasBoat": False,
        "bgm": bgm,
    }


def build_events_and_scenes(metas: dict[int, dict]) -> list[dict]:
    scenes: list[dict] = []

    # ---- 901 长社流民营（颍川流民序幕） ----
    scenes.append(make_scene(
        metas[901], start=(-1, -4), previous="", bgm="Cave1",
        destinations=[dest((-1, -4), "start", (0, 1))],
        events=[
            ev(93051, 0, (-1, -4)),
            npc(93053, (-4, -4), "老流民", None, "npc-老人"),
            ev(93052, 1, (0, 4), names=[nm("黄巾督队")], battles=["黄巾序-流民逃营"], hideAfter=True),
        ],
    ))

    # ---- 902 巨鹿道坛（巨鹿道童序幕） ----
    scenes.append(make_scene(
        metas[902], start=(0, -4), previous="", bgm="Temple",
        destinations=[dest((0, -4), "start", (0, 1))],
        events=[
            ev(93061, 0, (0, -4)),
            npc(93064, (0, 4), "张角", "张角"),  # 站在道坛前排，避免位于镜头顶缘时精灵被裁掉上半身
            npc(93065, (2, 1), "李符", None, "npc-青年"),
            ev(93063, 3, (-6, 1), hideAfter=True),
            ev(93062, 1, (0, -6), names=[nm("狂热道众")], battles=["黄巾序-道童辞坛"], hideAfter=True),
        ],
    ))

    # ---- 903 洛阳北寺门（洛阳游侠序幕） ----
    scenes.append(make_scene(
        metas[903], start=(2, -4), previous="", bgm="City",
        destinations=[dest((2, -4), "start", (0, 1))],
        events=[
            ev(93071, 0, (2, -4)),
            npc(93073, (3, -1), "小贩", None, "npc-中年"),
            ev(93072, 1, (-4, -2), names=[nm("巡捕兵士")], battles=["黄巾序-游侠脱身"], hideAfter=True),
        ],
    ))

    # ---- 910 楼桑村 ----
    scenes.append(make_scene(
        metas[910], start=(-2, -1), previous="",
        transitions=[
            trans((10, -6), "涿郡官道", "south"),
            trans((5, 2), "刘家草庐", "door"),
            trans((-7, 2), "刘老伯家", "door"),
            trans((-8, -2), "张婶家", "door"),
            trans((6, -2), "猎户家", "door"),
            trans((-3, -4), "村南空屋", "door"),
        ],
        destinations=[
            dest((-2, -1), "start", (0, 1)),
            dest((-9, -6), "west", (1, 0)),
            dest((8, -6), "east", (-1, 0)),
            dest((5, 1), "caolu", (0, -1)),
            dest((-7, 1), "laobo", (0, -1)),
            dest((-8, -3), "zhangshen", (0, -1)),
            dest((6, -3), "liehu", (0, -1)),
            dest((-3, -5), "empty", (0, -1)),
        ],
        events=[
            ev(93001, 0, (-2, -1), names=[nm("刘老伯")], model="npc-老人", hideAfter=True),
            ev(93002, 1, (7, -6), names=[nm("黄巾游骑")], battles=["黄巾序-村口游骑"], hideAfter=True),
            ev(93003, 2, (-2, 1), names=[nm("刘备", "刘备")], show="YT_P0_FIGHT", hide="YT_P0_MEET"),
            ev(93004, 2, (-1, 1), names=[nm("关羽", "关羽")], show="YT_P0_FIGHT", hide="YT_P0_MEET"),
            ev(93005, 2, (0, 1), names=[nm("张飞", "张飞")], show="YT_P0_FIGHT", hide="YT_P0_MEET"),
            npc(93010, (-5, 1), "刘老伯", None, "npc-老人"),
            npc(93011, (-5, -2), "张婶", None, "npc-女子"),
            npc(93012, (-4, 1), "赵伯", None, "npc-中年"),
            ev(93013, 3, (-9, 2), hideAfter=True),
            ev(93007, 3, (9, -6), hide="YT_P0_MEET", hideAfter=True),
        ],
    ))

    # ---- 917 刘老伯家 ----
    scenes.append(make_scene(
        metas[917], start=(-3, -4), previous="楼桑村", bgm="Village",
        transitions=[trans((-3, -5), "楼桑村", "laobo")],
        destinations=[dest((-3, -4), "door", (0, 1))],
    ))

    # ---- 918 张婶家 ----
    scenes.append(make_scene(
        metas[918], start=(-3, -4), previous="楼桑村", bgm="Village",
        transitions=[trans((-3, -5), "楼桑村", "zhangshen")],
        destinations=[dest((-3, -4), "door", (0, 1))],
    ))

    # ---- 919 猎户家 ----
    scenes.append(make_scene(
        metas[919], start=(-3, -4), previous="楼桑村", bgm="Village",
        transitions=[trans((-3, -5), "楼桑村", "liehu")],
        destinations=[dest((-3, -4), "door", (0, 1))],
    ))

    # ---- 920 村南空屋 ----
    scenes.append(make_scene(
        metas[920], start=(-3, -4), previous="楼桑村", bgm="Village",
        transitions=[trans((-3, -5), "楼桑村", "empty")],
        destinations=[dest((-3, -4), "door", (0, 1))],
    ))

    # ---- 911 刘家草庐 ----
    scenes.append(make_scene(
        metas[911], start=(-3, -4), previous="楼桑村", bgm="Village",
        transitions=[trans((-3, -5), "楼桑村", "caolu")],
        destinations=[dest((-3, -4), "door", (0, 1))],
        events=[ev(93006, 3, (2, 1), hideAfter=True)],
    ))

    # ---- 912 涿郡官道 ----
    scenes.append(make_scene(
        metas[912], start=(-8, -7), previous="楼桑村", bgm="Forest", wild=True,
        transitions=[
            trans((-8, -8), "楼桑村", "east"),
            trans((6, 7), "涿郡北道", "south"),
        ],
        destinations=[
            dest((-8, -7), "south", (0, 1)),
            dest((6, 5), "north", (0, -1)),
        ],
        events=[
            ev(93101, 0, (-8, -6), names=[nm("刘备", "刘备")], hideAfter=True),
            npc(93102, (-5, -3), "刘备", "刘备"),
            npc(93103, (2, -3), "货郎", None, "npc-男子"),
            npc(93104, (0, -4), "老周", None, "npc-老人"),
            ev(93105, 1, (9, -4), names=[nm("黄巾斥候"), nm("赵大牛")], battles=["黄巾1-官道斥候"], hideAfter=True),
            ev(93110, 3, (6, 6), hide="YT_C1_SCOUT", hideAfter=True),
        ],
    ))

    # ---- 915 涿郡北道（官道→幽州古道的野外过渡） ----
    scenes.append(make_scene(
        metas[915], start=(-8, -7), previous="涿郡官道", bgm="Forest", wild=True,
        transitions=[
            trans((-8, -8), "涿郡官道", "north"),
            trans((8, 7), "幽州古道", "south"),
        ],
        destinations=[
            dest((-8, -7), "south", (0, 1)),
            dest((8, 6), "north", (0, -1)),
        ],
    ))

    # ---- 916 幽州古道（北道→黄巾前哨的密林山道） ----
    scenes.append(make_scene(
        metas[916], start=(-8, -7), previous="涿郡北道", bgm="Forest", wild=True,
        transitions=[
            trans((-8, -8), "涿郡北道", "north"),
            trans((2, 7), "黄巾前哨", "south"),
        ],
        destinations=[
            dest((-8, -7), "south", (0, 1)),
            dest((2, 6), "north", (0, -1)),
        ],
    ))

    # ---- 913 黄巾前哨 ----
    scenes.append(make_scene(
        metas[913], start=(-8, -9), previous="幽州古道", bgm="Mount",
        transitions=[
            trans((-8, -10), "幽州古道", "north"),
            trans((0, 4), "前哨帐内", "tent"),
        ],
        destinations=[
            dest((-8, -9), "south", (0, 1)),
            dest((0, 3), "tent", (0, -1)),
        ],
        events=[
            ev(93120, 0, (-8, -8), hideAfter=True),
            ev(93121, 2, (-6, -6), names=[nm("张飞", "张飞")], hide="YT_C1_ZF"),
            ev(93125, 3, (-4, -4), hide="YT_C1_ZF", hideAfter=True),
            ev(93123, 2, (-7, 1), names=[nm("李婶")], model="npc-女子", hide="YT_C1_LADY"),
            ev(93122, 1, (2, 1), names=[nm("黄巾哨长")], battles=["黄巾1-前哨哨战"], hideAfter=True),
            ev(93124, 3, (0, 4), hide="YT_C1_CAMP", hideAfter=True),
        ],
    ))

    # ---- 914 前哨帐内 ----
    scenes.append(make_scene(
        metas[914], start=(0, -5), previous="黄巾前哨", bgm="Temple",
        transitions=[trans((0, -6), "黄巾前哨", "tent")],
        destinations=[dest((0, -5), "tent", (0, 1))],
        events=[
            ev(93130, 0, (0, -4), names=[nm("程远志", "程远志"), nm("邓茂", "邓茂")],
               battles=["黄巾1-程远志邓茂"], hideAfter=True),
        ],
    ))

    # ---- 第二回 · 颍川狼烟（921 颍川官道 → 922 长社营外 → 923 波才大营 → 924 波才中军帐） ----
    scenes.append(make_scene(
        metas[921], start=(-8, -7), previous="前哨帐内", bgm="Forest", wild=True,
        transitions=[
            trans((7, 7), "长社营外", "south"),
            trans((-12, -5), "颍川密林", "east"),
        ],
        destinations=[
            dest((-8, -7), "start", (0, 1)),
            dest((-8, -7), "south", (0, 1)),
            dest((7, 6), "north", (0, -1)),
            dest((-11, -5), "west", (-1, 0)),
        ],
        events=[
            ev(93201, 0, (-8, -7)),
            npc(93202, (-5, -2), "何仪", "何仪", "63"),
        ],
    ))
    scenes.append(make_scene(
        metas[922], start=(-8, -7), previous="颍川官道", bgm="Forest",
        transitions=[
            trans((-8, -8), "颍川官道", "north"),
            trans((7, 7), "波才大营", "south"),
        ],
        destinations=[
            dest((-8, -7), "start", (0, 1)),
            dest((-8, -7), "south", (0, 1)),
            dest((7, 6), "north", (0, -1)),
        ],
        events=[
            ev(93210, 0, (-8, -7)),
            npc(93211, (-4, -2), "乡民", None, "npc-老人"),
        ],
    ))
    scenes.append(make_scene(
        metas[923], start=(-8, -9), previous="长社营外", bgm="Mount",
        transitions=[
            trans((-8, -10), "长社营外", "north"),
            trans((0, 4), "波才中军帐", "tent"),
        ],
        destinations=[
            dest((-8, -9), "start", (0, 1)),
            dest((-8, -9), "south", (0, 1)),
            dest((0, 3), "tent", (0, -1)),
        ],
        events=[
            ev(93220, 0, (-8, -8)),
            npc(93224, (-5, -6), "黄巾老兵", None, "npc-老人"),
            ev(93221, 1, (2, 1), names=[nm("黄巾督军"), nm("黄巾哨长"), nm("黄巾力士")],
               battles=["黄巾2-营门守将"], hideAfter=True),
            ev(93222, 3, (0, 4), hide="YT_C2_GUARD", hideAfter=True),
        ],
    ))
    scenes.append(make_scene(
        metas[924], start=(0, -5), previous="波才大营", bgm="Temple",
        transitions=[trans((0, -6), "波才大营", "tent")],
        destinations=[
            dest((0, -5), "start", (0, 1)),
            dest((0, -5), "tent", (0, 1)),
        ],
        events=[
            ev(93230, 0, (0, -4), names=[nm("波才", "波才"), nm("彭脱", "彭脱")],
               battles=["黄巾2-波才彭脱"], hideAfter=True),
        ],
    ))

    # ---- 第三回 · 阳城妖术（925 阳城古道 → 926 阳城城下 → 927 阳城妖坛） ----
    scenes.append(make_scene(
        metas[925], start=(-8, -7), previous="波才中军帐", bgm="Forest", wild=True,
        transitions=[
            trans((7, 7), "阳城城下", "south"),
            trans((-12, -3), "阳城荒村", "east"),
        ],
        destinations=[
            dest((-8, -7), "start", (0, 1)),
            dest((-8, -7), "south", (0, 1)),
            dest((7, 6), "north", (0, -1)),
            dest((-11, -3), "west", (-1, 0)),
        ],
        events=[
            ev(93301, 0, (-8, -7)),
            npc(93302, (4, -2), "刘辟", "刘辟", "70"),
        ],
    ))
    scenes.append(make_scene(
        metas[926], start=(-8, -7), previous="阳城古道", bgm="Forest",
        transitions=[
            trans((-8, -8), "阳城古道", "north"),
            trans((7, 7), "阳城妖坛", "south"),
        ],
        destinations=[
            dest((-8, -7), "start", (0, 1)),
            dest((-8, -7), "south", (0, 1)),
            dest((7, 6), "north", (0, -1)),
        ],
        events=[
            ev(93310, 0, (-8, -7)),
            npc(93311, (-4, -2), "村妇", None, "npc-女子"),
            ev(93312, 1, (2, -1), names=[nm("黄巾符兵"), nm("黄巾术士"), nm("黄巾祭兵")],
               battles=["黄巾3-阳城守卒"], hideAfter=True),
            ev(93313, 3, (7, 7), hide="YT_C3_GUARD", hideAfter=True),
        ],
    ))
    scenes.append(make_scene(
        metas[927], start=(-8, -9), previous="阳城城下", bgm="Temple",
        transitions=[trans((-8, -10), "阳城城下", "north")],
        destinations=[
            dest((-8, -9), "start", (0, 1)),
            dest((-8, -9), "south", (0, 1)),
        ],
        events=[
            ev(93320, 0, (-8, -9)),
            ev(93321, 1, (0, 1), names=[nm("张宝", "张宝"), nm("黄巾术士"), nm("黄巾符兵")],
               battles=["黄巾3-张宝妖阵"], hideAfter=True),
        ],
    ))

    # ---- 第四回 · 广宗落日（928 广宗官道 → 929 广宗祭坛 → 930 大贤良师帐） ----
    scenes.append(make_scene(
        metas[928], start=(-8, -7), previous="阳城妖坛", bgm="Forest", wild=True,
        transitions=[
            trans((7, 7), "广宗祭坛", "south"),
            trans((-12, 2), "广宗枯河", "east"),
        ],
        destinations=[
            dest((-8, -7), "start", (0, 1)),
            dest((-8, -7), "south", (0, 1)),
            dest((7, 6), "north", (0, -1)),
            dest((-11, 2), "west", (-1, 0)),
        ],
        events=[ev(93401, 0, (-8, -7))],
    ))
    scenes.append(make_scene(
        metas[929], start=(-8, -9), previous="广宗官道", bgm="Temple",
        transitions=[
            trans((-8, -10), "广宗官道", "north"),
            trans((0, 4), "大贤良师帐", "tent"),
        ],
        destinations=[
            dest((-8, -9), "start", (0, 1)),
            dest((-8, -9), "south", (0, 1)),
            dest((0, 3), "tent", (0, -1)),
        ],
        events=[
            ev(93410, 0, (-8, -9)),
            ev(93411, 1, (0, 1), names=[nm("张梁", "张梁"), nm("黄巾力士"), nm("黄巾祭兵")],
               battles=["黄巾4-祭坛张梁"], hideAfter=True),
            ev(93424, 3, (0, 4), hide="YT_C4_ZHANGLIANG", hideAfter=True),
        ],
    ))
    scenes.append(make_scene(
        metas[930], start=(0, -5), previous="广宗祭坛", bgm="Temple",
        transitions=[trans((0, -6), "广宗祭坛", "tent")],
        destinations=[
            dest((0, -5), "start", (0, 1)),
            dest((0, -5), "tent", (0, 1)),
        ],
        events=[
            ev(93430, 0, (0, -4), names=[nm("张角", "张角"), nm("黄巾术士"), nm("黄巾亲卫")],
               battles=["黄巾4-大贤良师张角"], hideAfter=True),
        ],
    ))

    # ---- 第五回 · 余烬与新月（931 宛城官道 → 932 宛城外城 → 933 宛城府衙） ----
    scenes.append(make_scene(
        metas[931], start=(-8, -7), previous="大贤良师帐", bgm="Forest", wild=True,
        transitions=[
            trans((7, 7), "宛城外城", "south"),
            trans((-12, -4), "宛城古战场", "east"),
        ],
        destinations=[
            dest((-8, -7), "start", (0, 1)),
            dest((-8, -7), "south", (0, 1)),
            dest((7, 6), "north", (0, -1)),
            dest((-11, -4), "west", (-1, 0)),
        ],
        events=[ev(93501, 0, (-8, -7))],
    ))
    scenes.append(make_scene(
        metas[932], start=(-8, -7), previous="宛城官道", bgm="City",
        transitions=[
            trans((-8, -8), "宛城官道", "north"),
            trans((7, 7), "宛城府衙", "south"),
        ],
        destinations=[
            dest((-8, -7), "start", (0, 1)),
            dest((-8, -7), "south", (0, 1)),
            dest((7, 6), "north", (0, -1)),
        ],
        events=[
            ev(93510, 0, (-8, -7)),
            npc(93511, (-4, -2), "老卒", None, "npc-老人"),
            ev(93512, 1, (2, -1), names=[nm("黄巾悍将"), nm("黄巾亲卫"), nm("黄巾术士")],
               battles=["黄巾5-宛城外城"], hideAfter=True),
            ev(93513, 3, (7, 7), hide="YT_C5_GUARD", hideAfter=True),
        ],
    ))
    scenes.append(make_scene(
        metas[933], start=(-3, -4), previous="宛城外城", bgm="City",
        transitions=[trans((-3, -5), "宛城外城", "north")],
        destinations=[
            dest((-3, -4), "start", (0, 1)),
            dest((-3, -4), "south", (0, 1)),
        ],
        events=[
            ev(93520, 0, (-3, -4), names=[nm("龚都", "龚都"), nm("黄巾悍将"), nm("黄巾亲卫")],
               battles=["黄巾5-宛城余烬"], hideAfter=True),
        ],
    ))

    # ---- 野外支线（934 颍川密林 / 935 阳城荒村 / 936 广宗枯河 / 937 宛城古战场） ----
    # 每条官道向西多一条岔道，进入独立野外场景；可探索、可打支线敌将、可触发野外遭遇。
    scenes.append(make_scene(
        metas[934], start=(8, -5), previous="颍川官道", bgm="Forest", wild=True,
        transitions=[trans((9, -5), "颍川官道", "west")],
        destinations=[
            dest((8, -5), "start", (-1, 0)),
            dest((8, -5), "east", (-1, 0)),
        ],
        events=[
            ev(93601, 0, (8, -5)),
            npc(93602, (-2, -1), "老樵夫", "大众脸", "npc-老人"),
            ev(93603, 1, (-6, 2), names=[nm("唐周"), nm("黄巾符兵"), nm("黄巾术士")],
               battles=["黄巾2-唐周叛众"], hideAfter=True),
            npc(93604, (-7, 5), "马元义旧部", "马元义", "npc-老人"),
        ],
    ))
    scenes.append(make_scene(
        metas[935], start=(8, -5), previous="阳城古道", bgm="Village", wild=True,
        transitions=[trans((9, -5), "阳城古道", "west")],
        destinations=[
            dest((8, -5), "start", (-1, 0)),
            dest((8, -5), "east", (-1, 0)),
        ],
        events=[
            ev(93611, 0, (8, -5)),
            npc(93612, (-3, -1), "疯癫老道", "大众脸", "npc-青年"),
            ev(93613, 1, (1, 1), names=[nm("卜己"), nm("黄巾神符使"), nm("黄巾术士")],
               battles=["黄巾3-卜己符阵"], hideAfter=True),
            ev(93615, 1, (2, 3), names=[nm("黄巾大祭酒"), nm("黄巾符兵"), nm("黄巾祭兵")],
               battles=["黄巾3-大祭酒伏兵"], show="YT_C3_BUJI", hideAfter=True),
            npc(93614, (5, 3), "躲藏村民", "蔡薰", "npc-女子"),
        ],
    ))
    scenes.append(make_scene(
        metas[936], start=(8, -5), previous="广宗官道", bgm="Forest", wild=True,
        transitions=[trans((9, -5), "广宗官道", "west")],
        destinations=[
            dest((8, -5), "start", (-1, 0)),
            dest((8, -5), "east", (-1, 0)),
        ],
        events=[
            ev(93621, 0, (8, -5)),
            npc(93622, (4, 2), "老船夫", "大众脸", "npc-中年"),
            ev(93623, 1, (-6, 2), names=[nm("梁仲宁"), nm("黄巾大祭酒"), nm("黄巾盾卫")],
               battles=["黄巾4-梁仲宁祭卫"], hideAfter=True),
            ev(93624, 1, (7, 0), names=[nm("黄邵"), nm("黄巾飞骑"), nm("黄巾亲卫")],
               battles=["黄巾4-黄邵援军"], show="YT_C4_LIANG", hideAfter=True),
            ev(93625, 1, (-2, 4), names=[nm("张牛角"), nm("黄巾盾卫"), nm("黄巾大祭酒"), nm("黄巾飞骑")],
               battles=["黄巾4-张牛角黑山"], show="YT_C4_HUANGSHAO", hideAfter=True),
        ],
    ))
    scenes.append(make_scene(
        metas[937], start=(8, -5), previous="宛城官道", bgm="Mount", wild=True,
        transitions=[trans((9, -5), "宛城官道", "west")],
        destinations=[
            dest((8, -5), "start", (-1, 0)),
            dest((8, -5), "east", (-1, 0)),
        ],
        events=[
            ev(93631, 0, (8, -5)),
            npc(93632, (-1, -5), "老卒", "兵士", "npc-老人"),
            ev(93633, 1, (-5, 1), names=[nm("张曼成"), nm("赵弘"), nm("韩忠")],
               battles=["黄巾5-张曼成残部"], hideAfter=True),
            ev(93634, 1, (7, 3), names=[nm("管亥"), nm("孙夏"), nm("黄巾盾卫"), nm("黄巾飞骑")],
               battles=["黄巾5-管亥死士"], show="YT_C5_ZHANG", hideAfter=True),
            npc(93635, (8, 0), "流民", "大众脸", "npc-老人"),
        ],
    ))

    return scenes


# ---------------------------------------------------------------------------
# 剧情脚本（Lua）
# ---------------------------------------------------------------------------

LUA: dict[str, str] = {}

LUA["93051"] = r'''-- 901 长社流民营 开场
Fade(true, 0);
Fade(false, 0);
YtBanner("序幕 · 颍川流民");
Talk(-100, "中平元年，颍川。你被裹进波才的流民营整整三个月——替黄巾背粮、修栅、挨鞭子。");
Talk(0, "后生，别往辕门那边看。今晚换岗的督队喝多了，可刀还别在腰上。");
Talk(-1, "老丈，我今晚必须走。听说官军就要来了，这营里迟早是个死。");
Talk(0, "……要走就趁现在。出了辕门就往北，别回头。");
SetEvent("YT_P0_INTRO", 1);
FinishCurrentEvent();
'''

LUA["93053"] = r'''-- 901 老流民
if HasEvent("YT_P0_INTRO") == 0 then
  Talk(0, "这营里哪有什么太平日子，能多活一天是一天吧。");
else
  Talk(0, "辕门就在北边，顺着中间那条道走。那督队是个杀人不眨眼的，你多留神。");
end;
'''

LUA["93052"] = r'''-- 901 流民逃营
Talk(0, "站住！深更半夜，谁让你靠近辕门的？");
Talk(-1, "……我睡不着，出来透口气。");
Talk(0, "放屁！你怀里揣的是什么？想跑？老子先砍了你立威！");
if Battle() == 1 then
  Talk(-100, "你打翻督队，翻身越过营栅。身后的叫骂声越来越远。");
  Fade(true, 0.6);
  Talk(-100, "月余后。你一路向北逃荒，终于流落到涿郡楼桑村外……");
  ChangeScene(0, "楼桑村", "west");
  Fade(false, 0.6);
  FinishCurrentEvent();
end;
'''

LUA["93061"] = r'''-- 902 巨鹿道坛 开场
Fade(true, 0);
Fade(false, 0);
YtBanner("序幕 · 巨鹿道童");
Talk(-100, "巨鹿郡，广宗道坛。符幡猎猎，香火昼夜不熄。");
Talk(0, "道童，把你手里的符水捧稳了。这瓶要送去涿郡前哨，交到程远志将军手里。");
Talk(-1, "大贤良师……弟子听说，前哨那边在抓丁抢粮，可有此事？");
Talk(0, "成大事者不拘小节。苍天已死，黄天当立——待天下太平，百姓自然有饭吃。");
Talk(0, "去吧。路上莫要回头。");
SetEvent("YT_P0_INTRO", 1);
Talk(-100, "（先在道坛里四处看看。道舍西侧的粮棚似乎有些古怪；南面是出口。）");
FinishCurrentEvent();
'''

LUA["93064"] = r'''-- 902 张角
if HasEvent("YT_C0_GRAIN") == 1 then
  Talk(0, "你看到了？……百姓愚昧，不借神道之名，如何聚得起这许多人。");
  Talk(-1, "弟子……弟子只是有些怕。");
  Talk(0, "怕就对了。捧着符水，一直往北走，别回头。");
else
  Talk(0, "符水要心诚才灵。去涿郡吧，那里有人在等你。");
end;
'''

LUA["93065"] = r'''-- 902 师兄李符
Talk(0, "师弟，你也要去涿郡前哨？听说那边军纪乱得很……算了，说了你也不信。");
Talk(0, "西边粮棚别去看。看了，心里就乱了。");
'''

LUA["93063"] = r'''-- 902 粮棚
Talk(-100, "粮棚的油布下压着十几袋粮，袋口写着“巨鹿·李家庄”。那是山下村子的粮。");
Talk(-1, "……大贤良师说，这些是教众自愿捐的。");
SetEvent("YT_C0_GRAIN", 1);
FinishCurrentEvent();
'''

LUA["93062"] = r'''-- 902 道坛出口守卫
Talk(0, "站住！大贤良师有令，任何人不得私离道坛！你怀里揣的什么？");
Talk(-1, "是……是送去前哨的符水。");
Talk(0, "胡说！前哨的信使昨夜就出发了！你是想带着符水投官军吧？拿下！");
if Battle() == 1 then
  Talk(-100, "你跌跌撞撞逃出道坛，怀里那瓶符水还攥得发烫。");
  Fade(true, 0.6);
  Talk(-100, "一路北行。等你走到涿郡，怀里的符水早已凉透……");
  ChangeScene(0, "楼桑村", "west");
  Fade(false, 0.6);
  FinishCurrentEvent();
end;
'''

LUA["93071"] = r'''-- 903 洛阳北寺门 开场
Fade(true, 0);
Fade(false, 0);
YtBanner("序幕 · 洛阳游侠");
Talk(-100, "中平元年春，洛阳。北寺门外，突然涌出一队持戟甲士。");
Talk(0, "放开我！我马元义为朝廷奔走，何罪之有！");
Talk(1, "闭嘴！封谞、徐奉已经招了，你还有什么话说！押走！");
Talk(-100, "围观的人群像潮水般退开。你站在原地，忽然感觉有人指了指你的方向。");
Talk(1, "那个穿短打的！方才跟马元义递过眼色，一起拿下！");
Talk(-1, "……倒霉。");
SetEvent("YT_P0_INTRO", 1);
Talk(-100, "（目标：从西侧街口冲出去。巡捕兵士拦在西边。）");
FinishCurrentEvent();
'''

LUA["93073"] = r'''-- 903 小贩
Talk(0, "别看了别看了！官兵抓人，摊子都掀了……这世道，还是往北逃吧。");
'''

LUA["93072"] = r'''-- 903 巡捕拦截
Talk(0, "站住！再跑就放箭了！");
if Battle() == 1 then
  Talk(-100, "你撂倒两名巡捕，翻过墙头，钻进了洛阳城外的乱葬岗。");
  Fade(true, 0.6);
  Talk(-100, "一路向北，风餐露宿。半个月后，你来到涿郡楼桑村外……");
  ChangeScene(0, "楼桑村", "west");
  Fade(false, 0.6);
  FinishCurrentEvent();
end;
'''

LUA["93001"] = r'''-- 910 楼桑村 开场（四身份分支）
Fade(true, 0);
Fade(false, 0);
YtBanner("序幕 · 乱世浮沉");
Talk(-100, "中平元年春，巨鹿人张角自称“大贤良师”，以符水治病、传道收徒。十余年间，徒众数十万，遍布八州。");
Talk(-100, "这一年，他终于举起了黄巾。");
if YtIdentity() == "xiangyong" then
  Talk(-100, "涿郡楼桑村。天还没亮，你被一阵急促的敲门声惊醒。");
  Talk(0, "后生！快醒醒！村口来了黄巾游骑，见粮就抢，见人就抓！");
  Talk(-1, "刘老伯，您慢点喘……游骑有多少人？");
  Talk(0, "少说十来个！村里壮丁都躲了出去，就剩你一个能拿得动家伙的！");
  Talk(-1, "……我去村口看看。");
elseif YtIdentity() == "liumin" then
  Talk(-100, "从颍川一路北上，你走了整整一个月。饿的时候啃一口干粮，困的时候睡在路边的草垛里。");
  Talk(-100, "这日黄昏，你终于望见涿郡楼桑村的炊烟。");
  Talk(0, "站住！哪来的后生？看你这身衣裳……不是本地人吧？");
  Talk(-1, "老丈，我是颍川逃难来的。前头好像有烟尘——");
  Talk(0, "坏了，是黄巾游骑！村里能打的都躲出去了，你既然撞上了，搭把手！");
elseif YtIdentity() == "daotong" then
  Talk(-100, "你捧着符水，从巨鹿一路走到涿郡。大贤良师说，这是要送到前哨程远志将军手里的。");
  Talk(-100, "可越往北走，路边烧塌的茅屋就越多。村落老丈看着你身上的道袍，眼里只有惧色。");
  Talk(0, "小道长……你、你也是黄巾？咱楼桑村没跟官府作对，求你们别烧俺们的房……");
  Talk(-1, "老丈别怕，我只是路过的道童。……村口那边是什么声音？");
  Talk(0, "是游骑！他们又来了！");
else
  Talk(-100, "洛阳北寺门那一夜，你跑了整整三天。马元义被押走时喊的话，仍在你耳边嗡嗡作响。");
  Talk(-100, "你一路向北，来到涿郡楼桑村外。本以为能喘口气，却见村口烟尘滚滚。");
  Talk(0, "后生，你还愣着做啥？黄巾游骑进村了！");
  Talk(-1, "……躲不过，那就打。");
end;
SetEvent("YT_P0_INTRO", 1);
Talk(-100, "（目标：去村口击退黄巾游骑。村口在东南方向。）");
FinishCurrentEvent();
'''

LUA["93002"] = r'''-- 910 村口游骑
Talk(0, "识相的把粮食交出来！大爷们还能留你一条命！");
Talk(-1, "楼桑村没你们抢的粮。退回去。");
Talk(0, "哪来的野小子，找死！");
if Battle() == 1 then
  Talk(-100, "两名游骑丢下刀枪，连滚带爬逃进了林子。");
  Talk(-100, "你的手心全是汗，胸口却烧得厉害——这乱世里，一个无名小卒的第一仗，你赢了。");
  AddMoney(60);
  AddItem("赤心丹", 1);
  SetEvent("YT_P0_FIGHT", 1);
  Talk(-100, "（回村中老桑树下看看——那里站着三个外乡人。）");
  FinishCurrentEvent();
end;
'''

LUA["93003"] = r'''-- 910 刘备
if HasEvent("YT_P0_MEET") == 1 then
  Talk(0, "事不宜迟，咱们官道上见。");
  do return end;
end;
if HasEvent("YT_P0_FIGHT") == 0 then
  Talk(0, "这位兄弟，村口那边动静不小，莫不是黄巾贼来了？");
  if TalkAsk(0, "若黄巾游骑再来，可愿与我等并肩守村？") == true then
    Talk(-1, "……村里能拿家伙的只剩我了。");
    Talk(0, "说得好。刘备刘玄德，涿郡楼桑人。这两位是我二弟云长、三弟翼德。");
  else
    Talk(0, "无妨。待兄弟想明白了再来寻我。");
  end;
else
  Talk(0, "方才听见村口喊杀，不想兄弟竟有这般胆气。");
  if YtIdentity() == "liumin" then
    Talk(0, "听口音，你不是涿郡人？");
    Talk(-1, "颍川逃荒来的。波才的营里，我替他们背了三个月粮。");
    Talk(0, "……颍川流民？你可知波才营中虚实？");
    Talk(-1, "乱得很，可也凶得很。真要打他们，得先断粮道。");
  elseif YtIdentity() == "daotong" then
    Talk(0, "小道长一路拿着这符水？");
    Talk(-1, "大贤良师让我送去前哨……可我一路上看见的，只有被烧掉的村子。");
    Talk(0, "符水救不活饿死的人。你既见过这些，可愿与我等走一趟？");
  elseif YtIdentity() == "youxia" then
    Talk(0, "看兄弟身法利落，不像种地的乡下人。");
    Talk(-1, "洛阳来的。马元义被擒那天，我就在北寺门外。");
    Talk(0, "马元义？黄巾联络京师内应的那个？此事牵连甚广，兄弟且留步。");
  else
    Talk(0, "楼桑村有你这样的后生，是这村子之福。");
  end;
  Talk(0, "如今天下大乱，黄巾四起。备虽不才，也愿招募乡勇，护境安民。");
  if TalkAsk(0, "兄弟可愿与我等同往涿郡，讨此黄巾？") == true then
    Talk(2, "大哥问得恁地客气！兄弟既有这般身手，不如一同去砍几个黄巾贼！");
    Talk(1, "三弟，不得鲁莽。");
    Talk(0, "涿郡前哨就在北面隘口。咱们先沿官道探探虚实，莫要硬闯。");
    Talk(-1, "……好。我随你们去。");
    SetEvent("YT_P0_MEET", 1);
    YtCompanion("刘备");
    YtCompanion("关羽");
    YtCompanion("张飞");
    YtChapterDone("p0");
    Talk(-100, "（村东官道已通。沿黄土路向东走出村口即可。）");
    FinishCurrentEvent();
  else
    Talk(0, "无妨，兄弟再想想。我们在桑树下等你。");
  end;
end;
'''

LUA["93004"] = r'''-- 910 关羽
if HasEvent("YT_P0_FIGHT") == 0 then
  Talk(0, "村口有变，速去看看。");
  Talk(0, "若遇黄巾游骑，莫要硬拼，引到村口开阔处再战。");
else
  Talk(0, "云长在此。大哥既看重你，某便认你这个兄弟。");
end;
'''

LUA["93005"] = r'''-- 910 张飞
if HasEvent("YT_P0_FIGHT") == 0 then
  Talk(0, "村口方向有动静！兄弟，咱一道去看看！");
else
  Talk(0, "哈哈哈！村口那两个游骑跑得比兔子还快！兄弟好身手！");
end;
'''

LUA["93010"] = r'''-- 910 刘老伯
if HasEvent("YT_P0_FIGHT") == 0 then
  Talk(0, "村口在东南边，顺着大路往东走就到。那俩游骑凶得很，你可得小心！");
else
  Talk(0, "打跑了？好小子！老桑树下那三位外乡人一直在等你呢。");
end;
'''

LUA["93011"] = r'''-- 910 张婶
Talk(0, "今年地里没收成，黄巾的人说跟着他们有饭吃……可他们自己也在饿肚子。");
if YtIdentity() == "daotong" then
  Talk(0, "小道长，你身上那符水真能治病？俺家二娃烧了三天了……");
  Talk(-1, "……符水我只能分你半瓶。救不了的，还是得去请郎中。");
end;
'''

LUA["93012"] = r'''-- 910 赵伯
if HasEvent("YT_P0_FORK") == 0 then
  Talk(0, "后生，你去村西篱笆那边看看没？我那张猎叉被游骑丢在那边了，找回来你使着防身！");
else
  Talk(0, "好家伙，真找着了！那叉子跟了我二十年，你用着顺手就好。");
end;
'''

LUA["93013"] = r'''-- 910 村西猎叉
Talk(-100, "篱笆根下压着一把沾满泥的猎叉，叉尖还绑着半截红布。");
AddItem("猎叉", 1);
Talk(-100, "（获得装备「猎叉」，可在部将→装备页为武将穿戴。）");
SetEvent("YT_P0_FORK", 1);
FinishCurrentEvent();
'''

LUA["93007"] = r'''-- 910 村东门禁
Talk(-100, "桑树下那三位外乡人还在等你。先过去说句话再出村吧。");
'''

LUA["93006"] = r'''-- 911 草庐织席机
Talk(-100, "草庐一角摆着织席机和一摞编好的草鞋。桌上压着张字条：“欲除国贼，愿与诸君共举义兵。”");
AddItem("伤药", 1);
FinishCurrentEvent();
'''

LUA["93101"] = r'''-- 912 涿郡官道 开场
Talk(-100, "次日清晨，义勇队离了楼桑村，沿官道北上。");
Talk(0, "过了前头那片坡地，便是涿郡地界。探子说，黄巾前哨的程远志、邓茂就扎在隘口。");
Talk(0, "咱们人少，不可硬闯。先沿路探探虚实。");
Talk(-1, "明白。");
Talk(-100, "（目标：沿官道向北侦察。听说坡下有人喊过救命，先去看看。）");
FinishCurrentEvent();
'''

LUA["93102"] = r'''-- 912 刘备
if HasEvent("YT_C1_SCOUT") == 0 then
  Talk(0, "官道上不太平，小心黄巾斥候。");
else
  Talk(0, "赵家兄弟是条汉子。前头隘口便是黄巾前哨，走，去会会他们！");
end;
'''

LUA["93103"] = r'''-- 912 货郎
Talk(0, "客官，买点伤药不？……不买也不打紧，逃命要紧！");
Talk(0, "前头隘口扎了黄巾前哨，听说为首的叫程远志、邓茂，都是些不要命的悍匪。");
'''

LUA["93104"] = r'''-- 912 老周
if HasEvent("YT_C1_SCOUT") == 0 then
  Talk(0, "方才坡下有个穿短打的汉子，被两个黄巾斥候追着砍，你快去救救他！");
else
  Talk(0, "多亏你们救了赵大牛那后生。他爹是俺村猎户，这一带山路他熟。");
end;
'''

LUA["93105"] = r'''-- 912 救赵大牛
Talk(0, "站住！这小子已经跑不动了，你还敢来多管闲事？");
Talk(1, "别过来！俺跟他们拼了！");
Talk(-1, "以多欺少，算什么本事。");
if Battle() == 1 then
  Talk(-100, "两名黄巾斥候一死一逃。坡下那汉子拄着柴刀站起来，抹了把脸上的血。");
  AddMoney(80);
  AddItem("石斧", 1);
  AddItem("皮甲", 1);
  AddRole({9802});
  YtCompanion("赵大牛");
  SetEvent("YT_C1_SCOUT", 1);
  Talk(1, "俺叫赵大牛！恩公救了俺的命，俺这条命就是你的了！");
  Talk(-1, "赵兄弟，前头是黄巾前哨，路上小心。");
  Talk(-100, "（赵大牛加入了队伍。北面隘口已通。）");
  FinishCurrentEvent();
end;
'''

LUA["93110"] = r'''-- 912 北门禁
Talk(-100, "北面隘口有黄巾前哨。先将坡下那两名斥候收拾了，免得腹背受敌。");
'''

LUA["93120"] = r'''-- 913 黄巾前哨 开场
Talk(-100, "官道尽头，木栅栏围着一座前哨营寨，几顶白帐扎在营中。旗杆上歪歪斜斜挂着黄巾。");
Talk(-1, "营门有人把守……张翼德说好先来探路，应该在营门附近。");
FinishCurrentEvent();
'''

LUA["93121"] = r'''-- 913 张飞 入队
if HasEvent("YT_C1_ZF") == 1 then
  Talk(0, "磨蹭啥！俺在前面开路，你跟着俺！");
  do return end;
end;
Talk(0, "哈哈哈！你可算来了！俺老张在这儿等了半天，手都痒了！");
if TalkAsk(0, "一同踹了这座前哨？") == true then
  AddItem("铁枪", 1);
  AddRole({103});
  SetEvent("YT_C1_ZF", 1);
  Talk(0, "好！俺在前面开路，你跟着俺！");
  FinishCurrentEvent();
else
  Talk(0, "磨蹭啥！大哥还在外头等咱的消息呢！");
end;
'''

LUA["93125"] = r'''-- 913 张飞门禁
Talk(-100, "张飞正在寨门西侧等得不耐烦了，先过去与他会合。");
'''

LUA["93123"] = r'''-- 913 被掳村妇 李婶
if HasEvent("YT_C1_LADY") == 1 then
  Talk(0, "恩公，俺先下山去了，你也小心。");
  do return end;
end;
Talk(0, "将军饶命……我是山下李家庄的，被他们掳来洗衣做饭……");
if TalkAsk(0, "快走吧，营后有条小路下山。") == true then
  Talk(0, "多谢恩公！这枚赤心丹是俺从家里带出来的，你拿着！");
  AddItem("赤心丹", 1);
  AddMoney(40);
  SetEvent("YT_C1_LADY", 1);
  FinishCurrentEvent();
else
  Talk(0, "……恩公若得空，求您再回来看看。");
end;
'''

LUA["93122"] = r'''-- 913 哨战
Talk(0, "什么人？敢闯前哨！弟兄们，上！");
if Battle() == 1 then
  Talk(-100, "营中哨兵被你与张飞、赵大牛一阵冲杀，四散奔逃。");
  AddMoney(120);
  SetEvent("YT_C1_CAMP", 1);
  Talk(-100, "（主帐就在北面。进帐前，不妨先搜搜营里那一间侧帐。）");
  FinishCurrentEvent();
end;
'''

LUA["93124"] = r'''-- 913 主帐门禁
Talk(-100, "主帐前还有哨兵游走，先把营中的哨队打散。");
'''

LUA["93130"] = r'''-- 914 前哨帐内 Boss战（程远志 + 邓茂）
Talk(-100, "帐内烛火晃动。两个黄巾大将正对着沙盘争论。");
Talk(0, "邓茂！前哨这么点人守得住的？大哥把前锋交给你我，可不是叫咱们在这儿等死的！");
Talk(1, "程将军息怒……官军还没到，外头说不定只是几个毛贼。");
Talk(-100, "帐外传来刘备中气十足的喝声：“二弟、三弟，莫让贼首走脱！”");
Talk(0, "什么人！闯我帐来，留下脑袋！");
if Battle() == 1 then
  Talk(-100, "程远志刚举刀，帐外一道青影闪过——关羽青龙刀落，程远志已栽倒在地。");
  Talk(1, "邓茂见势不妙，转身要逃，被张飞一矛搠翻。");
  Talk(-100, "前哨告破。涿郡义勇队的第一战，就此传开。");
  AddMoney(200);
  RemoveRole({103});
  Talk(-100, "张翼德大笑着拍了拍你的肩：“哈哈哈！痛快！俺得回大哥身边去了，这前哨就交给你收尾。”");
  if YtIdentity() == "daotong" then
    Talk(-100, "你摸了摸怀中那瓶始终没送出去的符水。大贤良师的道，离你越来越远了。");
  elseif YtIdentity() == "liumin" then
    Talk(-100, "你回头望了望南边。颍川的波才，比程远志、邓茂更难缠——你知道，下一仗不会太远。");
  elseif YtIdentity() == "youxia" then
    Talk(-100, "洛阳的事尚未了结。你隐隐觉得，这黄巾之乱背后，还藏着更大的漩涡。");
  else
    Talk(-100, "你握紧了刀。楼桑村那个守夜的少年，如今也成了别人口中的“义士”。");
  end;
  Talk(-100, "（第一回 · 涿郡初阵 完。颍川告急，义勇队即刻南下——第二回 · 颍川狼烟 开启。）");
  YtChapterDone("c1");
  Fade(true, 0.4);
  ChangeScene(0, "颍川官道", "start");
  Fade(false, 0.4);
  FinishCurrentEvent();
end;
'''

LUA["93201"] = r'''-- 921 颍川官道 开场
Fade(true, 0);
Fade(false, 0);
YtBanner("第二回 · 颍川狼烟");
Talk(-100, "南下的路比想象中更长。涿郡的雪还没化尽，颍川的田埂上已经起了新烟。");
Talk(-100, "官军与波才的大营在长社对峙。沿途流民说，营里粮草堆积如山，寨外却饿殍遍野。");
Talk(-1, "前头就是长社了吧……营门守得这么严，硬闯不是办法。");
Talk(-100, "（沿官道向前，在林中找到何仪；西侧岔道通往密林，野外可能遭遇黄巾巡骑。）");
SetEvent("YT_C2_INTRO", 1);
FinishCurrentEvent();
'''

LUA["93202"] = r'''-- 921 何仪
if HasEvent("YT_C2_HEYI") == 0 then
  Talk(0, "你也是来找波才算账的？我叫何仪……在营里管过粮册。");
  Talk(0, "波才和彭脱把青壮都赶上寨墙，自己却在中军帐里喝酒。今夜营门只留一队督军。");
  Talk(-1, "我们想摸进去，端掉中军帐。");
  if TalkAsk(0, "我带你们绕过暗哨。破营之后，让我跟着你们吧？") == true then
    YtCompanion("何仪");
    AddRole({229});
    SetEvent("YT_C2_HEYI", 1);
    Talk(-100, "何仪把粮册塞进怀里，加入了队伍。");
  else
    Talk(0, "……那我就在营外等你们的好消息。");
  end;
else
  Talk(0, "北面出林就是长社营外，过营门后直取中军帐。小心那个督军。");
end;
'''

LUA["93210"] = r'''-- 922 长社营外 开场
Talk(-100, "长社营外，木栅与望楼连成一片。远处大营里传来断断续续的号角声。");
Talk(-1, "从这里往北就是波才大营的正门。");
FinishCurrentEvent();
'''

LUA["93211"] = r'''-- 922 乡民
if HasEvent("YT_C2_HEYI") == 1 then
  Talk(0, "何仪那后生说得没错，今夜波才的哨兵多半喝醉了。你们要从营门进，先过那督军一关。");
else
  Talk(0, "你是外乡人？营里的事我不清楚，只听说有个叫何仪的后生常在西边林子转。");
end;
'''

LUA["93220"] = r'''-- 923 波才大营 开场
Talk(-100, "波才大营。营中旗号杂乱，粮车却一辆接一辆往中军帐后头运。");
Talk(-1, "先清掉营门守将，中军帐的门才会开。");
FinishCurrentEvent();
'''

LUA["93224"] = r'''-- 923 黄巾老兵
Talk(0, "别小看波才，他帐前那三个力士都是黄巾里的亡命徒……你们要闯，先想想退路。");
'''

LUA["93221"] = r'''-- 923 营门守将
Talk(0, "站住！营门重地，闲人止步！");
Talk(-1, "让开。");
if Battle() == 1 then
  Talk(-100, "守营督军倒下，余众四散。中军帐的帐帘在风里晃了晃。");
  SetEvent("YT_C2_GUARD", 1);
  AddMoney(160);
  FinishCurrentEvent();
end;
'''

LUA["93222"] = r'''-- 923 中军帐门
Talk(-100, "帐门紧闭，守将还带人在门前巡视。先击败营门守将。");
FinishCurrentEvent();
'''

LUA["93230"] = r'''-- 924 波才中军帐 Boss战（波才 + 彭脱）
Talk(-100, "中军帐内，酒气与灯火撞在一起。波才把酒爵重重砸在案上。");
Talk(0, "外头这么吵——又是哪来的流民闹事？");
Talk(1, "波将军，听说营门已经破了……来的人不多，只有几个乡勇。");
Talk(0, "几个乡勇也敢闯我的营？来，砍了他们的脑袋挂在辕门上！");
if Battle() == 1 then
  Talk(-100, "帐中灯火被兵刃劈得四散。波才的酒爵滚落在地，彭脱的旗号也被斩断。");
  Talk(1, "……撤！往阳城方向撤！");
  Talk(-100, "波才、彭脱趁乱逃走，长社大营的粮草却尽数落入官军与义勇队手中。");
  AddMoney(260);
  YtChapterDone("c2");
  Talk(-100, "（第二回 · 颍川狼烟 完。阳城方向妖氛冲天，张宝以妖术拒守——第三回 · 阳城妖术 开启。）");
  Fade(true, 0.4);
  ChangeScene(0, "阳城古道", "start");
  Fade(false, 0.4);
  FinishCurrentEvent();
end;
'''

LUA["93301"] = r'''-- 925 阳城古道 开场
Fade(true, 0);
Fade(false, 0);
YtBanner("第三回 · 阳城妖术");
Talk(-100, "颍川的烽烟尚未散尽，东面阳城又传来消息：张宝自称“人公将军”，在城中设坛画符，以妖术聚众数万。");
Talk(-100, "官军几次攻城，不是迷在雾里，就是刀枪临身忽然偏了半寸。");
Talk(-1, "妖术？要是真碰上了，得先弄明白它的门道。");
Talk(-100, "（沿阳城古道北上。路旁有个黄巾降兵；西侧岔道通往荒村，野外可能遭遇符兵。）");
SetEvent("YT_C3_INTRO", 1);
FinishCurrentEvent();
'''

LUA["93302"] = r'''-- 925 刘辟
if HasEvent("YT_C3_LIUBI") == 0 then
  Talk(0, "前面可是去阳城的路？我叫刘辟，原在张宝坛下当差。");
  Talk(0, "张宝的妖阵靠三面符旗支撑，寻常人一进去就辨不清方向。");
  Talk(-1, "你肯带我们破阵？");
  if TalkAsk(0, "我早看不惯他拿活人祭坛。让我跟着你们，破他的符旗。") == true then
    YtCompanion("刘辟");
    AddRole({231});
    SetEvent("YT_C3_LIUBI", 1);
    Talk(-100, "刘辟撕下臂上的黄巾，重新系紧腰带，加入了队伍。");
  else
    Talk(0, "……那我就在这里等你们。");
  end;
else
  Talk(0, "出林子往北是阳城城下，过了守卒就能看见妖坛。");
end;
'''

LUA["93310"] = r'''-- 926 阳城城下 开场
Talk(-100, "阳城城下，城门紧闭，城头挂满黄符。往日热闹的街市如今只剩风穿过空摊。");
Talk(-1, "城下这些符兵守着通往妖坛的路。");
FinishCurrentEvent();
'''

LUA["93311"] = r'''-- 926 村妇
Talk(0, "张宝的妖坛就在城北。入阵前若没有刘辟那样的内应指引，会被符雾困死的。");
'''

LUA["93312"] = r'''-- 926 阳城守卒
Talk(0, "生人止步！妖坛重地，岂容擅闯！");
if Battle() == 1 then
  Talk(-100, "符兵阵散，城下守卒退入城门。通往妖坛的路开了。");
  SetEvent("YT_C3_GUARD", 1);
  AddMoney(180);
  FinishCurrentEvent();
end;
'''

LUA["93313"] = r'''-- 926 北门
Talk(-100, "北门被守卒封死，先击破城下符兵。");
FinishCurrentEvent();
'''

LUA["93320"] = r'''-- 927 阳城妖坛 开场
Talk(-100, "阳城妖坛。九面符旗在风里猎猎翻卷，香灰混着血腥气扑面而来。");
Talk(-1, "所谓妖术，也不过是人装神弄鬼。破了它。");
FinishCurrentEvent();
'''

LUA["93321"] = r'''-- 927 张宝妖阵 Boss战
Talk(0, "凡人，也敢踏我的坛？黄天在上，符水入喉，刀兵不侵！");
Talk(-1, "刀在不在你身上，得试过才知道！");
if Battle() == 1 then
  Talk(-100, "符旗倒卷，张宝仓皇退到坛后，被刘辟一枪挑落法冠。");
  Talk(0, "不可能……我的符阵……怎么会……");
  Talk(-100, "张宝弃坛而走。阳城城门大开，坛下被囚的百姓一拥而出。");
  AddMoney(300);
  YtChapterDone("c3");
  Talk(-100, "（第三回 · 阳城妖术 完。广宗告急，大贤良师张角与地公将军张梁正集结最后的黄巾主力——第四回 · 广宗落日 开启。）");
  Fade(true, 0.4);
  ChangeScene(0, "广宗官道", "start");
  Fade(false, 0.4);
  FinishCurrentEvent();
end;
'''

LUA["93401"] = r'''-- 928 广宗官道 开场
Fade(true, 0);
Fade(false, 0);
YtBanner("第四回 · 广宗落日");
Talk(-100, "冀州广宗。黄巾起事以来，这里第一次竖起如此多的黄旗。张角病重，张梁代领其众。");
Talk(-100, "官军围城数月，攻守双方都已筋疲力尽。");
Talk(-1, "先破祭坛上的张梁，再进大贤良师帐，揭穿“苍天已死”的幌子。");
Talk(-100, "（沿广宗官道北上。西侧枯河滩藏有黄巾援军；野外可触发遭遇战。）");
SetEvent("YT_C4_INTRO", 1);
FinishCurrentEvent();
'''

LUA["93410"] = r'''-- 929 广宗祭坛 开场
Talk(-100, "广宗祭坛。石台上血迹未干，四周黄幡被风扯得几乎要飞起来。");
Talk(-1, "张梁就在祭坛中央。只有先拿下他，北面的王帐才会打开。");
FinishCurrentEvent();
'''

LUA["93411"] = r'''-- 929 祭坛张梁 Boss战
Talk(0, "兄长以符水救治天下，你们这些朝廷走狗懂什么！今日便拿你们的血祭坛！");
Talk(-1, "用活人祭坛，也配谈救天下？");
if Battle() == 1 then
  Talk(-100, "张梁手中的九节杖断成两截。他后退几步，被亲兵拼死护入帐中。");
  SetEvent("YT_C4_ZHANGLIANG", 1);
  AddMoney(340);
  Talk(-100, "祭坛已破，大贤良师帐的帐门缓缓敞开。");
  FinishCurrentEvent();
end;
'''

LUA["93424"] = r'''-- 929 大贤良师帐门
Talk(-100, "大贤良师帐外亲卫密布，帐门紧闭。先击败祭坛上的张梁。");
FinishCurrentEvent();
'''

LUA["93430"] = r'''-- 930 大贤良师帐 Boss战（张角）
Talk(-100, "帐内药气逼人。张角半卧在榻上，面色灰败，却仍撑着身子看向你们。");
Talk(0, "你们来了……苍天已死，黄天当立……咳、咳咳……");
Talk(1, "大贤良师，他们人不多，属下还能护您冲出去！");
Talk(0, "不必了……这天下，哪有靠符水治出来的太平……");
Talk(-100, "张角抬起手，帐中符灯骤然亮了三分。最后的亲卫横刀挡在榻前。");
if Battle() == 1 then
  Talk(-100, "符灯一盏盏熄灭。张角伏在案上，手指还压着那卷未写完的太平书。");
  Talk(0, "……黄天……终究没能立起来……");
  Talk(-100, "大贤良师帐被秋风掀开，广宗的黄旗一面面倒下。震动了整个天下的黄巾之乱，在这里落下了最重的一笔。");
  AddMoney(400);
  YtChapterDone("c4");
  Talk(-100, "（第四回 · 广宗落日 完。黄巾余部退往宛城，新的风向正在洛阳城头聚起——第五回 · 余烬与新月 开启。）");
  Fade(true, 0.4);
  ChangeScene(0, "宛城官道", "start");
  Fade(false, 0.4);
  FinishCurrentEvent();
end;
'''

LUA["93501"] = r'''-- 931 宛城官道 开场
Fade(true, 0);
Fade(false, 0);
YtBanner("第五回 · 余烬与新月");
Talk(-100, "中平二年春，宛城。张角死后，黄巾余部仍据城死守。龚都收拢了最后几千人，守着府衙里的黄巾名册。");
Talk(-1, "黄巾大势已去。宛城这一战，是替这场乱世画上句号。");
Talk(-100, "（沿宛城官道北上。西侧古战场有黄巾残部；野外遭遇战按正常经验结算。）");
SetEvent("YT_C5_INTRO", 1);
FinishCurrentEvent();
'''

LUA["93510"] = r'''-- 932 宛城外城 开场
Talk(-100, "宛城外城，街巷空寂。城楼上的黄旗已经褪色，却仍有人握紧长枪守在路口。");
Talk(-1, "先过外城守卒，再入府衙。");
FinishCurrentEvent();
'''

LUA["93511"] = r'''-- 932 老卒
Talk(0, "龚都将军在府衙里。他说黄巾可以败，但不能降着败。你们要进去，得先赢了他手里的枪。");
'''

LUA["93512"] = r'''-- 932 宛城外城守卒
Talk(0, "宛城还没有降！要进府衙，先过我这一关！");
if Battle() == 1 then
  Talk(-100, "外城守卒退散，府衙大门就在前方。");
  SetEvent("YT_C5_GUARD", 1);
  AddMoney(380);
  FinishCurrentEvent();
end;
'''

LUA["93513"] = r'''-- 932 北门
Talk(-100, "外城守卒封住通往府衙的路，先击破他们。");
FinishCurrentEvent();
'''

LUA["93520"] = r'''-- 933 宛城府衙 Boss战（龚都 · 纳降/拒降）
Talk(-100, "宛城府衙。堂上白烛将尽，龚都按枪而立，脚边摊着一卷黄巾名册。");
Talk(0, "黄巾起于苍生，败于苍生。你们能走到这里，想必也见过那些被烧掉的村子。");
Talk(-1, "龚都，放下兵器吧。这仗已经打完了。");
if TalkAsk(0, "若我纳降，你可愿放过宛城百姓？") == true then
  SetEvent("YT_C5_ACCEPT", 1);
  Talk(0, "纳降……好。若你真能护住城中百姓，我龚都这条命，交出来也无妨。");
else
  Talk(0, "要我降？那就让我看看，你们凭什么替这乱世收尾！");
end;
Talk(0, "但在此之前，先赢过我手里这杆枪！");
if Battle() == 1 then
  if HasEvent("YT_C5_ACCEPT") == 1 then
    Talk(-100, "龚都掷枪于地，单膝跪在堂前。宛城不战而降，城中百姓无一受戮。");
    AddMoney(200);
  else
    Talk(-100, "长枪折断，龚都退到堂柱前，望着满堂白烛长长吐出一口气。");
  end;
  Talk(-100, "宛城既定，黄巾余部尽散。你从楼桑村外那个无名布衣，一步步走到了这里。");
  Talk(-100, "洛阳的风向已经变了。宫墙之内，新的风暴正在酝酿。");
  AddMoney(500);
  YtChapterDone("c5");
  if HasEvent("YT_C5_ACCEPT") == 1 then
    Talk(-100, "（第五回 · 余烬与新月 完。第一部《黄巾起义 · 乱世浮沉》全线完结 · 宛城纳降。）");
  else
    Talk(-100, "（第五回 · 余烬与新月 完。第一部《黄巾起义 · 乱世浮沉》全线完结 · 宛城拒降。）");
  end;
  FinishCurrentEvent();
end;
'''


LUA["93601"] = r'''-- 934 颍川密林 开场
Talk(-100, "岔道尽头是一片被踩得发亮的密林。林间散落着炭窑与烧焦的旗角，像刚打过一场乱仗。");
Talk(-1, "这里不像官道，倒像是有人刻意躲在林子里。");
Talk(-100, "（密林深处有炭窑水塘；林地仍会触发第二回黄巾野外遭遇。）");
FinishCurrentEvent();
'''

LUA["93602"] = r'''-- 934 老樵夫
Talk(0, "别往深处去！前些日子有个叫唐周的符师带着几个黄巾败兵占了林子，见人就抢粮。");
Talk(-1, "唐周？背叛马元义的那个唐周？");
Talk(0, "他嘴上还挂着黄天太平，手里却只认粮袋。你们要是不怕，他在林子深处的炭窑边。");
'''

LUA["93603"] = r'''-- 934 唐周叛众
Talk(0, "站住！这林子里的粮草归我唐周管。留下买路钱，或者留下脑袋！");
Talk(-1, "出卖同门换来的官身，倒让你学会拦路抢劫了。");
if Battle() == 1 then
  Talk(-100, "唐周抛下符剑，钻进密林深处逃了。几名符兵与术士弃械伏地。");
  AddMoney(180);
  AddItem("赤心丹", 1);
  SetEvent("YT_C2_TANGZHOU", 1);
  Talk(-100, "炭窑旁还堆着未被烧尽的军粮。马元义的旧部从树后走了出来。");
  FinishCurrentEvent();
end;
'''

LUA["93604"] = r'''-- 934 马元义旧部
if HasEvent("YT_C2_TANGZHOU") == 1 then
  if HasEvent("YT_C2_SUPPLIES") == 0 then
    Talk(0, "唐周当年告密，害得马帅在洛阳被车裂。今日你赶走他，总算替我们出了一口气。");
    Talk(0, "这些伤药是弟兄们藏下的，带在路上吧。");
    AddMoney(80);
    AddItem("伤药", 1);
    SetEvent("YT_C2_SUPPLIES", 1);
    Talk(-100, "获得 金 80、伤药 ×1。");
  else
    Talk(0, "唐周逃了，林子总算清静些。你们去长社大营，千万小心波才的督军。");
  end;
else
  Talk(0, "唐周就在林子深处。若你能赶走他，我们这些马帅旧部愿把藏下的药草都给你。");
end;
'''

LUA["93611"] = r'''-- 935 阳城荒村 开场
Talk(-100, "岔道通往一座被荒废的村子。屋门洞开，井台边落满符纸，田里只剩被踩倒的麦苗。");
Talk(-1, "这里的人都去哪了？");
Talk(-100, "（荒村内仍有黄巾伏兵；村道与古道都会触发第三回野外遭遇。）");
FinishCurrentEvent();
'''

LUA["93612"] = r'''-- 935 疯癫老道
Talk(0, "黄天？嘿嘿，符水喝了能治病，也能让人睡不着觉……");
Talk(0, "那个神符使在村中十字街口摆阵，说要把全村人的魂都收进坛里。你们可别踩他的符纸。");
'''

LUA["93613"] = r'''-- 935 卜己符阵
Talk(0, "我乃东郡卜己，奉人公将军之命在此炼符。活人入阵，死骨成丹！");
Talk(-1, "拿活人炼符，也敢称太平？");
if Battle() == 1 then
  Talk(-100, "符阵被一刀劈开，卜己与神符使退入荒屋。村中的哭声终于停了下来。");
  AddMoney(200);
  AddItem("伤药", 1);
  SetEvent("YT_C3_BUJI", 1);
  Talk(-100, "村东路口又亮起一排符灯——还有黄巾伏兵！");
  FinishCurrentEvent();
end;
'''

LUA["93615"] = r'''-- 935 大祭酒伏兵
Talk(0, "卜己大人虽退，阳城的符阵还没破！大祭酒在此，尔等休想离开荒村！");
if Battle() == 1 then
  Talk(-100, "符灯一盏盏熄灭，大祭酒带着残兵退入村北荒屋。荒村终于安静下来。");
  AddMoney(180);
  AddItem("符水", 1);
  SetEvent("YT_C3_YANGFU", 1);
  FinishCurrentEvent();
end;
'''

LUA["93614"] = r'''-- 935 躲藏村民
if HasEvent("YT_C3_BUJI") == 1 then
  if HasEvent("YT_C3_VILLAGER_REWARD") == 0 then
    Talk(0, "多谢你们赶走那些符兵……这是家里仅剩的一点符水，别嫌少。");
    AddItem("符水", 2);
    SetEvent("YT_C3_VILLAGER_REWARD", 1);
    Talk(-100, "获得 符水 ×2。");
  else
    Talk(0, "荒村暂时安全了。你们去阳城妖坛，千万小心张宝的符雾。");
  end;
else
  Talk(0, "求求你们……那些人还在村口摆阵。");
end;
'''

LUA["93621"] = r'''-- 936 广宗枯河 开场
Talk(-100, "岔道下到一条早已干涸的河床。龟裂的河泥上插着断箭，几顶破营帐歪在风里。");
Talk(-1, "这里藏着黄巾的援军？");
Talk(-100, "（枯河滩连战三阵，击败一人后才会出现下一支援军；河滩同样可触发第四回野外遭遇。）");
FinishCurrentEvent();
'''

LUA["93622"] = r'''-- 936 老船夫
Talk(0, "没水了，船也拖不动喽。张梁在祭坛上把最后的水都熬成了符汤。");
Talk(0, "前面那支祭卫是梁仲宁带的，后面还有黄邵和张牛角的人马。你要打，就凭本事一个个打过去。");
'''

LUA["93623"] = r'''-- 936 梁仲宁祭卫
Talk(0, "大贤良师病重，地公将军还在坛上！梁仲宁在此，谁也不许过河！");
Talk(-1, "河都干了，你的援军也过不来。");
if Battle() == 1 then
  Talk(-100, "梁仲宁的长戟插进干泥里，祭卫四散。河床另一头又扬起一面黄旗。");
  AddMoney(280);
  AddItem("符水", 2);
  SetEvent("YT_C4_LIANG", 1);
  Talk(-100, "东面河滩上，黄邵的汝南援军正在列阵。");
  FinishCurrentEvent();
end;
'''

LUA["93624"] = r'''-- 936 黄邵援军
Talk(0, "广宗还没破！我黄邵带汝南弟兄来援，正好拿你们的头祭旗！");
if Battle() == 1 then
  Talk(-100, "黄邵的援军被截在枯河滩上。南面旧营里，又传来沉重的鼓声。");
  AddMoney(280);
  AddItem("赤心丹", 1);
  SetEvent("YT_C4_HUANGSHAO", 1);
  FinishCurrentEvent();
end;
'''

LUA["93625"] = r'''-- 936 张牛角黑山
Talk(0, "黑山张牛角在此！黄巾未灭，冀州还有我们！");
Talk(-1, "冀州的火，不能再让它烧到村落。");
if Battle() == 1 then
  Talk(-100, "张牛角的重盾砸进河泥，黑山援军沿河床退去。广宗祭坛外再没有新的黄旗升起。");
  AddMoney(320);
  AddItem("赤心丹", 1);
  SetEvent("YT_C4_ZHANGNIU", 1);
  Talk(-100, "枯河滩三支援军已清，可回广宗官道继续北上。");
  FinishCurrentEvent();
end;
'''

LUA["93631"] = r'''-- 937 宛城古战场 开场
Talk(-100, "岔道尽头是一片旧战场。折断的旗杆插在黄土里，半埋的车轮上还缠着褪色的黄巾。");
Talk(-1, "宛城外的最后一支黄巾残部，就藏在这里？");
Talk(-100, "（古战场残部分两阵，首阵在旧营中央，次阵在东南；野外同样可触发第五回遭遇战。）");
FinishCurrentEvent();
'''

LUA["93632"] = r'''-- 937 老卒
Talk(0, "张曼成、赵弘、韩忠……当年南阳的黄巾渠帅，如今只剩这几位还守着旧营。");
Talk(0, "往南是他们的残部，往东南还有孙夏和那个青州来的管亥。你们要替宛城收尾，就先过这两关。");
'''

LUA["93633"] = r'''-- 937 张曼成残部
Talk(0, "南阳黄巾，起于饥民，战于荒野。张帅战死，赵弘、韩忠还在！今日便用你们的血，再祭一次黄天！");
Talk(-1, "你们的黄天，早被你们自己烧成了焦土。");
if Battle() == 1 then
  Talk(-100, "张曼成三人退入断墙之后。旧营里最后一面完整的黄旗也被砍倒。");
  AddMoney(320);
  AddItem("赤心丹", 1);
  SetEvent("YT_C5_ZHANG", 1);
  Talk(-100, "东南方向传来沉重的脚步声，管亥与孙夏正带着死士赶来。");
  FinishCurrentEvent();
end;
'''

LUA["93634"] = r'''-- 937 管亥死士
Talk(0, "青州管亥在此！宛城还没破，谁也别想过去！");
Talk(1, "别跟他们废话，冲出去！");
if Battle() == 1 then
  Talk(-100, "管亥的重刀落地，孙夏扶着断枪退向宛城方向。古战场终于安静下来。");
  AddMoney(360);
  AddItem("伤药", 1);
  SetEvent("YT_C5_GUANHAI", 1);
  Talk(-100, "古战场残部已清，宛城府衙就在官道北面。");
  FinishCurrentEvent();
end;
'''

LUA["93635"] = r'''-- 937 流民
if HasEvent("YT_C5_GUANHAI") == 1 then
  if HasEvent("YT_C5_REFUGEE_REWARD") == 0 then
    Talk(0, "那些当兵的走了……我们一家躲在地窖里三天没敢出声。这点干粮和药，你们拿着。");
    AddMoney(120);
    AddItem("符水", 1);
    SetEvent("YT_C5_REFUGEE_REWARD", 1);
    Talk(-100, "获得 金 120、符水 ×1。");
  else
    Talk(0, "宛城府衙就在前头。龚都将军……其实也是个苦命人。");
  end;
else
  Talk(0, "别出声！旧营里还有黄巾残兵，他们还没走远。");
end;
'''


def build_lua() -> dict[str, str]:
    return {f"{k}.lua": v for k, v in LUA.items()}


# ---------------------------------------------------------------------------
# content-patch.json（角色 / 装备 / 物品 / 战斗 / 敌军 / 调色板）
# ---------------------------------------------------------------------------

def base_char(id_, name, profile, model, stats, *, skills=None, hpLevel=None, source="yt"):
    return {
        "id": id_, "name": name, "style": "", "source": source,
        "critRate": 10, "critPower": 1.2, "fixedHp": 0,
        "weapon": 1, "terrain": 0, "readyX": 1,
        "stats": stats, "hpLevel": hpLevel,
        "skills": skills or [], "profile": profile, "modelTexture": model,
    }


def base_equip(id_, name, equip_type, stats, price, weapon_type=1, desc=""):
    return {
        "id": id_, "name": name, "equipType": equip_type, "attackCount": 1,
        "weaponType": weapon_type, "stats": stats, "description": desc, "price": price,
    }


def base_item(id_, name, coef, price, text):
    return {
        "id": id_, "name": name, "cost": 1, "costPercent": 100, "damageCoef": coef,
        "damageType": 0, "valueType": 2, "useScope": 3, "targetScope": 2,
        "heal": True, "resurrect": False, "text": text, "description": "", "price": price,
    }


def pal(first, second, texture, label):
    return {
        "first": list(first) + [1.0], "second": list(second) + [1.0],
        "use3": False, "three": [0.0, 0.0, 0.0, 0.0],
        "name": label, "texture": texture, "source": "yt",
    }


def build_content_patch() -> dict:
    characters = [
        # 敌方杂兵（Boss 程远志 / 邓茂 复用原活动 9105 / 9106 条目，仅新增基础敌兵）
        base_char(9111, "黄巾督队", "黄巾贼", "51", [0, 0, 0, 0, 110, 55, 65]),
        base_char(9112, "黄巾力士", "黄巾贼", "51", [0, 0, 0, 0, 120, 50, 55]),
        base_char(9113, "黄巾斥候", "黄巾贼", "51", [0, 0, 0, 0, 95, 50, 85]),
        base_char(9114, "黄巾游骑", "黄巾贼", "51", [0, 0, 0, 0, 105, 45, 85]),
        base_char(9115, "黄巾哨长", "黄巾贼", "51", [0, 0, 0, 0, 110, 55, 70]),
        # 序幕里只在场景中现身一次的敌兵，也必须有角色/条带/配色，否则场景里完全看不见
        base_char(9116, "巡捕兵士", "黄巾贼", "51", [0, 0, 0, 0, 80, 45, 65]),
        base_char(9117, "狂热道众", "黄巾贼", "51", [0, 0, 0, 0, 78, 42, 60]),
        # 第二至第五章新敌军：督军、术士、符兵、祭兵、亲卫、悍将、渠帅
        base_char(9118, "黄巾督军", "黄巾贼", "51", [0, 0, 0, 0, 125, 60, 70]),
        base_char(9119, "黄巾术士", "黄巾贼", "51", [0, 0, 0, 0, 70, 110, 60],
                  skills=["炼火计", "赤心计", "水途计", "落木计"]),
        base_char(9120, "黄巾符兵", "黄巾贼", "51", [0, 0, 0, 0, 95, 80, 65],
                  skills=["赤心计", "落木计"]),
        base_char(9121, "黄巾祭兵", "黄巾贼", "51", [0, 0, 0, 0, 115, 85, 65],
                  skills=["炼火计", "赤心计"]),
        base_char(9122, "黄巾亲卫", "黄巾贼", "51", [0, 0, 0, 0, 140, 70, 85]),
        base_char(9123, "黄巾悍将", "黄巾贼", "51", [0, 0, 0, 0, 150, 65, 80]),
        base_char(9124, "黄巾渠帅", "黄巾贼", "51", [0, 0, 0, 0, 145, 90, 85]),
        # 野外支线与支线战斗的新敌将（10 名史实黄巾首领 + 4 名黄巾精锐头目）
        base_char(9125, "唐周", "大众脸", "51", [0, 0, 0, 0, 150, 105, 85],
                  skills=["炼火计", "赤心计"]),
        base_char(9126, "张牛角", "山贼", "51", [0, 0, 0, 0, 185, 95, 95],
                  skills=["嘲骂计", "赤心计"]),
        base_char(9127, "张曼成", "大众脸", "51", [0, 0, 0, 0, 190, 105, 100],
                  skills=["炼火计", "赤心计"]),
        base_char(9128, "赵弘", "兵士", "51", [0, 0, 0, 0, 175, 90, 95]),
        base_char(9129, "韩忠", "大众脸", "51", [0, 0, 0, 0, 170, 85, 95]),
        base_char(9130, "孙夏", "兵士", "51", [0, 0, 0, 0, 165, 90, 95]),
        base_char(9131, "卜己", "神秘武将", "51", [0, 0, 0, 0, 160, 115, 90],
                  skills=["炼火计", "水途计", "赤心计"]),
        base_char(9132, "梁仲宁", "大众脸", "51", [0, 0, 0, 0, 185, 105, 100],
                  skills=["炼火计", "赤心计", "嘲骂计"]),
        base_char(9133, "黄邵", "兵士", "51", [0, 0, 0, 0, 175, 100, 95],
                  skills=["落木计", "赤心计"]),
        base_char(9134, "管亥", "山贼", "51", [0, 0, 0, 0, 200, 75, 100],
                  skills=["嘲骂计"]),
        base_char(9135, "黄巾大祭酒", "大众脸", "51", [0, 0, 0, 0, 85, 130, 65],
                  skills=["炼火计", "水途计", "落木计", "赤心计"]),
        base_char(9136, "黄巾神符使", "大众脸", "51", [0, 0, 0, 0, 100, 125, 75],
                  skills=["落木计", "赤心计", "嘲骂计"]),
        base_char(9137, "黄巾飞骑", "兵士", "51", [0, 0, 0, 0, 140, 65, 115]),
        base_char(9138, "黄巾盾卫", "兵士", "51", [0, 0, 0, 0, 165, 70, 95]),
        # 同伴：赵大牛
        base_char(9802, "赵大牛", "梁刚", "63", [0, 0, 8, 5, 120, 40, 60],
                  skills=["炼火计", "赤心计", "嘲骂计", "落木计"]),
    ]

    equipment = [
        base_equip(3001, "短刀", 0, [0, 0, 12, 0, 0, 0, 0], 60),
        base_equip(3002, "木棍", 0, [0, 0, 9, 0, 0, 0, 0], 30),
        base_equip(3003, "桃木剑", 0, [0, 0, 8, 0, 0, 4, 0], 80),
        base_equip(3004, "环首刀", 0, [0, 0, 13, 0, 0, 0, 0], 120),
        base_equip(3005, "猎叉", 0, [0, 0, 16, 0, 0, 0, 0], 150),
        base_equip(3006, "破布衣", 2, [0, 0, 0, 3, 0, 0, 0], 40),
        base_equip(3007, "道袍", 2, [0, 0, 0, 6, 0, 3, 0], 120),
    ]

    items = [
        base_item(2301, "伤药", 120, 60, "$targetName 恢复 $damage 士兵"),
        base_item(2302, "符水", 150, 40, "$targetName 恢复 $damage 士兵"),
    ]

    # ---- 敌军配置 ----
    def enemy(name, max_hp, atk, defence, model="51", star=5):
        return {
            "name": name, "tag": name, "maxHp": max_hp, "hp": -1, "maxMp": 0,
            "atk": atk, "def": defence, "character": name, "model": model,
            "enemySkills": None, "award": None, "skills": [],
            # 黄巾战役敌将 5★ 起步、最高 12★（章节推进与敌将强度在 5–12★ 内梯度提升）。
            "star": star,
        }

    def battle(id_, name, enemies, enemy_list, money, exp_, city_def=0.5, formation="散开阵"):
        return {
            "name": name, "id": id_, "type": 2, "terrain": 256, "property": 0,
            "cityDef": city_def, "hasCityDef": False, "money": money, "exp": exp_,
            "startAttack": 1, "formation": formation, "enemies": enemies,
            "random": False, "randomNum": 5, "auto": False, "scripts": [],
        }

    e_dui = lambda: enemy("黄巾督队", 85, 10, 5, star=5)
    e_li = lambda: enemy("黄巾力士", 85, 10, 5, star=5)
    e_zei = lambda: enemy("黄巾贼", 70, 8, 4, star=5)
    e_chi = lambda: enemy("黄巾斥候", 65, 9, 4, star=5)
    e_you = lambda: enemy("黄巾游骑", 75, 9, 4, star=5)

    # 所有黄巾战役（含新章节与野外遭遇）均不再写死低经验：exp=-1 交由战斗结算
    # 走正常公式（8 + 主角等级×2，最低 12；野外同理），升级曲线与主线一致。
    # 敌将星级统一 5★ 起步、最高 12★：序幕 5★，第一至五章逐章抬升，末期 Boss 达到 12★。
    def b9205(): return [enemy("黄巾斥候", 80, 10, 5, star=5), enemy("黄巾斥候", 80, 10, 5, star=5)]
    def b9206(): return [enemy("黄巾哨长", 90, 10, 5, star=6), enemy("黄巾贼", 75, 9, 4, star=5), enemy("黄巾贼", 75, 9, 4, star=5)]
    def b9207(): return [enemy("程远志", 150, 16, 9, "63", star=7), enemy("邓茂", 140, 15, 8, "5A", star=7), enemy("黄巾力士", 100, 11, 6, star=6)]
    def b9208(): return [enemy("黄巾督军", 120, 13, 7, star=7), enemy("黄巾力士", 105, 11, 6, star=7), enemy("黄巾哨长", 95, 10, 5, star=6)]
    def b9209(): return [enemy("波才", 170, 18, 10, star=8), enemy("彭脱", 160, 17, 9, star=8), enemy("黄巾力士", 115, 12, 7, star=7)]
    def b9210(): return [enemy("黄巾符兵", 120, 14, 7, star=8), enemy("黄巾术士", 95, 15, 6, star=8), enemy("黄巾祭兵", 130, 15, 8, star=8)]
    def b9211(): return [enemy("张宝", 210, 21, 11, star=9), enemy("黄巾术士", 110, 16, 7, star=8), enemy("黄巾符兵", 130, 15, 8, star=8), enemy("黄巾祭兵", 140, 16, 9, star=9)]
    def b9212(): return [enemy("张梁", 240, 23, 12, star=10), enemy("黄巾力士", 150, 18, 9, star=9), enemy("黄巾祭兵", 155, 18, 10, star=9), enemy("黄巾术士", 125, 18, 8, star=9)]
    def b9213(): return [enemy("张角", 280, 26, 14, star=12), enemy("黄巾亲卫", 175, 20, 11, star=11), enemy("黄巾术士", 140, 20, 9, star=11), enemy("黄巾祭兵", 165, 19, 10, star=10)]
    def b9214(): return [enemy("黄巾悍将", 190, 22, 11, star=11), enemy("黄巾亲卫", 180, 21, 12, star=11), enemy("黄巾术士", 145, 21, 9, star=11)]
    def b9215(): return [enemy("龚都", 300, 27, 14, star=12), enemy("黄巾悍将", 200, 23, 12, star=11), enemy("黄巾亲卫", 190, 22, 12, star=11), enemy("黄巾术士", 150, 22, 10, star=11)]
    # 野外支线 · 新敌将战斗（9216–9223）
    def b9216(): return [enemy("唐周", 150, 16, 8, star=7), enemy("黄巾符兵", 115, 13, 7, star=6), enemy("黄巾术士", 90, 14, 6, star=5)]
    def b9217(): return [enemy("卜己", 175, 18, 9, star=9), enemy("黄巾神符使", 125, 16, 7, star=8), enemy("黄巾术士", 100, 15, 6, star=8)]
    def b9218(): return [enemy("黄巾大祭酒", 140, 17, 8, star=9), enemy("黄巾符兵", 125, 14, 7, star=8), enemy("黄巾祭兵", 135, 15, 8, star=8)]
    def b9219(): return [enemy("梁仲宁", 230, 22, 12, star=10), enemy("黄巾大祭酒", 145, 19, 9, star=9), enemy("黄巾盾卫", 170, 18, 10, star=9)]
    def b9220(): return [enemy("黄邵", 215, 21, 11, star=10), enemy("黄巾飞骑", 150, 17, 9, star=9), enemy("黄巾亲卫", 160, 18, 10, star=9)]
    def b9221(): return [enemy("张牛角", 250, 24, 13, star=11), enemy("黄巾盾卫", 175, 19, 11, star=10), enemy("黄巾大祭酒", 150, 20, 9, star=10), enemy("黄巾飞骑", 155, 18, 10, star=9)]
    def b9222(): return [enemy("张曼成", 240, 24, 12, star=12), enemy("赵弘", 220, 21, 11, star=11), enemy("韩忠", 215, 20, 11, star=11)]
    def b9223(): return [enemy("管亥", 270, 26, 13, star=12), enemy("孙夏", 220, 21, 11, star=12), enemy("黄巾盾卫", 185, 20, 11, star=11), enemy("黄巾飞骑", 160, 19, 10, star=10)]

    battle_defs = [
        (9201, "黄巾序-流民逃营", ["黄巾督队", "黄巾贼"], lambda: [e_dui(), e_zei()], 60, 0.5),
        (9202, "黄巾序-道童辞坛", ["黄巾力士", "黄巾贼"], lambda: [e_li(), e_zei()], 60, 0.5),
        (9203, "黄巾序-游侠脱身", ["黄巾斥候", "黄巾斥候"], lambda: [e_chi(), e_chi()], 60, 0.5),
        (9204, "黄巾序-村口游骑", ["黄巾游骑", "黄巾游骑"], lambda: [e_you(), e_you()], 60, 0.5),
        (9205, "黄巾1-官道斥候", ["黄巾斥候", "黄巾斥候"], b9205, 80, 0.5),
        (9206, "黄巾1-前哨哨战", ["黄巾哨长", "黄巾贼", "黄巾贼"], b9206, 120, 0.55),
        (9207, "黄巾1-程远志邓茂", ["程远志", "邓茂", "黄巾力士"], b9207, 200, 0.6),
        (9208, "黄巾2-营门守将", ["黄巾督军", "黄巾力士", "黄巾哨长"], b9208, 160, 0.55),
        (9209, "黄巾2-波才彭脱", ["波才", "彭脱", "黄巾力士"], b9209, 260, 0.6),
        (9210, "黄巾3-阳城守卒", ["黄巾符兵", "黄巾术士", "黄巾祭兵"], b9210, 180, 0.55),
        (9211, "黄巾3-张宝妖阵", ["张宝", "黄巾术士", "黄巾符兵", "黄巾祭兵"], b9211, 300, 0.6),
        (9212, "黄巾4-祭坛张梁", ["张梁", "黄巾力士", "黄巾祭兵", "黄巾术士"], b9212, 340, 0.6),
        (9213, "黄巾4-大贤良师张角", ["张角", "黄巾亲卫", "黄巾术士", "黄巾祭兵"], b9213, 400, 0.65),
        (9214, "黄巾5-宛城外城", ["黄巾悍将", "黄巾亲卫", "黄巾术士"], b9214, 380, 0.55),
        (9215, "黄巾5-宛城余烬", ["龚都", "黄巾悍将", "黄巾亲卫", "黄巾术士"], b9215, 500, 0.65),
        (9216, "黄巾2-唐周叛众", ["唐周", "黄巾符兵", "黄巾术士"], b9216, 140, 0.55),
        (9217, "黄巾3-卜己符阵", ["卜己", "黄巾神符使", "黄巾术士"], b9217, 200, 0.55),
        (9218, "黄巾3-大祭酒伏兵", ["黄巾大祭酒", "黄巾符兵", "黄巾祭兵"], b9218, 180, 0.55),
        (9219, "黄巾4-梁仲宁祭卫", ["梁仲宁", "黄巾大祭酒", "黄巾盾卫"], b9219, 280, 0.6),
        (9220, "黄巾4-黄邵援军", ["黄邵", "黄巾飞骑", "黄巾亲卫"], b9220, 280, 0.6),
        (9221, "黄巾4-张牛角黑山", ["张牛角", "黄巾盾卫", "黄巾大祭酒", "黄巾飞骑"], b9221, 320, 0.6),
        (9222, "黄巾5-张曼成残部", ["张曼成", "赵弘", "韩忠"], b9222, 320, 0.6),
        (9223, "黄巾5-管亥死士", ["管亥", "孙夏", "黄巾盾卫", "黄巾飞骑"], b9223, 360, 0.6),
    ]

    battles = [
        battle(id_, name, enemies, enemy_list(), money, -1, defense)
        for (id_, name, enemies, enemy_list, money, defense) in battle_defs
    ]
    enemy_stats = {name: enemy_list() for (_id, name, _enemies, enemy_list, _money, _defense) in battle_defs}
    palettes = {
        "刘老伯": pal([0.72, 0.62, 0.50], [0.35, 0.30, 0.25], "npc-老人", "褐灰"),
        "张婶": pal([0.78, 0.60, 0.65], [0.40, 0.22, 0.28], "npc-女子", "灰粉"),
        "赵伯": pal([0.55, 0.50, 0.42], [0.25, 0.22, 0.18], "npc-中年", "土褐"),
        "货郎": pal([0.68, 0.58, 0.35], [0.30, 0.20, 0.10], "npc-男子", "赭黄"),
        "老周": pal([0.66, 0.60, 0.52], [0.28, 0.25, 0.20], "npc-老人", "灰褐"),
        "李婶": pal([0.70, 0.58, 0.58], [0.32, 0.20, 0.22], "npc-女子", "暗粉"),
        "老流民": pal([0.62, 0.56, 0.46], [0.26, 0.22, 0.18], "npc-老人", "灰土"),
        "李符": pal([0.85, 0.72, 0.25], [0.30, 0.16, 0.12], "npc-青年", "道黄"),
        "小贩": pal([0.60, 0.55, 0.45], [0.28, 0.22, 0.18], "npc-中年", "土灰"),
        "黄巾督队": pal([1.0, 0.6275, 0.0], [0.50, 0.05, 0.05], "51", "黄暗红"),
        "黄巾力士": pal([0.90, 0.60, 0.10], [0.20, 0.10, 0.40], "51", "黄紫"),
        "黄巾斥候": pal([0.95, 0.70, 0.20], [0.15, 0.25, 0.45], "51", "黄青"),
        "黄巾游骑": pal([0.85, 0.55, 0.20], [0.35, 0.20, 0.10], "51", "黄褐"),
        "黄巾哨长": pal([1.0, 0.6275, 0.0], [0.25, 0.15, 0.30], "51", "黄暗紫"),
        "巡捕兵士": pal([0.42, 0.46, 0.55], [0.12, 0.16, 0.30], "51", "玄青"),
        "狂热道众": pal([0.95, 0.76, 0.20], [0.42, 0.12, 0.10], "51", "黄褐红"),
        "赵大牛": pal([0.4392, 0.8784, 0.4471], [0.4706, 0.251, 0.0], "63", "青灰"),
        "何仪": pal([0.62, 0.56, 0.40], [0.24, 0.16, 0.10], "63", "灰黄"),
        "刘辟": pal([0.55, 0.50, 0.42], [0.22, 0.18, 0.14], "70", "土灰"),
        "乡民": pal([0.60, 0.54, 0.44], [0.26, 0.22, 0.18], "npc-老人", "土褐"),
        "村妇": pal([0.70, 0.58, 0.58], [0.32, 0.20, 0.22], "npc-女子", "暗粉"),
        "老卒": pal([0.58, 0.56, 0.50], [0.24, 0.22, 0.18], "npc-老人", "灰土"),
        "黄巾老兵": pal([0.78, 0.64, 0.38], [0.30, 0.20, 0.12], "npc-老人", "黄褐"),
        "黄巾督军": pal([0.96, 0.58, 0.12], [0.42, 0.10, 0.14], "51", "黄赤"),
        "黄巾术士": pal([0.90, 0.78, 0.30], [0.30, 0.18, 0.34], "51", "黄紫"),
        "黄巾符兵": pal([0.88, 0.72, 0.28], [0.22, 0.26, 0.36], "51", "黄青"),
        "黄巾祭兵": pal([0.92, 0.66, 0.22], [0.34, 0.14, 0.12], "51", "黄暗红"),
        "黄巾亲卫": pal([1.0, 0.56, 0.08], [0.20, 0.12, 0.24], "51", "橙紫"),
        "黄巾悍将": pal([0.86, 0.50, 0.18], [0.28, 0.16, 0.10], "51", "黄褐"),
        "黄巾渠帅": pal([0.94, 0.60, 0.10], [0.18, 0.18, 0.30], "51", "黄蓝"),
        "唐周": pal([0.70, 0.66, 0.56], [0.22, 0.20, 0.30], "51", "暗灰紫"),
        "张牛角": pal([0.82, 0.40, 0.18], [0.20, 0.14, 0.12], "51", "赤褐黑"),
        "张曼成": pal([0.96, 0.62, 0.10], [0.45, 0.12, 0.10], "51", "南阳橙红"),
        "赵弘": pal([0.85, 0.72, 0.20], [0.22, 0.26, 0.20], "51", "橄榄黄"),
        "韩忠": pal([0.90, 0.50, 0.24], [0.36, 0.14, 0.18], "51", "赤褐"),
        "孙夏": pal([0.95, 0.70, 0.15], [0.16, 0.22, 0.42], "51", "琥珀青"),
        "卜己": pal([0.88, 0.76, 0.30], [0.32, 0.18, 0.40], "51", "卜己黄紫"),
        "梁仲宁": pal([0.98, 0.52, 0.08], [0.18, 0.16, 0.18], "51", "橙黑"),
        "黄邵": pal([0.84, 0.78, 0.22], [0.18, 0.34, 0.20], "51", "黄绿"),
        "管亥": pal([0.90, 0.48, 0.16], [0.32, 0.08, 0.10], "51", "管亥暗红"),
        "黄巾大祭酒": pal([0.92, 0.80, 0.36], [0.40, 0.16, 0.42], "51", "金紫"),
        "黄巾神符使": pal([0.86, 0.74, 0.30], [0.18, 0.30, 0.42], "51", "黄蓝"),
        "黄巾飞骑": pal([0.96, 0.60, 0.20], [0.22, 0.24, 0.26], "51", "黄灰"),
        "黄巾盾卫": pal([0.78, 0.58, 0.28], [0.24, 0.20, 0.14], "51", "铜褐"),
    }

    return {
        "characters": characters,
        "equipment": equipment,
        "items": items,
        "battles": battles,
        "enemyStats": enemy_stats,
        "palettes": palettes,
    }


def build_battle_events() -> dict:
    def talk_line(index, name, our, text):
        return {"index": index, "name": name, "our": our, "text": text}

    def be(lines):
        return {
            "events": [{
                "scripts": [{"kind": "talk", "lines": lines}],
                "turn": -1,
                "when": "start",
            }],
            "failedKeepScene": False, "tempTeam": False, "thirds": 0, "withDrawnRate": 0,
        }

    return {
        "黄巾序-流民逃营": be([
            talk_line(-1, "", False, "站住！半夜三更，想溜？"),
            talk_line(1, "", True, "……我本来不想惹事。"),
        ]),
        "黄巾序-道童辞坛": be([
            talk_line(-1, "", False, "拿下这个叛徒！"),
            talk_line(1, "", True, "我只是想把符水送出去……"),
        ]),
        "黄巾序-游侠脱身": be([
            talk_line(-1, "", False, "站住！再跑就放箭了！"),
            talk_line(1, "", True, "那你们可得追得上。"),
        ]),
        "黄巾序-村口游骑": be([
            talk_line(-1, "", False, "识相的把粮食交出来！"),
            talk_line(1, "", True, "楼桑村没你们抢的粮。"),
        ]),
        "黄巾1-官道斥候": be([
            talk_line(-1, "", False, "这小子多管闲事，一起砍了！"),
            talk_line(1, "", True, "两个斥候，也敢在官道上拦人？"),
        ]),
        "黄巾1-前哨哨战": be([
            talk_line(-1, "", False, "什么人？敢闯前哨！"),
            talk_line(2, "", True, "俺张飞来踹营了！"),
        ]),
        "黄巾1-程远志邓茂": be([
            talk_line(-1, "", False, "哪来的乡勇，也敢闯爷爷的营寨！"),
            talk_line(-2, "", False, "程将军，外头好像只有两三个人……"),
            talk_line(2, "", True, "两三个人？足够砍你两个脑袋！"),
        ]),
        "黄巾2-营门守将": be([
            talk_line(-1, "", False, "站住！营门重地，闲人止步！"),
            talk_line(1, "", True, "让开，否则连营门一起拆了。"),
        ]),
        "黄巾2-波才彭脱": be([
            talk_line(-1, "", False, "几个乡勇也敢夜袭我波才的大营？"),
            talk_line(-2, "", False, "波将军，粮道那边也起火了！"),
            talk_line(1, "", True, "今夜就是你们的中军帐。"),
        ]),
        "黄巾3-阳城守卒": be([
            talk_line(-1, "", False, "阳城乃人公将军道场，符水护体，刀枪不入！"),
            talk_line(1, "", True, "装神弄鬼，先破了你们的阵。"),
        ]),
        "黄巾3-张宝妖阵": be([
            talk_line(-1, "", False, "凡人，也敢踏我的坛？黄天在上，刀兵不侵！"),
            talk_line(3, "", True, "符纸挡不住刀，更挡不住人。"),
        ]),
        "黄巾4-祭坛张梁": be([
            talk_line(-1, "", False, "兄长的事业，岂容你们这些蝼蚁践踏！"),
            talk_line(1, "", True, "祭坛的血腥气，今天该散了。"),
        ]),
        "黄巾4-大贤良师张角": be([
            talk_line(-1, "", False, "苍天已死，黄天当立……便是病躯，也轮不到你们放肆。"),
            talk_line(1, "", True, "你烧了那么多村子，该有个了结。"),
        ]),
        "黄巾5-宛城外城": be([
            talk_line(-1, "", False, "宛城已是死地，进来的人一个也别想走！"),
            talk_line(1, "", True, "死地？那就从你这里开条活路。"),
        ]),
        "黄巾5-宛城余烬": be([
            talk_line(-1, "", False, "大贤良师死了，可黄巾的魂没死！要过去，先问过我手里这杆枪！"),
            talk_line(1, "", True, "龚都，放下兵器。这仗已经打完了。"),
        ]),
        "黄巾2-唐周叛众": be([
            talk_line(-1, "", False, "想拿我去领赏？先问过我手里这把符剑！"),
            talk_line(1, "", True, "出卖同门的人，也配谈黄天？"),
        ]),
        "黄巾3-卜己符阵": be([
            talk_line(-1, "", False, "东郡卜己在此！活人入阵，死骨成丹！"),
            talk_line(1, "", True, "拿活人炼符，也敢称太平？"),
        ]),
        "黄巾3-大祭酒伏兵": be([
            talk_line(-1, "", False, "阳城符阵未破，尔等休想离开荒村！"),
            talk_line(1, "", True, "符灯再多，也照不亮你们的退路。"),
        ]),
        "黄巾4-梁仲宁祭卫": be([
            talk_line(-1, "", False, "大贤良师病重，地公将军还在坛上！谁也不许过河！"),
            talk_line(1, "", True, "河都干了，你的援军也过不来。"),
        ]),
        "黄巾4-黄邵援军": be([
            talk_line(-1, "", False, "广宗还没破！汝南黄邵带弟兄来援！"),
            talk_line(1, "", True, "援军？就在这枯河滩上截下你。"),
        ]),
        "黄巾4-张牛角黑山": be([
            talk_line(-1, "", False, "黑山张牛角在此！黄巾未灭，冀州还有我们！"),
            talk_line(1, "", True, "冀州的火，不能再让它烧到村落。"),
        ]),
        "黄巾5-张曼成残部": be([
            talk_line(-1, "", False, "南阳黄巾，起于饥民！今日便用你们的血再祭黄天！"),
            talk_line(-2, "", False, "张帅，赵弘与你同死！"),
            talk_line(1, "", True, "你们的黄天，早被你们自己烧成了焦土。"),
        ]),
        "黄巾5-管亥死士": be([
            talk_line(-1, "", False, "青州管亥在此！宛城还没破，谁也别想过去！"),
            talk_line(-2, "", False, "别跟他们废话，冲出去！"),
            talk_line(1, "", True, "宛城的最后一战，就在此处了结。"),
        ]),
    }


def main():
    metas = {m["level"]: m for m in build_all_maps()}
    scenes = build_events_and_scenes(metas)
    lua = build_lua()
    patch = build_content_patch()
    be = build_battle_events()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    (OUT_DIR / "scenes.json").write_text(json.dumps(scenes, ensure_ascii=False, indent=1), encoding="utf-8")
    (OUT_DIR / "lua.json").write_text(json.dumps(lua, ensure_ascii=False, indent=1), encoding="utf-8")
    (OUT_DIR / "content-patch.json").write_text(json.dumps(patch, ensure_ascii=False, indent=1), encoding="utf-8")
    (OUT_DIR / "battle-events.json").write_text(json.dumps(be, ensure_ascii=False, indent=1), encoding="utf-8")

    # 预览（临时目录，用完清理）
    preview_dir = Path(r"D:\tmp\ka3")
    preview_dir.mkdir(parents=True, exist_ok=True)
    rows = (len(metas) + 4) // 5
    preview = Image.new("RGB", (5 * 480, rows * 360), (30, 30, 30))
    for k, meta in enumerate(metas.values()):
        im = Image.open(MAP_DIR / f"level{meta['level']}.png")
        im.thumbnail((470, 350), Image.NEAREST)
        preview.paste(im, ((k % 5) * 480 + 5, (k // 5) * 360 + 5))
    preview.save(preview_dir / "yt_preview_all.png")
    print("maps built:", [m["level"] for m in metas.values()])
    print("scenes:", len(scenes), "lua:", len(lua), "battles:", len(patch["battles"]))


if __name__ == "__main__":
    main()