import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const userCryTypesTable = pgTable("user_cry_types", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertUserCryTypeSchema = createInsertSchema(userCryTypesTable).omit({ id: true, createdAt: true });
export type InsertUserCryType = z.infer<typeof insertUserCryTypeSchema>;
export type UserCryType = typeof userCryTypesTable.$inferSelect;
