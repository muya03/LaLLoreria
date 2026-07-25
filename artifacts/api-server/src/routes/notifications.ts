import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { db, notificationsTable, usersTable } from "@workspace/db";
import { eq, desc, and, isNull } from "drizzle-orm";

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

// GET /api/notifications
router.get("/", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }

    const rows = await db.select({
      id: notificationsTable.id,
      userId: notificationsTable.userId,
      actorUserId: notificationsTable.actorUserId,
      actorName: usersTable.name,
      actorImageUrl: usersTable.imageUrl,
      type: notificationsTable.type,
      cryId: notificationsTable.cryId,
      meta: notificationsTable.meta,
      readAt: notificationsTable.readAt,
      createdAt: notificationsTable.createdAt,
    }).from(notificationsTable)
      .leftJoin(usersTable, eq(notificationsTable.actorUserId, usersTable.id))
      .where(eq(notificationsTable.userId, dbUser.id))
      .orderBy(desc(notificationsTable.createdAt))
      .limit(50);

    res.json(rows);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/notifications/mark-read
router.post("/mark-read", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }

    await db.update(notificationsTable)
      .set({ readAt: new Date() })
      .where(and(eq(notificationsTable.userId, dbUser.id), isNull(notificationsTable.readAt)));

    res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
