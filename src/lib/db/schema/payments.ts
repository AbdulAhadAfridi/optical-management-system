import {
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
  integer,
  numeric,
} from "drizzle-orm/pg-core";
import { customers } from "./customers";
import { orders } from "./orders";
import { users } from "./users";

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  paymentId: varchar("payment_id", { length: 30 }).notNull().unique(),
  customerId: integer("customer_id")
    .notNull()
    .references(() => customers.id),
  orderId: integer("order_id").references(() => orders.id),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  paymentMethod: varchar("payment_method", { length: 50 }).notNull(),
  referenceNotes: text("reference_notes"),
  recordedBy: integer("recorded_by").references(() => users.id),
  paymentDate: timestamp('payment_date', { withTimezone: true }),
  idempotencyKey: varchar('idempotency_key', { length: 64 }).unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
