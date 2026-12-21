import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL!);

async function main() {
  console.log("Adding cycle_type column to financial_cycles if not exists...");
  await sql`
    ALTER TABLE financial_cycles
    ADD COLUMN IF NOT EXISTS cycle_type VARCHAR(20) NOT NULL DEFAULT 'daily';
  `;
  await sql`
    UPDATE financial_cycles
    SET cycle_type = 'monthly'
    WHERE notes LIKE 'Monthly cycle%';
  `;
  const rows = await sql`
    SELECT id, cycle_type, started_at, notes
    FROM financial_cycles
    ORDER BY started_at DESC
    LIMIT 10;
  `;
  console.log("✅ financial_cycles updated. Recent rows:", rows);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
