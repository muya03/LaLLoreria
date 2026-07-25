import { db, criesTable, reactionsTable, gotaTransactionsTable, notificationsTable, usersTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { computeStreaks, YO_TAMBIEN_ML } from "./tears";

// La lógica pura (fórmula de ml, niveles, rachas, tarifas) vive en `tears.ts`
// y se reexporta aquí para que el resto del servidor tenga un único import.
export * from "./tears";

/* ── Total de ml de un usuario ── */

export async function getTotalMl(userId: number): Promise<number> {
  const [mlRow] = await db
    .select({ total: sql<number>`coalesce(sum(${criesTable.tearMl}), 0)` })
    .from(criesTable)
    .where(eq(criesTable.userId, userId));

  const [bonusRow] = await db
    .select({ n: sql<number>`count(*)` })
    .from(reactionsTable)
    .innerJoin(criesTable, and(
      eq(reactionsTable.targetType, "cry"),
      eq(reactionsTable.targetId, criesTable.id),
    ))
    .where(and(eq(criesTable.userId, userId), eq(reactionsTable.kind, "yotambien")));

  const total = Number(mlRow?.total ?? 0) + Number(bonusRow?.n ?? 0) * YO_TAMBIEN_ML;
  return Math.round(total * 10) / 10;
}

export async function getStreaksForUser(userId: number) {
  const rows = await db.select({ occurredAt: criesTable.occurredAt })
    .from(criesTable).where(eq(criesTable.userId, userId));
  const [u] = await db.select({ createdAt: usersTable.createdAt })
    .from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  return computeStreaks(rows.map(r => r.occurredAt), u?.createdAt ?? new Date());
}

/* ══════════════════════════════════════════════════════════════
   Gotas (moneda virtual)
   ══════════════════════════════════════════════════════════════ */

export async function getGotaBalance(userId: number): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${gotaTransactionsTable.amount}), 0)` })
    .from(gotaTransactionsTable)
    .where(eq(gotaTransactionsTable.userId, userId));
  return Number(row?.total ?? 0);
}

export async function addGotas(userId: number, amount: number, reason: string): Promise<void> {
  if (amount === 0) return;
  await db.insert(gotaTransactionsTable).values({ userId, amount, reason });
}

/** Añade gotas solo si no existe ya una transacción con esa misma reason para el usuario. */
export async function addGotasOnce(userId: number, amount: number, reason: string): Promise<boolean> {
  const existing = await db.select({ id: gotaTransactionsTable.id })
    .from(gotaTransactionsTable)
    .where(and(eq(gotaTransactionsTable.userId, userId), eq(gotaTransactionsTable.reason, reason)))
    .limit(1);
  if (existing.length > 0) return false;
  await db.insert(gotaTransactionsTable).values({ userId, amount, reason });
  return true;
}

/* ── Notificaciones (no deben romper la operación principal) ── */

export async function safeNotify(opts: {
  userId: number;
  actorUserId?: number | null;
  type: string;
  cryId?: number | null;
  meta?: Record<string, unknown>;
  log?: { error: (obj: unknown, msg?: string) => void };
}): Promise<void> {
  try {
    await db.insert(notificationsTable).values({
      userId: opts.userId,
      actorUserId: opts.actorUserId ?? null,
      type: opts.type,
      cryId: opts.cryId ?? null,
      meta: opts.meta ? JSON.stringify(opts.meta) : null,
    });
  } catch (err) {
    opts.log?.error({ err }, "Failed to create notification");
    return;
  }

  // Web Push: no debe bloquear ni romper la operación principal
  try {
    const { pushForNotification } = await import("./push");
    await pushForNotification(opts);
  } catch (err) {
    opts.log?.error({ err }, "Failed to send push notification");
  }
}
