import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const groupInvitationsTable = pgTable("group_invitations", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id").notNull(),
  invitedByUserId: integer("invited_by_user_id").notNull(),
  inviteeHandle: text("invitee_handle"),
  inviteeEmail: text("invitee_email"),
  token: text("token").notNull().unique(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type GroupInvitation = typeof groupInvitationsTable.$inferSelect;
