import {
  pgTable,
  serial,
  timestamp,
  varchar,
  integer,
  numeric,
  boolean,
} from "drizzle-orm/pg-core";

export const contactLenses = pgTable("contact_lenses", {
  id: serial("id").primaryKey(),
  type: varchar("type", { length: 20 }).notNull().default("contact"), // 'contact' | 'cosmetic'
  brand: varchar("brand", { length: 255 }),
  color: varchar("color", { length: 100 }),
  isClear: boolean("is_clear").default(false),
  lensPower: varchar("lens_power", { length: 50 }),
  pieces: integer("pieces").notNull().default(1),
  sellingPrice: numeric("selling_price", { precision: 10, scale: 2 }).default("0"),
  purchasingPrice: numeric("purchasing_price", { precision: 10, scale: 2 }).default("0"),
  discount: numeric("discount", { precision: 10, scale: 2 }).default("0"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
