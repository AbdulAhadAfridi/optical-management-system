const { neon } = require('@neondatabase/serverless');
require('dotenv').config({ path: '.env.local' });
const sql = neon(process.env.DATABASE_URL);

async function migrate() {
  console.log('=== OPTICAL MANAGEMENT SYSTEM UPGRADE MIGRATION ===');
  console.log('Timestamp:', new Date().toISOString());

  // ── 1. Create new tables ──
  console.log('\n[1/8] Creating order_items table...');
  await sql`
    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      item_type VARCHAR(30) NOT NULL,
      frame_id INTEGER REFERENCES frames(id) ON DELETE SET NULL,
      lens_id INTEGER REFERENCES lenses(id) ON DELETE SET NULL,
      contact_lens_id INTEGER REFERENCES contact_lenses(id) ON DELETE SET NULL,
      brand VARCHAR(255),
      model VARCHAR(255),
      item_type_detail VARCHAR(100),
      color VARCHAR(100),
      material VARCHAR(100),
      size VARCHAR(50),
      lens_index VARCHAR(10),
      lens_sign VARCHAR(5),
      features JSON DEFAULT '[]',
      power VARCHAR(50),
      is_clear BOOLEAN DEFAULT false,
      price NUMERIC(10,2) DEFAULT 0,
      discount NUMERIC(10,2) DEFAULT 0,
      quantity INTEGER DEFAULT 1,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT chk_frame_fk CHECK (
        item_type != 'frame' OR frame_id IS NOT NULL OR (frame_id IS NULL AND lens_id IS NULL AND contact_lens_id IS NULL)
      ),
      CONSTRAINT chk_lens_fk CHECK (
        item_type != 'lens' OR lens_id IS NOT NULL OR (frame_id IS NULL AND lens_id IS NULL AND contact_lens_id IS NULL)
      ),
      CONSTRAINT chk_contact_fk CHECK (
        item_type NOT IN ('contact_lens','cosmetic_lens') OR contact_lens_id IS NOT NULL OR (frame_id IS NULL AND lens_id IS NULL AND contact_lens_id IS NULL)
      )
    )
  `;
  console.log('  ✓ order_items created');

  console.log('[2/8] Creating order_prescriptions table...');
  await sql`
    CREATE TABLE IF NOT EXISTS order_prescriptions (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      prescription_id INTEGER REFERENCES prescriptions(id) ON DELETE SET NULL,
      person_name VARCHAR(255) NOT NULL,
      source VARCHAR(255),
      prescription_date DATE,
      od_sph VARCHAR(20), od_cyl VARCHAR(20), od_axis VARCHAR(20),
      od_va VARCHAR(20), od_add VARCHAR(20),
      os_sph VARCHAR(20), os_cyl VARCHAR(20), os_axis VARCHAR(20),
      os_va VARCHAR(20), os_add VARCHAR(20),
      pd VARCHAR(20), near_pd VARCHAR(20), prism VARCHAR(50),
      remarks TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  console.log('  ✓ order_prescriptions created');

  console.log('[3/8] Creating order_extras table...');
  await sql`
    CREATE TABLE IF NOT EXISTS order_extras (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      name VARCHAR(255) NOT NULL,
      quantity INTEGER DEFAULT 1,
      price NUMERIC(10,2) DEFAULT 0,
      discount NUMERIC(10,2) DEFAULT 0,
      notes TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  console.log('  ✓ order_extras created');

  console.log('[4/8] Creating pinned_orders table...');
  await sql`
    CREATE TABLE IF NOT EXISTS pinned_orders (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(order_id, user_id)
    )
  `;
  console.log('  ✓ pinned_orders created');

  console.log('[5/8] Creating financial_cycles table...');
  await sql`
    CREATE TABLE IF NOT EXISTS financial_cycles (
      id SERIAL PRIMARY KEY,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      started_by INTEGER NOT NULL REFERENCES users(id),
      notes TEXT
    )
  `;
  console.log('  ✓ financial_cycles created');

  // ── 2. Add new columns to existing tables ──
  console.log('\n[6/8] Adding new columns to existing tables...');
  
  // orders: payment_status, is_multi_item
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status VARCHAR(30)`;
  await sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS is_multi_item BOOLEAN DEFAULT false`;
  console.log('  ✓ orders.payment_status, orders.is_multi_item added');

  // frames: category
  await sql`ALTER TABLE frames ADD COLUMN IF NOT EXISTS category VARCHAR(100)`;
  console.log('  ✓ frames.category added');

  // payments: payment_date, idempotency_key
  await sql`ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_date TIMESTAMPTZ`;
  await sql`ALTER TABLE payments ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(64)`;
  // Create unique index (ignores NULLs by default in PostgreSQL)
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS payments_idempotency_key_unique ON payments(idempotency_key) WHERE idempotency_key IS NOT NULL`;
  console.log('  ✓ payments.payment_date, payments.idempotency_key added');

  // prescriptions: person_name
  await sql`ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS person_name VARCHAR(255)`;
  console.log('  ✓ prescriptions.person_name added');

  // ── 3. Migrate timestamps to TIMESTAMPTZ ──
  console.log('\n[7/8] Migrating timestamps to TIMESTAMPTZ (UTC interpretation)...');
  
  // Orders
  await sql`ALTER TABLE orders ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC'`;
  await sql`ALTER TABLE orders ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC'`;
  await sql`ALTER TABLE orders ALTER COLUMN delivered_at TYPE TIMESTAMPTZ USING delivered_at AT TIME ZONE 'UTC'`;
  console.log('  ✓ orders timestamps → TIMESTAMPTZ');

  // Payments
  await sql`ALTER TABLE payments ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC'`;
  console.log('  ✓ payments timestamps → TIMESTAMPTZ');

  // Customers
  await sql`ALTER TABLE customers ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC'`;
  await sql`ALTER TABLE customers ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC'`;
  await sql`ALTER TABLE customers ALTER COLUMN deleted_at TYPE TIMESTAMPTZ USING deleted_at AT TIME ZONE 'UTC'`;
  console.log('  ✓ customers timestamps → TIMESTAMPTZ');

  // Prescriptions
  await sql`ALTER TABLE prescriptions ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC'`;
  await sql`ALTER TABLE prescriptions ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC'`;
  console.log('  ✓ prescriptions timestamps → TIMESTAMPTZ');

  // Loose Items
  await sql`ALTER TABLE loose_items ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC'`;
  await sql`ALTER TABLE loose_items ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC'`;
  console.log('  ✓ loose_items timestamps → TIMESTAMPTZ');

  // Daily Expenses
  await sql`ALTER TABLE daily_expenses ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC'`;
  await sql`ALTER TABLE daily_expenses ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC'`;
  console.log('  ✓ daily_expenses timestamps → TIMESTAMPTZ');

  // ── 4. Backfill payment_status ──
  console.log('\n[8/8] Backfilling payment_status on existing orders...');
  
  const r1 = await sql`UPDATE orders SET payment_status = 'paid' WHERE remaining::numeric = 0 AND payment_status IS NULL`;
  console.log('  ✓ Set paid:', r1.length || 0, 'rows');

  const r2 = await sql`UPDATE orders SET payment_status = 'partially_paid' WHERE remaining::numeric > 0 AND amount_received::numeric > 0 AND payment_status IS NULL`;
  console.log('  ✓ Set partially_paid:', r2.length || 0, 'rows');

  const r3 = await sql`UPDATE orders SET payment_status = 'unpaid' WHERE remaining::numeric > 0 AND (amount_received::numeric = 0 OR amount_received IS NULL) AND payment_status IS NULL`;
  console.log('  ✓ Set unpaid:', r3.length || 0, 'rows');

  console.log('\n=== MIGRATION COMPLETE ===');

  // ── Verify counts ──
  console.log('\n=== POST-MIGRATION VERIFICATION ===');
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
  `;
  
  const fs = require('fs');
  const preCounts = JSON.parse(fs.readFileSync('scripts/pre-migration-counts.json', 'utf8'));
  
  let allMatch = true;
  for (const row of counts) {
    const pre = preCounts.find(p => p.tbl === row.tbl);
    const match = pre && pre.cnt === row.cnt;
    const icon = match ? '✓' : '✗ MISMATCH!';
    console.log(`  ${icon} ${row.tbl}: ${row.cnt} (pre: ${pre?.cnt || '?'})`);
    if (!match) allMatch = false;
  }
  
  if (allMatch) {
    console.log('\n✅ ALL RECORD COUNTS MATCH — Migration successful!');
  } else {
    console.log('\n❌ RECORD COUNT MISMATCH — Investigate immediately!');
  }
}

migrate().catch(err => {
  console.error('\n❌ MIGRATION FAILED:', err);
  process.exit(1);
});
