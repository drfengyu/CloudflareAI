/** 本版更新公告与活动券补偿的唯一配置源。 */
export const KONGMING_RELEASE = {
  version: "0.108.66",
  title: "修复每日签到领取后无法返回与移动端弹窗无法操作虚拟按键",
  items: [
    "每日签到领取后返回：签到面板领取按钮旁新增「返回探索」按钮，所有非根面板标题栏新增可点击「返回」按钮，领取后按钮置灰也能点返回或按 K 回到探索",
    "移动端弹窗虚拟按键恢复：面板 / 弹窗打开时保留 W/A/S/D/J/K 虚拟按键并显示在面板上层，可继续用虚拟方向键操作菜单、J 确认或领取、K 取消返回任何弹窗",
  ],
} as const;

/** 补偿张数：按最新一次公告的更新内容条数发放。 */
export const KONGMING_RELEASE_COMPENSATION_TICKETS = KONGMING_RELEASE.items.length;
