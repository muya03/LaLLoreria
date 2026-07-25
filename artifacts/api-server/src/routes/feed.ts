import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable, criesTable, dropsTable, reactionsTable, cryMysteriesTable, mysteryGuessesTable } from "@workspace/db";
import { eq, and, desc, inArray } from "drizzle-orm";
import { addGotasOnce, safeNotify, getGotaBalance, addGotas, GOTA_REWARDS, PREMIUM_REACTION_COSTS } from "../lib/gamification";
import { awardBadges } from "../lib/badges";

const router: IRouter = Router();

const FREE_KINDS = ["panuelo", "abrazo", "yotambien"];
const PREMIUM_KINDS = Object.keys(PREMIUM_REACTION_COSTS);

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

/* ── GET /api/feed — El Rincón del Charco ── */
router.get("/feed", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const limit = Math.min(parseInt(req.query.limit as string) || 30, 100);
    const offset = parseInt(req.query.offset as string) || 0;

    const cries = await db.select({
      id: criesTable.id,
      userId: criesTable.userId,
      userName: usersTable.name,
      userHandle: usersTable.handle,
      userImageUrl: usersTable.imageUrl,
      intensity: criesTable.intensity,
      cryType: criesTable.cryType,
      reason: criesTable.reason,
      photoPath: criesTable.photoPath,
      occurredAt: criesTable.occurredAt,
      tearMl: criesTable.tearMl,
      collaboratorUserId: criesTable.collaboratorUserId,
      createdAt: criesTable.createdAt,
    }).from(criesTable)
      .innerJoin(usersTable, eq(criesTable.userId, usersTable.id))
      .orderBy(desc(criesTable.createdAt))
      .limit(limit + offset);

    const drops = await db.select({
      id: dropsTable.id,
      userId: dropsTable.userId,
      userName: usersTable.name,
      userHandle: usersTable.handle,
      userImageUrl: usersTable.imageUrl,
      content: dropsTable.content,
      createdAt: dropsTable.createdAt,
    }).from(dropsTable)
      .innerJoin(usersTable, eq(dropsTable.userId, usersTable.id))
      .orderBy(desc(dropsTable.createdAt))
      .limit(limit + offset);

    type Item = Record<string, unknown> & { kind: "cry" | "drop"; id: number; createdAt: Date };
    const merged: Item[] = [
      ...cries.map(c => ({ kind: "cry" as const, ...c })),
      ...drops.map(d => ({ kind: "drop" as const, ...d })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(offset, offset + limit);

    const cryIds = merged.filter(i => i.kind === "cry").map(i => i.id);
    const dropIds = merged.filter(i => i.kind === "drop").map(i => i.id);

    const reactionRows = (cryIds.length > 0 || dropIds.length > 0)
      ? await db.select().from(reactionsTable).where(
          cryIds.length > 0 && dropIds.length > 0
            ? and(inArray(reactionsTable.targetId, [...new Set([...cryIds, ...dropIds])]))
            : inArray(reactionsTable.targetId, cryIds.length > 0 ? cryIds : dropIds)
        )
      : [];

    const mysteries = cryIds.length > 0
      ? await db.select().from(cryMysteriesTable).where(inArray(cryMysteriesTable.cryId, cryIds))
      : [];
    const mysteryIds = mysteries.map(m => m.id);
    const guesses = mysteryIds.length > 0
      ? await db.select().from(mysteryGuessesTable).where(inArray(mysteryGuessesTable.mysteryId, mysteryIds))
      : [];

    const items = merged.map(item => {
      const rs = reactionRows.filter(r => r.targetType === item.kind && r.targetId === item.id);
      const counts: Record<string, number> = {};
      const mine: string[] = [];
      for (const r of rs) {
        counts[r.kind] = (counts[r.kind] ?? 0) + 1;
        if (r.userId === me.id) mine.push(r.kind);
      }
      let mystery = null;
      if (item.kind === "cry") {
        const m = mysteries.find(m => m.cryId === item.id);
        if (m) {
          const g = guesses.filter(g => g.mysteryId === m.id);
          mystery = {
            id: m.id,
            totalGuesses: g.length,
            iGuessed: g.some(x => x.userId === me.id),
            isMine: m.userId === me.id,
          };
        }
      }
      return { ...item, reactions: counts, myReactions: mine, mystery };
    });

    res.json(items);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ── POST /api/drops ── */
router.post("/drops", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";
    if (!content) { res.status(400).json({ error: "La gota no puede estar vacía" }); return; }
    if (content.length > 280) { res.status(400).json({ error: "Máximo 280 caracteres" }); return; }

    const [inserted] = await db.insert(dropsTable).values({ userId: me.id, content }).returning();
    await addGotas(me.id, GOTA_REWARDS.DROP_POSTED, `gota-publicada:${inserted.id}`);
    await awardBadges(me.id, req.log);

    res.status(201).json({ id: inserted.id });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ── POST /api/reactions ── */
router.post("/reactions", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const me = await getDbUser(req.clerkUserId);
    if (!me) { res.status(404).json({ error: "User not found" }); return; }

    const { targetType, targetId, kind } = req.body ?? {};
    if (targetType !== "cry" && targetType !== "drop") { res.status(400).json({ error: "targetType inválido" }); return; }
    const tid = parseInt(String(targetId));
    if (!Number.isInteger(tid)) { res.status(400).json({ error: "targetId inválido" }); return; }
    if (![...FREE_KINDS, ...PREMIUM_KINDS].includes(kind)) { res.status(400).json({ error: "Reacción desconocida" }); return; }

    // Dueño del objetivo
    let ownerId: number | null = null;
    let cryIdForNotif: number | null = null;
    if (targetType === "cry") {
      const [c] = await db.select({ userId: criesTable.userId, id: criesTable.id }).from(criesTable).where(eq(criesTable.id, tid)).limit(1);
      if (!c) { res.status(404).json({ error: "Lloro no encontrado" }); return; }
      ownerId = c.userId;
      cryIdForNotif = c.id;
    } else {
      const [d] = await db.select({ userId: dropsTable.userId }).from(dropsTable).where(eq(dropsTable.id, tid)).limit(1);
      if (!d) { res.status(404).json({ error: "Gota no encontrada" }); return; }
      ownerId = d.userId;
    }

    if (kind === "yotambien" && ownerId === me.id) {
      res.status(400).json({ error: "No puedes decir «yo también» a tu propio lloro" }); return;
    }

    const existing = await db.select({ id: reactionsTable.id }).from(reactionsTable)
      .where(and(
        eq(reactionsTable.userId, me.id),
        eq(reactionsTable.targetType, targetType),
        eq(reactionsTable.targetId, tid),
        eq(reactionsTable.kind, kind),
      )).limit(1);

    const isPremium = PREMIUM_KINDS.includes(kind);

    if (existing.length > 0) {
      if (isPremium) {
        // Los pañuelos premium no se retiran (ya están gastados)
        res.json({ ok: true, active: true, balance: await getGotaBalance(me.id) });
        return;
      }
      await db.delete(reactionsTable).where(eq(reactionsTable.id, existing[0].id));
      res.json({ ok: true, active: false, balance: null });
      return;
    }

    let balance: number | null = null;
    if (isPremium) {
      const cost = PREMIUM_REACTION_COSTS[kind];
      const current = await getGotaBalance(me.id);
      if (current < cost) {
        res.status(400).json({ error: `Necesitas ${cost} gotas para enviar este pañuelo (tienes ${current})` });
        return;
      }
      await addGotas(me.id, -cost, `panuelo-premium:${kind}:${targetType}:${tid}`);
    }

    await db.insert(reactionsTable).values({ userId: me.id, targetType, targetId: tid, kind }).onConflictDoNothing();

    // Recompensas (solo la primera vez para cada combinación, para evitar farmeo con el toggle)
    if (!isPremium) {
      await addGotasOnce(me.id, GOTA_REWARDS.REACTION_GIVEN, `reaccion-dada:${targetType}:${tid}:${kind}`);
    }
    if (ownerId != null && ownerId !== me.id) {
      const recvReward = kind === "panuelo_seda" ? GOTA_REWARDS.PREMIUM_SEDA_RECEIVED
        : kind === "panuelo_oro" ? GOTA_REWARDS.PREMIUM_ORO_RECEIVED
        : GOTA_REWARDS.REACTION_RECEIVED;
      await addGotasOnce(ownerId, recvReward, `reaccion-recibida:${targetType}:${tid}:${kind}:de:${me.id}`);
      await safeNotify({
        userId: ownerId,
        actorUserId: me.id,
        type: "reaction_received",
        cryId: cryIdForNotif,
        meta: { kind, targetType },
        log: req.log,
      });
    }

    if (isPremium) balance = await getGotaBalance(me.id);

    await awardBadges(me.id, req.log);
    if (ownerId != null && ownerId !== me.id) await awardBadges(ownerId, req.log);

    res.json({ ok: true, active: true, balance });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
