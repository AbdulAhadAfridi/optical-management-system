import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local" });
const sql = neon(process.env.DATABASE_URL!);

function pad(n: number) { return String(n).padStart(4, "0"); }

async function main() {
  console.log("🔧 Creating payment records for delivered orders...\n");

  // Find delivered orders that don't have a payment record
  const delivered = await sql`
    SELECT o.id, o.order_number, o.customer_id, o.total, o.created_at
    FROM orders o
    WHERE o.status = 'delivered'
      AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id)
    ORDER BY o.id
  ` as { id: number; order_number: string; customer_id: number; total: string; created_at: string }[];

  console.log(`  Found ${delivered.length} delivered orders without payment records`);

  if (delivered.length === 0) {
    console.log("  Nothing to do!");
    return;
  }

  // Get max payment sequence
  const [paySeq] = await sql`SELECT coalesce(max(cast(substring(payment_id from '[0-9]+$') as integer)), 0) as max_seq FROM payments`;
  let payNum = (paySeq?.max_seq || 0) + 1;

  const BATCH_SIZE = 50;
  const batches = Math.ceil(delivered.length / BATCH_SIZE);

  for (let b = 0; b < batches; b++) {
    const batchStart = b * BATCH_SIZE;
    const batchEnd = Math.min(batchStart + BATCH_SIZE, delivered.length);

    const rows: string[] = [];
    for (let i = batchStart; i < batchEnd; i++) {
      const o = delivered[i];
      const paymentId = `MO-P-${pad(payNum)}`;
      const total = Number(o.total) || 0;
      const dateStr = new Date(o.created_at).toISOString();

      rows.push(`('${paymentId}', ${o.id}, ${o.customer_id}, '${total}', 'cash', 'Final settlement on delivery', '${dateStr}')`);
      payNum++;
    }

    await sql.query(
      `INSERT INTO payments (payment_id, order_id, customer_id, amount, payment_method, reference_notes, created_at) VALUES ${rows.join(",")}`
    );

    // Also update the order to mark as fully paid
    for (let i = batchStart; i < batchEnd; i++) {
      const o = delivered[i];
      await sql`UPDATE orders SET amount_received = total, remaining = '0', delivered_at = created_at WHERE id = ${o.id}`;
    }

    const progress = Math.round((batchEnd / delivered.length) * 100);
    process.stdout.write(`\r  💳 Payments: ${batchEnd.toLocaleString()} / ${delivered.length.toLocaleString()} (${progress}%)`);
  }

  console.log("\n\n  ✅ All payment records created for delivered orders!");
}

main().catch(console.error);
