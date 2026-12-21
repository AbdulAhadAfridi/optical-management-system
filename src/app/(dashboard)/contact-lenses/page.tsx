"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Search, Eye, Pencil, Trash2, Package, ShoppingBag, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getContactLenses, createContactLens, updateContactLens, deleteContactLens, getInventoryValuation } from "@/lib/actions/inventory";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RevenueToggle } from "@/components/shared/revenue-toggle";
import { formatCurrency, getCurrencySymbol } from "@/lib/utils";
import { toast } from "sonner";

type CLens = {
  id: number;
  type: string;
  brand: string | null;
  color: string | null;
  isClear: boolean;
  lensPower: string | null;
  pieces: number;
  sellingPrice: string;
  purchasingPrice: string;
  createdAt: Date;
};

function CLensForm({ onSubmit, defaults, submitLabel, saving: isSaving }: { onSubmit: (e: React.FormEvent<HTMLFormElement>) => void; defaults?: CLens | null; submitLabel: string; saving: boolean }) {
  const [isClear, setIsClear] = useState(defaults?.isClear ?? false);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Type</Label>
        <Select name="type" defaultValue={defaults?.type || "contact"}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="contact">Contact Lens</SelectItem>
            <SelectItem value="cosmetic">Cosmetic Lens</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-2"><Label>Brand</Label><Input name="brand" placeholder="Brand name" defaultValue={defaults?.brand || ""} /></div>
        <div className="space-y-2"><Label>Color</Label><Input name="color" placeholder="Color" defaultValue={defaults?.color || ""} disabled={isClear} /></div>
      </div>
      <div className="flex items-center gap-3">
        <Checkbox id="isClear" name="isClear" checked={isClear} onCheckedChange={(v) => setIsClear(!!v)} />
        <Label htmlFor="isClear" className="font-normal cursor-pointer">Clear (no color)</Label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-2"><Label>Pieces</Label><Input name="pieces" type="number" min="0" placeholder="1" defaultValue={defaults?.pieces ?? 1} /></div>
        <div className="space-y-2"><Label>Selling Price ({getCurrencySymbol()})</Label><Input name="sellingPrice" type="number" min="0" placeholder="0" defaultValue={Number(defaults?.sellingPrice || 0)} /></div>
        <div className="space-y-2"><Label>Purchasing Price ({getCurrencySymbol()})</Label><Input name="purchasingPrice" type="number" min="0" placeholder="0" defaultValue={Number(defaults?.purchasingPrice || 0)} /></div>
      </div>
      <DialogFooter>
        <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
        <Button type="submit" disabled={isSaving}>{isSaving ? "Saving..." : submitLabel}</Button>
      </DialogFooter>
    </form>
  );
}

