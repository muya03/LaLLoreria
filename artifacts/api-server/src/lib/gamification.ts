import { db, criesTable, reactionsTable, gotaTransactionsTable, notificationsTable, usersTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";

/* ══════════════════════════════════════════════════════════════
   Mililitros de lágrimas (XP)

   Fórmula por lloro:
     ml = (0.6 + 0.14 × intensidad) × min(duración, 240) + 1.5 × intensidad

   - La intensidad marca el "caudal": de 0.74 ml/min (int. 1)
     a 2.0 ml/min (int. 10), más un arranque proporcional.
   - Si no se indica duración se asumen 10 minutos.
   - Cada "Yo también" recibido añade 5 ml extra al lloro.
   ══════════════════════════════════════════════════════════════ */

export const DEFAULT_CRY_MINUTES = 10;
export const MAX_CRY_MINUTES = 240;
export const YO_TAMBIEN_ML = 5;

export function computeTearMl(intensity: number, durationMinutes: number | null | undefined): number {
  const mins = Math.min(Math.max(durationMinutes ?? DEFAULT_CRY_MINUTES, 1), MAX_CRY_MINUTES);
  const ml = (0.6 + 0.14 * intensity) * mins + 1.5 * intensity;
  return Math.round(ml * 10) / 10;
}

/* ── Niveles de deshidratación ── */

export const LEVELS: { name: string; emoji: string; minMl: number }[] = [
  { name: "Llorica Amateur", emoji: "💧", minMl: 0 },
  { name: "Puchero Tímido", emoji: "🥺", minMl: 120 },
  { name: "Ojos Vidriosos", emoji: "🌫️", minMl: 350 },
  { name: "Magdalena", emoji: "🧁", minMl: 800 },
  { name: "Fuente de Suspiros", emoji: "⛲", minMl: 1600 },
  { name: "Corazón Roto", emoji: "💔", minMl: 3000 },
  { name: "Valle de Lágrimas", emoji: "🏞️", minMl: 5500 },
  { name: "Tormenta con Nombre Propio", emoji: "🌩️", minMl: 9000 },
  { name: "Monzón Emocional", emoji: "🌧️", minMl: 15000 },
  { name: "Diluvio Universal", emoji: "🌊", minMl: 25000 },
];

export function levelForMl(ml: number) {
  let index = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (ml >= LEVELS[i].minMl) index = i;
  }
  const current = LEVELS[index];
  const next = LEVELS[index + 1] ?? null;
  const progress = next
    ? Math.min(1, (ml - current.minMl) / (next.minMl - current.minMl))
    : 1;
  return {
    index,
    name: current.name,
    emoji: current.emoji,
    minMl: current.minMl,
    nextName: next?.name ?? null,
    nextMinMl: next?.minMl ?? null,
    progress: Math.round(progress * 1000) / 1000,
  };
}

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

/* ══════════════════════════════════════════════════════════════
   Rachas bipolares (días en Europe/Madrid)
   ══════════════════════════════════════════════════════════════ */

const dayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid",
  year: "numeric", month: "2-digit", day: "2-digit",
});

export function madridDayKey(d: Date): string {
  return dayFmt.format(d); // YYYY-MM-DD
}

function dayKeyToUtcNoon(key: string): number {
  return new Date(`${key}T12:00:00Z`).getTime();
}

function daysBetween(a: string, b: string): number {
  return Math.round((dayKeyToUtcNoon(b) - dayKeyToUtcNoon(a)) / 86_400_000);
}

function shiftDayKey(key: string, days: number): string {
  return new Date(dayKeyToUtcNoon(key) + days * 86_400_000).toISOString().slice(0, 10);
}

export function computeStreaks(cryDates: Date[], userCreatedAt: Date, now = new Date()) {
  const today = madridDayKey(now);
  const createdKey = madridDayKey(userCreatedAt);
  const uniqueDays = Array.from(new Set(cryDates.map(madridDayKey))).sort();

  if (uniqueDays.length === 0) {
    const dry = Math.max(0, daysBetween(createdKey, today));
    return { dryCurrent: dry, dryBest: dry, monsoonCurrent: 0, monsoonBest: 0 };
  }

  // Monzón: días consecutivos llorando
  let monsoonBest = 1;
  let run = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    if (daysBetween(uniqueDays[i - 1], uniqueDays[i]) === 1) run++;
    else run = 1;
    if (run > monsoonBest) monsoonBest = run;
  }

  let monsoonCurrent = 0;
  const last = uniqueDays[uniqueDays.length - 1];
  if (last === today || daysBetween(last, today) === 1) {
    monsoonCurrent = 1;
    let cursor = last;
    for (let i = uniqueDays.length - 2; i >= 0; i--) {
      if (daysBetween(uniqueDays[i], cursor) === 1) { monsoonCurrent++; cursor = uniqueDays[i]; }
      else break;
    }
    // Si hoy aún no ha llorado, la racha sigue "viva" pero cuenta hasta ayer
    if (last !== today && daysBetween(last, today) > 1) monsoonCurrent = 0;
  }

  // Sequía: días completos sin llorar
  const dryCurrent = Math.max(0, daysBetween(last, today) - (last === today ? 0 : 1));
  let dryBest = Math.max(0, daysBetween(createdKey, uniqueDays[0]) - 1, dryCurrent);
  for (let i = 1; i < uniqueDays.length; i++) {
    const gap = daysBetween(uniqueDays[i - 1], uniqueDays[i]) - 1;
    if (gap > dryBest) dryBest = gap;
  }

  return { dryCurrent, dryBest, monsoonCurrent, monsoonBest };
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

export const GOTA_REWARDS = {
  CRY_LOGGED: 10,
  FIRST_CRY_OF_DAY_BONUS: 5,
  PHOTO_ADDED: 5,
  COLLAB_RESPONSE: 10,
  REACTION_GIVEN: 2,
  REACTION_RECEIVED: 3,
  DROP_POSTED: 2,
  MYSTERY_CREATED: 5,
  MYSTERY_GUESS_CORRECT: 15,
  MYSTERY_GUESS_WRONG: 3,
  MYSTERY_OWNER_PER_GUESS: 2,
  PREMIUM_SEDA_RECEIVED: 5,
  PREMIUM_ORO_RECEIVED: 10,
} as const;

export const SHOP_ITEMS: { key: string; name: string; emoji: string; cost: number }[] = [
  { key: "theme_red", name: "Tema Rojo Pasión", emoji: "🌹", cost: 150 },
  { key: "theme_yellow", name: "Tema Amarillo Sol", emoji: "🌻", cost: 150 },
  { key: "theme_green", name: "Tema Verde Esperanza", emoji: "🌿", cost: 150 },
];

export const PREMIUM_REACTION_COSTS: Record<string, number> = {
  panuelo_seda: 25,
  panuelo_oro: 60,
};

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
  }
}
