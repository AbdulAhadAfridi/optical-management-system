"use server";

import { db } from "@/lib/db";
import { looseItems } from "@/lib/db/schema";
import { createLooseItemSchema } from "@/lib/validations";
import { eq, desc, sql, gte, lte, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAuth, validateId } from "@/lib/auth-guard";
import type { LooseItemEntry } from "@/lib/db/schema/loose-items";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

export async function getLooseItems(from?: string, to?: string): Promise<ActionResult<typeof looseItems.$inferSelect[]>> {
  try {
    await requireAuth();
    const conditions = [];
    if (from) conditions.push(gte(looseItems.date, from));
    if (to) conditions.push(lte(looseItems.date, to));
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const result = await db
      .select()
      .from(looseItems)
      .where(where)
      .orderBy(desc(looseItems.date));

    // Synthesize items for legacy records
    const enriched = result.map(row => {
      let items = row.items || [];
      if (!Array.isArray(items) || items.length === 0) {
        const legacyList: LooseItemEntry[] = [];
        const map: [keyof typeof row, string][] = [
          ["lensSolution", "Lens Solution"],
          ["onlyFrames", "Only Frames"],
          ["onlySunglasses", "Only Sunglasses"],
          ["colorLens", "Color Lens"],
          ["clearLens", "Clear Lens"],
          ["eyeTesting", "Eye Testing"],
          ["cleaner", "Cleaner"],
          ["repairingService", "Repairing & Service"],
          ["others", "Others"],
          ["halfEye", "Half-Eye"],
        ];
        for (const [key, label] of map) {
          const val = Number(row[key] || 0);
          if (val > 0) legacyList.push({ name: label, price: val });
        }
        items = legacyList;
      }
      const total = Number(row.total || 0) > 0 ? Number(row.total) : items.reduce((s, it) => s + Number(it.price || 0), 0);
      return {
        ...row,
        items,
        total: String(total),
      };
    });

    return { success: true, data: enriched };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to get loose items:", error);
    return { success: false, error: "Failed to get loose items" };
  }
}

export async function getLooseItemsTotal(from?: string, to?: string): Promise<ActionResult<number>> {
  try {
    await requireAuth();
    const conditions = [];
    if (from) conditions.push(gte(looseItems.date, from));
    if (to) conditions.push(lte(looseItems.date, to));
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [row] = await db.select({
      total: sql<string>`COALESCE(
        SUM(
          CASE
            WHEN total::numeric > 0 OR (items IS NOT NULL AND json_array_length(items) > 0)
            THEN total::numeric
            ELSE (
              COALESCE(lens_solution::numeric,0) + COALESCE(only_frames::numeric,0) + 
              COALESCE(only_sunglasses::numeric,0) + COALESCE(color_lens::numeric,0) + 
              COALESCE(clear_lens::numeric,0) + COALESCE(eye_testing::numeric,0) + 
              COALESCE(cleaner::numeric,0) + COALESCE(repairing_service::numeric,0) + 
              COALESCE(others::numeric,0) + COALESCE(half_eye::numeric,0)
            )
          END
        ), 0)`,
    }).from(looseItems).where(where);
    return { success: true, data: Number(row?.total || 0) };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to get loose items total:", error);
    return { success: false, error: "Failed to get total" };
  }
}

export async function createLooseItem(input: unknown): Promise<ActionResult<typeof looseItems.$inferSelect>> {
  try {
    await requireAuth();

    const parsed = createLooseItemSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const items = parsed.data.items || [];
    let computedTotal = items.reduce((sum, item) => sum + item.price, 0);
    if (computedTotal === 0 && parsed.data.total) {
      computedTotal = Number(parsed.data.total);
    }

    const [item] = await db.insert(looseItems).values({
      date: parsed.data.date,
      items: items as LooseItemEntry[],
      total: String(computedTotal),
      note: parsed.data.note || null,
    }).returning();
    revalidatePath("/loose-items");
    revalidatePath("/");
    return { success: true, data: item };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create loose item:", error);
    return { success: false, error: "Failed to create loose item" };
  }
}

export async function updateLooseItem(id: number, input: unknown): Promise<ActionResult<typeof looseItems.$inferSelect>> {
  try {
    await requireAuth();
    const validId = validateId(id);

    const parsed = createLooseItemSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const items = parsed.data.items || [];
    let computedTotal = items.reduce((sum, item) => sum + item.price, 0);
    if (computedTotal === 0 && parsed.data.total) {
      computedTotal = Number(parsed.data.total);
    }

    const [updated] = await db.update(looseItems).set({
      date: parsed.data.date,
      items: items as LooseItemEntry[],
      total: String(computedTotal),
      note: parsed.data.note || null,
      updatedAt: new Date(),
    }).where(eq(looseItems.id, validId)).returning();
    revalidatePath("/loose-items");
    revalidatePath("/");
    return { success: true, data: updated };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update loose item:", error);
    return { success: false, error: "Failed to update loose item" };
  }
}

export async function deleteLooseItem(id: number): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(id);

    await db.delete(looseItems).where(eq(looseItems.id, validId));
    revalidatePath("/loose-items");
    revalidatePath("/");
    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to delete loose item:", error);
    return { success: false, error: "Failed to delete loose item" };
  }
}
