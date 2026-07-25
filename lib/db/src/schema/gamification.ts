import { pgTable, text, serial, timestamp, integer, boolean, unique } from "drizzle-orm/pg-core";

// Insignias desbloqueadas por cada usuario (el catálogo vive en el api-server)
export const userBadgesTable = pgTable("user_badges", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  badgeId: text("badge_id").notNull(),
  unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique().on(t.userId, t.badgeId)]);

// "Gotas" del feed: estados breves de El Rincón del Charco
export const dropsTable = pgTable("drops", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Reacciones sobre lloros o gotas: panuelo | abrazo | yotambien | panuelo_seda | panuelo_oro
export const reactionsTable = pgTable("reactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  targetType: text("target_type").notNull(),
  targetId: integer("target_id").notNull(),
  kind: text("kind").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique().on(t.userId, t.targetType, t.targetId, t.kind)]);

// Libro mayor de la moneda virtual (saldo = suma de amounts)
export const gotaTransactionsTable = pgTable("gota_transactions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  amount: integer("amount").notNull(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Artículos comprados con gotas (p. ej. theme_red, theme_yellow, theme_green)
export const userUnlocksTable = pgTable("user_unlocks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  itemKey: text("item_key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique().on(t.userId, t.itemKey)]);

// Minijuego de deducción: un lloro con 3 pistas y opciones (real + impostoras)
export const cryMysteriesTable = pgTable("cry_mysteries", {
  id: serial("id").primaryKey(),
  cryId: integer("cry_id").notNull().unique(),
  userId: integer("user_id").notNull(),
  clue1: text("clue_1").notNull(),
  clue2: text("clue_2").notNull(),
  clue3: text("clue_3").notNull(),
  // JSON [{ text: string, isReal: boolean }] ya barajado al crearse
  options: text("options").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const mysteryGuessesTable = pgTable("mystery_guesses", {
  id: serial("id").primaryKey(),
  mysteryId: integer("mystery_id").notNull(),
  userId: integer("user_id").notNull(),
  optionIndex: integer("option_index").notNull(),
  isCorrect: boolean("is_correct").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [unique().on(t.mysteryId, t.userId)]);

export type UserBadge = typeof userBadgesTable.$inferSelect;
export type Drop = typeof dropsTable.$inferSelect;
export type Reaction = typeof reactionsTable.$inferSelect;
export type GotaTransaction = typeof gotaTransactionsTable.$inferSelect;
export type UserUnlock = typeof userUnlocksTable.$inferSelect;
export type CryMystery = typeof cryMysteriesTable.$inferSelect;
export type MysteryGuess = typeof mysteryGuessesTable.$inferSelect;
