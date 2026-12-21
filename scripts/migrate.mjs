import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";

config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL);

async function migrate() {
  console.log("Running migration...");

  // 1. Frames: Add purchasing_price, quantity
  try {
    await sql`ALTER TABLE frames ADD COLUMN IF NOT EXISTS purchasing_price numeric(10,2) DEFAULT '0'`;
    console.log("✓ frames.purchasing_price added");
  } catch (e) { console.log("  frames.purchasing_price:", e.message); }

  try {
    await sql`ALTER TABLE frames ADD COLUMN IF NOT EXISTS quantity integer NOT NULL DEFAULT 1`;
    console.log("✓ frames.quantity added");
  } catch (e) { console.log("  frames.quantity:", e.message); }

  // 2. Lenses: Add purchasing_price, pieces
  try {
    await sql`ALTER TABLE lenses ADD COLUMN IF NOT EXISTS purchasing_price numeric(10,2) DEFAULT '0'`;
    console.log("✓ lenses.purchasing_price added");
  } catch (e) { console.log("  lenses.purchasing_price:", e.message); }

  try {
    await sql`ALTER TABLE lenses ADD COLUMN IF NOT EXISTS pieces integer NOT NULL DEFAULT 1`;
    console.log("✓ lenses.pieces added");
  } catch (e) { console.log("  lenses.pieces:", e.message); }

  // 3. Contact Lenses: Add purchasing_price, pieces
  try {
    await sql`ALTER TABLE contact_lenses ADD COLUMN IF NOT EXISTS purchasing_price numeric(10,2) DEFAULT '0'`;
    console.log("✓ contact_lenses.purchasing_price added");
  } catch (e) { console.log("  contact_lenses.purchasing_price:", e.message); }

  try {
    await sql`ALTER TABLE contact_lenses ADD COLUMN IF NOT EXISTS pieces integer NOT NULL DEFAULT 1`;
    console.log("✓ contact_lenses.pieces added");
  } catch (e) { console.log("  contact_lenses.pieces:", e.message); }

  // 4. Daily Expenses: Drop old columns, add new ones
  try {
    await sql`ALTER TABLE daily_expenses ADD COLUMN IF NOT EXISTS items json DEFAULT '[]'::json`;
    console.log("✓ daily_expenses.items added");
  } catch (e) { console.log("  daily_expenses.items:", e.message); }

  try {
    await sql`ALTER TABLE daily_expenses ADD COLUMN IF NOT EXISTS total numeric(10,2) DEFAULT '0'`;
    console.log("✓ daily_expenses.total added");
  } catch (e) { console.log("  daily_expenses.total:", e.message); }

  try {
    await sql`ALTER TABLE daily_expenses ADD COLUMN IF NOT EXISTS updated_at timestamp DEFAULT now() NOT NULL`;
    console.log("✓ daily_expenses.updated_at added");
  } catch (e) { console.log("  daily_expenses.updated_at:", e.message); }

  // Drop old daily_expenses columns
  const oldCols = ["tea_expense", "food_expense", "petrol_expense", "others"];
  for (const col of oldCols) {
    try {
      await sql(`ALTER TABLE daily_expenses DROP COLUMN IF EXISTS ${col}`);
      console.log(`✓ daily_expenses.${col} dropped`);
    } catch (e) { console.log(`  daily_expenses.${col}:`, e.message); }
  }

  // 5. Loose Items: Add updated_at if missing
  try {
    await sql`ALTER TABLE loose_items ADD COLUMN IF NOT EXISTS updated_at timestamp DEFAULT now() NOT NULL`;
    console.log("✓ loose_items.updated_at added");
  } catch (e) { console.log("  loose_items.updated_at:", e.message); }

  console.log("\n✅ Migration complete!");
}

migrate().catch(console.error);
