import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  nickname: text("nickname").notNull().default(""),
  charName: text("char_name").notNull().default(""),
  color: text("color").notNull().default("#E94F37"),
  goal: text("goal").notNull().default(""),
  onboarded: integer("onboarded").notNull().default(0),
});

export const checkins = sqliteTable("checkins", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dateKey: text("date_key").notNull().unique(),
  coins: integer("coins").notNull(),
  tickets: integer("tickets").notNull(),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const ownedItems = sqliteTable("owned_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  itemKey: text("item_key").notNull().unique(),
  equipped: integer("equipped").notNull().default(0),
  costCoins: integer("cost_coins").notNull().default(0),
  costTickets: integer("cost_tickets").notNull().default(0),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const weights = sqliteTable("weights", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dateKey: text("date_key").notNull(),
  kg: real("kg").notNull(),
  note: text("note").notNull().default(""),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const ledger = sqliteTable("ledger", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dateKey: text("date_key").notNull(),
  kind: text("kind", { enum: ["income", "expense"] }).notNull(),
  category: text("category").notNull(),
  amount: real("amount").notNull(),
  note: text("note").notNull().default(""),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const moods = sqliteTable("moods", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  dateKey: text("date_key").notNull(),
  mood: text("mood").notNull(),
  score: integer("score").notNull(),
  note: text("note").notNull().default(""),
  isSample: integer("is_sample").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
