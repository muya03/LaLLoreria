import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db, criesTable, usersTable, notificationsTable, cryMysteriesTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { CreateCryBody, UpdateCryBody } from "@workspace/api-zod";
import { computeTearMl, addGotas, addGotasOnce, madridDayKey, safeNotify, GOTA_REWARDS } from "../lib/gamification";
import { awardBadges } from "../lib/badges";
import { buildMysteryView } from "./mysteries";

const router = Router();

async function notifyPhotoAdded(opts: { recipientId: number; actorId: number; type: "cry_photo_added" | "collaborator_photo_added"; cryId: number; log: any }) {
  try {
    await db.insert(notificationsTable).values({
      userId: opts.recipientId,
      actorUserId: opts.actorId,
      type: opts.type,
      cryId: opts.cryId,
    });
  } catch (err) {
    // La notificación nunca debe romper la operación principal
    opts.log.error({ err }, "Failed to create photo notification");
  }
}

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

const CRY_COLS = {
  id: criesTable.id,
  userId: criesTable.userId,
  userName: usersTable.name,
  intensity: criesTable.intensity,
  occurredAt: criesTable.occurredAt,
  durationMinutes: criesTable.durationMinutes,
  reason: criesTable.reason,
  location: criesTable.location,
  lat: criesTable.lat,
  lng: criesTable.lng,
  wasAlone: criesTable.wasAlone,
  cryType: criesTable.cryType,
  trigger: criesTable.trigger,
  notes: criesTable.notes,
  relatedCryId: criesTable.relatedCryId,
  collaboratorUserId: criesTable.collaboratorUserId,
  collaboratorNote: criesTable.collaboratorNote,
  collaboratorSameLocation: criesTable.collaboratorSameLocation,
  collaboratorLat: criesTable.collaboratorLat,
  collaboratorLng: criesTable.collaboratorLng,
  collaboratorRespondedAt: criesTable.collaboratorRespondedAt,
  photoPath: criesTable.photoPath,
  collaboratorPhotoPath: criesTable.collaboratorPhotoPath,
  tearMl: criesTable.tearMl,
  createdAt: criesTable.createdAt,
};

