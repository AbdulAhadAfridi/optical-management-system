import {
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
  integer,
  numeric,
  json,
} from "drizzle-orm/pg-core";

export const lenses = pgTable("lenses", {
  id: serial("id").primaryKey(),
  material: varchar("material", { length: 100 }),
  lensType: varchar("lens_type", { length: 100 }),
  lensSign: varchar("lens_sign", { length: 20 }),
  lensIndex: varchar("lens_index", { length: 10 }),
  features: json("features").$type<string[]>().default([]),
  pieces: integer("pieces").notNull().default(1),
  sellingPrice: numeric("selling_price", { precision: 10, scale: 2 }).default("0"),
  purchasingPrice: numeric("purchasing_price", { precision: 10, scale: 2 }).default("0"),
  discount: numeric("discount", { precision: 10, scale: 2 }).default("0"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
