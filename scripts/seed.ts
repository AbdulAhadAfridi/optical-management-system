import { config } from "dotenv";
config({ path: ".env.local" });

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { hash } from "bcryptjs";
import * as schema from "../src/lib/db/schema";

async function seed() {
  const DATABASE_URL = process.env.DATABASE_URL;
  if (!DATABASE_URL) {
    console.error("❌ DATABASE_URL environment variable is required");
    process.exit(1);
  }

  const adminEmail = process.env.ADMIN_EMAIL || "admin@oms.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin123@";

  console.log("🌱 Seeding database...");
  console.log(`  📧 Admin email: ${adminEmail}`);

  const sql = neon(DATABASE_URL);
  const db = drizzle(sql, { schema });

  const passwordHash = await hash(adminPassword, 12);

  try {
    // Check if admin exists
    const existing = await db.select().from(schema.users).limit(1);

    if (existing.length === 0) {
      await db.insert(schema.users).values({
        name: "Admin",
        email: adminEmail,
        passwordHash,
        role: "admin",
      });
      console.log(`✅ Admin user created: ${adminEmail} / ${adminPassword}`);
    } else {
      console.log("ℹ️  Admin user already exists, skipping");
    }

    // Insert default settings
    const settingsExist = await db.select().from(schema.settings).limit(1);

    if (settingsExist.length === 0) {
      await db.insert(schema.settings).values([
        { key: "shop_name", value: "Optical Management System" },
        { key: "shop_phone", value: "" },
        { key: "shop_whatsapp", value: "" },
        { key: "shop_address", value: "" },
        { key: "invoice_prefix", value: "MO" },
        { key: "order_prefix", value: "MO" },
        { key: "currency", value: "PKR" },
      ]);
      console.log("✅ Default settings created");
    } else {
      console.log("ℹ️  Settings already exist, skipping");
    }

    console.log("🎉 Seeding complete!");
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  }
}

seed();
