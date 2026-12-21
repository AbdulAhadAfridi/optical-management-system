import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local" });
const sql = neon(process.env.DATABASE_URL!);

async function main() {
  // Truncate all tables with CASCADE to handle foreign keys, restart identity to reset serial IDs
  await sql`TRUNCATE TABLE 
    activity_logs,
    payments,
    orders,
    prescriptions,
    family_members,
    customers,
    contact_lenses,
    lenses,
    frames,
    loose_items,
    daily_expenses
  RESTART IDENTITY CASCADE`;

  console.log("✅ All data cleared from every table!");
  console.log("   - activity_logs");
  console.log("   - payments");
  console.log("   - orders");
  console.log("   - prescriptions");
  console.log("   - family_members");
  console.log("   - customers");
  console.log("   - contact_lenses");
  console.log("   - lenses");
  console.log("   - frames");
  console.log("   - loose_items");
  console.log("   - daily_expenses");
  console.log("\n🔄 Serial IDs reset to 1. Database is fresh!");
}

main().catch(console.error);
