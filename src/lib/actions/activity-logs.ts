"use server";

import { db } from "@/lib/db";
import { activityLogs } from "@/lib/db/schema";
import { desc, sql } from "drizzle-orm";
import { requireAuth } from "@/lib/auth-guard";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

/**
 * Log an activity — internal server-side function.
 * No auth check needed as this is called by other authenticated actions.
 */
export async function logActivity(data: {
  userId?: number;
  action: string;
  entityType?: string;
  entityId?: number;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(activityLogs).values({
      userId: data.userId || null,
      action: data.action.slice(0, 500),
      entityType: data.entityType?.slice(0, 100) || null,
      entityId: data.entityId || null,
      details: data.details || null,
    });
  } catch (error) {
    console.error("Failed to log activity:", error);
  }
}

// Get recent activity logs — requires auth
export async function getRecentActivity(
  limit: number = 20
): Promise<ActionResult<typeof activityLogs.$inferSelect[]>> {
  try {
    await requireAuth();

    // Enforce max limit to prevent abuse
    const safeLimit = Math.min(Math.max(1, limit), 100);

    const result = await db
      .select()
      .from(activityLogs)
      .orderBy(desc(activityLogs.createdAt))
      .limit(safeLimit);

    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch activity logs:", error);
    return { success: false, error: "Failed to fetch activity logs" };
  }
}

// Get activity count for dashboard — requires auth
export async function getActivityCount(): Promise<number> {
  try {
    await requireAuth();

    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(activityLogs);
    return result?.count || 0;
  } catch {
    return 0;
  }
}
