import {
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
  integer,
  numeric,
  json,
  boolean,
} from "drizzle-orm/pg-core";
import { customers } from "./customers";
import { familyMembers } from "./family-members";
import { prescriptions } from "./prescriptions";
import { frames } from "./frames";
import { users } from "./users";

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  orderNumber: varchar("order_number", { length: 30 }).notNull().unique(),
  customerId: integer("customer_id")
    .notNull()
    .references(() => customers.id),
  familyMemberId: integer("family_member_id").references(
    () => familyMembers.id,
    { onDelete: "set null" }
  ),
  prescriptionId: integer("prescription_id").references(
    () => prescriptions.id,
    { onDelete: "set null" }
  ),
  frameId: integer("frame_id").references(
    () => frames.id,
    { onDelete: "set null" }
  ),

  // Frame details (denormalized for order history)
  frameBrand: varchar("frame_brand", { length: 255 }),
  frameModel: varchar("frame_model", { length: 255 }),
  frameType: varchar("frame_type", { length: 100 }),
  frameColor: varchar("frame_color", { length: 100 }),
  frameMaterial: varchar("frame_material", { length: 100 }),
  frameSize: varchar("frame_size", { length: 50 }),
  framePrice: numeric("frame_price", { precision: 10, scale: 2 }).default("0"),
  frameDiscount: numeric("frame_discount", { precision: 10, scale: 2 }).default("0"),

  // Lens details (denormalized)
  lensMaterial: varchar("lens_material", { length: 100 }),
  lensType: varchar("lens_type", { length: 100 }),
  lensIndex: varchar("lens_index", { length: 10 }),
  lensFeatures: json("lens_features").$type<string[]>().default([]),
  lensPrice: numeric("lens_price", { precision: 10, scale: 2 }).default("0"),
  lensDiscount: numeric("lens_discount", { precision: 10, scale: 2 }).default("0"),

  // Contact lens details
  contactLensBrand: varchar("contact_lens_brand", { length: 255 }),
  contactLensColor: varchar("contact_lens_color", { length: 100 }),
  contactLensPower: varchar("contact_lens_power", { length: 50 }),
  contactLensPrice: numeric("contact_lens_price", { precision: 10, scale: 2 }).default("0"),
  contactLensDiscount: numeric("contact_lens_discount", { precision: 10, scale: 2 }).default("0"),

  // Cosmetic lens details
  cosmeticLensBrand: varchar("cosmetic_lens_brand", { length: 255 }),
  cosmeticLensColor: varchar("cosmetic_lens_color", { length: 100 }),
  cosmeticLensPower: varchar("cosmetic_lens_power", { length: 50 }),
  cosmeticLensPrice: numeric("cosmetic_lens_price", { precision: 10, scale: 2 }).default("0"),
  cosmeticLensDiscount: numeric("cosmetic_lens_discount", { precision: 10, scale: 2 }).default("0"),

  // Financials
  subtotal: numeric("subtotal", { precision: 10, scale: 2 }).default("0"),
  discount: numeric("discount", { precision: 10, scale: 2 }).default("0"),
  total: numeric("total", { precision: 10, scale: 2 }).default("0"),
  advance: numeric("advance", { precision: 10, scale: 2 }).default("0"),
  amountReceived: numeric("amount_received", { precision: 10, scale: 2 }).default("0"),
  remaining: numeric("remaining", { precision: 10, scale: 2 }).default("0"),

  paymentMethod: varchar("payment_method", { length: 50 }),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  paymentStatus: varchar('payment_status', { length: 30 }),
  isMultiItem: boolean('is_multi_item').default(false),
  notes: text("notes"),

  createdBy: integer("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
});
