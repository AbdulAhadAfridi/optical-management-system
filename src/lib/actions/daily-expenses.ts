"use server";

import { db } from "@/lib/db";
import { dailyExpenses } from "@/lib/db/schema";
import { createDailyExpenseSchema } from "@/lib/validations";
import { eq, desc, sql, gte, lte, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAuth, validateId } from "@/lib/auth-guard";
import type { ExpenseItem } from "@/lib/db/schema/daily-expenses";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

export async function getDailyExpenses(from?: string, to?: string): Promise<ActionResult<typeof dailyExpenses.$inferSelect[]>> {
  try {
    await requireAuth();
    const conditions = [];
    if (from) conditions.push(gte(dailyExpenses.date, from));
    if (to) conditions.push(lte(dailyExpenses.date, to));
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const result = await db
      .select()
      .from(dailyExpenses)
      .where(where)
      .orderBy(desc(dailyExpenses.date));
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to get daily expenses:", error);
    return { success: false, error: "Failed to get daily expenses" };
  }
}

export async function getDailyExpensesTotal(from?: string, to?: string): Promise<ActionResult<number>> {
  try {
    await requireAuth();
    const conditions = [];
    if (from) conditions.push(gte(dailyExpenses.date, from));
    if (to) conditions.push(lte(dailyExpenses.date, to));
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [row] = await db.select({
      total: sql<string>`COALESCE(SUM(total::numeric), 0)`,
    }).from(dailyExpenses).where(where);
    return { success: true, data: Number(row?.total || 0) };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to get daily expenses total:", error);
    return { success: false, error: "Failed to get total" };
  }
}

export async function createDailyExpense(input: unknown): Promise<ActionResult<typeof dailyExpenses.$inferSelect>> {
  try {
    await requireAuth();

    const parsed = createDailyExpenseSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const computedTotal = parsed.data.items.reduce((sum, item) => sum + item.price, 0);

    const [item] = await db.insert(dailyExpenses).values({
      date: parsed.data.date,
      items: parsed.data.items as ExpenseItem[],
      total: String(computedTotal),
    }).returning();
    revalidatePath("/daily-expenses");
    return { success: true, data: item };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create daily expense:", error);
    return { success: false, error: "Failed to create daily expense" };
  }
}

export async function updateDailyExpense(id: number, input: unknown): Promise<ActionResult<typeof dailyExpenses.$inferSelect>> {
  try {
    await requireAuth();
    const validId = validateId(id);

    const parsed = createDailyExpenseSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const computedTotal = parsed.data.items.reduce((sum, item) => sum + item.price, 0);

    const [updated] = await db.update(dailyExpenses).set({
      date: parsed.data.date,
      items: parsed.data.items as ExpenseItem[],
      total: String(computedTotal),
      updatedAt: new Date(),
    }).where(eq(dailyExpenses.id, validId)).returning();
    revalidatePath("/daily-expenses");
    return { success: true, data: updated };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update daily expense:", error);
    return { success: false, error: "Failed to update daily expense" };
  }
}

export async function deleteDailyExpense(id: number): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(id);

    await db.delete(dailyExpenses).where(eq(dailyExpenses.id, validId));
    revalidatePath("/daily-expenses");
    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to delete daily expense:", error);
    return { success: false, error: "Failed to delete daily expense" };
  }
}
