"use server";

import { db } from "@/lib/db";
import { orders, payments, looseItems, dailyExpenses, financialCycles, monthlyFinancialReports } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth-guard";
import { dailyCycleStartSQL, monthlyCycleStartSQL, businessTodayStartSQL } from "@/lib/business-date";
import { getCurrencySettings } from "@/lib/actions/settings";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

export type DailyFinancialsData = {
  // 5 Key Daily Terms
  todaysSales: number;
  todaysSalesOrders: number;
  todaysSalesLoose: number;
  paymentsReceived: number;
  paymentsReceivedOrders: number;
  paymentsReceivedLoose: number;
  outstanding: number;
  outstandingCustomers: number;
  todaysExpenses: number;
  netCashFlow: number;

  // Monthly Cycle Accumulation (for Total Net Cash Flow on Dashboard)
  monthlyNetCashFlow: number;
  currentCycleStart: string;
  currentMonthName: string;
  cycleTotalSales: number;
  cycleTotalPayments: number;
  cycleTotalExpenses: number;
  cycleTotalReceivable: number;
};

/**
 * Get daily financials (for today in PKT) and the current month's accumulated Net Cash Flow.
 * Daily Summary and Monthly Net Cash Flow track completely independent cycle clocks.
 */
export async function getDailyFinancials(): Promise<ActionResult<DailyFinancialsData>> {
  try {
    await requireAuth();
    const dailyCycleStart = dailyCycleStartSQL();
    const monthlyCycleStart = monthlyCycleStartSQL();
    const todayMidnight = businessTodayStartSQL();
    // For today's cards: if a daily cycle reset happened today, start from that daily reset; otherwise midnight today
    const effTodayStart = sql`GREATEST(${todayMidnight}, ${dailyCycleStart})`;

    // ─── 1. TODAY'S DAILY FINANCIALS (5 Key Terms) ───────────────────────────
    // Today's order sales
    const [todayOrderSales] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(total::numeric), 0)`,
        receivable: sql<string>`COALESCE(SUM(remaining::numeric), 0)`,
        custCount: sql<number>`COUNT(DISTINCT customer_id)`
      })
      .from(orders)
      .where(sql`created_at >= ${effTodayStart} AND status != 'cancelled'`);

    // Today's loose items sales (instant cash sales)
    const [todayLooseSales] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(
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
        ), 0)`
      })
      .from(looseItems)
      .where(sql`created_at >= ${effTodayStart}`);

    // Today's order payments received
    const [todayOrderPayments] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(amount::numeric), 0)`
      })
      .from(payments)
      .where(sql`COALESCE(payment_date, created_at) >= ${effTodayStart}`);

    // Today's expenses
    const [todayExpenses] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(total::numeric), 0)`
      })
      .from(dailyExpenses)
      .where(sql`created_at >= ${effTodayStart}`);

    const todayOrderSalesNum = Number(todayOrderSales?.sum || 0);
    const todayLooseSalesNum = Number(todayLooseSales?.sum || 0);
    const todaysSalesTotal = todayOrderSalesNum + todayLooseSalesNum;

    const todayOrderPaymentsNum = Number(todayOrderPayments?.sum || 0);
    const paymentsReceivedTotal = todayOrderPaymentsNum + todayLooseSalesNum; // Actual cash received

    const todayReceivableNum = Number(todayOrderSales?.receivable || 0);
    const todayExpensesNum = Number(todayExpenses?.sum || 0);
    const dailyNetCashFlow = paymentsReceivedTotal - todayExpensesNum;

    // ─── 2. CURRENT MONTHLY CYCLE ACCUMULATION (Total Net Cash Flow) ──────────
    // Order payments in current monthly cycle
    const [cycleOrderPayments] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(amount::numeric), 0)`
      })
      .from(payments)
      .where(sql`COALESCE(payment_date, created_at) >= ${monthlyCycleStart}`);

    // Loose items in current monthly cycle
    const [cycleLooseSales] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(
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
        ), 0)`
      })
      .from(looseItems)
      .where(sql`created_at >= ${monthlyCycleStart}`);

    // Expenses in current monthly cycle
    const [cycleExpenses] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(total::numeric), 0)`
      })
      .from(dailyExpenses)
      .where(sql`created_at >= ${monthlyCycleStart}`);

    // Order sales in current monthly cycle
    const [cycleOrderSales] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(total::numeric), 0)`,
        receivable: sql<string>`COALESCE(SUM(remaining::numeric), 0)`
      })
      .from(orders)
      .where(sql`created_at >= ${monthlyCycleStart} AND status != 'cancelled'`);

    // Latest monthly cycle record info
    const [activeCycle] = await db
      .select()
      .from(financialCycles)
      .where(eq(financialCycles.cycleType, "monthly"))
      .orderBy(sql`${financialCycles.startedAt} DESC`)
      .limit(1);

    const cyclePaymentsNum = Number(cycleOrderPayments?.sum || 0) + Number(cycleLooseSales?.sum || 0);
    const cycleExpensesNum = Number(cycleExpenses?.sum || 0);
    const monthlyNetCashFlow = cyclePaymentsNum - cycleExpensesNum;

    const currentCycleStart = activeCycle?.startedAt
      ? new Date(activeCycle.startedAt).toISOString()
      : new Date().toISOString();

    const currentMonthName = new Date().toLocaleString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Karachi",
    });

    return {
      success: true,
      data: {
        todaysSales: todaysSalesTotal,
        todaysSalesOrders: todayOrderSalesNum,
        todaysSalesLoose: todayLooseSalesNum,
        paymentsReceived: paymentsReceivedTotal,
        paymentsReceivedOrders: todayOrderPaymentsNum,
        paymentsReceivedLoose: todayLooseSalesNum,
        outstanding: todayReceivableNum,
        outstandingCustomers: todayOrderSales?.custCount || 0,
        todaysExpenses: todayExpensesNum,
        netCashFlow: dailyNetCashFlow,

        monthlyNetCashFlow,
        currentCycleStart,
        currentMonthName,
        cycleTotalSales: Number(cycleOrderSales?.sum || 0) + Number(cycleLooseSales?.sum || 0),
        cycleTotalPayments: cyclePaymentsNum,
        cycleTotalExpenses: cycleExpensesNum,
        cycleTotalReceivable: Number(cycleOrderSales?.receivable || 0),
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch daily financials:", error);
    return { success: false, error: "Failed to fetch daily financials" };
  }
}