export default function ContactLensesPage() {
  const [items, setItems] = useState<CLens[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editItem, setEditItem] = useState<CLens | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [valuation, setValuation] = useState<{ purchasing: number; selling: number; totalStock: number } | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    const [res, valRes] = await Promise.all([
      getContactLenses({ search: search || undefined }),
      getInventoryValuation(),
    ]);
    if (res.success) setItems(res.data as unknown as CLens[]);
    if (valRes.success && valRes.data) setValuation(valRes.data.contactLenses);
    setLoading(false);
  }, [search]);

  useEffect(() => { const t = setTimeout(() => loadItems(), 300); return () => clearTimeout(t); }, [loadItems]);

  function getFormData(form: HTMLFormElement) {
    const fd = new FormData(form);
    return {
      type: (fd.get("type") as string) || "contact",
      brand: fd.get("brand") as string,
      color: fd.get("color") as string,
      isClear: fd.get("isClear") === "on",
      lensPower: fd.get("lensPower") as string,
      pieces: Number(fd.get("pieces")) || 1,
      sellingPrice: Number(fd.get("sellingPrice")) || 0,
      purchasingPrice: Number(fd.get("purchasingPrice")) || 0,
    };
  }

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const res = await createContactLens(getFormData(e.currentTarget));
    if (res.success) { toast.success("Lens added!"); setDialogOpen(false); loadItems(); }
    else toast.error(res.error);
    setSaving(false);
  }

  async function handleEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editItem) return;
    setSaving(true);
    const res = await updateContactLens(editItem.id, getFormData(e.currentTarget));
    if (res.success) { toast.success("Lens updated!"); setEditDialogOpen(false); setEditItem(null); loadItems(); }
    else toast.error(res.error);
    setSaving(false);
  }

  async function handleDelete() {
    if (!deleteId) return;
    const result = await deleteContactLens(deleteId);
    if (result.success) {
      toast.success("Lens deleted successfully!");
      setItems(prev => prev.filter(i => i.id !== deleteId));
      loadItems();
    } else toast.error(result.error);
    setDeleteId(null);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Contact / Cosmetic Lenses</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage contact & cosmetic lens inventory — {items.length} items</p>
        </div>
        <Button className="gap-2" onClick={() => setDialogOpen(true)}><Plus className="w-4 h-4" /> Add Lens</Button>
      </div>

      <Card><CardContent className="pt-6"><div className="relative max-w-sm"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search by brand or color..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} /></div></CardContent></Card>

      {valuation && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="bg-slate-800 dark:bg-slate-900 text-white border-0 shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">Total Stock</p>
                  <p className="text-2xl font-bold text-white mt-1">{valuation.totalStock} pieces</p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Package className="w-6 h-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-blue-600 dark:bg-blue-700 text-white border-0 shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">Total Purchasing Value</p>
                  <p className="text-2xl font-bold text-white mt-1"><RevenueToggle value={formatCurrency(valuation.purchasing)} /></p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-6 h-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-emerald-600 dark:bg-emerald-700 text-white border-0 shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">Total Selling Value</p>
                  <p className="text-2xl font-bold text-white mt-1"><RevenueToggle value={formatCurrency(valuation.selling)} /></p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-6 h-6 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Lens Inventory</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : items.length === 0 ? (
            <EmptyState icon={<Eye className="w-10 h-10" />} title="No items" description="Add your first contact or cosmetic lens." />
          ) : (
            <>
            <div className="hidden md:block">
              <Table>
                <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Brand</TableHead><TableHead>Color</TableHead><TableHead>Pcs</TableHead><TableHead>Selling</TableHead><TableHead>Purchasing</TableHead><TableHead className="w-8" /></TableRow></TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell><Badge variant={item.type === "contact" ? "default" : "secondary"} className="text-xs">{item.type}</Badge></TableCell>
                      <TableCell className="font-medium text-sm">{item.brand || "\u2014"}</TableCell>
                      <TableCell className="text-sm">{item.isClear ? "Clear" : item.color || "\u2014"}</TableCell>
                      <TableCell className="text-sm">{item.pieces}</TableCell>
                      <TableCell className="text-sm font-medium">{formatCurrency(Number(item.sellingPrice))}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatCurrency(Number(item.purchasingPrice))}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => { setEditItem(item); setEditDialogOpen(true); }} className="text-muted-foreground hover:text-primary cursor-pointer"><Pencil className="w-4 h-4" /></button>
                          <button onClick={() => setDeleteId(item.id)} className="text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="md:hidden space-y-3">
              {items.map((item) => (
                <div key={item.id} className="mobile-card">
                  <div className="mobile-card-header">
                    <span className="text-sm font-semibold">{item.brand || "No Brand"}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={item.type === "contact" ? "default" : "secondary"} className="text-[11px] px-2 py-0.5">{item.type}</Badge>
                      <button onClick={() => { setEditItem(item); setEditDialogOpen(true); }} className="text-muted-foreground hover:text-primary cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setDeleteId(item.id)} className="text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                  <div className="mobile-card-divider" />
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">Color</span><span className="font-medium">{item.isClear ? "Clear" : item.color || "\u2014"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Pieces</span><span className="font-medium">{item.pieces}</span></div>
                  </div>
                  <div className="mobile-card-divider" />
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">Selling Price</span><span className="font-bold text-emerald-600">{formatCurrency(Number(item.sellingPrice))}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Purchasing Price</span><span className="font-medium">{formatCurrency(Number(item.purchasingPrice))}</span></div>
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
          <DialogHeader><DialogTitle>Add Contact / Cosmetic Lens</DialogTitle></DialogHeader>
          <CLensForm onSubmit={handleAdd} submitLabel="Add Lens" saving={saving} />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={(o) => { setEditDialogOpen(o); if (!o) setEditItem(null); }}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto w-[calc(100vw-2rem)]">
          <DialogHeader><DialogTitle>Edit Lens</DialogTitle></DialogHeader>
          {editItem && <CLensForm key={editItem.id} onSubmit={handleEdit} defaults={editItem} submitLabel="Save Changes" saving={saving} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={deleteId !== null} onOpenChange={(o) => { if (!o) setDeleteId(null); }} title="Delete Lens"
        description="Are you sure you want to permanently delete this lens? This action cannot be undone."
        confirmLabel="Delete" onConfirm={handleDelete} variant="destructive" />
    </div>
  );
}
