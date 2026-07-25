import {
  db, criesTable, usersTable, userBadgesTable, reactionsTable, dropsTable,
  gotaTransactionsTable, userUnlocksTable, cryMysteriesTable, mysteryGuessesTable,
} from "@workspace/db";
import { eq, and, sql, inArray } from "drizzle-orm";
import { computeStreaks, YO_TAMBIEN_ML } from "./tears";
import { safeNotify } from "./gamification";
import { BADGES, BADGES_BY_ID, type BadgeStats } from "./badge-catalog";

// El catálogo puro vive en `badge-catalog.ts`; se reexporta para que el resto
// del servidor siga importando todo desde aquí.
export * from "./badge-catalog";

const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "numeric", hour12: false });
const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
});

function madridInfo(d: Date): { hour: number; month: number; day: number; weekday: string } {
  const hour = parseInt(hourFmt.format(d), 10) % 24;
  const parts = partsFmt.formatToParts(d);
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? "";
  return { hour, month: parseInt(get("month"), 10), day: parseInt(get("day"), 10), weekday: get("weekday") };
}

export async function buildBadgeStats(userId: number): Promise<BadgeStats> {
  const cries = await db.select().from(criesTable).where(eq(criesTable.userId, userId));
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);

  const collabsRespondedRows = await db.select({ id: criesTable.id }).from(criesTable)
    .where(and(eq(criesTable.collaboratorUserId, userId), sql`${criesTable.collaboratorRespondedAt} is not null`));

  const given = await db.select({ kind: reactionsTable.kind, n: sql<number>`count(*)` })
    .from(reactionsTable).where(eq(reactionsTable.userId, userId)).groupBy(reactionsTable.kind);

  const myCryIds = cries.map(c => c.id);
  let receivedTotal = 0, premiumReceived = 0, maxOnOne = 0;
  if (myCryIds.length > 0) {
    const received = await db.select({ targetId: reactionsTable.targetId, kind: reactionsTable.kind, n: sql<number>`count(*)` })
      .from(reactionsTable)
      .where(and(eq(reactionsTable.targetType, "cry"), inArray(reactionsTable.targetId, myCryIds)))
      .groupBy(reactionsTable.targetId, reactionsTable.kind);
    const perCry = new Map<number, number>();
    for (const r of received) {
      const n = Number(r.n);
      receivedTotal += n;
      if (r.kind === "panuelo_seda" || r.kind === "panuelo_oro") premiumReceived += n;
      perCry.set(r.targetId, (perCry.get(r.targetId) ?? 0) + n);
    }
    for (const n of perCry.values()) if (n > maxOnOne) maxOnOne = n;
  }

  const [dropsRow] = await db.select({ n: sql<number>`count(*)` }).from(dropsTable).where(eq(dropsTable.userId, userId));
  const myMysteries = await db.select({ id: cryMysteriesTable.id }).from(cryMysteriesTable).where(eq(cryMysteriesTable.userId, userId));
  const myGuesses = await db.select({ isCorrect: mysteryGuessesTable.isCorrect }).from(mysteryGuessesTable).where(eq(mysteryGuessesTable.userId, userId));

  let fooledMystery = false;
  if (myMysteries.length > 0) {
    const tallies = await db.select({
      mysteryId: mysteryGuessesTable.mysteryId,
      n: sql<number>`count(*)`,
      correct: sql<number>`count(*) filter (where ${mysteryGuessesTable.isCorrect})`,
    }).from(mysteryGuessesTable)
      .where(inArray(mysteryGuessesTable.mysteryId, myMysteries.map(m => m.id)))
      .groupBy(mysteryGuessesTable.mysteryId);
    fooledMystery = tallies.some(t => Number(t.n) >= 3 && Number(t.correct) === 0);
  }

  const [earnedRow] = await db.select({ n: sql<number>`coalesce(sum(${gotaTransactionsTable.amount}) filter (where ${gotaTransactionsTable.amount} > 0), 0)` })
    .from(gotaTransactionsTable).where(eq(gotaTransactionsTable.userId, userId));
  const [spentRow] = await db.select({ n: sql<number>`coalesce(sum(-${gotaTransactionsTable.amount}) filter (where ${gotaTransactionsTable.amount} < 0), 0)` })
    .from(gotaTransactionsTable).where(eq(gotaTransactionsTable.userId, userId));
  const [unlocksRow] = await db.select({ n: sql<number>`count(*)` }).from(userUnlocksTable).where(eq(userUnlocksTable.userId, userId));

  const [yoTambienRow] = myCryIds.length > 0
    ? await db.select({ n: sql<number>`count(*)` }).from(reactionsTable)
        .where(and(eq(reactionsTable.targetType, "cry"), inArray(reactionsTable.targetId, myCryIds), eq(reactionsTable.kind, "yotambien")))
    : [{ n: 0 }];

  const byType: Record<string, number> = {};
  const intensities = new Set<number>();
  const locations = new Set<string>();
  let totalMl = 0, totalMinutes = 0, maxDuration = 0;
  let minDuration: number | null = null;
  let count10 = 0, countLow = 0, sumIntensity = 0, intense8Madrugada = 0;
  let madrugada = 0, altaMadrugada = 0, alba = 0, manana = 0, tarde = 0, noche = 0, horaCero = 0, madrugadaSolo = 0;
  let monday = 0, friday = 0, sunday = 0, weekend = 0, valentine = 0, christmas = 0, newYearEve = 0;
  let photos = 0, collabsCreated = 0, withGeo = 0, linked = 0, alone = 0, accompanied = 0;

  for (const c of cries) {
    const info = madridInfo(c.occurredAt);
    totalMl += c.tearMl ?? 0;
    if (c.durationMinutes != null) {
      totalMinutes += c.durationMinutes;
      if (c.durationMinutes > maxDuration) maxDuration = c.durationMinutes;
      if (minDuration == null || c.durationMinutes < minDuration) minDuration = c.durationMinutes;
    }
    sumIntensity += c.intensity;
    intensities.add(c.intensity);
    if (c.intensity === 10) count10++;
    if (c.intensity <= 2) countLow++;
    if (c.cryType) byType[c.cryType] = (byType[c.cryType] ?? 0) + 1;
    if (info.hour <= 5) madrugada++;
    if (info.hour >= 3 && info.hour <= 5) altaMadrugada++;
    if (info.hour >= 5 && info.hour <= 7) alba++;
    if (info.hour >= 6 && info.hour <= 11) manana++;
    if (info.hour >= 12 && info.hour <= 19) tarde++;
    if (info.hour >= 20) noche++;
    if (info.hour === 0) horaCero++;
    if (info.hour <= 5 && c.wasAlone === true) madrugadaSolo++;
    if (info.hour <= 5 && c.intensity >= 8) intense8Madrugada++;
    if (info.weekday === "Mon") monday++;
    if (info.weekday === "Fri") friday++;
    if (info.weekday === "Sun") sunday++;
    if (info.weekday === "Sat" || info.weekday === "Sun") weekend++;
    if (info.month === 2 && info.day === 14) valentine++;
    if (info.month === 12 && (info.day === 24 || info.day === 25)) christmas++;
    if ((info.month === 12 && info.day === 31) || (info.month === 1 && info.day === 1)) newYearEve++;
    if (c.photoPath) photos++;
    if (c.collaboratorUserId) collabsCreated++;
    if (c.lat != null && c.lng != null) withGeo++;
    if (c.location?.trim()) locations.add(c.location.trim().toLowerCase());
    if (c.relatedCryId != null) linked++;
    if (c.wasAlone === true) alone++;
    if (c.wasAlone === false) accompanied++;
  }
  totalMl += Number(yoTambienRow?.n ?? 0) * YO_TAMBIEN_ML;

  const streaks = computeStreaks(cries.map(c => c.occurredAt), user?.createdAt ?? new Date());

  const reactionsGiven: Record<string, number> = {};
  let reactionsGivenTotal = 0, premiumSent = 0;
  for (const g of given) {
    const n = Number(g.n);
    reactionsGiven[g.kind] = n;
    reactionsGivenTotal += n;
    if (g.kind === "panuelo_seda" || g.kind === "panuelo_oro") premiumSent += n;
  }

  return {
    total: cries.length,
    totalMl: Math.round(totalMl * 10) / 10,
    totalMinutes,
    maxDuration,
    minDuration,
    count10,
    countLow,
    avgIntensity: cries.length ? sumIntensity / cries.length : 0,
    distinctIntensities: intensities.size,
    intense8Madrugada,
    byType,
    typesUsed: Object.keys(byType).length,
    madrugada, altaMadrugada, alba, manana, tarde, noche, horaCero, madrugadaSolo,
    monday, friday, sunday, weekend, valentine, christmas, newYearEve,
    photos, collabsCreated,
    collabsResponded: collabsRespondedRows.length,
    withGeo,
    distinctLocations: locations.size,
    linked, alone, accompanied,
    dryBest: streaks.dryBest,
    monsoonBest: streaks.monsoonBest,
    reactionsGiven, reactionsGivenTotal,
    reactionsReceivedTotal: receivedTotal,
    maxReactionsOnOneCry: maxOnOne,
    premiumSent, premiumReceived,
    drops: Number(dropsRow?.n ?? 0),
    mysteriesCreated: myMysteries.length,
    guessesMade: myGuesses.length,
    correctGuesses: myGuesses.filter(g => g.isCorrect).length,
    fooledMystery,
    gotasEarned: Number(earnedRow?.n ?? 0),
    gotasSpent: Number(spentRow?.n ?? 0),
    unlocks: Number(unlocksRow?.n ?? 0),
  };
}
/* ══════════════════════════════════════════════════════════════
   Evaluación y concesión
   ══════════════════════════════════════════════════════════════ */

