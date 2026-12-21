import { sql } from "drizzle-orm";

/**
 * Business timezone for Optical Management System — Asia/Karachi (UTC+5).
 * Used for defining "today", display formatting, and cycle calculations.
 */
export const BUSINESS_TIMEZONE = "Asia/Karachi";

/**
 * SQL fragment: start of today in business timezone (midnight PKT as TIMESTAMPTZ).
 * Independent of the database session timezone.
 */
export function businessTodayStartSQL() {
  return sql`(((now() AT TIME ZONE 'Asia/Karachi')::date || ' 00:00:00+05')::timestamptz)`;
}

/**
 * SQL fragment: start of the current month in business timezone (midnight PKT on 1st of month).
 */
export function businessMonthStartSQL() {
  return sql`((date_trunc('month', now() AT TIME ZONE 'Asia/Karachi')::date || ' 00:00:00+05')::timestamptz)`;
}

/**
 * SQL fragment: current DAILY financial summary cycle start timestamp.
 * Falls back to start-of-today (PKT) if no daily cycle has been started yet.
 */
export function dailyCycleStartSQL() {
  return sql`COALESCE(
    (SELECT started_at FROM financial_cycles WHERE cycle_type = 'daily' ORDER BY started_at DESC LIMIT 1),
    (((now() AT TIME ZONE 'Asia/Karachi')::date || ' 00:00:00+05')::timestamptz)
  )`;
}

/**
 * SQL fragment: current MONTHLY financial cycle start timestamp (Total Net Cash Flow).
 * Falls back to start-of-current-month (PKT) if no monthly cycle has been started yet.
 */
export function monthlyCycleStartSQL() {
  return sql`COALESCE(
    (SELECT started_at FROM financial_cycles WHERE cycle_type = 'monthly' ORDER BY started_at DESC LIMIT 1),
    ((date_trunc('month', now() AT TIME ZONE 'Asia/Karachi')::date || ' 00:00:00+05')::timestamptz)
  )`;
}

/**
 * Format a date for display in business timezone.
 * Use in server components / server actions.
 */
export function formatInBusinessTZ(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString("en-PK", { timeZone: BUSINESS_TIMEZONE });
}
