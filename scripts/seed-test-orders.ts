import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local" });
const sql = neon(process.env.DATABASE_URL!);

const LENS_TYPES = ["Single Vision", "Bifocal", "Progressive", "Flat Top"];
const LENS_MATERIALS = ["Glass", "Plastic", "Polycarbonate", "Polarized"];
const STATUSES = ["pending", "proceed", "ready", "delivered"];

function pad(n: number) { return String(n).padStart(4, "0"); }
function randInt(min: number, max: number) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function rand<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }

async function main() {
  console.log("🚀 Phase 2: Creating 9,904 orders linked to customers & frames...\n");

  // ── Load all customer IDs ──
  const customers = await sql`SELECT id FROM customers ORDER BY id` as { id: number }[];
  if (customers.length < 9904) {
    console.error(`❌ Only ${customers.length} customers found. Need 9904. Run Phase 1 first!`);
    return;
  }
  console.log(`  📋 Found ${customers.length} customers`);

  // ── Load all frames ──
  type Frame = { id: number; brand: string; model_no: string; frame_type: string; color: string; material: string; size: string; quantity: number; selling_price: string };
  const allFrames = await sql`SELECT id, brand, model_no, frame_type, color, material, size, quantity, selling_price FROM frames WHERE quantity > 0 ORDER BY id` as Frame[];
  if (allFrames.length === 0) {
    console.error("❌ No frames found in inventory. Run Phase 1 first!");
    return;
  }
  console.log(`  🖼️  Found ${allFrames.length} frames in inventory`);

  // Track frame quantities locally
  const frameQty: Record<number, number> = {};
  for (const f of allFrames) {
    frameQty[f.id] = f.quantity;
  }

  // ── Get current max order sequence ──
  const [ordSeq] = await sql`SELECT coalesce(max(cast(substring(order_number from '[0-9]+$') as integer)), 0) as max_seq FROM orders`;
  let ordNum = (ordSeq?.max_seq || 0) + 1;

  const year = new Date().getFullYear();
  const TOTAL_ORDERS = 9904;
  const BATCH_SIZE = 50;
  const batches = Math.ceil(TOTAL_ORDERS / BATCH_SIZE);

  // Random dates spanning last 12 months
  const now = Date.now();
  const oneYearAgo = now - 365 * 24 * 60 * 60 * 1000;

  for (let b = 0; b < batches; b++) {
    const batchStart = b * BATCH_SIZE;
    const batchEnd = Math.min(batchStart + BATCH_SIZE, TOTAL_ORDERS);
    const count = batchEnd - batchStart;

    const rows: string[] = [];

    for (let i = 0; i < count; i++) {
      const orderIdx = batchStart + i;
      const customer = customers[orderIdx];

      // Pick a random frame
      const availableFrames = allFrames.filter(f => frameQty[f.id] > 0);
      const frame = availableFrames.length > 0 ? rand(availableFrames) : allFrames[orderIdx % allFrames.length];

      // Deduct locally
      if (frameQty[frame.id] > 0) frameQty[frame.id]--;

      const orderNumber = `MO-${year}-${pad(ordNum)}`;
      const framePrice = Number(frame.selling_price) || randInt(1500, 15000);
      const lensPrice = randInt(500, 8000);
      const total = framePrice + lensPrice;
      const advance = randInt(0, total);
      const remaining = total - advance;
      const status = rand(STATUSES);
      const lensType = rand(LENS_TYPES);
      const lensMaterial = rand(LENS_MATERIALS);
      const randomDate = new Date(randInt(oneYearAgo, now)).toISOString();

      // Escape single quotes
      const esc = (s: string | null) => s ? `'${s.replace(/'/g, "''")}'` : "NULL";

      rows.push(`(
        '${orderNumber}', ${customer.id}, ${frame.id},
        ${esc(frame.brand)}, ${esc(frame.model_no)}, ${esc(frame.frame_type)}, ${esc(frame.color)}, ${esc(frame.material)}, ${esc(frame.size)},
        '${framePrice}', '0',
        ${esc(lensMaterial)}, ${esc(lensType)}, '1.56',
        '${lensPrice}', '0',
        '${total}', '0', '${total}', '${advance}', '${advance}', '${remaining}',
        '${status}', '${randomDate}'
      )`);

      ordNum++;
    }

    await sql.query(
      `INSERT INTO orders (
        order_number, customer_id, frame_id,
        frame_brand, frame_model, frame_type, frame_color, frame_material, frame_size,
        frame_price, frame_discount,
        lens_material, lens_type, lens_index,
        lens_price, lens_discount,
        subtotal, discount, total, advance, amount_received, remaining,
        status, created_at
      ) VALUES ${rows.join(",")}`
    );

    const progress = Math.round((batchEnd / TOTAL_ORDERS) * 100);
    process.stdout.write(`\r  📦 Orders: ${batchEnd.toLocaleString()} / ${TOTAL_ORDERS.toLocaleString()} (${progress}%)`);
  }

  console.log("\n  ✅ All 9,904 orders created!\n");

  // ── Update frame quantities in the database ──
  console.log("  🔄 Updating frame inventory quantities...");
  for (const f of allFrames) {
    const newQty = frameQty[f.id];
    const status = newQty <= 0 ? "sold" : "available";
    await sql`UPDATE frames SET quantity = ${newQty}, status = ${status}, updated_at = NOW() WHERE id = ${f.id}`;
  }
  console.log("  ✅ Frame quantities updated!\n");

  console.log("🎉 Phase 2 complete! All 9,904 orders created with frame inventory linked.");
  console.log("\n📋 To clean up later, run:  npx tsx scripts/clear-all.ts\n");
}

main().catch(console.error);
