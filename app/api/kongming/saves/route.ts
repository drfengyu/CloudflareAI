import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { d1All, d1Run } from "@/lib/db/d1-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SLOT_BYTES = 512 * 1024;
const SLOT_COUNT = 3;

let ensureTablePromise: Promise<void> | null = null;

/** 线上尚未手动执行迁移 030 时，首个云存档请求自动补建表（幂等，失败后下次重试）。 */
function ensureKongmingSavesTable(): Promise<void> {
  if (!ensureTablePromise) {
    // 不挂 user(id) 外键：线上 D1 的 user 表命名/迁移状态偶有差异，而外键并不是
    // 云存档同步的必要条件；去掉后可避免建表报错导致整个同步接口 500。
    ensureTablePromise = d1Run(
      `CREATE TABLE IF NOT EXISTS kongming_save (
        userId TEXT NOT NULL,
        slot INTEGER NOT NULL,
        payload TEXT NOT NULL,
        savedAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL,
        PRIMARY KEY (userId, slot)
      )`,
    )
      .then(() => undefined)
      .catch((error) => {
        ensureTablePromise = null;
        throw error;
      });
  }
  return ensureTablePromise;
}

function parseSlot(value: unknown): number | null {
  const slot = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(slot) || slot < 0 || slot >= SLOT_COUNT) return null;
  return slot;
}

function validSavePayload(save: unknown): save is { savedAt: number; [key: string]: unknown } {
  if (!save || typeof save !== "object" || Array.isArray(save)) return false;
  const record = save as Record<string, unknown>;
  const savedAt = Number(record.savedAt);
  if (!Number.isFinite(savedAt) || savedAt <= 0) return false;
  if (!Array.isArray(record.party)) return false;
  if (typeof record.sceneName !== "string" || typeof record.sceneLevel !== "number") return false;
  return true;
}

/** GET /api/kongming/saves - 当前账号的 3 个诸葛孔明传云存档槽位 */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureKongmingSavesTable();
    const rows = await d1All<{ slot: number; payload: string }>(
      "SELECT slot, payload FROM kongming_save WHERE userId = ? ORDER BY slot",
      [userId],
    );
    const slots: Record<string, unknown> = {};
    for (const row of rows) {
      try {
        const save = JSON.parse(row.payload) as Record<string, unknown>;
        // 读取侧放宽旧版 / 手改云档：只要 savedAt 与场景等级可用就返回，缺字段由客户端
        // loadSave 统一补齐；否则这些槽位会被静默丢弃，表现为“云存档没有同步过来”。
        if (save && typeof save === "object" && !Array.isArray(save)
          && Number.isFinite(Number(save.savedAt)) && Number.isFinite(Number(save.sceneLevel))) {
          slots[String(row.slot)] = save;
        }
      } catch {
        // 单个损坏槽位忽略，其余槽位仍可同步。
      }
    }
    return NextResponse.json({ slots });
  } catch (error) {
    console.error("[kongming] load cloud saves failed:", error);
    return NextResponse.json(
      { error: "Failed to load cloud saves", detail: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}

/** PUT /api/kongming/saves - 写入当前账号的某个槽位 */
export async function PUT(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const record = (body && typeof body === "object" && !Array.isArray(body) ? body : null) as
    | { slot?: unknown; save?: unknown }
    | null;
  const slot = parseSlot(record?.slot);
  if (slot === null) {
    return NextResponse.json({ error: "slot must be 0, 1 or 2" }, { status: 400 });
  }
  if (!validSavePayload(record?.save)) {
    return NextResponse.json({ error: "Invalid save payload" }, { status: 400 });
  }

  const payload = JSON.stringify(record!.save);
  if (Buffer.byteLength(payload, "utf8") > MAX_SLOT_BYTES) {
    return NextResponse.json({ error: "Save payload too large" }, { status: 413 });
  }

  const savedAt = Math.trunc(Number(record!.save.savedAt));
  const now = Date.now();
  try {
    await ensureKongmingSavesTable();
    // 直接用原始写入拿 D1 meta.changes；drizzle sqlite-proxy 的 INSERT 会被
    // 包装成只读查询路径，且拿不到写入回执，容易在 5 秒读超时后误报同步失败。
    const write = await d1Run(
      `INSERT INTO kongming_save (userId, slot, payload, savedAt, updatedAt)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(userId, slot) DO UPDATE SET
         payload = excluded.payload,
         savedAt = excluded.savedAt,
         updatedAt = excluded.updatedAt
       WHERE excluded.savedAt >= kongming_save.savedAt`,
      [userId, slot, payload, savedAt, now],
    );
    return NextResponse.json({ ok: true, slot, savedAt, ignored: write.changes === 0 });
  } catch (error) {
    console.error("[kongming] save cloud save failed:", error);
    return NextResponse.json(
      { error: "Failed to save cloud save", detail: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}