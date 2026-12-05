/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.10",
  title: "诸葛孔明传 v0.108.10 更新：渡口泊船与行船帧序",
  items: [
    "按原版 NPC.MoveSprites 切片重排船帧：0/1 朝下、2/3 朝上、4/5 朝左、6/7 朝右，修掉向西航行时船头左右来回甩",
    "纵向开船改回原版正视两帧，上下航行也有划水动画，不再用「侧视 + 垂直镜像」冒充",
    "渡口泊船改回原版默认朝下、2 格大小、0.6 秒待机换帧，压住岸线木质标柱，与陆地接壤",
    "渡口不再叠出两条船：跳过 fieldEvents 对同一「船」素材的通用 NPC 绘制",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
