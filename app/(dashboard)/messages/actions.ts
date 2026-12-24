"use server";

import { requireUser } from "@/lib/usage/meter";
import {
  MESSAGE_PAGE_SIZE,
  claimAllMessages,
  claimMessage,
  deleteMessage,
  listMessages,
  readMessage,
  type Attachment,
  type InboxFilter,
  type MessageDetail,
  type MessagePreview,
} from "@/lib/message/messages";

export type InboxPage = {
  rows: MessagePreview[];
  total: number;
  totalPages: number;
  page: number;
};

const FILTERS: InboxFilter[] = ["all", "unread", "claimable"];

/** 收件箱某一页（局部刷新，不改 URL）。 */
export async function loadInbox(filter: InboxFilter, page: number): Promise<InboxPage> {
  const userId = await requireUser();
  const safeFilter = FILTERS.includes(filter) ? filter : "all";
  const { rows, total } = await listMessages(userId, safeFilter, page);
  return {
    rows,
    total,
    page: Math.max(1, Math.trunc(page) || 1),
    totalPages: Math.max(1, Math.ceil(total / MESSAGE_PAGE_SIZE)),
  };
}

/** 打开一封：服务端顺手标记已读，返回正文与附件。 */
export async function openMessage(id: string): Promise<MessageDetail | null> {
  const userId = await requireUser();
  return readMessage(userId, id);
}

export async function claimAttachment(
  id: string,
): Promise<{ ok: true; attachment: Attachment; note: string } | { ok: false; error: string }> {
  const userId = await requireUser();
  try {
    const { attachment, note } = await claimMessage(userId, id);
    return { ok: true, attachment, note };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "领取失败" };
  }
}

function formatClaimNumber(value: number) {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/** 把批量领取到的附件汇总成「120 cr、2 张活动券、孔明券 ×1」这样的一句提示。 */
function summarizeClaimedAttachments(attachments: Attachment[]) {
  let credits = 0;
  let tempCredits = 0;
  let ticketCount = 0;
  let redemptions = 0;
  const coupons = new Map<string, { tickets: number; credits: number }>();
  const items = new Map<string, number>();

  for (const attachment of attachments) {
    switch (attachment.kind) {
      case "credits":
        credits += Number(attachment.credits) || 0;
        break;
      case "temp_credits":
        tempCredits += Number(attachment.credits) || 0;
        break;
      case "tickets":
        ticketCount += Number(attachment.count) || 0;
        break;
      case "coupon": {
        const name = attachment.couponName?.trim() || "活动券";
        const prev = coupons.get(name) ?? { tickets: 0, credits: 0 };
        prev.tickets += Number(attachment.tickets) || 0;
        prev.credits += Number(attachment.credits) || 0;
        coupons.set(name, prev);
        break;
      }
      case "redemption":
        redemptions += 1;
        break;
      case "item": {
        const label = attachment.label?.trim() || "物品";
        items.set(label, (items.get(label) ?? 0) + 1);
        break;
      }
    }
  }

  const parts: string[] = [];
  if (credits > 0) parts.push(`${formatClaimNumber(credits)} cr`);
  if (tempCredits > 0) parts.push(`${formatClaimNumber(tempCredits)} tcr`);
  if (ticketCount > 0) parts.push(`${ticketCount} 张活动券`);
  for (const [name, value] of coupons) {
    if (value.tickets > 0) parts.push(`${name} ×${value.tickets}`);
    else if (value.credits > 0) parts.push(`${name} ${formatClaimNumber(value.credits)} cr`);
  }
  if (redemptions > 0) parts.push(`${redemptions} 个兑换码`);
  for (const [label, count] of items) {
    parts.push(count > 1 ? `${label} ×${count}` : label);
  }
  return parts.join("、");
}

/** 顶栏铃铛「一键领取」：领取全部未领取的附件奖励并返回获得物品汇总。 */
export async function claimAllAttachments(): Promise<
  | { ok: true; claimedCount: number; failedCount: number; message: string }
  | { ok: false; error: string }
> {
  const userId = await requireUser();
  try {
    const { claimed, failed } = await claimAllMessages(userId);
    if (claimed.length === 0 && failed.length === 0) {
      return { ok: false, error: "没有可领取的附件奖励" };
    }
    const summary = summarizeClaimedAttachments(claimed.map((row) => row.attachment));
    const parts: string[] = [];
    if (claimed.length > 0) {
      parts.push(
        summary
          ? `已领取 ${claimed.length} 封站内信，获得 ${summary}`
          : `已领取 ${claimed.length} 封站内信附件`,
      );
    } else {
      parts.push("本次没有领取成功的附件");
    }
    if (failed.length > 0) {
      parts.push(`${failed.length} 封暂未领取：${failed[0].error}`);
    }
    return {
      ok: true,
      claimedCount: claimed.length,
      failedCount: failed.length,
      message: parts.join("；"),
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "一键领取失败" };
  }
}

export async function removeMessage(id: string): Promise<boolean> {
  const userId = await requireUser();
  return deleteMessage(userId, id);
}
