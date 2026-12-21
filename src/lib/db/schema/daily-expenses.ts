import {
  pgTable,
  serial,
  date,
  numeric,
  json,
  timestamp,
} from "drizzle-orm/pg-core";

export type ExpenseItem = { name: string; price: number };

export const dailyExpenses = pgTable("daily_expenses", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  items: json("items").$type<ExpenseItem[]>().default([]),
  total: numeric("total", { precision: 10, scale: 2 }).default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
