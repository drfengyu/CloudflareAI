import { NextResponse } from "next/server";
import { tryDeliverKongmingReleaseToAll } from "@/lib/kongming/release-delivery";

/**
 * 孔明传版本更新补偿的定时兜底：给还没收到本版站内信的账号批量补齐。
 *
 * 主动作在用户登录（`app/(dashboard)/layout.tsx` 的 `after()`）时就完成了，
 * 这里只负责覆盖长期不登录的账号。活动没开启时安静跳过。
 *
 * 触发：Vercel Cron（见 vercel.json，每天 05:00 UTC），也可带
 * `Authorization: Bearer $CRON_SECRET` 手动调用。
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await tryDeliverKongmingReleaseToAll();
    if (!summary) {
      return NextResponse.json({
        success: true,
        skipped: "activity-closed",
        timestamp: new Date().toISOString(),
      });
    }
    return NextResponse.json({ success: true, ...summary, timestamp: new Date().toISOString() });
  } catch (err) {
    console.error("[cron/kongming-release] failed", err);
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "unknown" },
      { status: 500 },
    );
  }
}
