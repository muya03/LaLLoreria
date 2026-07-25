import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable, groupsTable, groupMembersTable, groupInvitationsTable, groupMessagesTable } from "@workspace/db";
import { eq, and, inArray, desc, sql } from "drizzle-orm";
import crypto from "crypto";
import { safeNotify } from "../lib/gamification";
import { sendEmail, groupInviteEmail, isEmailConfigured } from "../lib/email";

const router = Router();

const SLUG_RE = /^[a-z][a-z0-9-]{2,29}$/;

function requireAuth(req: any, res: any, next: any) {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  req.clerkUserId = userId;
  next();
}

async function getDbUser(clerkId: string) {
  const rows = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId)).limit(1);
  return rows[0] ?? null;
}

async function getMembership(groupId: number, userId: number) {
  const rows = await db.select().from(groupMembersTable)
    .where(and(eq(groupMembersTable.groupId, groupId), eq(groupMembersTable.userId, userId))).limit(1);
  return rows[0] ?? null;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

async function enrichGroups(groups: typeof groupsTable.$inferSelect[]) {
  if (groups.length === 0) return [];
  const groupIds = groups.map(g => g.id);

  const counts = await db.select({
    groupId: groupMembersTable.groupId,
    count: sql<number>`count(*)::int`,
  }).from(groupMembersTable).where(inArray(groupMembersTable.groupId, groupIds)).groupBy(groupMembersTable.groupId);

  const countMap = Object.fromEntries(counts.map(c => [c.groupId, c.count]));

  const lastMsgs = await Promise.all(groupIds.map(gid =>
    db.select({
      content: groupMessagesTable.content,
      createdAt: groupMessagesTable.createdAt,
    }).from(groupMessagesTable)
      .where(eq(groupMessagesTable.groupId, gid))
      .orderBy(desc(groupMessagesTable.createdAt))
      .limit(1)
      .then(rows => ({ groupId: gid, msg: rows[0] ?? null }))
  ));
  const msgMap = Object.fromEntries(lastMsgs.map(m => [m.groupId, m.msg]));

  return groups.map(g => ({
    ...g,
    memberCount: countMap[g.id] ?? 0,
    lastMessage: msgMap[g.id]?.content ?? null,
    lastMessageAt: msgMap[g.id]?.createdAt ?? null,
  }));
}

// ─── Routes ─────────────────────────────────────────────────────────────────

// GET /api/groups
router.get("/", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const memberships = await db.select({ groupId: groupMembersTable.groupId })
      .from(groupMembersTable).where(eq(groupMembersTable.userId, user.id));

    if (memberships.length === 0) { res.json([]); return; }

    const groupIds = memberships.map(m => m.groupId);
    const groups = await db.select().from(groupsTable).where(inArray(groupsTable.id, groupIds));
    const enriched = await enrichGroups(groups);
    res.json(enriched);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /api/groups
router.post("/", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const { name, slug, imageUrl } = req.body as { name: string; slug: string; imageUrl?: string };
    if (!name?.trim()) { res.status(400).json({ error: "El nombre es obligatorio" }); return; }

    const normalizedSlug = slug?.trim().toLowerCase();
    if (!normalizedSlug || !SLUG_RE.test(normalizedSlug)) {
      res.status(400).json({ error: "El identificador debe tener 3-30 chars, empezar por letra, solo a-z 0-9 y guiones" });
      return;
    }

    const existing = await db.select({ id: groupsTable.id }).from(groupsTable).where(eq(groupsTable.slug, normalizedSlug)).limit(1);
    if (existing.length > 0) { res.status(409).json({ error: "Este identificador ya está en uso" }); return; }

    const [group] = await db.insert(groupsTable).values({
      name: name.trim(),
      slug: normalizedSlug,
      imageUrl: imageUrl ?? null,
      createdByUserId: user.id,
    }).returning();

    await db.insert(groupMembersTable).values({ groupId: group.id, userId: user.id, role: "admin" });

    res.status(201).json({ ...group, memberCount: 1, lastMessage: null, lastMessageAt: null });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /api/groups/check-slug
router.get("/check-slug", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const raw = (req.query.slug as string | undefined) ?? "";
    const slug = raw.trim().toLowerCase();
    if (!SLUG_RE.test(slug)) { res.json({ available: false }); return; }
    const taken = await db.select({ id: groupsTable.id }).from(groupsTable).where(eq(groupsTable.slug, slug)).limit(1);
    res.json({ available: taken.length === 0 });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /api/groups/:id
router.get("/:id", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const groupId = parseInt(req.params.id);
    if (isNaN(groupId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const membership = await getMembership(groupId, user.id);
    if (!membership) { res.status(403).json({ error: "No eres miembro de este grupo" }); return; }

    const groups = await db.select().from(groupsTable).where(eq(groupsTable.id, groupId)).limit(1);
    if (groups.length === 0) { res.status(404).json({ error: "Grupo no encontrado" }); return; }

    const [enriched] = await enrichGroups(groups);
    res.json({ ...enriched, myRole: membership.role });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// PATCH /api/groups/:id
router.patch("/:id", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const groupId = parseInt(req.params.id);
    if (isNaN(groupId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const membership = await getMembership(groupId, user.id);
    if (!membership || membership.role !== "admin") { res.status(403).json({ error: "Solo los administradores pueden editar el grupo" }); return; }

    const { name, imageUrl } = req.body as { name?: string; imageUrl?: string | null };
    const updates: Partial<{ name: string; imageUrl: string | null }> = {};
    if (name?.trim()) updates.name = name.trim();
    if (imageUrl !== undefined) updates.imageUrl = imageUrl;

    if (Object.keys(updates).length === 0) { res.status(400).json({ error: "Nada que actualizar" }); return; }

    const [updated] = await db.update(groupsTable).set(updates).where(eq(groupsTable.id, groupId)).returning();
    res.json(updated);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /api/groups/:id/members
router.get("/:id/members", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const groupId = parseInt(req.params.id);
    if (isNaN(groupId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const membership = await getMembership(groupId, user.id);
    if (!membership) { res.status(403).json({ error: "No eres miembro de este grupo" }); return; }

    const members = await db.select({
      id: groupMembersTable.id,
      groupId: groupMembersTable.groupId,
      userId: groupMembersTable.userId,
      role: groupMembersTable.role,
      joinedAt: groupMembersTable.joinedAt,
      userName: usersTable.name,
      userHandle: usersTable.handle,
      userImageUrl: usersTable.imageUrl,
    })
      .from(groupMembersTable)
      .innerJoin(usersTable, eq(usersTable.id, groupMembersTable.userId))
      .where(eq(groupMembersTable.groupId, groupId))
      .orderBy(groupMembersTable.joinedAt);

    res.json(members);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /api/groups/:id/invite
router.post("/:id/invite", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const groupId = parseInt(req.params.id);
    if (isNaN(groupId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const membership = await getMembership(groupId, user.id);
    if (!membership) { res.status(403).json({ error: "No eres miembro de este grupo" }); return; }

    const { handle, email } = req.body as { handle?: string; email?: string };
    if (!handle && !email) { res.status(400).json({ error: "Debes indicar un @handle o correo" }); return; }

    let inviteeHandle: string | null = null;
    let inviteeEmail: string | null = null;
    let inviteeUserId: number | null = null;

    if (handle) {
      const normalized = handle.replace(/^@/, "").trim().toLowerCase();
      const found = await db.select().from(usersTable).where(eq(usersTable.handle, normalized)).limit(1);
      if (found.length === 0) { res.status(404).json({ error: `No existe ningún usuario con @${normalized}` }); return; }
      inviteeHandle = normalized;
      inviteeUserId = found[0].id;
    } else if (email) {
      const found = await db.select().from(usersTable).where(eq(usersTable.email, email.trim().toLowerCase())).limit(1);
      inviteeEmail = email.trim().toLowerCase();
      if (found.length > 0) inviteeUserId = found[0].id;
    }

    if (inviteeUserId !== null) {
      const alreadyMember = await getMembership(groupId, inviteeUserId);
      if (alreadyMember) { res.status(409).json({ error: "Esta persona ya es miembro del grupo" }); return; }

      const alreadyInvited = await db.select({ id: groupInvitationsTable.id })
        .from(groupInvitationsTable)
        .where(and(
          eq(groupInvitationsTable.groupId, groupId),
          eq(groupInvitationsTable.status, "pending"),
          inviteeHandle
            ? eq(groupInvitationsTable.inviteeHandle, inviteeHandle)
            : eq(groupInvitationsTable.inviteeEmail, inviteeEmail!),
        )).limit(1);
      if (alreadyInvited.length > 0) { res.status(409).json({ error: "Ya hay una invitación pendiente para esta persona" }); return; }
    }

    const token = crypto.randomBytes(24).toString("hex");
    const [invite] = await db.insert(groupInvitationsTable).values({
      groupId,
      invitedByUserId: user.id,
      inviteeHandle,
      inviteeEmail,
      token,
      status: "pending",
    }).returning();

    const [g] = await db.select({ name: groupsTable.name }).from(groupsTable).where(eq(groupsTable.id, groupId)).limit(1);
    const groupName = g?.name ?? "un grupo";

    if (inviteeUserId !== null) {
      // Ya tiene cuenta: campanita + push
      await safeNotify({
        userId: inviteeUserId,
        actorUserId: user.id,
        type: "group_invite",
        meta: { groupId, groupName },
        log: req.log,
      });
    } else if (inviteeEmail) {
      // Sin cuenta: el correo es la única forma de que se entere
      const tpl = groupInviteEmail({ groupName, inviterName: user.name, token });
      const sent = await sendEmail({ to: inviteeEmail, ...tpl, log: req.log });
      if (!sent) {
        req.log.warn({ inviteeEmail }, "Group invitation created but no email was delivered");
      }
    }

    res.status(201).json({ ...invite, emailSent: inviteeUserId === null && !!inviteeEmail && isEmailConfigured() });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// DELETE /api/groups/:id/members/:userId  (remove member or leave)
router.delete("/:id/members/:userId", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const groupId = parseInt(req.params.id);
    const targetUserId = parseInt(req.params.userId);
    if (isNaN(groupId) || isNaN(targetUserId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const myMembership = await getMembership(groupId, user.id);
    if (!myMembership) { res.status(403).json({ error: "No eres miembro de este grupo" }); return; }

    const isSelf = targetUserId === user.id;
    if (!isSelf && myMembership.role !== "admin") { res.status(403).json({ error: "Solo los admins pueden expulsar a otros miembros" }); return; }

    if (myMembership.role === "admin") {
      const admins = await db.select({ userId: groupMembersTable.userId })
        .from(groupMembersTable)
        .where(and(eq(groupMembersTable.groupId, groupId), eq(groupMembersTable.role, "admin")));
      if (admins.length === 1 && admins[0].userId === user.id) {
        const allMembers = await db.select().from(groupMembersTable).where(eq(groupMembersTable.groupId, groupId));
        if (allMembers.length > 1) {
          res.status(400).json({ error: "Eres el único admin. Asigna otro admin antes de salir." }); return;
        }
      }
    }

    await db.delete(groupMembersTable)
      .where(and(eq(groupMembersTable.groupId, groupId), eq(groupMembersTable.userId, targetUserId)));

    const remaining = await db.select({ count: sql<number>`count(*)::int` })
      .from(groupMembersTable).where(eq(groupMembersTable.groupId, groupId));
    if ((remaining[0]?.count ?? 0) === 0) {
      await db.delete(groupsTable).where(eq(groupsTable.id, groupId));
    }

    res.json({ ok: true });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// PATCH /api/groups/:id/members/:userId/role  (promote/demote)
router.patch("/:id/members/:userId/role", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const groupId = parseInt(req.params.id);
    const targetUserId = parseInt(req.params.userId);

    const myMembership = await getMembership(groupId, user.id);
    if (!myMembership || myMembership.role !== "admin") { res.status(403).json({ error: "Solo los admins pueden cambiar roles" }); return; }

    const { role } = req.body as { role: "admin" | "member" };
    if (!["admin", "member"].includes(role)) { res.status(400).json({ error: "Rol inválido" }); return; }

    await db.update(groupMembersTable).set({ role })
      .where(and(eq(groupMembersTable.groupId, groupId), eq(groupMembersTable.userId, targetUserId)));
    res.json({ ok: true });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /api/groups/:id/messages
router.get("/:id/messages", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const groupId = parseInt(req.params.id);
    if (isNaN(groupId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const membership = await getMembership(groupId, user.id);
    if (!membership) { res.status(403).json({ error: "No eres miembro de este grupo" }); return; }

    const limit = Math.min(parseInt((req.query.limit as string) ?? "50"), 100);
    const before = req.query.before ? parseInt(req.query.before as string) : undefined;

    const msgs = await db.select({
      id: groupMessagesTable.id,
      groupId: groupMessagesTable.groupId,
      content: groupMessagesTable.content,
      createdAt: groupMessagesTable.createdAt,
      userId: groupMessagesTable.userId,
      userName: usersTable.name,
      userHandle: usersTable.handle,
      userImageUrl: usersTable.imageUrl,
    })
      .from(groupMessagesTable)
      .innerJoin(usersTable, eq(usersTable.id, groupMessagesTable.userId))
      .where(
        before
          ? and(eq(groupMessagesTable.groupId, groupId), sql`${groupMessagesTable.id} < ${before}`)
          : eq(groupMessagesTable.groupId, groupId)
      )
      .orderBy(desc(groupMessagesTable.createdAt))
      .limit(limit);

    res.json(msgs.reverse());
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /api/groups/:id/messages
router.post("/:id/messages", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const groupId = parseInt(req.params.id);
    if (isNaN(groupId)) { res.status(400).json({ error: "Invalid id" }); return; }

    const membership = await getMembership(groupId, user.id);
    if (!membership) { res.status(403).json({ error: "No eres miembro de este grupo" }); return; }

    const { content } = req.body as { content: string };
    if (!content?.trim()) { res.status(400).json({ error: "El mensaje no puede estar vacío" }); return; }
    if (content.trim().length > 1000) { res.status(400).json({ error: "Máximo 1000 caracteres" }); return; }

    const [msg] = await db.insert(groupMessagesTable).values({
      groupId,
      userId: user.id,
      content: content.trim(),
    }).returning();

    res.status(201).json({
      ...msg,
      userName: user.name,
      userHandle: user.handle,
      userImageUrl: user.imageUrl,
    });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
