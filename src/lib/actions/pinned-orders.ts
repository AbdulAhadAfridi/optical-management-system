"use server";

import { dbPool } from "@/lib/db";
import { pinnedOrders } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth-guard";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

const MAX_PINNED_ORDERS = 20;

/** Pin an order — concurrency-safe with transaction + ON CONFLICT */
export async function pinOrder(orderId: number): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const userId = Number(session.user?.id) || 1;

    await dbPool.transaction(async (tx) => {
      // Lock existing pinned orders for this user to prevent concurrent race condition
      const existingPins = await tx.execute(
        sql`SELECT id FROM pinned_orders WHERE user_id = ${userId} FOR UPDATE`
      );
      const rawPins = existingPins as unknown as { rows?: unknown[] } & unknown[];
      const rows = rawPins.rows ?? rawPins;
      const count = Array.isArray(rows) ? rows.length : 0;

      if (count >= MAX_PINNED_ORDERS) {
        throw new Error(`Maximum ${MAX_PINNED_ORDERS} pinned orders reached`);
      }

      // Insert with ON CONFLICT for idempotency
      await tx.execute(
        sql`INSERT INTO pinned_orders (order_id, user_id)
            VALUES (${orderId}, ${userId})
            ON CONFLICT (order_id, user_id) DO NOTHING`
      );
    });

    revalidatePath("/orders");
    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    if (error instanceof Error && error.message.includes("Maximum")) {
      return { success: false, error: error.message };
    }
    console.error("Failed to pin order:", error);
    return { success: false, error: "Failed to pin order" };
  }
}

/** Unpin an order */
export async function unpinOrder(orderId: number): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const userId = Number(session.user?.id) || 1;

    await dbPool.transaction(async (tx) => {
      await tx.execute(
        sql`DELETE FROM pinned_orders WHERE order_id = ${orderId} AND user_id = ${userId}`
      );
    });

    revalidatePath("/orders");
    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to unpin order:", error);
    return { success: false, error: "Failed to unpin order" };
  }
}

/** Get all pinned order IDs for the current user */
export async function getPinnedOrderIds(): Promise<ActionResult<number[]>> {
  try {
    const session = await requireAuth();
    const userId = Number(session.user?.id) || 1;

    const result = await dbPool
      .select({ orderId: pinnedOrders.orderId })
      .from(pinnedOrders)
      .where(eq(pinnedOrders.userId, userId));

    return { success: true, data: result.map(r => r.orderId) };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to get pinned orders:", error);
    return { success: false, error: "Failed to get pinned orders" };
  }
}