export async function awardBadges(userId: number, log?: { error: (obj: unknown, msg?: string) => void }): Promise<string[]> {
  try {
    const unlockedRows = await db.select({ badgeId: userBadgesTable.badgeId })
      .from(userBadgesTable).where(eq(userBadgesTable.userId, userId));
    const unlocked = new Set(unlockedRows.map(r => r.badgeId));
    if (unlocked.size >= BADGES.length) return [];

    const stats = await buildBadgeStats(userId);
    const fresh: string[] = [];
    for (const badge of BADGES) {
      if (unlocked.has(badge.id)) continue;
      let ok = false;
      try { ok = badge.check(stats); } catch { ok = false; }
      if (ok) fresh.push(badge.id);
    }
    if (fresh.length === 0) return [];

    await db.insert(userBadgesTable)
      .values(fresh.map(badgeId => ({ userId, badgeId })))
      .onConflictDoNothing();

    for (const badgeId of fresh) {
      const def = BADGES_BY_ID.get(badgeId)!;
      await safeNotify({
        userId,
        type: "badge_unlocked",
        meta: { badgeId, badgeName: def.name, badgeEmoji: def.emoji },
        log,
      });
    }
    return fresh;
  } catch (err) {
    log?.error({ err }, "awardBadges failed");
    return [];
  }
}
