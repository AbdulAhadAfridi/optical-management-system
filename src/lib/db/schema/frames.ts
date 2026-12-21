import {
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
  integer,
  numeric,
} from "drizzle-orm/pg-core";

export const frames = pgTable("frames", {
  id: serial("id").primaryKey(),
  brand: varchar("brand", { length: 255 }),
  modelNo: varchar("model_no", { length: 255 }),
  frameType: varchar("frame_type", { length: 100 }),
  category: varchar('category', { length: 100 }),
  color: varchar("color", { length: 100 }),
  material: varchar("material", { length: 100 }),
  size: varchar("size", { length: 50 }),
  quantity: integer("quantity").notNull().default(1),
  sellingPrice: numeric("selling_price", { precision: 10, scale: 2 }).default("0"),
  purchasingPrice: numeric("purchasing_price", { precision: 10, scale: 2 }).default("0"),
  discount: numeric("discount", { precision: 10, scale: 2 }).default("0"),
  notes: text("notes"),
  status: varchar("status", { length: 20 }).notNull().default("available"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
