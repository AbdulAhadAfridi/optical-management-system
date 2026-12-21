import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL);

async function dropOldCols() {
  console.log("Dropping old daily_expenses columns...");

  try {
    await sql`ALTER TABLE daily_expenses DROP COLUMN IF EXISTS tea_expense`;
    console.log("✓ tea_expense dropped");
  } catch (e) { console.log("  tea_expense:", e.message); }

  try {
    await sql`ALTER TABLE daily_expenses DROP COLUMN IF EXISTS food_expense`;
    console.log("✓ food_expense dropped");
  } catch (e) { console.log("  food_expense:", e.message); }

  try {
    await sql`ALTER TABLE daily_expenses DROP COLUMN IF EXISTS petrol_expense`;
    console.log("✓ petrol_expense dropped");
  } catch (e) { console.log("  petrol_expense:", e.message); }

  try {
    await sql`ALTER TABLE daily_expenses DROP COLUMN IF EXISTS others`;
    console.log("✓ others dropped");
  } catch (e) { console.log("  others:", e.message); }

  console.log("\n✅ Done!");
}

dropOldCols().catch(console.error);
