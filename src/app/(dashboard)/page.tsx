"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users, ShoppingBag, Eye,
  Plus, ArrowRight, Clock, CheckCircle,
  DollarSign, Wallet, TrendingDown, ArrowDownUp, RotateCcw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { RevenueToggle } from "@/components/shared/revenue-toggle";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { getDashboardStats, getOrders } from "@/lib/actions/orders";
import { getCustomers } from "@/lib/actions/customers";
import { getDailyFinancials, startNewDailyCycle, startNewMonthlyCycle } from "@/lib/actions/financial";

import { formatCurrency, formatDate, getInitials } from "@/lib/utils";
import { toast } from "sonner";

type DashboardStats = {
  totalCustomers: number;
  totalOrders: number;
  pendingOrders: number;
  readyOrders: number;
  totalRevenue: number;
};

type DailyFinancials = {
  todaysSales: number;
  todaysSalesOrders: number;
  todaysSalesLoose: number;
  paymentsReceived: number;
  paymentsReceivedOrders?: number;
  paymentsReceivedLoose?: number;
  outstanding: number;
  outstandingCustomers: number;
  todaysExpenses: number;
  netCashFlow: number;

  monthlyNetCashFlow?: number;
  currentCycleStart?: string;
  currentMonthName?: string;
  cycleTotalSales?: number;
  cycleTotalPayments?: number;
  cycleTotalExpenses?: number;
  cycleTotalReceivable?: number;
};

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [dailyFin, setDailyFin] = useState<DailyFinancials | null>(null);
  const [recentOrders, setRecentOrders] = useState<Record<string, unknown>[]>([]);
  const [recentCustomers, setRecentCustomers] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [isResettingMonthly, setIsResettingMonthly] = useState(false);
  const [showMonthlyCycleConfirm, setShowMonthlyCycleConfirm] = useState(false);
  const [isResettingDaily, setIsResettingDaily] = useState(false);
  const [showDailyCycleConfirm, setShowDailyCycleConfirm] = useState(false);


  useEffect(() => {
    async function load() {
      const [statsRes, dailyFinRes, ordRes, custRes] = await Promise.all([
        getDashboardStats(),
        getDailyFinancials(),
        getOrders({}),
        getCustomers({}),
      ]);
      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (dailyFinRes.success && dailyFinRes.data) setDailyFin(dailyFinRes.data);
      if (ordRes.success) setRecentOrders((ordRes.data as unknown as Record<string, unknown>[]).slice(0, 5));
      if (custRes.success) setRecentCustomers((custRes.data as unknown as Record<string, unknown>[]).slice(0, 5));
      setLoading(false);
    }
    load();
  }, []);

  const handleNewMonthlyCycle = async () => {
    setIsResettingMonthly(true);
    const res = await startNewMonthlyCycle();
    if (res.success) {
      const [newFin, newStats] = await Promise.all([
        getDailyFinancials(),
        getDashboardStats(),
      ]);
      if (newFin.success && newFin.data) setDailyFin(newFin.data);
      if (newStats.success && newStats.data) setStats(newStats.data);
      toast.success(
        res.data?.monthYear
          ? `${res.data.monthYear} monthly cycle archived to Reports. Total Net Cash Flow reset to ${formatCurrency(0)}!`
          : "Monthly cycle archived and reset."
      );
    } else {
      toast.error(res.error || "Failed to start new monthly cycle");
    }
    setIsResettingMonthly(false);
    setShowMonthlyCycleConfirm(false);
  };

  const handleNewDailyCycle = async () => {
    setIsResettingDaily(true);
    const res = await startNewDailyCycle();
    if (res.success) {
      const newFin = await getDailyFinancials();
      if (newFin.success && newFin.data) setDailyFin(newFin.data);
      toast.success("Daily Financial Summary reset for a fresh daily cycle.");
    } else {
      toast.error(res.error || "Failed to reset daily financial summary");
    }
    setIsResettingDaily(false);
    setShowDailyCycleConfirm(false);
  };

  const statCards = [
    {
      label: "Total Customers",
      value: stats?.totalCustomers || 0,
      icon: Users,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
      href: "/customers",
    },
    {
      label: "Total Orders",
      value: stats?.totalOrders || 0,
      icon: ShoppingBag,
      color: "text-primary",
      bgColor: "bg-primary/10",
      href: "/orders",
    },
    {
      label: "Pending Orders",
      value: stats?.pendingOrders || 0,
      icon: Clock,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
      href: "/orders",
    },
    {
      label: "Ready for Delivery",
      value: stats?.readyOrders || 0,
      icon: CheckCircle,
      color: "text-emerald-500",
      bgColor: "bg-emerald-500/10",
      href: "/orders",
    },
    {
      label: "Total Net Cash Flow",
      value: formatCurrency(dailyFin?.monthlyNetCashFlow || 0),
      icon: ArrowDownUp,
      color: (dailyFin?.monthlyNetCashFlow || 0) >= 0 ? "text-emerald-500" : "text-rose-500",
      bgColor: (dailyFin?.monthlyNetCashFlow || 0) >= 0 ? "bg-emerald-500/10" : "bg-rose-500/10",
      href: "/reports",
      isText: true,
      isRevenue: true,
      isNetCashFlow: true,
      subLabel: dailyFin?.currentMonthName || "Current Month",
    },
  ];

  const quickActions = [
    { label: "New Customer", icon: Users, href: "/customers/new", color: "text-blue-500" },
    { label: "Create Order", icon: ShoppingBag, href: "/orders/new", color: "text-primary" },
    { label: "New Prescription", icon: Eye, href: "/prescriptions", color: "text-emerald-500" },
    { label: "Daily Expense", icon: Wallet, href: "/daily-expenses", color: "text-rose-500" },
    { label: "Loose Items", icon: Plus, href: "/loose-items", color: "text-violet-500" },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Welcome Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Welcome back! Here&apos;s what&apos;s happening at Optical Management System today.
        </p>
      </div>


      {/* Stats Grid */} 
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((stat) => {
          const cardContent = (
            <Card className="hover:shadow-md transition-all duration-200 hover:border-primary/20 cursor-pointer group">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0 pr-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-sm text-muted-foreground">{stat.label}</p>
                      {stat.subLabel && (
                        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                          {stat.subLabel}
                        </span>
                      )}
                    </div>
                    {loading ? (
                      <div className="h-8 w-20 bg-muted animate-pulse rounded mt-1" />
                    ) : stat.isRevenue ? (
                      <p className="text-2xl font-bold mt-1">
                        <RevenueToggle value={String(stat.value)} />
                      </p>
                    ) : (
                      <p className="text-2xl font-bold mt-1">
                        {stat.isText ? stat.value : Number(stat.value).toLocaleString()}
                      </p>
                    )}
                    {stat.isNetCashFlow && (
                      <div className="mt-2.5 flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-6 text-[11px] px-2 gap-1 rounded-md text-muted-foreground hover:text-foreground"
                          disabled={isResettingMonthly}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setShowMonthlyCycleConfirm(true);
                          }}
                        >
                          <RotateCcw className={`w-3 h-3 ${isResettingMonthly ? "animate-spin" : ""}`} />
                          New Cycle
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className={`w-10 h-10 rounded-xl ${stat.bgColor} flex items-center justify-center shrink-0`}>
                    <stat.icon className={`w-5 h-5 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
          return stat.isRevenue ? (
            <div key={stat.label}>{cardContent}</div>
          ) : (
            <Link key={stat.label} href={stat.href}>{cardContent}</Link>
          );
        })}
      </div>

      <ConfirmDialog
        open={showMonthlyCycleConfirm}
        onOpenChange={setShowMonthlyCycleConfirm}
        title="Start New Monthly Financial Cycle?"
        description={`This will close the current monthly financial cycle (${dailyFin?.currentMonthName || "this month"}), save its completed financial totals to the Report Page, and reset Total Net Cash Flow to ${formatCurrency(0)} for the new cycle. Your Daily Financial Summary and all historical records will NOT be affected.`}
        onConfirm={handleNewMonthlyCycle}
        confirmLabel="Close Month & Reset Total"
        variant="default"
        loading={isResettingMonthly}
      />

      {/* Daily Financial Summary */}
      <div>
        <div className="flex items-center justify-between mb-4 mt-8">
          <div>
            <h2 className="text-xl font-bold text-foreground">Daily Financial Summary</h2>
            <p className="text-sm text-muted-foreground">Today&apos;s daily performance and cash flow</p>
          </div>
          <Button variant="outline" size="sm" className="gap-2" disabled={isResettingDaily} onClick={() => setShowDailyCycleConfirm(true)}>
            <RotateCcw className={`w-4 h-4 ${isResettingDaily ? 'animate-spin' : ''}`} />
            New Cycle
          </Button>
          <ConfirmDialog
            open={showDailyCycleConfirm}
            onOpenChange={setShowDailyCycleConfirm}
            title="Reset Daily Financial Summary?"
            description={`This will reset the 5 Daily Financial Summary counters to ${formatCurrency(0)} from now onward. Your Monthly Total Net Cash Flow, existing orders, payments, expenses, and Reports will NOT be affected.`}
            onConfirm={handleNewDailyCycle}
            confirmLabel="Reset Daily Summary"
            variant="default"
            loading={isResettingDaily}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Today's Sales */}
          <Card className="hover:shadow-md transition-all duration-200">
            <CardContent className="pt-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm text-muted-foreground">Today&apos;s Sales</p>
                  {loading ? (
                    <div className="h-8 w-20 bg-muted animate-pulse rounded mt-1" />
                  ) : (
                    <>
                      <p className="text-2xl font-bold mt-1 text-foreground">
                        <RevenueToggle value={formatCurrency(dailyFin?.todaysSales || 0)} />
                      </p>
                      <div className="text-xs text-muted-foreground mt-2 space-y-1">
                        <div className="flex justify-between gap-4">
                          <span>Orders:</span>
                          <span className="font-semibold text-foreground">{formatCurrency(dailyFin?.todaysSalesOrders || 0)}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span>Loose:</span>
                          <span className="font-semibold text-foreground">{formatCurrency(dailyFin?.todaysSalesLoose || 0)}</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                  <DollarSign className="w-5 h-5 text-blue-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Received */}
          <Card className="hover:shadow-md transition-all duration-200">
            <CardContent className="pt-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm text-muted-foreground">Payment Received</p>
                  {loading ? (
                    <div className="h-8 w-20 bg-muted animate-pulse rounded mt-1" />
                  ) : (
                    <>
                      <p className="text-2xl font-bold mt-1 text-foreground">
                        <RevenueToggle value={formatCurrency(dailyFin?.paymentsReceived || 0)} />
                      </p>
                      <div className="text-xs text-muted-foreground mt-2 space-y-1">
                        <div className="flex justify-between gap-4">
                          <span>Orders:</span>
                          <span className="font-semibold text-foreground">{formatCurrency(dailyFin?.paymentsReceivedOrders || 0)}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span>Loose:</span>
                          <span className="font-semibold text-foreground">{formatCurrency(dailyFin?.paymentsReceivedLoose || 0)}</span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5 text-emerald-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Receivable */}
          <Card className="hover:shadow-md transition-all duration-200">
            <CardContent className="pt-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm text-muted-foreground">Receivable</p>
                  {loading ? (
                    <div className="h-8 w-20 bg-muted animate-pulse rounded mt-1" />
                  ) : (
                    <>
                      <p className="text-2xl font-bold mt-1 text-foreground">
                        <RevenueToggle value={formatCurrency(dailyFin?.outstanding || 0)} />
                      </p>
                      <p className="text-xs font-medium text-muted-foreground mt-2">
                        From {dailyFin?.outstandingCustomers || 0} Customers
                      </p>
                    </>
                  )}
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-amber-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Today's Expense */}
          <Card className="hover:shadow-md transition-all duration-200">
            <CardContent className="pt-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm text-muted-foreground">Today&apos;s Expense</p>
                  {loading ? (
                    <div className="h-8 w-20 bg-muted animate-pulse rounded mt-1" />
                  ) : (
                    <>
                      <p className="text-2xl font-bold mt-1 text-foreground">
                        <RevenueToggle value={formatCurrency(dailyFin?.todaysExpenses || 0)} />
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        Shop expenses
                      </p>
                    </>
                  )}
                </div>
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center shrink-0">
                  <TrendingDown className="w-5 h-5 text-rose-500" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Net Cash Flow */}
          <Card className="hover:shadow-md transition-all duration-200">
            <CardContent className="pt-6">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm text-muted-foreground">Net Cash Flow</p>
                  {loading ? (
                    <div className="h-8 w-20 bg-muted animate-pulse rounded mt-1" />
                  ) : (
                    <>
                      <p className="text-2xl font-bold mt-1 text-foreground">
                        <RevenueToggle value={formatCurrency(dailyFin?.netCashFlow || 0)} />
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        Received − Expenses
                      </p>
                    </>
                  )}
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${(dailyFin?.netCashFlow || 0) >= 0 ? 'bg-emerald-500/10' : 'bg-rose-500/10'}`}>
                  <ArrowDownUp className={`w-5 h-5 ${(dailyFin?.netCashFlow || 0) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick Actions</CardTitle>
          <CardDescription>Common tasks you perform daily</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {quickActions.map((action) => (
              <Link key={action.label} href={action.href}>
                <Button
                  variant="outline"
                  className="w-full h-auto py-4 flex flex-col items-center gap-2 hover:border-primary/30 hover:bg-primary/5 transition-all"
                >
                  <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center">
                    <action.icon className={`w-5 h-5 ${action.color}`} />
                  </div>
                  <span className="text-sm font-medium">{action.label}</span>
                </Button>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div><CardTitle className="text-base">Recent Orders</CardTitle><CardDescription>Latest orders placed</CardDescription></div>
            <Link href="/orders"><Button variant="ghost" size="sm" className="gap-1 text-xs">View All <ArrowRight className="w-3 h-3" /></Button></Link>
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <ShoppingBag className="w-10 h-10 text-muted-foreground mb-2" />
                <p className="text-sm font-medium">No recent orders</p>
                <Link href="/orders/new" className="mt-3"><Button size="sm" className="gap-1.5"><Plus className="w-3.5 h-3.5" /> Create Order</Button></Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentOrders.map(o => (
                  <Link key={o.id as number} href={`/orders/${o.id}`} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="font-mono text-xs">{o.orderNumber as string}</Badge>
                      <div>
                        <p className="text-sm font-medium">{(o.frameBrand as string) || "No frame"}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(o.createdAt as string)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold">{formatCurrency(Number(o.total))}</p>
                      <StatusBadge status={o.status as string} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div><CardTitle className="text-base">Recent Customers</CardTitle><CardDescription>Newly registered</CardDescription></div>
            <Link href="/customers"><Button variant="ghost" size="sm" className="gap-1 text-xs">View All <ArrowRight className="w-3 h-3" /></Button></Link>
          </CardHeader>
          <CardContent>
            {recentCustomers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Users className="w-10 h-10 text-muted-foreground mb-2" />
                <p className="text-sm font-medium">No customers yet</p>
                <Link href="/customers/new" className="mt-3"><Button size="sm" className="gap-1.5"><Plus className="w-3.5 h-3.5" /> Add Customer</Button></Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentCustomers.map(c => (
                  <Link key={c.id as number} href={`/customers/${c.id}`} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">{getInitials(c.fullName as string)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{c.fullName as string}</p>
                      <p className="text-xs text-muted-foreground">{c.customerId as string} • {c.phone as string}</p>
                    </div>
                    <Badge variant={c.status === "active" ? "default" : "secondary"} className="text-xs shrink-0">{c.status as string}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
