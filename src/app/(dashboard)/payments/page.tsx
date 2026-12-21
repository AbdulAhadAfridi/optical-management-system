"use client";

import { useEffect, useState } from "react";
import { CreditCard } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getPayments } from "@/lib/actions/orders";
import { getCustomers } from "@/lib/actions/customers";
import { formatDate, formatCurrency } from "@/lib/utils";

type Payment = { id: number; paymentId: string; customerId: number; amount: string; paymentMethod: string; referenceNotes: string | null; createdAt: Date };
type Customer = { id: number; fullName: string; customerId: string };

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [payRes, custRes] = await Promise.all([getPayments(), getCustomers()]);
      if (payRes.success) setPayments(payRes.data as unknown as Payment[]);
      if (custRes.success) setCustomers(custRes.data as unknown as Customer[]);
      setLoading(false);
    }
    load();
  }, []);

  const getCustomerName = (custId: number) => customers.find(c => c.id === custId)?.fullName || "—";

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Payments</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Payment records — {payments.length} total</p>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Payment History</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : payments.length === 0 ? (
            <EmptyState icon={<CreditCard className="w-10 h-10" />} title="No payments recorded" description="Payments will appear here when orders are processed." />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map(p => (
                      <TableRow key={p.id}>
                        <TableCell><Badge variant="outline" className="font-mono text-xs">{p.paymentId}</Badge></TableCell>
                        <TableCell className="text-sm font-medium">{getCustomerName(p.customerId)}</TableCell>
                        <TableCell className="text-sm font-semibold text-emerald-600">{formatCurrency(Number(p.amount))}</TableCell>
                        <TableCell className="text-sm capitalize">{p.paymentMethod}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{p.referenceNotes || "—"}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{formatDate(p.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden space-y-3">
                {payments.map(p => (
                  <div key={p.id} className="mobile-card">
                    <div className="mobile-card-header">
                      <Badge variant="outline" className="font-mono text-xs">{p.paymentId}</Badge>
                      <span className="text-sm font-bold text-emerald-600">{formatCurrency(Number(p.amount))}</span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="mobile-card-row">
                        <span className="mobile-card-label">Customer</span>
                        <span className="mobile-card-value">{getCustomerName(p.customerId)}</span>
                      </div>
                      <div className="mobile-card-row">
                        <span className="mobile-card-label">Method</span>
                        <span className="mobile-card-value capitalize">{p.paymentMethod}</span>
                      </div>
                      {p.referenceNotes && (
                        <div className="mobile-card-row">
                          <span className="mobile-card-label">Notes</span>
                          <span className="mobile-card-value text-muted-foreground text-xs">{p.referenceNotes}</span>
                        </div>
                      )}
                      <div className="mobile-card-row">
                        <span className="mobile-card-label">Date</span>
                        <span className="mobile-card-value text-muted-foreground text-xs">{formatDate(p.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
