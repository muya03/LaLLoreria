import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable, userBadgesTable, gotaTransactionsTable, userUnlocksTable } from "@workspace/db";
import { eq, desc, inArray } from "drizzle-orm";
import { getTotalMl, levelForMl, getStreaksForUser, getGotaBalance, addGotas, SHOP_ITEMS, LEVELS } from "../lib/gamification";
import { BADGES, BADGES_BY_ID } from "../lib/badges";

const router: IRouter = Router();

function requireAuth(req: any, res: any, next: any) {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  req.clerkUserId = userId;
  next();
}

async function getDbUser(clerkId: string) {
  const users = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId)).limit(1);
  return users[0] ?? null;
}

function parseFeatured(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string").slice(0, 3) : [];
  } catch { return []; }
}

function resolveFeatured(ids: string[]) {
  return ids
    .map(id => BADGES_BY_ID.get(id))
    .filter((b): b is NonNullable<typeof b> => !!b)
    .map(b => ({ id: b.id, name: b.name, emoji: b.emoji }));
}

// GET /api/gamification/summary?userId=
router.get("/summary", async (req: any, res): Promise<void> => {
  try {
    let targetId: number | null = req.query.userId ? parseInt(req.query.userId as string) : null;

    const auth = getAuth(req);
    const clerkId = auth?.sessionClaims?.userId || auth?.userId;
    let me = null;
    if (clerkId) me = await getDbUser(clerkId as string);
    if (!targetId) {
      if (!me) { res.status(401).json({ error: "Unauthorized" }); return; }
      targetId = me.id;
    }

    const [target] = await db.select().from(usersTable).where(eq(usersTable.id, targetId)).limit(1);
    if (!target) { res.status(404).json({ error: "User not found" }); return; }

    const totalMl = await getTotalMl(targetId);
    const streaks = await getStreaksForUser(targetId);
    const badgeRows = await db.select({ badgeId: userBadgesTable.badgeId })
      .from(userBadgesTable).where(eq(userBadgesTable.userId, targetId));

    const isSelf = me?.id === targetId;

    res.json({
      userId: targetId,
      totalMl,
      level: levelForMl(totalMl),
      streaks,
      badgesUnlocked: badgeRows.length,
      badgesTotal: BADGES.length,
      featuredBadges: resolveFeatured(parseFeatured(target.featuredBadges)),
      gotas: isSelf ? await getGotaBalance(targetId) : null,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/gamification/badges?userId=
router.get("/badges", async (req: any, res): Promise<void> => {
  try {
    let targetId: number | null = req.query.userId ? parseInt(req.query.userId as string) : null;
    if (!targetId) {
      const auth = getAuth(req);
      const clerkId = auth?.sessionClaims?.userId || auth?.userId;
      const me = clerkId ? await getDbUser(clerkId as string) : null;
      targetId = me?.id ?? null;
    }

    const unlockedMap = new Map<string, Date>();
    if (targetId) {
      const rows = await db.select().from(userBadgesTable).where(eq(userBadgesTable.userId, targetId));
      for (const r of rows) unlockedMap.set(r.badgeId, r.unlockedAt);
    }

    res.json(BADGES.map(b => ({
      id: b.id,
      name: b.name,
      description: b.description,
      emoji: b.emoji,
      category: b.category,
      unlockedAt: unlockedMap.get(b.id) ?? null,
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PUT /api/gamification/featured-badges
router.put("/featured-badges", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const badgeIds = Array.isArray(req.body?.badgeIds)
      ? (req.body.badgeIds as unknown[]).filter((x): x is string => typeof x === "string")
      : null;
    if (!badgeIds || badgeIds.length > 3) {
      res.status(400).json({ error: "badgeIds debe ser un array de hasta 3 insignias" }); return;
    }

    const unlocked = await db.select({ badgeId: userBadgesTable.badgeId })
      .from(userBadgesTable).where(eq(userBadgesTable.userId, me.id));
    const unlockedSet = new Set(unlocked.map(r => r.badgeId));
    for (const id of badgeIds) {
      if (!BADGES_BY_ID.has(id)) { res.status(400).json({ error: `Insignia desconocida: ${id}` }); return; }
      if (!unlockedSet.has(id)) { res.status(400).json({ error: "Solo puedes destacar insignias desbloqueadas" }); return; }
    }

    await db.update(usersTable).set({ featuredBadges: JSON.stringify(badgeIds) }).where(eq(usersTable.id, me.id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/gamification/featured?userIds=1,2,3
router.get("/featured", async (req: any, res): Promise<void> => {
  try {
    const raw = (req.query.userIds as string | undefined) ?? "";
    const ids = raw.split(",").map(s => parseInt(s.trim())).filter(n => Number.isInteger(n));
    if (ids.length === 0) { res.json([]); return; }

    const rows = await db.select({ id: usersTable.id, featuredBadges: usersTable.featuredBadges })
      .from(usersTable).where(inArray(usersTable.id, ids.slice(0, 100)));

    res.json(rows.map(r => ({
      userId: r.id,
      badges: resolveFeatured(parseFeatured(r.featuredBadges)),
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/gamification/gotas
router.get("/gotas", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const balance = await getGotaBalance(me.id);
    const transactions = await db.select({
      id: gotaTransactionsTable.id,
      amount: gotaTransactionsTable.amount,
      reason: gotaTransactionsTable.reason,
      createdAt: gotaTransactionsTable.createdAt,
    }).from(gotaTransactionsTable)
      .where(eq(gotaTransactionsTable.userId, me.id))
      .orderBy(desc(gotaTransactionsTable.createdAt))
      .limit(20);

    res.json({ balance, transactions });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/gamification/shop
router.get("/shop", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const owned = await db.select({ itemKey: userUnlocksTable.itemKey })
      .from(userUnlocksTable).where(eq(userUnlocksTable.userId, me.id));
    const ownedSet = new Set(owned.map(r => r.itemKey));

    res.json({
      balance: await getGotaBalance(me.id),
      items: SHOP_ITEMS.map(i => ({ ...i, owned: ownedSet.has(i.key) })),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/gamification/shop/unlock
router.post("/shop/unlock", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const itemKey = typeof req.body?.itemKey === "string" ? req.body.itemKey : null;
    const item = SHOP_ITEMS.find(i => i.key === itemKey);
    if (!item) { res.status(400).json({ error: "Artículo desconocido" }); return; }

    const mine = await db.select({ itemKey: userUnlocksTable.itemKey }).from(userUnlocksTable)
      .where(eq(userUnlocksTable.userId, me.id));
    if (mine.some(r => r.itemKey === item.key)) {
      res.json({ ok: true, balance: await getGotaBalance(me.id) }); return;
    }

    const balance = await getGotaBalance(me.id);
    if (balance < item.cost) {
      res.status(400).json({ error: `Te faltan ${item.cost - balance} gotas para desbloquear ${item.name}` });
      return;
    }

    await db.insert(userUnlocksTable).values({ userId: me.id, itemKey: item.key }).onConflictDoNothing();
    await addGotas(me.id, -item.cost, `desbloqueo:${item.key}`);

    const { awardBadges } = await import("../lib/badges");
    await awardBadges(me.id, req.log);

    res.json({ ok: true, balance: await getGotaBalance(me.id) });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Exponer niveles por si el cliente los quiere pintar completos algún día
export { LEVELS };
export default router;
