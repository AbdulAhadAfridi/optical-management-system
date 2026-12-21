import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL!);

async function main() {
  console.log("Checking and creating monthly_financial_reports table if not exists...");
  await sql`
    CREATE TABLE IF NOT EXISTS monthly_financial_reports (
      id SERIAL PRIMARY KEY,
      month_year TEXT NOT NULL,
      cycle_id INTEGER REFERENCES financial_cycles(id) ON DELETE SET NULL,
      start_date TIMESTAMPTZ NOT NULL,
      end_date TIMESTAMPTZ NOT NULL,
      total_sales NUMERIC(12, 2) NOT NULL DEFAULT 0,
      total_payments NUMERIC(12, 2) NOT NULL DEFAULT 0,
      total_receivable NUMERIC(12, 2) NOT NULL DEFAULT 0,
      total_expenses NUMERIC(12, 2) NOT NULL DEFAULT 0,
      net_cash_flow NUMERIC(12, 2) NOT NULL DEFAULT 0,
      closed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      closed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;
  console.log("✅ monthly_financial_reports table verified/created successfully.");
}

main().catch(console.error);
