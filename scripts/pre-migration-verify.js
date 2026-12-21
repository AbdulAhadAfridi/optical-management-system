const { neon } = require('@neondatabase/serverless');
require('dotenv').config({ path: '.env.local' });
const sql = neon(process.env.DATABASE_URL);

async function verify() {
  console.log('=== PRE-MIGRATION DATA VERIFICATION ===');
  console.log('Timestamp:', new Date().toISOString());
  
  const counts = await sql`
    SELECT 'customers' AS tbl, COUNT(*)::int AS cnt FROM customers
    UNION ALL SELECT 'orders', COUNT(*)::int FROM orders
    UNION ALL SELECT 'payments', COUNT(*)::int FROM payments
    UNION ALL SELECT 'prescriptions', COUNT(*)::int FROM prescriptions
    UNION ALL SELECT 'frames', COUNT(*)::int FROM frames
    UNION ALL SELECT 'lenses', COUNT(*)::int FROM lenses
    UNION ALL SELECT 'contact_lenses', COUNT(*)::int FROM contact_lenses
    UNION ALL SELECT 'loose_items', COUNT(*)::int FROM loose_items
    UNION ALL SELECT 'daily_expenses', COUNT(*)::int FROM daily_expenses
    UNION ALL SELECT 'family_members', COUNT(*)::int FROM family_members
    UNION ALL SELECT 'settings', COUNT(*)::int FROM settings
    UNION ALL SELECT 'users', COUNT(*)::int FROM users
    UNION ALL SELECT 'activity_logs', COUNT(*)::int FROM activity_logs
  `;
  
  for (const row of counts) {
    console.log(`  ${row.tbl}: ${row.cnt}`);
  }
  
  // Save for post-migration comparison
  const fs = require('fs');
  fs.writeFileSync(
    'scripts/pre-migration-counts.json', 
    JSON.stringify(counts, null, 2)
  );
  console.log('\nSaved to scripts/pre-migration-counts.json');
}
verify().catch(console.error);
