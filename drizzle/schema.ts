import { boolean, double, index, int, json, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import type { Analysis, Settings } from "../shared/athar";

export type AdminBootstrapSetting = { kind: "admin_bootstrap"; sha256: string; expiresAt: string; consumed: boolean };

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin", "staff"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const atharParks = mysqlTable("athar_parks", {
  id: varchar("id", { length: 32 }).primaryKey(),
  nameAr: varchar("nameAr", { length: 160 }).notNull(),
  nameEn: varchar("nameEn", { length: 160 }).notNull(),
  lat: double("lat"),
  lng: double("lng"),
  source: varchar("source", { length: 500 }).notNull(),
  image: varchar("image", { length: 500 }),
});
export const atharDrafts = mysqlTable("athar_drafts", {
  id: varchar("id", { length: 64 }).primaryKey(),
  imageKey: varchar("imageKey", { length: 255 }).notNull(),
  imageHash: varchar("imageHash", { length: 16 }).notNull(),
  analysis: json("analysis").$type<Analysis>().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  consumedAt: timestamp("consumedAt"),
}, t => [index("draft_expiry_idx").on(t.expiresAt)]);
export const atharReports = mysqlTable("athar_reports", {
  id: varchar("id", { length: 64 }).primaryKey(),
  reference: varchar("reference", { length: 64 }).notNull().unique(),
  draftId: varchar("draftId", { length: 64 }).notNull().unique(),
  parkId: varchar("parkId", { length: 32 }).notNull(),
  zone: varchar("zone", { length: 100 }).notNull(),
  note: text("note").notNull(),
  category: mysqlEnum("category", ["waste", "vegetation", "erosion", "fire", "none"]).notNull(),
  severity: mysqlEnum("severity", ["high", "medium", "low"]).notNull(),
  status: mysqlEnum("status", ["new", "review", "accepted", "processing", "resolved", "rejected"]).default("new").notNull(),
  analysis: json("analysis").$type<Analysis>().notNull(),
  imageKey: varchar("imageKey", { length: 255 }).notNull(),
  afterImageKey: varchar("afterImageKey", { length: 255 }),
  imageHash: varchar("imageHash", { length: 16 }).notNull(),
  priority: double("priority").default(0).notNull(),
  duplicateCount: int("duplicateCount").default(0).notNull(),
  parentId: varchar("parentId", { length: 64 }),
  assignedTo: varchar("assignedTo", { length: 32 }),
  firstResponseAt: timestamp("firstResponseAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  resolvedAt: timestamp("resolvedAt"),
}, t => [index("report_duplicate_idx").on(t.parkId, t.category, t.createdAt), index("report_parent_idx").on(t.parentId)]);
export const atharActivities = mysqlTable("athar_activities", {
  id: int("id").autoincrement().primaryKey(),
  reportId: varchar("reportId", { length: 64 }),
  action: varchar("action", { length: 100 }).notNull(),
  note: text("note"),
  actor: varchar("actor", { length: 160 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, t => [index("activity_report_idx").on(t.reportId)]);
export const atharAlerts = mysqlTable("athar_alerts", {
  id: int("id").autoincrement().primaryKey(),
  type: varchar("type", { length: 50 }).notNull(),
  title: varchar("title", { length: 300 }).notNull(),
  parkId: varchar("parkId", { length: 32 }),
  reportId: varchar("reportId", { length: 64 }),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  dedupeKey: varchar("dedupeKey", { length: 120 }).unique(),
});
export const atharSettings = mysqlTable("athar_settings", {
  id: int("id").primaryKey(),
  key: varchar("key", { length: 50 }).unique(),
  value: json("value").$type<Settings | AdminBootstrapSetting>().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export const atharRateLimits = mysqlTable("athar_rate_limits", {
  id: varchar("id", { length: 100 }).primaryKey(),
  count: int("count").default(0).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
}, t => [index("rate_expiry_idx").on(t.expiresAt)]);
