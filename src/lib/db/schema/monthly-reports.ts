import { pgTable, serial, integer, text, timestamp, numeric } from "drizzle-orm/pg-core";
import { users } from "./users";
import { financialCycles } from "./financial-cycles";

export const monthlyFinancialReports = pgTable("monthly_financial_reports", {
  id: serial("id").primaryKey(),
  monthYear: text("month_year").notNull(), // e.g. "November 2026"
  cycleId: integer("cycle_id").references(() => financialCycles.id),
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  endDate: timestamp("end_date", { withTimezone: true }).notNull(),
  totalSales: numeric("total_sales", { precision: 12, scale: 2 }).notNull().default("0"),
  totalPayments: numeric("total_payments", { precision: 12, scale: 2 }).notNull().default("0"),
  totalReceivable: numeric("total_receivable", { precision: 12, scale: 2 }).notNull().default("0"),
  totalExpenses: numeric("total_expenses", { precision: 12, scale: 2 }).notNull().default("0"),
  netCashFlow: numeric("net_cash_flow", { precision: 12, scale: 2 }).notNull().default("0"),
  closedAt: timestamp("closed_at", { withTimezone: true }).notNull().defaultNow(),
  closedBy: integer("closed_by").references(() => users.id),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
