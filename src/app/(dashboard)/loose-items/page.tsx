"use client";

import { useEffect, useState, useCallback, startTransition } from "react";
import { Plus, Package, Trash2, Download, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RevenueToggle } from "@/components/shared/revenue-toggle";
import { getLooseItems, getLooseItemsTotal, createLooseItem, updateLooseItem, deleteLooseItem } from "@/lib/actions/loose-items";
import { formatCurrency, getCurrencyCode } from "@/lib/utils";
import { toast } from "sonner";
import type { LooseItemEntry } from "@/lib/db/schema/loose-items";

type LooseItem = {
  id: number;
  date: string;
  items: LooseItemEntry[];
  total: string;
  note: string | null;
  createdAt: Date;
};

function formatDay(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-PK", { weekday: "long", year: "numeric", month: "short", day: "numeric" });
}

// Dynamic loose item form with add/remove items (identical to Daily Expenses)
function LooseItemForm({ onSubmit, defaults, submitLabel, saving }: {
  onSubmit: (data: { date: string; items: LooseItemEntry[]; total: number; note?: string }) => void;
  defaults?: LooseItem | null;
  submitLabel: string;
  saving: boolean;
}) {
  const [date, setDate] = useState(defaults?.date || new Date().toISOString().split("T")[0]);
  const [note, setNote] = useState(defaults?.note || "");
  const [rows, setRows] = useState<LooseItemEntry[]>(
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
    if (validRows.length === 0) { toast.error("Add at least one item"); return; }
    onSubmit({ date, items: validRows, total, note: note.trim() || undefined });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Date *</Label>
        <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <div className="space-y-2">
        <Label>Items</Label>
        <div className="space-y-2">
          {rows.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                placeholder="Item name (e.g. Lens Solution, Cleaner, Repair...)"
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

      <div className="space-y-1">
        <Label className="text-xs">Note / Remarks (Optional)</Label>
        <Textarea
          rows={2}
          placeholder="Any notes or customer name..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="rounded-lg bg-muted/50 p-3 flex items-center justify-between">
        <span className="text-sm font-medium">Total</span>
        <span className="text-lg font-bold text-emerald-600">{formatCurrency(total)}</span>
      </div>

      <DialogFooter>
        <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
        <Button type="submit" disabled={saving}>{saving ? "Saving..." : submitLabel}</Button>
      </DialogFooter>
    </form>
  );
}

export default function LooseItemsPage() {
  const [items, setItems] = useState<LooseItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LooseItem | null>(null);
  const [editItem, setEditItem] = useState<LooseItem | null>(null);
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

    const [itemsRes, totalRes] = await Promise.all([getLooseItems(from, to), getLooseItemsTotal(from, to)]);
    if (itemsRes.success) setItems(itemsRes.data as unknown as LooseItem[]);
    if (totalRes.success) setTotal(totalRes.data);
    setLoading(false);
  }, [filterMode, dateFrom, dateTo]);

  useEffect(() => { startTransition(() => { reload(); }); }, [reload]);

  async function handleAdd(data: { date: string; items: LooseItemEntry[]; total: number; note?: string }) {
    setSaving(true);
    const res = await createLooseItem(data);
    if (res.success) { toast.success("Entry added!"); setDialogOpen(false); reload(); }
    else toast.error(res.error);
    setSaving(false);
  }

  async function handleEdit(data: { date: string; items: LooseItemEntry[]; total: number; note?: string }) {
    if (!editItem) return;
    setSaving(true);
    const res = await updateLooseItem(editItem.id, data);
    if (res.success) { toast.success("Entry updated!"); setEditDialogOpen(false); setEditItem(null); reload(); }
    else toast.error(res.error);
    setSaving(false);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const res = await deleteLooseItem(deleteTarget.id);
    if (res.success) { toast.success("Entry deleted"); setDeleteTarget(null); reload(); }
    else toast.error(res.error);
  }

  function handleExport() {
    if (items.length === 0) { toast.error("No data to export"); return; }
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };
    const headers = ["Date", "Day", "Items", "Note", `Total (${getCurrencyCode()})`];
    const rows = items.map(item => {
      const itemDetails = (item.items || [])
        .map(i => `${i.name} (${formatCurrency(i.price)})`)
        .join("; ");
      const rowTot = Number(item.total || 0);
      return [
        item.date,
        formatDay(item.date),
        itemDetails,
        item.note || "",
        rowTot,
      ];
    });
    const csv = "\uFEFF" + [headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `loose_items_${new Date().toISOString().split("T")[0]}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV downloaded!");
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Loose Items</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Walk-in sales & miscellaneous items</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExport}><Download className="w-3.5 h-3.5" /> Export CSV</Button>
          <Button className="gap-2" onClick={() => setDialogOpen(true)}><Plus className="w-4 h-4" /> Add Entry</Button>
        </div>
      </div>

      {/* Filters & Total Revenue */}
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

        {/* Total Revenue */}
        <Card className="bg-emerald-600 dark:bg-emerald-700 text-white border-0 shadow-md flex flex-col justify-center">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">Total Loose Items Revenue</p>
                <p className="text-2xl font-bold text-white mt-1"><RevenueToggle value={formatCurrency(total)} /></p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Package className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Loose Item Records</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : items.length === 0 ? (
            <EmptyState icon={<Package className="w-10 h-10" />} title="No loose item entries" description="Start by adding your first entry." />
          ) : (
            <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date & Day</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead className="font-bold">Total</TableHead>
                    <TableHead className="w-16" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map(item => {
                    const rowItems = item.items || [];
                    const rowTot = Number(item.total || 0);
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="text-sm whitespace-nowrap">
                          <div className="font-medium">{item.date}</div>
                          <div className="text-xs text-muted-foreground">{formatDay(item.date)}</div>
                        </TableCell>
                        <TableCell className="text-sm">
                          <div className="space-y-1">
                            {rowItems.length > 0 ? (
                              rowItems.map((ai, i) => (
                                <div key={i} className="flex justify-between gap-4 max-w-xs">
                                  <span className="text-muted-foreground truncate">{ai.name}</span>
                                  <span className="font-medium shrink-0">{formatCurrency(ai.price)}</span>
                                </div>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground italic">No items recorded</span>
                            )}
                            {item.note && (
                              <div className="text-xs text-muted-foreground pt-0.5 italic">Note: {item.note}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(rowTot)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <button onClick={() => { setEditItem(item); setEditDialogOpen(true); }} className="text-muted-foreground hover:text-primary cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                            <button onClick={() => setDeleteTarget(item)} className="text-muted-foreground hover:text-destructive cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {items.map(item => {
                const rowItems = item.items || [];
                const rowTot = Number(item.total || 0);
                return (
                  <div key={item.id} className="mobile-card">
                    <div className="mobile-card-header">
                      <div>
                        <p className="text-sm font-medium">{item.date}</p>
                        <p className="text-xs text-muted-foreground">{formatDay(item.date)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-emerald-600">{formatCurrency(rowTot)}</span>
                        <button onClick={() => { setEditItem(item); setEditDialogOpen(true); }} className="text-muted-foreground hover:text-primary cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setDeleteTarget(item)} className="text-muted-foreground hover:text-destructive cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                    <div className="mobile-card-divider" />
                    <div className="space-y-1 text-xs">
                      {rowItems.length > 0 ? (
                        rowItems.map((ai, i) => (
                          <div key={i} className="flex justify-between">
                            <span className="text-muted-foreground">{ai.name}</span>
                            <span className="font-medium">{formatCurrency(ai.price)}</span>
                          </div>
                        ))
                      ) : (
                        <span className="text-muted-foreground italic">No items recorded</span>
                      )}
                    </div>
                    {item.note && (
                      <>
                        <div className="mobile-card-divider" />
                        <p className="text-xs text-muted-foreground truncate">Note: {item.note}</p>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Add Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto w-[calc(100vw-2rem)]">
          <DialogHeader><DialogTitle>Add Loose Item Entry</DialogTitle></DialogHeader>
          <LooseItemForm onSubmit={handleAdd} submitLabel="Add Entry" saving={saving} />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={(o) => { setEditDialogOpen(o); if (!o) setEditItem(null); }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto w-[calc(100vw-2rem)]">
          <DialogHeader><DialogTitle>Edit Loose Item Entry</DialogTitle></DialogHeader>
          {editItem && <LooseItemForm key={editItem.id} onSubmit={handleEdit} defaults={editItem} submitLabel="Save Changes" saving={saving} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}
        title="Delete Entry" description="Are you sure you want to delete this loose item entry? This cannot be undone."
        confirmLabel="Delete" onConfirm={handleDelete} variant="destructive" />
    </div>
  );
}