// GET /api/cries
router.get("/", async (req, res): Promise<void> => {
  try {
    const { userId, limit, offset } = req.query;
    const lim = limit ? parseInt(limit as string) : 50;
    const off = offset ? parseInt(offset as string) : 0;

    const rows = userId
      ? await db.select(CRY_COLS).from(criesTable).innerJoin(usersTable, eq(criesTable.userId, usersTable.id))
          .where(eq(criesTable.userId, parseInt(userId as string)))
          .orderBy(desc(criesTable.occurredAt)).limit(lim).offset(off)
      : await db.select(CRY_COLS).from(criesTable).innerJoin(usersTable, eq(criesTable.userId, usersTable.id))
          .orderBy(desc(criesTable.occurredAt)).limit(lim).offset(off);

    res.json(rows);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/cries/shared-with-me  ← MUST come before /:id
router.get("/shared-with-me", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }

    const colsWithOwner = {
      ...CRY_COLS,
      userName: usersTable.name,
    };

    const rows = await db.select(colsWithOwner)
      .from(criesTable)
      .innerJoin(usersTable, eq(criesTable.userId, usersTable.id))
      .where(eq(criesTable.collaboratorUserId, dbUser.id))
      .orderBy(desc(criesTable.occurredAt));

    res.json(rows);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/cries
router.post("/", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const parsed = CreateCryBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found. Please sync profile first." }); return; }

    const { intensity, occurredAt, durationMinutes, reason, location, lat, lng, wasAlone, cryType, trigger, notes, photoPath } = parsed.data;
    const relatedCryId = req.body.relatedCryId != null ? parseInt(String(req.body.relatedCryId)) || null : null;

    // Resolve collaborator
    let collaboratorUserId: number | null = null;
    const collabHandle = typeof req.body.collaboratorHandle === "string" ? req.body.collaboratorHandle.replace(/^@/, "").trim().toLowerCase() : null;
    if (collabHandle) {
      const found = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.handle, collabHandle)).limit(1);
      if (found.length === 0) { res.status(404).json({ error: `No existe ningún usuario con @${collabHandle}` }); return; }
      if (found[0].id === dbUser.id) { res.status(400).json({ error: "No puedes colaborar contigo mismo" }); return; }
      collaboratorUserId = found[0].id;
    }

    const inserted = await db.insert(criesTable).values({
      userId: dbUser.id,
      intensity,
      occurredAt: new Date(occurredAt),
      durationMinutes: durationMinutes ?? null,
      reason: reason ?? null,
      location: location ?? null,
      lat: lat ?? null,
      lng: lng ?? null,
      wasAlone: wasAlone ?? null,
      cryType: cryType ?? null,
      trigger: trigger ?? null,
      notes: notes ?? null,
      relatedCryId,
      collaboratorUserId,
      photoPath: photoPath ?? null,
      tearMl: computeTearMl(intensity, durationMinutes),
    }).returning();

    if (collaboratorUserId) {
      // Aviso de invitación al lloro colaborativo (incluye si ya lleva foto)
      await safeNotify({
        userId: collaboratorUserId,
        actorUserId: dbUser.id,
        type: "collab_invited",
        cryId: inserted[0].id,
        meta: { hasPhoto: !!photoPath },
        log: req.log,
      });
    }

    // Gamificación: gotas por registrar (+bono diario y foto) e insignias
    try {
      await addGotas(dbUser.id, GOTA_REWARDS.CRY_LOGGED, `lloro:${inserted[0].id}`);
      await addGotasOnce(dbUser.id, GOTA_REWARDS.FIRST_CRY_OF_DAY_BONUS, `lloro-diario:${madridDayKey(new Date())}`);
      if (photoPath) await addGotasOnce(dbUser.id, GOTA_REWARDS.PHOTO_ADDED, `foto:cry:${inserted[0].id}`);
      await awardBadges(dbUser.id, req.log);
    } catch (err) {
      req.log.error({ err }, "gamification hooks failed on cry create");
    }

    res.status(201).json({ ...inserted[0], userName: dbUser.name });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/cries/:id
router.get("/:id", async (req, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const rows = await db.select(CRY_COLS).from(criesTable)
      .innerJoin(usersTable, eq(criesTable.userId, usersTable.id))
      .where(eq(criesTable.id, id)).limit(1);

    if (rows.length === 0) { res.status(404).json({ error: "Cry not found" }); return; }
    const cry = rows[0];

    // Fetch collaborator user info
    let collaboratorUser: { id: number; name: string; handle: string | null; imageUrl: string | null } | null = null;
    if (cry.collaboratorUserId) {
      const cu = await db.select({ id: usersTable.id, name: usersTable.name, handle: usersTable.handle, imageUrl: usersTable.imageUrl })
        .from(usersTable).where(eq(usersTable.id, cry.collaboratorUserId)).limit(1);
      collaboratorUser = cu[0] ?? null;
    }

    // Fetch the cry this one links to
    let relatedCry: { id: number; intensity: number; occurredAt: Date; cryType: string | null; reason: string | null } | null = null;
    if (cry.relatedCryId) {
      const related = await db.select({
        id: criesTable.id, intensity: criesTable.intensity,
        occurredAt: criesTable.occurredAt, cryType: criesTable.cryType, reason: criesTable.reason,
      }).from(criesTable).where(eq(criesTable.id, cry.relatedCryId)).limit(1);
      relatedCry = related[0] ?? null;
    }

    // Fetch cries that link to this one
    const linkedBy = await db.select({
      id: criesTable.id, intensity: criesTable.intensity,
      occurredAt: criesTable.occurredAt, cryType: criesTable.cryType, reason: criesTable.reason,
    }).from(criesTable).where(eq(criesTable.relatedCryId, id));

    res.json({ ...cry, collaboratorUser, relatedCry, linkedBy });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/cries/:id/collaborator  — collaborator responds
router.patch("/:id/collaborator", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }

    const cry = await db.select().from(criesTable).where(eq(criesTable.id, id)).limit(1);
    if (cry.length === 0) { res.status(404).json({ error: "Cry not found" }); return; }
    if (cry[0].collaboratorUserId !== dbUser.id) {
      res.status(403).json({ error: "No eres el colaborador de este lloro" }); return;
    }

    const { note, sameLocation, lat, lng } = req.body as {
      note?: string;
      sameLocation?: boolean;
      lat?: number;
      lng?: number;
    };

    const updates: Partial<typeof criesTable.$inferInsert> = {
      collaboratorRespondedAt: new Date(),
    };
    if (note !== undefined) updates.collaboratorNote = note?.trim() || null;
    if (sameLocation !== undefined) updates.collaboratorSameLocation = sameLocation;
    if (!sameLocation && lat !== undefined) updates.collaboratorLat = lat;
    if (!sameLocation && lng !== undefined) updates.collaboratorLng = lng;
    if (sameLocation) { updates.collaboratorLat = null; updates.collaboratorLng = null; }
    const collabPhoto = (req.body as any).collaboratorPhotoPath;
    if (collabPhoto !== undefined) updates.collaboratorPhotoPath = collabPhoto ?? null;

    const updated = await db.update(criesTable).set(updates).where(eq(criesTable.id, id)).returning();

    const isFirstResponse = cry[0].collaboratorRespondedAt == null;
    if (isFirstResponse) {
      await safeNotify({
        userId: cry[0].userId,
        actorUserId: dbUser.id,
        type: "collab_responded",
        cryId: id,
        meta: { hasPhoto: typeof collabPhoto === "string" && !!collabPhoto },
        log: req.log,
      });
    } else if (typeof collabPhoto === "string" && collabPhoto && collabPhoto !== cry[0].collaboratorPhotoPath) {
      await notifyPhotoAdded({ recipientId: cry[0].userId, actorId: dbUser.id, type: "collaborator_photo_added", cryId: id, log: req.log });
    }

    // Gamificación del colaborador: gotas por responder (una vez) y por su foto
    try {
      if (cry[0].collaboratorRespondedAt == null) {
        await addGotasOnce(dbUser.id, GOTA_REWARDS.COLLAB_RESPONSE, `colaboracion:${id}`);
      }
      if (typeof collabPhoto === "string" && collabPhoto) {
        await addGotasOnce(dbUser.id, GOTA_REWARDS.PHOTO_ADDED, `foto:collab:${id}`);
      }
      await awardBadges(dbUser.id, req.log);
    } catch (err) {
      req.log.error({ err }, "gamification hooks failed on collaborator response");
    }

    res.json(updated[0]);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/cries/:id
router.patch("/:id", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const parsed = UpdateCryBody.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }

    const existing = await db.select().from(criesTable)
      .where(and(eq(criesTable.id, id), eq(criesTable.userId, dbUser.id))).limit(1);
    if (existing.length === 0) { res.status(404).json({ error: "Cry not found or not yours" }); return; }

    const updateData: Partial<typeof criesTable.$inferInsert> = {};
    const d = parsed.data;
    if (d.intensity !== undefined && d.intensity !== null) updateData.intensity = d.intensity;
    if (d.occurredAt !== undefined && d.occurredAt !== null) updateData.occurredAt = new Date(d.occurredAt);
    if (d.durationMinutes !== undefined) updateData.durationMinutes = d.durationMinutes;
    if (d.reason !== undefined) updateData.reason = d.reason;
    if (d.location !== undefined) updateData.location = d.location;
    if (d.lat !== undefined) updateData.lat = d.lat;
    if (d.lng !== undefined) updateData.lng = d.lng;
    if (d.wasAlone !== undefined) updateData.wasAlone = d.wasAlone;
    if (d.cryType !== undefined) updateData.cryType = d.cryType;
    if (d.trigger !== undefined) updateData.trigger = d.trigger;
    if (d.notes !== undefined) updateData.notes = d.notes;
    if ("relatedCryId" in req.body) {
      updateData.relatedCryId = req.body.relatedCryId != null ? parseInt(String(req.body.relatedCryId)) || null : null;
    }
    if (d.photoPath !== undefined) updateData.photoPath = d.photoPath;

    // Recalcular los ml con la intensidad/duración finales
    const nextIntensity = (updateData.intensity ?? existing[0].intensity) as number;
    const nextDuration = (updateData.durationMinutes !== undefined ? updateData.durationMinutes : existing[0].durationMinutes) as number | null;
    updateData.tearMl = computeTearMl(nextIntensity, nextDuration);

    const updated = await db.update(criesTable).set(updateData).where(eq(criesTable.id, id)).returning();

    if (existing[0].collaboratorUserId && typeof d.photoPath === "string" && d.photoPath && d.photoPath !== existing[0].photoPath) {
      await notifyPhotoAdded({ recipientId: existing[0].collaboratorUserId, actorId: dbUser.id, type: "cry_photo_added", cryId: id, log: req.log });
    }

    try {
      if (typeof d.photoPath === "string" && d.photoPath) {
        await addGotasOnce(dbUser.id, GOTA_REWARDS.PHOTO_ADDED, `foto:cry:${id}`);
      }
      await awardBadges(dbUser.id, req.log);
    } catch (err) {
      req.log.error({ err }, "gamification hooks failed on cry update");
    }

    res.json({ ...updated[0], userName: dbUser.name });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/cries/:id/mystery — convertir un lloro en misterio
router.post("/:id/mystery", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }

    const [cry] = await db.select().from(criesTable)
      .where(and(eq(criesTable.id, id), eq(criesTable.userId, dbUser.id))).limit(1);
    if (!cry) { res.status(404).json({ error: "Cry not found or not yours" }); return; }
    if (!cry.reason?.trim()) {
      res.status(400).json({ error: "El lloro necesita un motivo real para crear el misterio" }); return;
    }

    const clues = Array.isArray(req.body?.clues)
      ? (req.body.clues as unknown[]).filter((c): c is string => typeof c === "string").map(c => c.trim()).filter(Boolean)
      : [];
    const decoys = Array.isArray(req.body?.decoys)
      ? (req.body.decoys as unknown[]).filter((c): c is string => typeof c === "string").map(c => c.trim()).filter(Boolean)
      : [];
    if (clues.length !== 3) { res.status(400).json({ error: "Se necesitan exactamente 3 pistas" }); return; }
    if (decoys.length < 2 || decoys.length > 4) { res.status(400).json({ error: "Añade entre 2 y 4 motivos impostores" }); return; }

    const existing = await db.select({ id: cryMysteriesTable.id }).from(cryMysteriesTable)
      .where(eq(cryMysteriesTable.cryId, id)).limit(1);
    if (existing.length > 0) { res.status(400).json({ error: "Este lloro ya tiene un misterio" }); return; }

    // Barajado determinista al crear: el orden queda fijado en la BD
    const options = [
      { text: cry.reason.trim(), isReal: true },
      ...decoys.map(text => ({ text, isReal: false })),
    ];
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }

    const [mystery] = await db.insert(cryMysteriesTable).values({
      cryId: id,
      userId: dbUser.id,
      clue1: clues[0],
      clue2: clues[1],
      clue3: clues[2],
      options: JSON.stringify(options),
    }).returning();

    try {
      await addGotasOnce(dbUser.id, GOTA_REWARDS.MYSTERY_CREATED, `misterio-creado:${mystery.id}`);
      await awardBadges(dbUser.id, req.log);
    } catch (err) {
      req.log.error({ err }, "gamification hooks failed on mystery create");
    }

    res.status(201).json(await buildMysteryView(mystery, dbUser.id));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/cries/:id/mystery
router.get("/:id/mystery", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }

    const [mystery] = await db.select().from(cryMysteriesTable)
      .where(eq(cryMysteriesTable.cryId, id)).limit(1);
    if (!mystery) { res.status(404).json({ error: "Este lloro no tiene misterio" }); return; }

    res.json(await buildMysteryView(mystery, dbUser.id));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/cries/:id
router.delete("/:id", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const dbUser = await getDbUser(req.clerkUserId);
    if (!dbUser) { res.status(404).json({ error: "User not found" }); return; }

    await db.delete(criesTable).where(and(eq(criesTable.id, id), eq(criesTable.userId, dbUser.id)));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