/**
 * Reset ONLY the Daily Financial Summary cycle.
 * Does NOT affect Monthly Total Net Cash Flow and does NOT create a monthly report.
 */
export async function startNewDailyCycle(): Promise<ActionResult<{ startedAt: string }>> {
  try {
    const session = await requireAuth();
    const userId = Number(session.user?.id) || 1;
    const now = new Date();

    await db.insert(financialCycles).values({
      cycleType: "daily",
      startedAt: now,
      startedBy: userId,
      notes: `Daily financial summary reset on ${now.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Karachi",
      })}`,
    });

    revalidatePath("/");
    return {
      success: true,
      data: { startedAt: now.toISOString() },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to start new daily cycle:", error);
    return { success: false, error: "Failed to start new daily cycle" };
  }
}

/**
 * Start a new monthly financial cycle (Total Net Cash Flow reset).
 * Closes the active monthly cycle, archives the completed month's records to monthly_financial_reports,
 * resets current month Total Net Cash Flow to Rs. 0, and leaves Daily Financial Summary untouched.
 */
export async function startNewMonthlyCycle(): Promise<ActionResult<{ monthYear: string; netCashFlow: number }>> {
  try {
    const session = await requireAuth();
    const userId = Number(session.user?.id) || 1;

    // 1. Get the current active monthly cycle
    const [latestCycle] = await db
      .select()
      .from(financialCycles)
      .where(eq(financialCycles.cycleType, "monthly"))
      .orderBy(sql`${financialCycles.startedAt} DESC`)
      .limit(1);

    const now = new Date();
    const pktDateStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Karachi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const pktMonthStart = new Date(`${pktDateStr.slice(0, 7)}-01T00:00:00+05:00`);

    // Default cycle start if none exists: 1st day of current month in PKT
    const cycleStartDate = latestCycle ? new Date(latestCycle.startedAt) : pktMonthStart;
    const cycleEndDate = now;

    // 2. Query closing cycle figures
    const [orderSales] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(total::numeric), 0)`,
        receivable: sql<string>`COALESCE(SUM(remaining::numeric), 0)`,
      })
      .from(orders)
      .where(sql`created_at >= ${cycleStartDate} AND created_at <= ${cycleEndDate} AND status != 'cancelled'`);

    const [looseSales] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(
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
        ), 0)`
      })
      .from(looseItems)
      .where(sql`created_at >= ${cycleStartDate} AND created_at <= ${cycleEndDate}`);

    const [paymentsRec] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(amount::numeric), 0)`
      })
      .from(payments)
      .where(sql`COALESCE(payment_date, created_at) >= ${cycleStartDate} AND COALESCE(payment_date, created_at) <= ${cycleEndDate}`);

    const [expensesRec] = await db
      .select({
        sum: sql<string>`COALESCE(SUM(total::numeric), 0)`
      })
      .from(dailyExpenses)
      .where(sql`created_at >= ${cycleStartDate} AND created_at <= ${cycleEndDate}`);

    const totalOrderSales = Number(orderSales?.sum || 0);
    const totalLooseSales = Number(looseSales?.sum || 0);
    const totalSalesNum = totalOrderSales + totalLooseSales;
    const totalOrderPayments = Number(paymentsRec?.sum || 0);
    const totalPaymentsNum = totalOrderPayments + totalLooseSales;
    const totalReceivableNum = Number(orderSales?.receivable || 0);
    const totalExpensesNum = Number(expensesRec?.sum || 0);
    const netCashFlowNum = totalPaymentsNum - totalExpensesNum;

    const monthYear = cycleStartDate.toLocaleString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Karachi",
    });

    // 3. Prevent duplicate report if button is clicked repeatedly
    if (latestCycle?.id) {
      const [existing] = await db
        .select()
        .from(monthlyFinancialReports)
        .where(sql`cycle_id = ${latestCycle.id}`)
        .limit(1);

      if (existing) {
        return {
          success: false,
          error: "Current monthly cycle has already been closed and archived to Reports.",
        };
      }
    }

    // Prevent empty zero-transaction cycles from cluttering reports
    if (
      totalSalesNum === 0 &&
      totalPaymentsNum === 0 &&
      totalExpensesNum === 0 &&
      totalReceivableNum === 0
    ) {
      const { symbol } = await getCurrencySettings();
      return {
        success: false,
        error: `Total Net Cash Flow is already at ${symbol} 0 with no transactions in the current cycle.`,
      };
    }

    // 4. Save completed month's financial records to monthly_financial_reports
    await db.insert(monthlyFinancialReports).values({
      monthYear,
      cycleId: latestCycle?.id || null,
      startDate: cycleStartDate,
      endDate: cycleEndDate,
      totalSales: totalSalesNum.toFixed(2),
      totalPayments: totalPaymentsNum.toFixed(2),
      totalReceivable: totalReceivableNum.toFixed(2),
      totalExpenses: totalExpensesNum.toFixed(2),
      netCashFlow: netCashFlowNum.toFixed(2),
      closedAt: now,
      closedBy: userId,
      notes: `Closed monthly cycle (${monthYear})`,
    });

    // 5. Start new monthly cycle in financial_cycles
    await db.insert(financialCycles).values({
      cycleType: "monthly",
      startedAt: now,
      startedBy: userId,
      notes: `Monthly cycle started on ${now.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Karachi" })}`,
    });

    revalidatePath("/");
    revalidatePath("/reports");
    return {
      success: true,
      data: {
        monthYear,
        netCashFlow: netCashFlowNum,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to start new monthly cycle:", error);
    return { success: false, error: "Failed to start new monthly cycle" };
  }
}

