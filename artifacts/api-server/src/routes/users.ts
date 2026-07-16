import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

const HANDLE_RE = /^[a-z][a-z0-9_]{2,19}$/;

function requireAuth(req: any, res: any, next: any) {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  req.clerkUserId = userId;
  next();
}

// GET /api/users/me
router.get("/me", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await db.select().from(usersTable).where(eq(usersTable.clerkId, req.clerkUserId)).limit(1);
    if (user.length === 0) { res.status(404).json({ error: "User not found. Please complete registration." }); return; }
    res.json(user[0]);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/users/me — update handle and/or name
router.patch("/me", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const { handle, name } = req.body as { handle?: string | null; name?: string | null };

    const current = await db.select().from(usersTable).where(eq(usersTable.clerkId, req.clerkUserId)).limit(1);
    if (current.length === 0) { res.status(404).json({ error: "User not found" }); return; }

    const updates: Partial<{ handle: string | null; name: string }> = {};

    if (handle !== undefined) {
      if (handle !== null) {
        const normalized = handle.trim().toLowerCase();
        if (!HANDLE_RE.test(normalized)) {
          res.status(400).json({ error: "El handle debe tener 3-20 caracteres, empezar por letra y solo contener letras minúsculas, números y guiones bajos." });
          return;
        }
        const taken = await db.select({ id: usersTable.id }).from(usersTable)
          .where(eq(usersTable.handle, normalized)).limit(1);
        if (taken.length > 0 && taken[0].id !== current[0].id) {
          res.status(409).json({ error: "Este @handle ya está en uso. Prueba con otro." });
          return;
        }
        updates.handle = normalized;
      } else {
        updates.handle = null;
      }
    }

    if (name && name.trim()) {
      updates.name = name.trim();
    }

    if (Object.keys(updates).length === 0) {
      res.json(current[0]);
      return;
    }

    const updated = await db.update(usersTable).set(updates).where(eq(usersTable.clerkId, req.clerkUserId)).returning();
    res.json(updated[0]);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/users/check-handle?handle=foo
router.get("/check-handle", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const raw = (req.query.handle as string | undefined) ?? "";
    const handle = raw.trim().toLowerCase();

    if (!HANDLE_RE.test(handle)) {
      res.json({ available: false, suggestion: null });
      return;
    }

    const current = await db.select({ id: usersTable.id }).from(usersTable)
      .where(eq(usersTable.clerkId, req.clerkUserId)).limit(1);

    const taken = await db.select({ id: usersTable.id }).from(usersTable)
      .where(eq(usersTable.handle, handle)).limit(1);

    const isSelf = taken.length > 0 && current.length > 0 && taken[0].id === current[0].id;
    const available = taken.length === 0 || isSelf;

    let suggestion: string | null = null;
    if (!available) {
      for (let i = 1; i <= 99; i++) {
        const candidate = `${handle}${i}`;
        if (candidate.length <= 20) {
          const conflict = await db.select({ id: usersTable.id }).from(usersTable)
            .where(eq(usersTable.handle, candidate)).limit(1);
          if (conflict.length === 0) { suggestion = candidate; break; }
        }
      }
    }

    res.json({ available, suggestion });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/users/sync — upsert user from Clerk session
router.post("/sync", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const clerkId = req.clerkUserId;
    const { name, email, imageUrl } = req.body;
    if (!name || !email) { res.status(400).json({ error: "name and email required" }); return; }

    const existing = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId)).limit(1);
    if (existing.length > 0) {
      const updated = await db.update(usersTable)
        .set({ name, email, ...(imageUrl !== undefined ? { imageUrl } : {}) })
        .where(eq(usersTable.clerkId, clerkId))
        .returning();
      res.json(updated[0]);
      return;
    }
    const created = await db.insert(usersTable).values({ clerkId, name, email, imageUrl: imageUrl ?? null }).returning();
    res.status(201).json(created[0]);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/users
router.get("/", async (req, res): Promise<void> => {
  try {
    const users = await db.select().from(usersTable).orderBy(usersTable.createdAt);
    res.json(users);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/users/:userId
router.get("/:userId", async (req, res): Promise<void> => {
  try {
    const id = parseInt(req.params.userId);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid userId" }); return; }
    const user = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
    if (user.length === 0) { res.status(404).json({ error: "User not found" }); return; }
    res.json(user[0]);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
