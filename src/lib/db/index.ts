import { neon } from "@neondatabase/serverless";
import { Pool } from "@neondatabase/serverless";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzlePool } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";
import * as relations from "./relations";

// ─── HTTP driver: fast reads & simple single-row writes (existing) ──
const sql = neon(process.env.DATABASE_URL!);

export const db = drizzleHttp(sql, {
  schema: { ...schema, ...relations },
});

// ─── Pool driver: genuine transactions (order creation, payments, cancellation) ──
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export const dbPool = drizzlePool(pool, {
  schema: { ...schema, ...relations },
});
