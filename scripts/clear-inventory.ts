import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL!);

async function main() {
  await sql`DELETE FROM lenses`;
  console.log("✅ All lenses deleted.");

  await sql`DELETE FROM frames`;
  console.log("✅ All frames deleted.");

  await sql`DELETE FROM contact_lenses`;
  console.log("✅ All contact/cosmetic lenses deleted.");

  await sql`DELETE FROM prescriptions`;
  console.log("✅ All prescriptions deleted.");
}

main().catch(console.error);
