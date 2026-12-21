import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local" });
const sql = neon(process.env.DATABASE_URL!);

const BRANDS = ["Ray-Ban", "Oakley", "Gucci", "Prada", "Tom Ford", "Versace", "Dior", "Chanel", "Armani", "Boss"];
const MATERIALS = ["Plastic", "Metal", "Titanium", "Acetate", "TR-90", "Stainless Steel", "Sheet"];
const STATUSES = ["pending", "proceed", "ready"];
const LENS_TYPES = ["Single Vision", "Bifocal", "Progressive", "Flat Top"];
const LENS_MATERIALS = ["Glass", "Plastic", "Polycarbonate", "Polarized"];

function pad(n: number) { return String(n).padStart(4, "0"); }
function rand<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
function randPrice(min: number, max: number) { return Math.floor(Math.random() * (max - min + 1)) + min; }

async function main() {
  console.log("🚀 Creating 50 customers and 50 orders...\n");

  // Get current max customer sequence
  const [custSeq] = await sql`SELECT coalesce(max(cast(substring(customer_id from '[0-9]+$') as integer)), 0) as max_seq FROM customers`;
  let custNum = (custSeq?.max_seq || 0) + 1;

  // Get current max order sequence
  const [ordSeq] = await sql`SELECT coalesce(max(cast(substring(order_number from '[0-9]+$') as integer)), 0) as max_seq FROM orders`;
  let ordNum = (ordSeq?.max_seq || 0) + 1;

  const year = new Date().getFullYear();

  for (let i = 0; i < 50; i++) {
    const custId = `MO-C-${pad(custNum)}`;
    const fullName = `Test Customer ${custNum}`;
    const phone = `0312${String(1000000 + Math.floor(Math.random() * 9000000))}`;

    // Create customer
    const [customer] = await sql`
      INSERT INTO customers (customer_id, full_name, phone, address, star_rating, status)
      VALUES (${custId}, ${fullName}, ${phone}, ${"Test Address " + custNum}, ${Math.floor(Math.random() * 5) + 1}, 'active')
      RETURNING id
    `;

    // Create order
    const orderNumber = `MO-${year}-${pad(ordNum)}`;
    const framePrice = randPrice(1000, 15000);
    const lensPrice = randPrice(500, 8000);
    const total = framePrice + lensPrice;
    const advance = randPrice(0, total);
    const remaining = total - advance;
    const status = rand(STATUSES);
    const brand = rand(BRANDS);
    const material = rand(MATERIALS);
    const lensType = rand(LENS_TYPES);
    const lensMaterial = rand(LENS_MATERIALS);

    await sql`
      INSERT INTO orders (
        order_number, customer_id, 
        frame_brand, frame_model, frame_type, frame_color, frame_material, frame_size,
        frame_price, frame_discount,
        lens_material, lens_type, lens_index,
        lens_price, lens_discount,
        subtotal, discount, total, advance, amount_received, remaining,
        status, notes
      ) VALUES (
        ${orderNumber}, ${customer.id},
        ${brand}, ${"Model-" + (i + 1)}, ${"Full Rim"}, ${"Black"}, ${material}, ${"52-18-140"},
        ${String(framePrice)}, ${"0"},
        ${lensMaterial}, ${lensType}, ${"1.56"},
        ${String(lensPrice)}, ${"0"},
        ${String(total)}, ${"0"}, ${String(total)}, ${String(advance)}, ${String(advance)}, ${String(remaining)},
        ${status}, ${"Test order #" + ordNum}
      )
    `;

    console.log(`  ✅ ${custId} (${fullName}) → ${orderNumber} [${status}] — Total: Rs ${total}, Advance: Rs ${advance}`);
    custNum++;
    ordNum++;
  }

  console.log("\n🎉 Done! Created 50 customers and 50 orders.");
  console.log("\n📋 To clean up later, run:  npx tsx scripts/clear-all.ts");
}

main().catch(console.error);
