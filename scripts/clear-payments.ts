import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL!);

async function main() {
  const result = await sql`DELETE FROM payments`;
  console.log("✅ All payment records deleted successfully.", result);
}

main().catch(console.error);
