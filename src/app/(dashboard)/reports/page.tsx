"use client";

import { useEffect, useState } from "react";
import {
  BarChart3, Download, TrendingUp, ShoppingBag, CreditCard,
  AlertCircle, CalendarDays, CalendarRange, ArrowDownUp,
  DollarSign, Wallet, TrendingDown, Layers
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/shared/status-badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { getReportData } from "@/lib/actions/reports";
import {
  getDailyFinancialRecords,
  getMonthlyFinancialReports,
  DailyFinancialRecord,
  MonthOption,
  MonthlyFinancialSummary,
  DailyRecordsResult,
} from "@/lib/actions/financial";
import { RevenueToggle } from "@/components/shared/revenue-toggle";
import { formatDate, formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

type ReportData = {
  totalOrders: number;
  totalRevenue: number;
  totalPayments: number;
  pendingBalance: number;
  statusBreakdown: { status: string; count: number }[];
  paymentStatusBreakdown: { status: string; count: number }[];
  recentOrders: Record<string, unknown>[];
};

type FilterMode = "single" | "range";

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState("daily");

  // Daily records state
  const [dailyData, setDailyData] = useState<DailyRecordsResult | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [loadingDaily, setLoadingDaily] = useState(true);

  // Monthly reports state
  const [monthlySummaries, setMonthlySummaries] = useState<MonthlyFinancialSummary[]>([]);
  const [loadingMonthly, setLoadingMonthly] = useState(true);

  // Orders report state (legacy / detailed breakdown)
  const [data, setData] = useState<ReportData | null>(null);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [filterMode, setFilterMode] = useState<FilterMode>("single");
  const [selectedDate, setSelectedDate] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Fetch daily financial records
  useEffect(() => {
    async function fetchDaily() {
      setLoadingDaily(true);
      const res = await getDailyFinancialRecords(selectedMonth || undefined);
      if (res.success && res.data) {
        setDailyData(res.data);
        if (!selectedMonth && res.data.selectedMonth) {
          setSelectedMonth(res.data.selectedMonth);
        }
      } else {
        toast.error("Failed to load daily financial records");
      }
      setLoadingDaily(false);
    }
    fetchDaily();
  }, [selectedMonth]);

  // Fetch monthly summaries
  useEffect(() => {
    async function fetchMonthly() {
      setLoadingMonthly(true);
      const res = await getMonthlyFinancialReports();
      if (res.success && res.data) {
        setMonthlySummaries(res.data.summaries);
      }
      setLoadingMonthly(false);
    }
    fetchMonthly();
  }, []);

  // Fetch orders report
  useEffect(() => {
    async function fetchOrders() {
      setLoadingOrders(true);
      let res;
      if (filterMode === "single") {
        res = await getReportData(selectedDate ? { date: selectedDate } : undefined);
      } else {
        res = await getReportData((dateFrom || dateTo) ? { dateFrom: dateFrom || undefined, dateTo: dateTo || undefined } : undefined);
      }
      if (res.success) setData(res.data);
      setLoadingOrders(false);
    }
    fetchOrders();
  }, [filterMode, selectedDate, dateFrom, dateTo]);

  function clearFilters() {
    setSelectedDate("");
    setDateFrom("");
    setDateTo("");
  }

  const hasActiveFilter = filterMode === "single" ? !!selectedDate : !!(dateFrom || dateTo);

  function getFilterLabel() {
    if (!hasActiveFilter) return "All Time";
    if (filterMode === "single" && selectedDate) return formatDate(selectedDate);
    if (filterMode === "range") {
      if (dateFrom && dateTo) return `${formatDate(dateFrom)} → ${formatDate(dateTo)}`;
      if (dateFrom) return `From ${formatDate(dateFrom)}`;
      if (dateTo) return `Until ${formatDate(dateTo)}`;
    }
    return "All Time";
  }

  // Export Daily Records CSV
  function handleExportDaily() {
    if (!dailyData || dailyData.records.length === 0) {
      toast.error("No daily records to export");
      return;
    }
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };
    const headers = [
      "Date",
      "Today's Sales",
      "Sales (Orders)",
      "Sales (Loose)",
      "Payment Received",
      "Payments (Orders)",
      "Payments (Loose)",
      "Receivable",
      "Today's Expense",
      "Net Cash Flow",
    ];
    const rows = dailyData.records.map((r) => [
      r.formattedDate,
      r.todaysSales,
      r.todaysSalesOrders,
      r.todaysSalesLoose,
      r.paymentReceived,
      r.paymentReceivedOrders,
      r.paymentReceivedLoose,
      r.receivable,
      r.todaysExpense,
      r.netCashFlow,
    ]);
    const csv = "\uFEFF" + [headers.map(esc).join(","), ...rows.map((row) => row.map(esc).join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `optical-daily-financials-${selectedMonth || "current"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Daily financial records exported!");
  }

  // Export Monthly Summaries CSV
  function handleExportMonthly() {
    if (monthlySummaries.length === 0) {
      toast.error("No monthly summaries to export");
      return;
    }
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };
    const headers = [
      "Month & Year",
      "Total Sales",
      "Total Payment Received",
      "Total Receivable",
      "Total Expenses",
      "Total Net Cash Flow",
      "Status",
    ];
    const rows = monthlySummaries.map((m) => [
      m.monthYear,
      m.totalSales,
      m.totalPayments,
      m.totalReceivable,
      m.totalExpenses,
      m.netCashFlow,
      m.isCurrentMonth ? "Active (Current Month)" : m.isClosedReport ? "Archived Cycle" : "Completed Month",
    ]);
    const csv = "\uFEFF" + [headers.map(esc).join(","), ...rows.map((row) => row.map(esc).join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `optical-monthly-financial-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Monthly financial reports exported!");
  }

  // Export Orders CSV
  async function handleExportOrders() {
    if (!data || data.recentOrders.length === 0) {
      toast.error("No orders data to export");
      return;
    }
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };
    const headers = ["Order #", "Frame", "Total", "Remaining", "Status", "Date"];
    const rows = data.recentOrders.map((o) => [
      o.orderNumber,
      o.frameBrand || "—",
      o.total,
      o.remaining,
      o.status,
      new Date(o.createdAt as string).toLocaleDateString(),
    ]);
    const csv = "\uFEFF" + [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `optical-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Orders report exported!");
  }

  const selectedMonthLabel =
    dailyData?.availableMonths.find((m) => m.key === selectedMonth)?.label || "Selected Month";

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Reports & Financial Records</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Daily cash flows, monthly cycle summaries, and business analytics
          </p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 max-w-lg">
          <TabsTrigger value="daily" className="gap-2 text-xs sm:text-sm">
            <CalendarDays className="w-4 h-4" /> Daily Records
          </TabsTrigger>
          <TabsTrigger value="monthly" className="gap-2 text-xs sm:text-sm">
            <ArrowDownUp className="w-4 h-4" /> Monthly Reports
          </TabsTrigger>
          <TabsTrigger value="orders" className="gap-2 text-xs sm:text-sm">
            <BarChart3 className="w-4 h-4" /> Orders & Analytics
          </TabsTrigger>
        </TabsList>

        {/* ─── TAB 1: DAILY FINANCIAL RECORDS ─────────────────────────────────── */}
        <TabsContent value="daily" className="space-y-6">
          {/* Controls Card: Month Picker & Export */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <Label className="text-sm font-semibold flex items-center gap-1.5">
                    <CalendarDays className="w-4 h-4 text-primary" /> Month:
                  </Label>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm font-medium focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {dailyData?.availableMonths.map((m: MonthOption) => (
                      <option key={m.key} value={m.key}>
                        {m.label} ({m.recordCount} days recorded)
                      </option>
                    ))}
                  </select>
                  <Badge variant="outline" className="text-xs font-normal">
                    {dailyData?.records.length || 0} active dates
                  </Badge>
                </div>
                <Button onClick={handleExportDaily} variant="outline" size="sm" className="gap-2">
                  <Download className="w-4 h-4" /> Export Month CSV
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* 5 Key Terms Summary Cards for Selected Month */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Total Sales */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-medium">Month Sales</p>
                    {loadingDaily ? (
                      <Skeleton className="h-7 w-20 mt-1" />
                    ) : (
                      <p className="text-xl font-bold mt-1 text-foreground">
                        <RevenueToggle value={formatCurrency(dailyData?.monthlyTotals.totalSales || 0)} />
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground mt-1">Orders + Loose items</p>
                  </div>
                  <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                    <DollarSign className="w-4 h-4 text-blue-500" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Total Payment Received */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-medium">Payment Received</p>
                    {loadingDaily ? (
                      <Skeleton className="h-7 w-20 mt-1" />
                    ) : (
                      <p className="text-xl font-bold mt-1 text-foreground">
                        <RevenueToggle value={formatCurrency(dailyData?.monthlyTotals.totalPayments || 0)} />
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground mt-1">Actual cash collected</p>
                  </div>
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4 text-emerald-500" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Total Receivable */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-medium">Receivable</p>
                    {loadingDaily ? (
                      <Skeleton className="h-7 w-20 mt-1" />
                    ) : (
                      <p className="text-xl font-bold mt-1 text-foreground">
                        <RevenueToggle value={formatCurrency(dailyData?.monthlyTotals.totalReceivable || 0)} />
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground mt-1">Outstanding dues</p>
                  </div>
                  <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
                    <CreditCard className="w-4 h-4 text-amber-500" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Total Expenses */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-medium">Total Expense</p>
                    {loadingDaily ? (
                      <Skeleton className="h-7 w-20 mt-1" />
                    ) : (
                      <p className="text-xl font-bold mt-1 text-foreground">
                        <RevenueToggle value={formatCurrency(dailyData?.monthlyTotals.totalExpenses || 0)} />
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground mt-1">Shop expenses</p>
                  </div>
                  <div className="w-9 h-9 rounded-lg bg-rose-500/10 flex items-center justify-center shrink-0">
                    <TrendingDown className="w-4 h-4 text-rose-500" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Net Cash Flow */}
            <Card className="border-primary/20">
              <CardContent className="pt-6">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-medium">Net Cash Flow</p>
                    {loadingDaily ? (
                      <Skeleton className="h-7 w-20 mt-1" />
                    ) : (
                      <p className={`text-xl font-bold mt-1 ${(dailyData?.monthlyTotals.netCashFlow || 0) >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                        <RevenueToggle value={formatCurrency(dailyData?.monthlyTotals.netCashFlow || 0)} />
                      </p>
                    )}
                    <p className="text-[11px] text-muted-foreground mt-1">Received − Expenses</p>
                  </div>
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${(dailyData?.monthlyTotals.netCashFlow || 0) >= 0 ? "bg-emerald-500/10" : "bg-rose-500/10"}`}>
                    <ArrowDownUp className={`w-4 h-4 ${(dailyData?.monthlyTotals.netCashFlow || 0) >= 0 ? "text-emerald-500" : "text-rose-500"}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Daily Financial Records Table */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base font-bold">
                  Daily Financial Records — {selectedMonthLabel}
                </CardTitle>
                <CardDescription>
                  Separate financial records for each date with all five key terms
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {loadingDaily ? (
                <div className="space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : !dailyData || dailyData.records.length === 0 ? (
                <div className="text-center py-12">
                  <CalendarDays className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm font-medium">No financial records recorded for this month</p>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[140px]">Date</TableHead>
                          <TableHead>Today&apos;s Sales</TableHead>
                          <TableHead>Payment Received</TableHead>
                          <TableHead>Receivable</TableHead>
                          <TableHead>Today&apos;s Expense</TableHead>
                          <TableHead className="text-right">Net Cash Flow</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dailyData.records.map((r: DailyFinancialRecord) => (
                          <TableRow key={r.date}>
                            <TableCell className="font-semibold text-sm">
                              {r.formattedDate}
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">
                                <RevenueToggle value={formatCurrency(r.todaysSales)} />
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                Orders: {formatCurrency(r.todaysSalesOrders)} | Loose: {formatCurrency(r.todaysSalesLoose)}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="font-medium text-emerald-600 dark:text-emerald-400">
                                <RevenueToggle value={formatCurrency(r.paymentReceived)} />
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                Orders: {formatCurrency(r.paymentReceivedOrders)} | Loose: {formatCurrency(r.paymentReceivedLoose)}
                              </div>
                            </TableCell>
                            <TableCell>
                              {r.receivable > 0 ? (
                                <span className="font-medium text-rose-500">
                                  <RevenueToggle value={formatCurrency(r.receivable)} />
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <span className="font-medium text-rose-500">
                                <RevenueToggle value={formatCurrency(r.todaysExpense)} />
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <span
                                className={`font-bold ${
                                  r.netCashFlow >= 0
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                                }`}
                              >
                                <RevenueToggle value={formatCurrency(r.netCashFlow)} />
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden space-y-3">
                    {dailyData.records.map((r: DailyFinancialRecord) => (
                      <div key={r.date} className="border rounded-lg p-4 space-y-3 bg-card">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-sm text-foreground">{r.formattedDate}</span>
                          <span
                            className={`font-bold text-sm ${
                              r.netCashFlow >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            <RevenueToggle value={formatCurrency(r.netCashFlow)} />
                          </span>
                        </div>
                        <div className="h-px bg-border" />
                        <div className="space-y-1.5 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Today&apos;s Sales:</span>
                            <span className="font-medium">{formatCurrency(r.todaysSales)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Payment Received:</span>
                            <span className="font-medium text-emerald-600">{formatCurrency(r.paymentReceived)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Receivable:</span>
                            <span className={`font-medium ${r.receivable > 0 ? "text-rose-500" : ""}`}>
                              {r.receivable > 0 ? formatCurrency(r.receivable) : "—"}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Today&apos;s Expense:</span>
                            <span className="font-medium text-rose-500">{formatCurrency(r.todaysExpense)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 2: MONTHLY FINANCIAL REPORTS ───────────────────────────────── */}
        <TabsContent value="monthly" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base font-bold">Monthly Financial Summaries</CardTitle>
                <CardDescription>
                  Historical performance and closed cycle archives calculated from daily records
                </CardDescription>
              </div>
              <Button onClick={handleExportMonthly} variant="outline" size="sm" className="gap-2">
                <Download className="w-4 h-4" /> Export All Months CSV
              </Button>
            </CardHeader>
            <CardContent>
              {loadingMonthly ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : monthlySummaries.length === 0 ? (
                <div className="text-center py-12">
                  <Layers className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm font-medium">No monthly summaries found</p>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Month & Year</TableHead>
                          <TableHead>Total Sales</TableHead>
                          <TableHead>Total Payment Received</TableHead>
                          <TableHead>Total Receivable</TableHead>
                          <TableHead>Total Expenses</TableHead>
                          <TableHead>Total Net Cash Flow</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {monthlySummaries.map((m: MonthlyFinancialSummary) => (
                          <TableRow key={m.monthKey}>
                            <TableCell className="font-bold text-sm">
                              {m.monthYear}
                              <div className="text-[11px] text-muted-foreground font-normal">
                                {m.daysCount || 0} active days
                              </div>
                            </TableCell>
                            <TableCell className="font-medium">
                              <RevenueToggle value={formatCurrency(m.totalSales)} />
                            </TableCell>
                            <TableCell className="font-medium text-emerald-600 dark:text-emerald-400">
                              <RevenueToggle value={formatCurrency(m.totalPayments)} />
                            </TableCell>
                            <TableCell className="font-medium">
                              {m.totalReceivable > 0 ? (
                                <span className="text-rose-500">
                                  <RevenueToggle value={formatCurrency(m.totalReceivable)} />
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                            <TableCell className="font-medium text-rose-500">
                              <RevenueToggle value={formatCurrency(m.totalExpenses)} />
                            </TableCell>
                            <TableCell>
                              <span
                                className={`font-bold ${
                                  m.netCashFlow >= 0
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                                }`}
                              >
                                <RevenueToggle value={formatCurrency(m.netCashFlow)} />
                              </span>
                            </TableCell>
                            <TableCell>
                              {m.isCurrentMonth ? (
                                <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-xs">
                                  Active Cycle
                                </Badge>
                              ) : m.isClosedReport ? (
                                <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/20">
                                  Archived Cycle
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-xs">
                                  Completed Month
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-xs text-primary"
                                onClick={() => {
                                  setSelectedMonth(m.monthKey);
                                  setActiveTab("daily");
                                }}
                              >
                                View Daily
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden space-y-3">
                    {monthlySummaries.map((m: MonthlyFinancialSummary) => (
                      <div key={m.monthKey} className="border rounded-lg p-4 space-y-3 bg-card">
                        <div className="flex justify-between items-center">
                          <div>
                            <span className="font-bold text-sm text-foreground">{m.monthYear}</span>
                            <div className="text-[11px] text-muted-foreground">
                              {m.isCurrentMonth ? "Active Cycle" : m.isClosedReport ? "Archived Cycle" : "Completed Month"}
                            </div>
                          </div>
                          <span
                            className={`font-bold text-sm ${
                              m.netCashFlow >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            <RevenueToggle value={formatCurrency(m.netCashFlow)} />
                          </span>
                        </div>
                        <div className="h-px bg-border" />
                        <div className="space-y-1.5 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Total Sales:</span>
                            <span className="font-medium">{formatCurrency(m.totalSales)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Payment Received:</span>
                            <span className="font-medium text-emerald-600">{formatCurrency(m.totalPayments)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Receivable:</span>
                            <span className="font-medium">{formatCurrency(m.totalReceivable)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Total Expenses:</span>
                            <span className="font-medium text-rose-500">{formatCurrency(m.totalExpenses)}</span>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full text-xs mt-2"
                          onClick={() => {
                            setSelectedMonth(m.monthKey);
                            setActiveTab("daily");
                          }}
                        >
                          View Daily Financial Records
                        </Button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── TAB 3: ORDERS & PERFORMANCE ANALYTICS (Existing Reports) ──────── */}
        <TabsContent value="orders" className="space-y-6">
          {/* Date Filters */}
          <Card>
            <CardContent className="pt-6 space-y-4">
              {/* Mode Toggle */}
              <div className="flex items-center gap-2">
                <Button
                  variant={filterMode === "single" ? "default" : "outline"}
                  size="sm"
                  className="gap-1.5 text-xs"
                  onClick={() => {
                    setFilterMode("single");
                    setDateFrom("");
                    setDateTo("");
                  }}
                >
                  <CalendarDays className="w-3.5 h-3.5" /> Specific Date
                </Button>
                <Button
                  variant={filterMode === "range" ? "default" : "outline"}
                  size="sm"
                  className="gap-1.5 text-xs"
                  onClick={() => {
                    setFilterMode("range");
                    setSelectedDate("");
                  }}
                >
                  <CalendarRange className="w-3.5 h-3.5" /> Date Range
                </Button>
              </div>

              {/* Filter Inputs */}
              <div className="flex items-end gap-4 flex-wrap">
                {filterMode === "single" ? (
                  <div className="space-y-1.5">
                    <Label className="text-xs flex items-center gap-1">
                      <CalendarDays className="w-3 h-3" /> Select Date
                    </Label>
                    <Input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-[180px]"
                    />
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <Label className="text-xs">From</Label>
                      <Input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="w-[170px]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">To</Label>
                      <Input
                        type="date"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="w-[170px]"
                      />
                    </div>
                  </>
                )}
                {hasActiveFilter && (
                  <Button variant="ghost" size="sm" onClick={clearFilters}>
                    Clear
                  </Button>
                )}
                <Button onClick={handleExportOrders} variant="outline" size="sm" className="gap-2 ml-auto">
                  <Download className="w-4 h-4" /> Export Orders CSV
                </Button>
              </div>

              {/* Active filter label */}
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs font-normal">
                  {getFilterLabel()}
                </Badge>
                {!hasActiveFilter && (
                  <p className="text-xs text-muted-foreground">
                    Showing all-time data. Pick a date or range to filter.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Orders</p>
                    {loadingOrders ? (
                      <Skeleton className="h-7 w-20 mt-1" />
                    ) : (
                      <p className="text-2xl font-bold mt-1">
                        {Number(data?.totalOrders || 0).toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Revenue</p>
                    {loadingOrders ? (
                      <Skeleton className="h-7 w-20 mt-1" />
                    ) : (
                      <p className="text-2xl font-bold mt-1">
                        <RevenueToggle value={formatCurrency(data?.totalRevenue || 0)} />
                      </p>
                    )}
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-emerald-500" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Collected</p>
                    {loadingOrders ? (
                      <Skeleton className="h-7 w-20 mt-1" />
                    ) : (
                      <p className="text-2xl font-bold mt-1">
                        <RevenueToggle value={formatCurrency(data?.totalPayments || 0)} />
                      </p>
                    )}
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-violet-500" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Pending Balance</p>
                    {loadingOrders ? (
                      <Skeleton className="h-7 w-20 mt-1" />
                    ) : (
                      <p className="text-2xl font-bold mt-1">
                        <RevenueToggle value={formatCurrency(data?.pendingBalance || 0)} />
                      </p>
                    )}
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-rose-500" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Status Breakdown */}
          {data && data.statusBreakdown.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Order Status Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 flex-wrap">
                    {data.statusBreakdown.map((s) => (
                      <div key={s.status} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-muted/50">
                        <StatusBadge status={s.status} />
                        <span className="text-lg font-bold">{s.count}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Payment Status Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 flex-wrap">
                    {data.paymentStatusBreakdown?.map((s) => (
                      <div key={s.status} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-muted/50">
                        <StatusBadge status={s.status} />
                        <span className="text-lg font-bold">{s.count}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Recent Orders Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Orders Summary</CardTitle>
              <CardDescription>Filtered order records</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingOrders ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : !data || data.recentOrders.length === 0 ? (
                <div className="text-center py-8">
                  <BarChart3 className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm font-medium">No orders in this period</p>
                </div>
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Order #</TableHead>
                          <TableHead>Frame</TableHead>
                          <TableHead>Total</TableHead>
                          <TableHead>Balance</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.recentOrders.map((o) => (
                          <TableRow key={o.id as number}>
                            <TableCell>
                              <Badge variant="outline" className="font-mono text-xs">
                                {o.orderNumber as string}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm">{(o.frameBrand as string) || "—"}</TableCell>
                            <TableCell className="text-sm font-medium">
                              {formatCurrency(Number(o.total))}
                            </TableCell>
                            <TableCell>
                              {Number(o.remaining) > 0 ? (
                                <span className="text-rose-500 font-medium">
                                  {formatCurrency(Number(o.remaining))}
                                </span>
                              ) : (
                                <span className="text-emerald-500">Paid</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={o.status as string} />
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {formatDate(o.createdAt as string)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <div className="md:hidden space-y-3">
                    {data.recentOrders.map((o) => (
                      <div key={o.id as number} className="border rounded-lg p-4 space-y-3">
                        <div className="flex justify-between items-center">
                          <Badge variant="outline" className="font-mono text-xs">
                            {o.orderNumber as string}
                          </Badge>
                          <StatusBadge status={o.status as string} />
                        </div>
                        <div className="h-px bg-border" />
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Frame</span>
                            <span className="font-medium">{(o.frameBrand as string) || "—"}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Total</span>
                            <span className="font-semibold">{formatCurrency(Number(o.total))}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Balance</span>
                            <span
                              className={`font-medium ${
                                Number(o.remaining) > 0 ? "text-rose-500" : "text-emerald-500"
                              }`}
                            >
                              {Number(o.remaining) > 0
                                ? formatCurrency(Number(o.remaining))
                                : "Paid"}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Date</span>
                            <span className="font-medium">{formatDate(o.createdAt as string)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
