"use server";

import { db } from "@/lib/db";
import { customers, orders, frames } from "@/lib/db/schema";
import { or, ilike, and, isNull } from "drizzle-orm";
import { requireAuth } from "@/lib/auth-guard";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit";

type SearchResult = { type: string; id: number; title: string; subtitle: string; href: string };

export async function globalSearch(query: string): Promise<{ success: true; data: SearchResult[] } | { success: false; error: string }> {
  try {
    await requireAuth();

    // Input length validation
    if (!query || typeof query !== "string") return { success: true, data: [] };
    const sanitizedQuery = query.trim().slice(0, 100);
    if (sanitizedQuery.length < 2) return { success: true, data: [] };

    // Rate limit search
    if (!rateLimit("search-global", RATE_LIMITS.SEARCH.maxAttempts, RATE_LIMITS.SEARCH.windowMs)) {
      return { success: false, error: "Too many search requests. Please slow down." };
    }

    const results: SearchResult[] = [];
    const q = `%${sanitizedQuery}%`;

    // Search customers (exclude soft-deleted)
    const custResults = await db
      .select({ id: customers.id, fullName: customers.fullName, customerId: customers.customerId, phone: customers.phone })
      .from(customers)
      .where(and(isNull(customers.deletedAt), or(ilike(customers.fullName, q), ilike(customers.phone, q), ilike(customers.customerId, q))))
      .limit(5);
    for (const c of custResults) {
      results.push({ type: "Customer", id: c.id, title: c.fullName, subtitle: `${c.customerId} \u2022 ${c.phone}`, href: `/customers/${c.id}` });
    }

    // Search orders
    const ordResults = await db
      .select({ id: orders.id, orderNumber: orders.orderNumber, frameBrand: orders.frameBrand, status: orders.status })
      .from(orders)
      .where(or(ilike(orders.orderNumber, q), ilike(orders.frameBrand, q)))
      .limit(5);
    for (const o of ordResults) {
      results.push({ type: "Order", id: o.id, title: o.orderNumber, subtitle: `${o.frameBrand || "No frame"} \u2022 ${o.status}`, href: `/orders/${o.id}` });
    }

    // Search frames
    const frameResults = await db
      .select({ id: frames.id, brand: frames.brand, modelNo: frames.modelNo })
      .from(frames)
      .where(or(ilike(frames.brand, q), ilike(frames.modelNo, q)))
      .limit(5);
    for (const f of frameResults) {
      results.push({ type: "Frame", id: f.id, title: f.brand || "Unknown", subtitle: f.modelNo || "", href: "/frames" });
    }

    return { success: true, data: results };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Search failed:", error);
    return { success: false, error: "Search failed" };
  }
}
