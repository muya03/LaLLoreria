import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable, pushSubscriptionsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { vapidPublicKey, isPushConfigured, sendPushToUser } from "../lib/push";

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

// GET /api/push/public-key — el frontend la necesita para suscribirse
router.get("/public-key", async (_req, res): Promise<void> => {
  res.json({ publicKey: isPushConfigured() ? vapidPublicKey() : null });
});

// POST /api/push/subscribe
router.post("/subscribe", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const { endpoint, keys } = req.body ?? {};
    const p256dh = keys?.p256dh;
    const auth = keys?.auth;
    if (typeof endpoint !== "string" || typeof p256dh !== "string" || typeof auth !== "string") {
      res.status(400).json({ error: "Suscripción inválida" }); return;
    }

    await db.insert(pushSubscriptionsTable).values({
      userId: me.id,
      endpoint,
      p256dh,
      auth,
      userAgent: typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"].slice(0, 300) : null,
    }).onConflictDoUpdate({
      target: pushSubscriptionsTable.endpoint,
      set: { userId: me.id, p256dh, auth },
    });

    res.status(201).json({ ok: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/push/unsubscribe
router.post("/unsubscribe", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const endpoint = typeof req.body?.endpoint === "string" ? req.body.endpoint : null;
    if (!endpoint) { res.status(400).json({ error: "Falta el endpoint" }); return; }

    await db.delete(pushSubscriptionsTable).where(and(
      eq(pushSubscriptionsTable.endpoint, endpoint),
      eq(pushSubscriptionsTable.userId, me.id),
    ));
    res.json({ ok: true });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/push/test — envía una notificación de prueba a mis dispositivos
router.post("/test", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const sent = await sendPushToUser(me.id, {
      title: "💧 La Llorería",
      body: "Las notificaciones funcionan. Aquí estamos cuando toque llorar.",
      url: "/dashboard",
      tag: "test",
    }, req.log);

    res.json({ ok: true, sent });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
