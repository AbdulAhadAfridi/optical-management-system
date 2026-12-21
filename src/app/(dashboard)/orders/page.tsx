"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, Search, ShoppingBag, Edit2, Trash2, Pin, PinOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import { getOrders, updateOrderStatus, cancelOrder } from "@/lib/actions/orders";
import { pinOrder, unpinOrder, getPinnedOrderIds } from "@/lib/actions/pinned-orders";
import { formatDate, formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

type Order = {
  id: number;
  orderNumber: string;
  customerId: number;
  frameBrand: string | null;
  lensType: string | null;
  total: string;
  advance: string;
  remaining: string;
  status: string;
  paymentStatus: string | null;
  createdAt: Date;
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
  const [deliveryDialogOrder, setDeliveryDialogOrder] = useState<Order | null>(null);
  const [pinnedIds, setPinnedIds] = useState<Set<number>>(new Set());

  const loadOrders = useCallback(async () => {
    setLoading(true);
    const [result, pinnedResult] = await Promise.all([
      getOrders({
        search: search || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
      }),
      getPinnedOrderIds(),
    ]);
    if (result.success) {
      setOrders(result.data as unknown as Order[]);
    }
    if (pinnedResult.success) {
      setPinnedIds(new Set(pinnedResult.data));
    }
    setLoading(false);
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => loadOrders(), 300);
    return () => clearTimeout(timer);
  }, [loadOrders]);

  const STATUS_FLOW: Record<string, string[]> = {
    pending: ["proceed", "ready", "delivered", "cancelled"],
    proceed: ["ready", "delivered", "cancelled"],
    ready: ["delivered", "cancelled"],
    delivered: [],
  };

  function getNextStatuses(currentStatus: string) {
    return STATUS_FLOW[currentStatus] || [];
  }

  async function handleStatusChange(order: Order, newStatus: string) {
    if (newStatus === "cancelled") {
      setCancelTarget(order);
      return;
    }
    if (newStatus === "delivered") {
      setDeliveryDialogOrder(order);
      return;
    }
    const res = await updateOrderStatus(order.id, newStatus as "pending" | "proceed" | "ready" | "delivered");
    if (res.success) { toast.success(`Order ${order.orderNumber} → ${newStatus}`); loadOrders(); }
    else toast.error(res.error);
  }

  async function handleDelivery(option: "payment_received" | "payment_due") {
    if (!deliveryDialogOrder) return;
    const res = await updateOrderStatus(deliveryDialogOrder.id, "delivered", option);
    if (res.success) {
      toast.success(`Order ${deliveryDialogOrder.orderNumber} — Delivered (${option === "payment_received" ? "Payment Received" : "Payment Due"})`);
      setDeliveryDialogOrder(null);
      loadOrders();
    } else toast.error(res.error);
  }

  async function handleTogglePin(order: Order) {
    const isPinned = pinnedIds.has(order.id);
    const res = isPinned ? await unpinOrder(order.id) : await pinOrder(order.id);
    if (res.success) {
      toast.success(isPinned ? "Unpinned" : "Pinned");
      loadOrders();
    } else toast.error(res.error);
  }

  // Sort: pinned orders first
  const sortedOrders = [...orders].sort((a, b) => {
    const aPin = pinnedIds.has(a.id) ? 0 : 1;
    const bPin = pinnedIds.has(b.id) ? 0 : 1;
    return aPin - bPin;
  });

  async function handleCancelConfirm() {
    if (!cancelTarget) return;
    const res = await cancelOrder(cancelTarget.id);
    if (res.success) {
      toast.success(`Order ${cancelTarget.orderNumber} has been cancelled and deleted`);
      setCancelTarget(null);
      loadOrders();
    } else toast.error(res.error);
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    const res = await cancelOrder(deleteTarget.id);
    if (res.success) {
      toast.success(`Order ${deleteTarget.orderNumber} deleted`);
      setDeleteTarget(null);
      loadOrders();
    } else toast.error(res.error);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Orders</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage eyewear orders — {orders.length} total
          </p>
        </div>
        <Link href="/orders/new">
          <Button className="gap-2">
            <Plus className="w-4 h-4" />
            New Order
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search order number or frame..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px] shrink-0">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="proceed">In Process</SelectItem>
                <SelectItem value="ready">Ready</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table / Cards */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Order Records</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="w-10 h-10" />}
              title={search ? "No orders found" : "No orders yet"}
              description={
                search
                  ? `No results for "${search}".`
                  : "Create your first order to get started."
              }
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order #</TableHead>
                      <TableHead>Frame</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Advance</TableHead>
                      <TableHead>Balance</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedOrders.map((order) => (
                      <TableRow key={order.id} className="group">
                        <TableCell>
                          <Link href={`/orders/${order.id}`} className="hover:underline">
                            <Badge variant="outline" className="font-mono text-xs cursor-pointer hover:bg-primary/10">
                              {order.orderNumber}
                            </Badge>
                          </Link>
                        </TableCell>
                        <TableCell className="text-sm">
                          {order.frameBrand || "—"}
                        </TableCell>
                        <TableCell className="text-sm font-medium">
                          {formatCurrency(Number(order.total))}
                        </TableCell>
                        <TableCell className="text-sm text-sky-600 font-medium">
                          {formatCurrency(Number(order.advance))}
                        </TableCell>
                        <TableCell className="text-sm">
                          {Number(order.remaining) > 0 ? (
                            <span className="text-rose-500 font-medium">
                              {formatCurrency(Number(order.remaining))}
                            </span>
                          ) : (
                            <span className="text-emerald-500">Paid</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {order.status === "delivered" ? (
                            <StatusBadge status="delivered" />
                          ) : (
                            <Select value={order.status} onValueChange={(v) => handleStatusChange(order, v)}>
                              <SelectTrigger className="h-7 w-[120px] text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value={order.status} disabled>{order.status === "pending" ? "Pending" : order.status === "proceed" ? "In Process" : "Ready"}</SelectItem>
                                {getNextStatuses(order.status).map(s => (
                                  <SelectItem key={s} value={s} className={s === "cancelled" ? "text-destructive" : ""}>
                                    {s === "proceed" ? "In Process" : s === "cancelled" ? "Cancel Order" : s.charAt(0).toUpperCase() + s.slice(1)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          <div className="flex items-center gap-1.5">
                            {formatDate(order.createdAt)}
                            <button onClick={() => handleTogglePin(order)} className={`${pinnedIds.has(order.id) ? 'text-amber-500 opacity-100' : 'text-muted-foreground opacity-0 group-hover:opacity-100'} hover:text-amber-500 transition-opacity`}>
                              {pinnedIds.has(order.id) ? <Pin className="w-3.5 h-3.5 fill-current" /> : <Pin className="w-3.5 h-3.5" />}
                            </button>
                            <Link href={`/orders/${order.id}`}>
                              <Edit2 className="w-3.5 h-3.5 text-muted-foreground hover:text-primary cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity" />
                            </Link>
                            <Trash2 className="w-3.5 h-3.5 text-muted-foreground hover:text-destructive cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => setDeleteTarget(order)} />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {sortedOrders.map((order) => (
                  <div key={order.id} className={`mobile-card ${pinnedIds.has(order.id) ? "ring-1 ring-primary/30" : ""}`}>
                    <div className="mobile-card-header">
                      <div className="flex items-center gap-2">
                        <Link href={`/orders/${order.id}`}>
                          <Badge variant="outline" className="font-mono text-xs cursor-pointer hover:bg-primary/10">
                            {order.orderNumber}
                          </Badge>
                        </Link>
                        {pinnedIds.has(order.id) && <Pin className="w-3 h-3 text-primary" />}
                      </div>
                      <StatusBadge status={order.status} />
                    </div>
                    <div className="space-y-1.5">
                      <div className="mobile-card-row">
                        <span className="mobile-card-label">Frame</span>
                        <span className="mobile-card-value">{order.frameBrand || "—"}</span>
                      </div>
                      <div className="mobile-card-row">
                        <span className="mobile-card-label">Total</span>
                        <span className="mobile-card-value font-semibold">{formatCurrency(Number(order.total))}</span>
                      </div>
                      <div className="mobile-card-row">
                        <span className="mobile-card-label">Advance</span>
                        <span className="mobile-card-value text-sky-600 font-medium">{formatCurrency(Number(order.advance))}</span>
                      </div>
                      <div className="mobile-card-row">
                        <span className="mobile-card-label">Balance</span>
                        <span className={`mobile-card-value ${Number(order.remaining) > 0 ? "text-rose-500" : "text-emerald-500"}`}>
                          {Number(order.remaining) > 0 ? formatCurrency(Number(order.remaining)) : "Paid"}
                        </span>
                      </div>
                      <div className="mobile-card-row">
                        <span className="mobile-card-label">Date</span>
                        <span className="mobile-card-value text-muted-foreground text-xs">{formatDate(order.createdAt)}</span>
                      </div>
                    </div>
                    <div className="mobile-card-divider" />
                    <div className="flex items-center justify-between gap-2">
                      {order.status === "delivered" ? (
                        <StatusBadge status="delivered" />
                      ) : (
                        <Select value={order.status} onValueChange={(v) => handleStatusChange(order, v)}>
                          <SelectTrigger className="h-8 w-[130px] text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value={order.status} disabled>{order.status === "pending" ? "Pending" : order.status === "proceed" ? "In Process" : "Ready"}</SelectItem>
                            {getNextStatuses(order.status).map(s => (
                              <SelectItem key={s} value={s} className={s === "cancelled" ? "text-destructive" : ""}>
                                {s === "proceed" ? "In Process" : s === "cancelled" ? "Cancel Order" : s.charAt(0).toUpperCase() + s.slice(1)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleTogglePin(order)} className="p-1.5 text-muted-foreground hover:text-primary cursor-pointer">
                          {pinnedIds.has(order.id) ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                        </button>
                        <Link href={`/orders/${order.id}`}>
                          <Button variant="ghost" size="sm" className="gap-1 text-xs h-8">
                            <Edit2 className="w-3 h-3" /> View
                          </Button>
                        </Link>
                        <Button variant="ghost" size="sm" className="gap-1 text-xs h-8 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(order)}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Cancel Confirmation Dialog */}
      <ConfirmDialog
        open={!!cancelTarget}
        onOpenChange={(open) => { if (!open) setCancelTarget(null); }}
        title="Cancel Order"
        description={`Are you sure you want to cancel order "${cancelTarget?.orderNumber}"? This will permanently delete the order and all associated payments. The customer record will NOT be affected. This action cannot be undone.`}
        confirmLabel="Cancel Order"
        onConfirm={handleCancelConfirm}
        variant="destructive"
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Order"
        description={`Are you sure you want to delete order "${deleteTarget?.orderNumber}"? This will permanently delete the order, all associated payments, and restore any linked frame inventory. This action cannot be undone.`}
        confirmLabel="Delete Order"
        onConfirm={handleDeleteConfirm}
        variant="destructive"
      />

      {/* Delivery Options Dialog */}
      <Dialog open={!!deliveryDialogOrder} onOpenChange={(open) => { if (!open) setDeliveryDialogOrder(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Deliver Order {deliveryDialogOrder?.orderNumber}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground mb-4">
            Remaining: <span className="font-semibold text-foreground">{formatCurrency(Number(deliveryDialogOrder?.remaining || 0))}</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Button
              className="h-auto py-4 bg-emerald-600 hover:bg-emerald-700 text-white flex flex-col gap-1"
              onClick={() => handleDelivery("payment_received")}
            >
              <span className="font-semibold">Payment Received</span>
              <span className="text-xs opacity-80">Full amount settled</span>
            </Button>
            <Button
              variant="outline"
              className="h-auto py-4 border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400 dark:hover:bg-amber-950 flex flex-col gap-1"
              onClick={() => handleDelivery("payment_due")}
            >
              <span className="font-semibold">Payment Due</span>
              <span className="text-xs opacity-80">Customer will pay later</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
