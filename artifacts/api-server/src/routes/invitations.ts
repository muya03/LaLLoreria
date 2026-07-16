import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db, usersTable, groupsTable, groupMembersTable, groupInvitationsTable } from "@workspace/db";
import { eq, and, or } from "drizzle-orm";

const router = Router();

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

// GET /api/invitations  — list pending invites for current user
router.get("/", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const invites = await db.select({
      id: groupInvitationsTable.id,
      token: groupInvitationsTable.token,
      status: groupInvitationsTable.status,
      createdAt: groupInvitationsTable.createdAt,
      groupId: groupsTable.id,
      groupName: groupsTable.name,
      groupSlug: groupsTable.slug,
      groupImageUrl: groupsTable.imageUrl,
      invitedByName: usersTable.name,
      invitedByHandle: usersTable.handle,
    })
      .from(groupInvitationsTable)
      .innerJoin(groupsTable, eq(groupsTable.id, groupInvitationsTable.groupId))
      .innerJoin(usersTable, eq(usersTable.id, groupInvitationsTable.invitedByUserId))
      .where(
        and(
          eq(groupInvitationsTable.status, "pending"),
          or(
            user.handle ? eq(groupInvitationsTable.inviteeHandle, user.handle) : undefined,
            eq(groupInvitationsTable.inviteeEmail, user.email),
          ),
        ),
      );

    res.json(invites);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /api/invitations/:token/accept
router.post("/:token/accept", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const invite = await db.select().from(groupInvitationsTable)
      .where(eq(groupInvitationsTable.token, req.params.token)).limit(1);
    if (invite.length === 0) { res.status(404).json({ error: "Invitación no encontrada" }); return; }

    const inv = invite[0];
    if (inv.status !== "pending") { res.status(409).json({ error: "Esta invitación ya fue usada" }); return; }

    const isForMe =
      (inv.inviteeHandle && user.handle && inv.inviteeHandle === user.handle) ||
      (inv.inviteeEmail && inv.inviteeEmail === user.email);
    if (!isForMe) { res.status(403).json({ error: "Esta invitación no es para ti" }); return; }

    const existingMember = await db.select({ id: groupMembersTable.id })
      .from(groupMembersTable)
      .where(and(eq(groupMembersTable.groupId, inv.groupId), eq(groupMembersTable.userId, user.id))).limit(1);

    if (existingMember.length === 0) {
      await db.insert(groupMembersTable).values({ groupId: inv.groupId, userId: user.id, role: "member" });
    }

    await db.update(groupInvitationsTable)
      .set({ status: "accepted" })
      .where(eq(groupInvitationsTable.id, inv.id));

    res.json({ ok: true, groupId: inv.groupId });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /api/invitations/:token/decline
router.post("/:token/decline", requireAuth, async (req: any, res): Promise<void> => {
  try {
    const user = await getDbUser(req.clerkUserId);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const invite = await db.select().from(groupInvitationsTable)
      .where(eq(groupInvitationsTable.token, req.params.token)).limit(1);
    if (invite.length === 0) { res.status(404).json({ error: "Invitación no encontrada" }); return; }

    const inv = invite[0];
    if (inv.status !== "pending") { res.status(409).json({ error: "Esta invitación ya fue usada" }); return; }

    await db.update(groupInvitationsTable).set({ status: "declined" }).where(eq(groupInvitationsTable.id, inv.id));
    res.json({ ok: true });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