export type DailyFinancialRecord = {
  date: string; // "YYYY-MM-DD"
  formattedDate: string; // "19 Nov 2026"
  monthKey: string; // "2026-11"
  todaysSales: number;
  todaysSalesOrders: number;
  todaysSalesLoose: number;
  paymentReceived: number;
  paymentReceivedOrders: number;
  paymentReceivedLoose: number;
  receivable: number;
  todaysExpense: number;
  netCashFlow: number;
};

export type MonthOption = {
  key: string; // "2026-11"
  label: string; // "November 2026"
  recordCount: number;
};

export type DailyRecordsResult = {
  records: DailyFinancialRecord[];
  availableMonths: MonthOption[];
  selectedMonth: string;
  monthlyTotals: {
    totalSales: number;
    totalPayments: number;
    totalReceivable: number;
    totalExpenses: number;
    netCashFlow: number;
  };
};

/**
 * Get daily financial records grouped by date, each containing all 5 key financial terms.
 * Organized and filterable by month.
 */
export async function getDailyFinancialRecords(monthKey?: string): Promise<ActionResult<DailyRecordsResult>> {
  try {
    await requireAuth();

    // Query daily orders
    const dailyOrdersRes = await db.execute<{
      date_str: string;
      order_sales: string;
      receivable: string;
    }>(sql`
      SELECT 
        (created_at AT TIME ZONE 'Asia/Karachi')::date::text as date_str,
        COALESCE(SUM(total::numeric), 0) as order_sales,
        COALESCE(SUM(remaining::numeric), 0) as receivable
      FROM orders
      WHERE status != 'cancelled'
      GROUP BY (created_at AT TIME ZONE 'Asia/Karachi')::date
    `);

    // Query daily loose items
    const dailyLooseRes = await db.execute<{
      date_str: string;
      loose_sales: string;
    }>(sql`
      SELECT 
        (created_at AT TIME ZONE 'Asia/Karachi')::date::text as date_str,
        COALESCE(SUM(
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
        ), 0) as loose_sales
      FROM loose_items
      GROUP BY (created_at AT TIME ZONE 'Asia/Karachi')::date
    `);

    // Query daily order payments
    const dailyPaymentsRes = await db.execute<{
      date_str: string;
      payments_collected: string;
    }>(sql`
      SELECT 
        (COALESCE(payment_date, created_at) AT TIME ZONE 'Asia/Karachi')::date::text as date_str,
        COALESCE(SUM(amount::numeric), 0) as payments_collected
      FROM payments
      GROUP BY (COALESCE(payment_date, created_at) AT TIME ZONE 'Asia/Karachi')::date
    `);

    // Query daily expenses
    const dailyExpensesRowsRes = await db.execute<{
      date_str: string;
      expense_total: string;
    }>(sql`
      SELECT 
        (created_at AT TIME ZONE 'Asia/Karachi')::date::text as date_str,
        COALESCE(SUM(total::numeric), 0) as expense_total
      FROM daily_expenses
      GROUP BY (created_at AT TIME ZONE 'Asia/Karachi')::date
    `);

    const dailyOrders = dailyOrdersRes.rows;
    const dailyLoose = dailyLooseRes.rows;
    const dailyPayments = dailyPaymentsRes.rows;
    const dailyExpensesRows = dailyExpensesRowsRes.rows;

    // Merge by date
    const dateMap = new Map<string, {
      salesOrders: number;
      salesLoose: number;
      paymentsOrders: number;
      receivable: number;
      expenses: number;
    }>();

    const getOrInit = (date: string) => {
      let entry = dateMap.get(date);
      if (!entry) {
        entry = {
          salesOrders: 0,
          salesLoose: 0,
          paymentsOrders: 0,
          receivable: 0,
          expenses: 0,
        };
        dateMap.set(date, entry);
      }
      return entry;
    };

    for (const r of dailyOrders) {
      if (r.date_str) {
        const e = getOrInit(r.date_str);
        e.salesOrders += Number(r.order_sales || 0);
        e.receivable += Number(r.receivable || 0);
      }
    }

    for (const r of dailyLoose) {
      if (r.date_str) {
        const e = getOrInit(r.date_str);
        e.salesLoose += Number(r.loose_sales || 0);
      }
    }

    for (const r of dailyPayments) {
      if (r.date_str) {
        const e = getOrInit(r.date_str);
        e.paymentsOrders += Number(r.payments_collected || 0);
      }
    }

    for (const r of dailyExpensesRows) {
      if (r.date_str) {
        const e = getOrInit(r.date_str);
        e.expenses += Number(r.expense_total || 0);
      }
    }

    // Build sorted array of DailyFinancialRecord
    const allRecords: DailyFinancialRecord[] = [];
    const monthCounts = new Map<string, number>();

    const sortedDates = Array.from(dateMap.keys()).sort().reverse();

    for (const dateStr of sortedDates) {
      const data = dateMap.get(dateStr)!;
      const d = new Date(dateStr + "T12:00:00+05:00");
      const mKey = dateStr.slice(0, 7); // "YYYY-MM"
      monthCounts.set(mKey, (monthCounts.get(mKey) || 0) + 1);

      const sales = data.salesOrders + data.salesLoose;
      const paymentReceived = data.paymentsOrders + data.salesLoose; // actual cash received
      const netCashFlow = paymentReceived - data.expenses;

      allRecords.push({
        date: dateStr,
        formattedDate: d.toLocaleDateString("en-PK", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "Asia/Karachi",
        }),
        monthKey: mKey,
        todaysSales: sales,
        todaysSalesOrders: data.salesOrders,
        todaysSalesLoose: data.salesLoose,
        paymentReceived,
        paymentReceivedOrders: data.paymentsOrders,
        paymentReceivedLoose: data.salesLoose,
        receivable: data.receivable,
        todaysExpense: data.expenses,
        netCashFlow,
      });
    }

    // Build available months list
    const currentMonthKey = new Date().toISOString().slice(0, 7);
    if (!monthCounts.has(currentMonthKey)) {
      monthCounts.set(currentMonthKey, 0);
    }

    const availableMonths: MonthOption[] = Array.from(monthCounts.keys())
      .sort()
      .reverse()
      .map((k) => {
        const [yearStr, monthStr] = k.split("-");
        const monthIndex = parseInt(monthStr, 10) - 1;
        const tempDate = new Date(parseInt(yearStr, 10), monthIndex, 1);
        const label = tempDate.toLocaleString("en-US", { month: "long", year: "numeric" });
        return {
          key: k,
          label,
          recordCount: monthCounts.get(k) || 0,
        };
      });

    const activeMonthKey = monthKey || availableMonths[0]?.key || currentMonthKey;
    const filteredRecords = allRecords.filter((r) => r.monthKey === activeMonthKey);

    // Calculate monthly totals from the actual daily records of this month
    const totals = filteredRecords.reduce(
      (acc, r) => {
        acc.totalSales += r.todaysSales;
        acc.totalPayments += r.paymentReceived;
        acc.totalReceivable += r.receivable;
        acc.totalExpenses += r.todaysExpense;
        return acc;
      },
      { totalSales: 0, totalPayments: 0, totalReceivable: 0, totalExpenses: 0, netCashFlow: 0 }
    );
    totals.netCashFlow = totals.totalPayments - totals.totalExpenses;

    return {
      success: true,
      data: {
        records: filteredRecords,
        availableMonths,
        selectedMonth: activeMonthKey,
        monthlyTotals: totals,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to get daily financial records:", error);
    return { success: false, error: "Failed to get daily financial records" };
  }
}

export type MonthlyFinancialSummary = {
  id?: number;
  monthYear: string; // "November 2026"
  monthKey: string; // "2026-11"
  totalSales: number;
  totalPayments: number;
  totalReceivable: number;
  totalExpenses: number;
  netCashFlow: number;
  daysCount?: number;
  isClosedReport: boolean;
  isCurrentMonth: boolean;
  closedAt?: string;
  notes?: string;
};

/**
 * Get monthly financial summaries.
 * Calculates monthly totals using actual daily financial records,
 * and includes permanent archived reports saved through the New Cycle system.
 */
export async function getMonthlyFinancialReports(): Promise<ActionResult<{ summaries: MonthlyFinancialSummary[] }>> {
  try {
    await requireAuth();

    // 1. Fetch saved archived reports from monthly_financial_reports table
    const archivedRows = await db
      .select()
      .from(monthlyFinancialReports)
      .orderBy(sql`${monthlyFinancialReports.endDate} DESC`);

    // 2. Fetch daily records to compute accurate calendar monthly summaries
    const dailyRes = await getDailyFinancialRecords();
    if (!dailyRes.success || !dailyRes.data) {
      return { success: false, error: "Failed to aggregate monthly data" };
    }

    const { availableMonths } = dailyRes.data;
    const currentMonthKey = new Date().toISOString().slice(0, 7);

    // Group all daily records by month
    // Query all records for all months:
    const dailyOrders = (await db.execute<{ date_str: string; order_sales: string; receivable: string }>(sql`
      SELECT 
        (created_at AT TIME ZONE 'Asia/Karachi')::date::text as date_str,
        COALESCE(SUM(total::numeric), 0) as order_sales,
        COALESCE(SUM(remaining::numeric), 0) as receivable
      FROM orders
      WHERE status != 'cancelled'
      GROUP BY (created_at AT TIME ZONE 'Asia/Karachi')::date
    `)).rows;

    const dailyLoose = (await db.execute<{ date_str: string; loose_sales: string }>(sql`
      SELECT 
        (created_at AT TIME ZONE 'Asia/Karachi')::date::text as date_str,
        COALESCE(SUM(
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
        ), 0) as loose_sales
      FROM loose_items
      GROUP BY (created_at AT TIME ZONE 'Asia/Karachi')::date
    `)).rows;

    const dailyPayments = (await db.execute<{ date_str: string; payments_collected: string }>(sql`
      SELECT 
        (COALESCE(payment_date, created_at) AT TIME ZONE 'Asia/Karachi')::date::text as date_str,
        COALESCE(SUM(amount::numeric), 0) as payments_collected
      FROM payments
      GROUP BY (COALESCE(payment_date, created_at) AT TIME ZONE 'Asia/Karachi')::date
    `)).rows;

    const dailyExpensesRows = (await db.execute<{ date_str: string; expense_total: string }>(sql`
      SELECT 
        (created_at AT TIME ZONE 'Asia/Karachi')::date::text as date_str,
        COALESCE(SUM(total::numeric), 0) as expense_total
      FROM daily_expenses
      GROUP BY (created_at AT TIME ZONE 'Asia/Karachi')::date
    `)).rows;

    // Map monthKey -> totals
    const monthMap = new Map<string, {
      totalOrderSales: number;
      totalLooseSales: number;
      totalOrderPayments: number;
      totalReceivable: number;
      totalExpenses: number;
      dates: Set<string>;
    }>();

    const getMonthEntry = (mKey: string) => {
      let e = monthMap.get(mKey);
      if (!e) {
        e = {
          totalOrderSales: 0,
          totalLooseSales: 0,
          totalOrderPayments: 0,
          totalReceivable: 0,
          totalExpenses: 0,
          dates: new Set(),
        };
        monthMap.set(mKey, e);
      }
      return e;
    };

    for (const r of dailyOrders) {
      if (r.date_str) {
        const mKey = r.date_str.slice(0, 7);
        const e = getMonthEntry(mKey);
        e.totalOrderSales += Number(r.order_sales || 0);
        e.totalReceivable += Number(r.receivable || 0);
        e.dates.add(r.date_str);
      }
    }

    for (const r of dailyLoose) {
      if (r.date_str) {
        const mKey = r.date_str.slice(0, 7);
        const e = getMonthEntry(mKey);
        e.totalLooseSales += Number(r.loose_sales || 0);
        e.dates.add(r.date_str);
      }
    }

    for (const r of dailyPayments) {
      if (r.date_str) {
        const mKey = r.date_str.slice(0, 7);
        const e = getMonthEntry(mKey);
        e.totalOrderPayments += Number(r.payments_collected || 0);
        e.dates.add(r.date_str);
      }
    }

    for (const r of dailyExpensesRows) {
      if (r.date_str) {
        const mKey = r.date_str.slice(0, 7);
        const e = getMonthEntry(mKey);
        e.totalExpenses += Number(r.expense_total || 0);
        e.dates.add(r.date_str);
      }
    }

    // Make sure all available months exist in map
    for (const m of availableMonths) {
      getMonthEntry(m.key);
    }

    // Build summaries list
    const summaries: MonthlyFinancialSummary[] = [];

    // First add any archived completed cycle reports from database
    const archivedCycleMap = new Map<string, typeof archivedRows[0]>();
    for (const a of archivedRows) {
      const mKey = a.startDate ? new Date(a.startDate).toISOString().slice(0, 7) : "";
      if (mKey) archivedCycleMap.set(mKey, a);
    }

    for (const m of availableMonths) {
      const data = monthMap.get(m.key);
      const isCurrent = m.key === currentMonthKey;
      const archived = archivedCycleMap.get(m.key);

      const sales = (data?.totalOrderSales || 0) + (data?.totalLooseSales || 0);
      const payments = (data?.totalOrderPayments || 0) + (data?.totalLooseSales || 0);
      const receivable = data?.totalReceivable || 0;
      const expenses = data?.totalExpenses || 0;
      const netCashFlow = payments - expenses;

      summaries.push({
        id: archived?.id,
        monthYear: m.label,
        monthKey: m.key,
        totalSales: sales,
        totalPayments: payments,
        totalReceivable: receivable,
        totalExpenses: expenses,
        netCashFlow,
        daysCount: data?.dates.size || 0,
        isClosedReport: !!archived,
        isCurrentMonth: isCurrent,
        closedAt: archived?.closedAt ? new Date(archived.closedAt).toISOString() : undefined,
        notes: archived?.notes || undefined,
      });
    }

    return {
      success: true,
      data: { summaries },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to get monthly financial reports:", error);
    return { success: false, error: "Failed to get monthly financial reports" };
  }
}
