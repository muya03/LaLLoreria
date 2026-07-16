import { pgTable, serial, integer, text, timestamp, unique } from "drizzle-orm/pg-core";

export const groupMembersTable = pgTable("group_members", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id").notNull(),
  userId: integer("user_id").notNull(),
  role: text("role").notNull().default("member"),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique().on(t.groupId, t.userId)]);

export type GroupMember = typeof groupMembersTable.$inferSelect;
