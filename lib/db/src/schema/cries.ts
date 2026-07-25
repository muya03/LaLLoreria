import { pgTable, text, serial, timestamp, integer, boolean, doublePrecision } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const criesTable = pgTable("cries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  intensity: integer("intensity").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  durationMinutes: integer("duration_minutes"),
  reason: text("reason"),
  location: text("location"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  wasAlone: boolean("was_alone"),
  cryType: text("cry_type"),
  trigger: text("trigger"),
  notes: text("notes"),
  relatedCryId: integer("related_cry_id"),
  collaboratorUserId: integer("collaborator_user_id"),
  collaboratorNote: text("collaborator_note"),
  collaboratorSameLocation: boolean("collaborator_same_location"),
  collaboratorLat: doublePrecision("collaborator_lat"),
  collaboratorLng: doublePrecision("collaborator_lng"),
  collaboratorRespondedAt: timestamp("collaborator_responded_at", { withTimezone: true }),
  photoPath: text("photo_path"),
  collaboratorPhotoPath: text("collaborator_photo_path"),
  // Mililitros de lágrimas estimados para este lloro (ver fórmula en el api-server)
  tearMl: doublePrecision("tear_ml"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCrySchema = createInsertSchema(criesTable).omit({ id: true, createdAt: true });
export type InsertCry = z.infer<typeof insertCrySchema>;
export type Cry = typeof criesTable.$inferSelect;
