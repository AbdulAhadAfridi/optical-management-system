const { neon } = require('@neondatabase/serverless');
require('dotenv').config({ path: '.env.local' });
const sql = neon(process.env.DATABASE_URL);

async function verify() {
  const r = await sql`SELECT payment_status, COUNT(*)::int as cnt FROM orders GROUP BY payment_status ORDER BY payment_status`;
  console.log('Payment status distribution:', JSON.stringify(r, null, 2));

  const newTables = await sql`SELECT table_name FROM information_schema.tables WHERE table_name IN ('order_items','order_prescriptions','order_extras','pinned_orders','financial_cycles') ORDER BY table_name`;
  console.log('\nNew tables:', newTables.map(t => t.table_name).join(', '));

  const newCols = await sql`SELECT table_name, column_name, data_type FROM information_schema.columns WHERE (table_name='orders' AND column_name IN ('payment_status','is_multi_item')) OR (table_name='frames' AND column_name='category') OR (table_name='payments' AND column_name IN ('payment_date','idempotency_key')) OR (table_name='prescriptions' AND column_name='person_name') ORDER BY table_name, column_name`;
  console.log('\nNew columns:', JSON.stringify(newCols, null, 2));

  // Verify TIMESTAMPTZ
  const tz = await sql`SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_name='orders' AND column_name='created_at'`;
  console.log('\nOrders created_at type:', tz[0]?.data_type);

  // Run backfill for any missed rows
  await sql`UPDATE orders SET payment_status = 'paid' WHERE remaining::numeric = 0 AND payment_status IS NULL`;
  await sql`UPDATE orders SET payment_status = 'partially_paid' WHERE remaining::numeric > 0 AND amount_received::numeric > 0 AND payment_status IS NULL`;
  await sql`UPDATE orders SET payment_status = 'unpaid' WHERE remaining::numeric > 0 AND (amount_received::numeric = 0 OR amount_received IS NULL) AND payment_status IS NULL`;
  
  const r2 = await sql`SELECT payment_status, COUNT(*)::int as cnt FROM orders GROUP BY payment_status ORDER BY payment_status`;
  console.log('\nAfter backfill:', JSON.stringify(r2, null, 2));
}
verify().catch(console.error);
