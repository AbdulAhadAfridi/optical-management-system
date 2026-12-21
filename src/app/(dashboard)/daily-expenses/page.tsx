"use client";

import { useEffect, useState, useCallback, startTransition } from "react";
import { Plus, Wallet, Trash2, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RevenueToggle } from "@/components/shared/revenue-toggle";
import { getDailyExpenses, getDailyExpensesTotal, createDailyExpense, updateDailyExpense, deleteDailyExpense } from "@/lib/actions/daily-expenses";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

type ExpenseItem = { name: string; price: number };
type Expense = {
  id: number;
  date: string;
  items: ExpenseItem[];
  total: string;
  createdAt: Date;
};

function formatDay(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-PK", { weekday: "long", year: "numeric", month: "short", day: "numeric" });
}

// Dynamic expense form with add/remove items
function ExpenseForm({ onSubmit, defaults, submitLabel, saving }: {
  onSubmit: (data: { date: string; items: ExpenseItem[]; total: number }) => void;
  defaults?: Expense | null;
  submitLabel: string;
  saving: boolean;
}) {
  const [date, setDate] = useState(defaults?.date || new Date().toISOString().split("T")[0]);
  const [rows, setRows] = useState<ExpenseItem[]>(
    defaults?.items && defaults.items.length > 0
      ? defaults.items
      : [{ name: "", price: 0 }]
  );

  const total = rows.reduce((s, r) => s + (r.price || 0), 0);

  function addRow() { setRows([...rows, { name: "", price: 0 }]); }
  function removeRow(i: number) { setRows(rows.filter((_, idx) => idx !== i)); }
  function updateRow(i: number, field: "name" | "price", value: string) {
    setRows(rows.map((r, idx) => idx === i ? { ...r, [field]: field === "price" ? Number(value) || 0 : value } : r));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validRows = rows.filter(r => r.name.trim());
    if (validRows.length === 0) { toast.error("Add at least one expense item"); return; }
    onSubmit({ date, items: validRows, total });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Date *</Label>
        <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <div className="space-y-2">
        <Label>Expenses</Label>
        <div className="space-y-2">
          {rows.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                placeholder="Expense name"
                value={row.name}
                onChange={(e) => updateRow(i, "name", e.target.value)}
                className="flex-1 h-9"
              />
              <Input
                type="number"
                min="0"
                placeholder="Price"
                value={row.price || ""}
                onChange={(e) => updateRow(i, "price", e.target.value)}
                className="w-28 h-9"
              />
              {rows.length > 1 && (
                <button type="button" onClick={() => removeRow(i)} className="text-muted-foreground hover:text-destructive cursor-pointer shrink-0">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
        <Button type="button" variant="outline" size="sm" className="gap-1.5 w-full" onClick={addRow}>
          <Plus className="w-3.5 h-3.5" /> Add more items
        </Button>
      </div>

      <div className="rounded-lg bg-muted/50 p-3 flex items-center justify-between">
        <span className="text-sm font-medium">Total</span>
        <span className="text-lg font-bold text-rose-600">{formatCurrency(total)}</span>
      </div>

      <DialogFooter>
        <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
        <Button type="submit" disabled={saving}>{saving ? "Saving..." : submitLabel}</Button>
      </DialogFooter>
    </form>
  );
}

export default function DailyExpensesPage() {
  const [items, setItems] = useState<Expense[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [editItem, setEditItem] = useState<Expense | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const [filterMode, setFilterMode] = useState<"all" | "today" | "range">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    let from, to;
    if (filterMode === "today") {
      from = new Date().toISOString().split("T")[0];
      to = from;
    } else if (filterMode === "range") {
      from = dateFrom || undefined;
      to = dateTo || undefined;
    }
    const [itemsRes, totalRes] = await Promise.all([getDailyExpenses(from, to), getDailyExpensesTotal(from, to)]);
    if (itemsRes.success) setItems(itemsRes.data as unknown as Expense[]);
    if (totalRes.success) setTotal(totalRes.data);
    setLoading(false);
  }, [filterMode, dateFrom, dateTo]);

  useEffect(() => { startTransition(() => { reload(); }); }, [reload]);

  async function handleAdd(data: { date: string; items: ExpenseItem[]; total: number }) {
    setSaving(true);
    const res = await createDailyExpense(data);
    if (res.success) { toast.success("Expense added!"); setDialogOpen(false); reload(); }
    else toast.error(res.error);
    setSaving(false);
  }

  async function handleEdit(data: { date: string; items: ExpenseItem[]; total: number }) {
    if (!editItem) return;
    setSaving(true);
    const res = await updateDailyExpense(editItem.id, data);
    if (res.success) { toast.success("Expense updated!"); setEditDialogOpen(false); setEditItem(null); reload(); }
    else toast.error(res.error);
    setSaving(false);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const res = await deleteDailyExpense(deleteTarget.id);
    if (res.success) { toast.success("Expense deleted"); setDeleteTarget(null); reload(); }
    else toast.error(res.error);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Daily Expenses</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Track daily shop expenses</p>
        </div>
        <Button className="gap-2" onClick={() => setDialogOpen(true)}>
          <Plus className="w-4 h-4" /> Add Expense
        </Button>
      </div>

      {/* Filters & Total */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground font-medium">Date Filter</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant={filterMode === "all" ? "default" : "outline"} size="sm" onClick={() => setFilterMode("all")}>All Time</Button>
                  <Button variant={filterMode === "today" ? "default" : "outline"} size="sm" onClick={() => setFilterMode("today")}>Today</Button>
                  <Button variant={filterMode === "range" ? "default" : "outline"} size="sm" onClick={() => setFilterMode("range")}>Custom</Button>
                </div>
              </div>
              {filterMode === "range" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/50">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">From</Label>
                    <Input type="date" className="h-9 w-full" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">To</Label>
                    <Input type="date" className="h-9 w-full" value={dateTo} onChange={e => setDateTo(e.target.value)} />
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-rose-600 dark:bg-rose-700 text-white border-0 shadow-md flex flex-col justify-center">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-rose-100">Total Daily Expenses</p>
                <p className="text-2xl font-bold text-white mt-1"><RevenueToggle value={formatCurrency(total)} /></p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Wallet className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Expense Records</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : items.length === 0 ? (
            <EmptyState icon={<Wallet className="w-10 h-10" />} title="No expenses" description="Add your first daily expense entry." />
          ) : (
            <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date & Day</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead className="font-bold">Day Total</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(item => (
                    <TableRow key={item.id}>
                      <TableCell className="text-sm whitespace-nowrap">
                        <div className="font-medium">{item.date}</div>
                        <div className="text-xs text-muted-foreground">{formatDay(item.date)}</div>
                      </TableCell>
                      <TableCell className="text-sm">
                        <div className="space-y-0.5">
                          {(item.items || []).map((ei, i) => (
                            <div key={i} className="flex justify-between gap-4 max-w-xs">
                              <span className="text-muted-foreground truncate">{ei.name}</span>
                              <span className="font-medium shrink-0">{formatCurrency(ei.price)}</span>
                            </div>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm font-bold">{formatCurrency(Number(item.total))}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <button onClick={() => { setEditItem(item); setEditDialogOpen(true); }} className="text-muted-foreground hover:text-primary cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                          <button onClick={() => setDeleteTarget(item)} className="text-muted-foreground hover:text-destructive cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {items.map(item => (
                <div key={item.id} className="mobile-card">
                  <div className="mobile-card-header">
                    <div>
                      <p className="text-sm font-medium">{item.date}</p>
                      <p className="text-xs text-muted-foreground">{formatDay(item.date)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{formatCurrency(Number(item.total))}</span>
                      <button onClick={() => { setEditItem(item); setEditDialogOpen(true); }} className="text-muted-foreground hover:text-primary cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setDeleteTarget(item)} className="text-muted-foreground hover:text-destructive cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  <div className="mobile-card-divider" />
                  <div className="space-y-1 text-xs">
                    {(item.items || []).map((ei, i) => (
                      <div key={i} className="flex justify-between">
                        <span className="text-muted-foreground">{ei.name}</span>
                        <span className="font-medium">{formatCurrency(ei.price)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            </>
          )}
        </CardContent>
      </Card>


      {/* Add Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto w-[calc(100vw-2rem)]">
          <DialogHeader><DialogTitle>Add Daily Expense</DialogTitle></DialogHeader>
          <ExpenseForm onSubmit={handleAdd} submitLabel="Add Expense" saving={saving} />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={(o) => { setEditDialogOpen(o); if (!o) setEditItem(null); }}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto w-[calc(100vw-2rem)]">
          <DialogHeader><DialogTitle>Edit Daily Expense</DialogTitle></DialogHeader>
          {editItem && <ExpenseForm key={editItem.id} onSubmit={handleEdit} defaults={editItem} submitLabel="Save Changes" saving={saving} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}
        title="Delete Expense" description="Are you sure you want to delete this expense entry? This cannot be undone."
        confirmLabel="Delete" onConfirm={handleDelete} variant="destructive" />
    </div>
  );
}
