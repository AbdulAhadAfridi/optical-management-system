"use server";

import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth-guard";
import { DEFAULT_CURRENCY, getCurrencyMeta } from "@/lib/constants";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

export async function getCurrencySettings(): Promise<{ currency: string; symbol: string }> {
  try {
    const rows = await db
      .select()
      .from(settings)
      .where(inArray(settings.key, ["currency", "currency_symbol"]));

    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.key] = row.value || "";
    }

    const meta = getCurrencyMeta(map.currency, map.currency_symbol);
    return { currency: meta.code, symbol: meta.symbol };
  } catch (error) {
    console.error("Failed to fetch currency settings:", error);
    const meta = getCurrencyMeta(DEFAULT_CURRENCY);
    return { currency: meta.code, symbol: meta.symbol };
  }
}

export async function getSettings(): Promise<ActionResult<Record<string, string>>> {
  try {
    await requireAuth();

    const rows = await db.select().from(settings);
    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.key] = row.value || "";
    }
    return { success: true, data: map };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch settings:", error);
    return { success: false, error: "Failed to fetch settings" };
  }
}

export async function updateSettings(
  data: Record<string, string>
): Promise<ActionResult> {
  try {
    await requireAuth();

    // Validate input: normalize currency fields and limit key/value lengths
    for (const [key, rawValue] of Object.entries(data)) {
      if (typeof key !== "string" || key.length > 100) continue;
      if (typeof rawValue !== "string" || rawValue.length > 1000) continue;

      let value = rawValue;
      if (key === "currency") {
        value = rawValue.trim().toUpperCase().slice(0, 10) || DEFAULT_CURRENCY;
      } else if (key === "currency_symbol") {
        value = rawValue.trim().slice(0, 10);
      }

      const existing = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
      if (existing.length > 0) {
        await db.update(settings).set({ value, updatedAt: new Date() }).where(eq(settings.key, key));
      } else {
        await db.insert(settings).values({ key, value });
      }
    }
    revalidatePath("/settings");
    revalidatePath("/", "layout");
    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update settings:", error);
    return { success: false, error: "Failed to update settings" };
  }
}
