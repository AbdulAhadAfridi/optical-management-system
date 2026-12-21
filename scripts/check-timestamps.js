const { neon } = require('@neondatabase/serverless');
require('dotenv').config({ path: '.env.local' });
const sql = neon(process.env.DATABASE_URL);

async function check() {
  const rows = await sql`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_name IN ('orders','payments','loose_items','daily_expenses','prescriptions','customers')
    AND column_name IN ('created_at','updated_at','delivered_at')
    ORDER BY table_name, column_name
  `;
  console.log('=== COLUMN TYPES ===');
  console.log(JSON.stringify(rows, null, 2));

  const s1 = await sql`SELECT created_at::text as val FROM orders LIMIT 2`;
  console.log('\n=== ORDERS SAMPLE ===');
  console.log(JSON.stringify(s1, null, 2));

  const s2 = await sql`SELECT created_at::text as val FROM payments LIMIT 2`;
  console.log('\n=== PAYMENTS SAMPLE ===');
  console.log(JSON.stringify(s2, null, 2));

  const s3 = await sql`SELECT created_at::text as val FROM loose_items LIMIT 2`;
  console.log('\n=== LOOSE ITEMS SAMPLE ===');
  console.log(JSON.stringify(s3, null, 2));

  const s4 = await sql`SELECT created_at::text as val FROM daily_expenses LIMIT 2`;
  console.log('\n=== DAILY EXPENSES SAMPLE ===');
  console.log(JSON.stringify(s4, null, 2));

  // Verify Neon server timezone
  const tz = await sql`SHOW timezone`;
  console.log('\n=== SERVER TIMEZONE ===');
  console.log(JSON.stringify(tz, null, 2));
}
check().catch(console.error);
