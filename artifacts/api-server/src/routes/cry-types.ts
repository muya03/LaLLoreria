import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable, userCryTypesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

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

// GET /api/cry-types
router.get("/", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }
    const types = await db.select().from(userCryTypesTable)
      .where(eq(userCryTypesTable.userId, dbUser.id))
      .orderBy(userCryTypesTable.createdAt);
    res.json(types);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/cry-types
router.post("/", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }
    const { name } = req.body;
    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({ error: "name is required" }); return;
    }
    const trimmed = name.trim().slice(0, 50);
    const created = await db.insert(userCryTypesTable)
      .values({ userId: dbUser.id, name: trimmed })
      .returning();
    res.status(201).json(created[0]);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/cry-types/:id
router.delete("/:id", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }
    await db.delete(userCryTypesTable)
      .where(and(eq(userCryTypesTable.id, id), eq(userCryTypesTable.userId, dbUser.id)));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
