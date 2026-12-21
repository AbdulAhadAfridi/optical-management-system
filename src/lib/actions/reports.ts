"use server";

import { db } from "@/lib/db";
import { orders, payments } from "@/lib/db/schema";
import { sql, gte, lte, and, ne, gt } from "drizzle-orm";
import { requireAuth } from "@/lib/auth-guard";
// import { BUSINESS_TIMEZONE } from "@/lib/business-date";

type ReportData = {
  totalOrders: number;
  totalRevenue: number;
  totalPayments: number;
  pendingBalance: number;
  statusBreakdown: { status: string; count: number }[];
  paymentStatusBreakdown: { status: string; count: number }[];
  recentOrders: Record<string, unknown>[];
};

export async function getReportData(options?: {
  date?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<{ success: true; data: ReportData } | { success: false; error: string }> {
  try {
    await requireAuth();

    const orderDateConditions = [ne(orders.status, "cancelled")];
    const paymentDateConditions = [];

    // Note: Since we are querying using BUSINESS_TIMEZONE, 
    // we append +05:00 to interpret the strings precisely as PKT.
    if (options?.date) {
      const dayStart = new Date(`${options.date}T00:00:00+05:00`);
      const dayEnd = new Date(`${options.date}T23:59:59.999+05:00`);
      
      orderDateConditions.push(gte(orders.createdAt, dayStart));
      orderDateConditions.push(lte(orders.createdAt, dayEnd));

      paymentDateConditions.push(gte(sql`COALESCE(${payments.paymentDate}, ${payments.createdAt})`, dayStart));
      paymentDateConditions.push(lte(sql`COALESCE(${payments.paymentDate}, ${payments.createdAt})`, dayEnd));
    } else if (options?.dateFrom || options?.dateTo) {
      if (options.dateFrom) {
        const from = new Date(`${options.dateFrom}T00:00:00+05:00`);
        orderDateConditions.push(gte(orders.createdAt, from));
        paymentDateConditions.push(gte(sql`COALESCE(${payments.paymentDate}, ${payments.createdAt})`, from));
      }
      if (options.dateTo) {
        const to = new Date(`${options.dateTo}T23:59:59.999+05:00`);
        orderDateConditions.push(lte(orders.createdAt, to));
        paymentDateConditions.push(lte(sql`COALESCE(${payments.paymentDate}, ${payments.createdAt})`, to));
      }
    }

    const orderWhere = and(...orderDateConditions);
    const paymentWhere = paymentDateConditions.length > 0 ? and(...paymentDateConditions) : undefined;

    const [orderCount] = await db.select({ count: sql<number>`count(*)` }).from(orders).where(orderWhere);
    const [revenue] = await db.select({ sum: sql<string>`COALESCE(SUM(total::numeric), 0)` }).from(orders).where(orderWhere);
    const [paymentSum] = await db.select({ sum: sql<string>`COALESCE(SUM(amount::numeric), 0)` }).from(payments).where(paymentWhere);
    const [pendingBal] = await db.select({ sum: sql<string>`COALESCE(SUM(remaining::numeric), 0)` }).from(orders).where(and(orderWhere, gt(orders.remaining, "0")));

    const statusRows = await db.select({ status: orders.status, count: sql<number>`count(*)` }).from(orders).where(orderWhere).groupBy(orders.status);
    const paymentStatusRows = await db.select({ status: sql<string>`COALESCE(${orders.paymentStatus}, 'pending')`, count: sql<number>`count(*)` }).from(orders).where(orderWhere).groupBy(sql`COALESCE(${orders.paymentStatus}, 'pending')`);

    const recent = await db
      .select({ id: orders.id, orderNumber: orders.orderNumber, total: orders.total, remaining: orders.remaining, status: orders.status, paymentStatus: orders.paymentStatus, createdAt: orders.createdAt, frameBrand: orders.frameBrand })
      .from(orders)
      .where(orderWhere)
      .orderBy(sql`${orders.createdAt} DESC`)
      .limit(200);

    return {
      success: true,
      data: {
        totalOrders: orderCount?.count || 0,
        totalRevenue: Number(revenue?.sum || 0),
        totalPayments: Number(paymentSum?.sum || 0),
        pendingBalance: Number(pendingBal?.sum || 0),
        statusBreakdown: statusRows.map(r => ({ status: r.status, count: r.count })),
        paymentStatusBreakdown: paymentStatusRows.map(r => ({ status: r.status, count: r.count })),
        recentOrders: recent as unknown as Record<string, unknown>[],
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to get report data:", error);
    return { success: false, error: "Failed to generate report" };
  }
}
