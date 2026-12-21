import {
  pgTable,
  serial,
  date,
  numeric,
  text,
  json,
  timestamp,
} from "drizzle-orm/pg-core";

export type LooseItemEntry = { name: string; price: number };

export const looseItems = pgTable("loose_items", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  items: json("items").$type<LooseItemEntry[]>().default([]),
  total: numeric("total", { precision: 10, scale: 2 }).default("0"),
  lensSolution: numeric("lens_solution", { precision: 10, scale: 2 }).default("0"),
  onlyFrames: numeric("only_frames", { precision: 10, scale: 2 }).default("0"),
  onlySunglasses: numeric("only_sunglasses", { precision: 10, scale: 2 }).default("0"),
  colorLens: numeric("color_lens", { precision: 10, scale: 2 }).default("0"),
  clearLens: numeric("clear_lens", { precision: 10, scale: 2 }).default("0"),
  eyeTesting: numeric("eye_testing", { precision: 10, scale: 2 }).default("0"),
  cleaner: numeric("cleaner", { precision: 10, scale: 2 }).default("0"),
  repairingService: numeric("repairing_service", { precision: 10, scale: 2 }).default("0"),
  others: numeric("others", { precision: 10, scale: 2 }).default("0"),
  halfEye: numeric("half_eye", { precision: 10, scale: 2 }).default("0"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
