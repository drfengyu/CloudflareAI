import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db, d1Run } from "@/lib/db/d1-http";
import { kongmingSaves } from "@/lib/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SLOT_BYTES = 512 * 1024;
const SLOT_COUNT = 3;

let ensureTablePromise: Promise<void> | null = null;

/** 线上尚未手动执行迁移 030 时，首个云存档请求自动补建表（幂等，失败后下次重试）。 */
function ensureKongmingSavesTable(): Promise<void> {
  if (!ensureTablePromise) {
    ensureTablePromise = d1Run(
      `CREATE TABLE IF NOT EXISTS kongming_save (
        userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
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
    const rows = await db
      .select()
      .from(kongmingSaves)
      .where(eq(kongmingSaves.userId, userId))
      .all();
    const slots: Record<string, unknown> = {};
    for (const row of rows) {
      try {
        const save = JSON.parse(row.payload);
        if (validSavePayload(save)) {
          slots[String(row.slot)] = save;
        }
      } catch {
        // 单个损坏槽位忽略，其余槽位仍可同步。
      }
    }
    return NextResponse.json({ slots });
  } catch (error) {
    console.error("[kongming] load cloud saves failed:", error);
    return NextResponse.json({ error: "Failed to load cloud saves" }, { status: 500 });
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
    await db
      .insert(kongmingSaves)
      .values({ userId, slot, payload, savedAt, updatedAt: now })
      .onConflictDoUpdate({
        target: [kongmingSaves.userId, kongmingSaves.slot],
        set: { payload, savedAt, updatedAt: now },
      });
    return NextResponse.json({ ok: true, slot, savedAt });
  } catch (error) {
    console.error("[kongming] save cloud save failed:", error);
    return NextResponse.json({ error: "Failed to save cloud save" }, { status: 500 });
  }
}