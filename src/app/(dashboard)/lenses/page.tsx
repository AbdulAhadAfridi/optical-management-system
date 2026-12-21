"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Search, Eye as LensIcon, Pencil, Trash2, Package, ShoppingBag, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getLenses, createLens, updateLens, deleteLens, getInventoryValuation } from "@/lib/actions/inventory";
import { formatCurrency, getCurrencySymbol } from "@/lib/utils";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RevenueToggle } from "@/components/shared/revenue-toggle";

type Lens = {
  id: number;
  material: string | null;
  lensType: string | null;
  lensSign: string | null;
  lensIndex: string | null;
  pieces: number;
  sellingPrice: string;
  purchasingPrice: string;
  createdAt: Date;
};

function LensForm({ onSubmit, defaults, submitLabel, saving: isSaving, lensSign, setLensSign }: { onSubmit: (e: React.FormEvent<HTMLFormElement>) => void; defaults?: Lens | null; submitLabel: string; saving: boolean; lensSign: string; setLensSign: (v: string) => void }) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Material</Label>
        <Select name="material" defaultValue={defaults?.material || ""}>
          <SelectTrigger><SelectValue placeholder="Select material" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Glass">Glass</SelectItem>
            <SelectItem value="Plastic">Plastic</SelectItem>
            <SelectItem value="Polycarbonate">Polycarbonate</SelectItem>
            <SelectItem value="Polarized">Polarized</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Lens Type</Label>
        <Input name="lensType" placeholder="e.g. Single Vision, Bifocal, Progression" defaultValue={defaults?.lensType || ""} />
      </div>
      <div className="space-y-2">
        <Label>Positive / Negative</Label>
        <RadioGroup value={lensSign} onValueChange={setLensSign} className="flex gap-6">
          <div className="flex items-center gap-2">
            <RadioGroupItem value="positive" id="sign-positive" />
            <Label htmlFor="sign-positive" className="font-normal cursor-pointer">Positive (+)</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="negative" id="sign-negative" />
            <Label htmlFor="sign-negative" className="font-normal cursor-pointer">Negative (−)</Label>
          </div>
        </RadioGroup>
      </div>
      <div className="space-y-2">
        <Label>Lens Index</Label>
        <Select name="lensIndex" defaultValue={defaults?.lensIndex || ""}>
          <SelectTrigger><SelectValue placeholder="Select index" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="1.51">1.51</SelectItem>
            <SelectItem value="1.56">1.56</SelectItem>
            <SelectItem value="1.61">1.61</SelectItem>
            <SelectItem value="1.67">1.67</SelectItem>
            <SelectItem value="1.71">1.71</SelectItem>
            <SelectItem value="1.74">1.74</SelectItem>
          </SelectContent>
        </Select>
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

export default function LensesPage() {
  const [lenses, setLenses] = useState<Lens[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lensSign, setLensSign] = useState<string>("");
  const [editItem, setEditItem] = useState<Lens | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [valuation, setValuation] = useState<{ purchasing: number; selling: number; totalStock: number } | null>(null);

  const loadLenses = useCallback(async () => {
    setLoading(true);
    const [result, valRes] = await Promise.all([
      getLenses({ search: search || undefined }),
      getInventoryValuation(),
    ]);
    if (result.success) setLenses(result.data as unknown as Lens[]);
    if (valRes.success && valRes.data) setValuation(valRes.data.lenses);
    setLoading(false);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => loadLenses(), 300);
    return () => clearTimeout(timer);
  }, [loadLenses]);

  function getFormData(form: HTMLFormElement) {
    const fd = new FormData(form);
    return {
      material: fd.get("material") as string || null,
      lensType: fd.get("lensType") as string || null,
      lensSign: lensSign || null,
      lensIndex: fd.get("lensIndex") as string || null,
      pieces: Number(fd.get("pieces")) || 1,
      sellingPrice: Number(fd.get("sellingPrice")) || 0,
      purchasingPrice: Number(fd.get("purchasingPrice")) || 0,
    };
  }

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const res = await createLens(getFormData(e.currentTarget));
    if (res.success) { toast.success("Lens added!"); setDialogOpen(false); setLensSign(""); loadLenses(); }
    else toast.error(res.error);
    setSaving(false);
  }

  async function handleEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editItem) return;
    setSaving(true);
    const res = await updateLens(editItem.id, getFormData(e.currentTarget));
    if (res.success) { toast.success("Lens updated!"); setEditDialogOpen(false); setEditItem(null); setLensSign(""); loadLenses(); }
    else toast.error(res.error);
    setSaving(false);
  }

  function openEdit(l: Lens) {
    setEditItem(l);
    setLensSign(l.lensSign || "");
    setEditDialogOpen(true);
  }

  async function handleDelete() {
    if (!deleteId) return;
    const result = await deleteLens(deleteId);
    if (result.success) {
      toast.success("Lens deleted successfully");
      setLenses(prev => prev.filter(l => l.id !== deleteId));
      loadLenses();
    } else toast.error(result.error);
    setDeleteId(null);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Lenses</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage lens inventory — {lenses.length} items</p>
        </div>
        <Button className="gap-2" onClick={() => setDialogOpen(true)}><Plus className="w-4 h-4" /> Add Lens</Button>
      </div>

      <Card><CardContent className="pt-6"><div className="relative max-w-sm"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search lenses..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} /></div></CardContent></Card>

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
          ) : lenses.length === 0 ? (
            <EmptyState icon={<LensIcon className="w-10 h-10" />} title="No lenses" description="Add your first lens." />
          ) : (
            <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Material</TableHead><TableHead>Type</TableHead><TableHead>Sign</TableHead>
                    <TableHead>Index</TableHead><TableHead>Pcs</TableHead><TableHead>Selling</TableHead>
                    <TableHead>Purchasing</TableHead><TableHead className="w-8" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lenses.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium text-sm">{l.material || "\u2014"}</TableCell>
                      <TableCell className="text-sm">{l.lensType || "\u2014"}</TableCell>
                      <TableCell className="text-sm">
                        {l.lensSign ? (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${l.lensSign === "positive" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                            {l.lensSign === "positive" ? "+ Positive" : "\u2212 Negative"}
                          </span>
                        ) : "\u2014"}
                      </TableCell>
                      <TableCell className="text-sm">{l.lensIndex || "\u2014"}</TableCell>
                      <TableCell className="text-sm">{l.pieces}</TableCell>
                      <TableCell className="text-sm font-medium">{formatCurrency(Number(l.sellingPrice))}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatCurrency(Number(l.purchasingPrice))}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => openEdit(l)} className="text-muted-foreground hover:text-primary cursor-pointer"><Pencil className="w-4 h-4" /></button>
                          <button onClick={() => setDeleteId(l.id)} className="text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="md:hidden space-y-3">
              {lenses.map((l) => (
                <div key={l.id} className="mobile-card">
                  <div className="mobile-card-header">
                    <span className="text-sm font-semibold">{l.material || "No Material"}</span>
                    <div className="flex items-center gap-1.5">
                      {l.lensSign ? (
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${l.lensSign === "positive" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                          {l.lensSign === "positive" ? "+" : "\u2212"}
                        </span>
                      ) : null}
                      <button onClick={() => openEdit(l)} className="text-muted-foreground hover:text-primary cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setDeleteId(l.id)} className="text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                  <div className="mobile-card-divider" />
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">Type</span><span className="font-medium">{l.lensType || "\u2014"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Index</span><span className="font-mono font-medium">{l.lensIndex || "\u2014"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Pieces</span><span className="font-medium">{l.pieces}</span></div>
                  </div>
                  <div className="mobile-card-divider" />
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">Selling Price</span><span className="font-bold text-emerald-600">{formatCurrency(Number(l.sellingPrice))}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Purchasing Price</span><span className="font-medium">{formatCurrency(Number(l.purchasingPrice))}</span></div>
                  </div>
                </div>
              ))}
            </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Add Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setLensSign(""); }}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto w-[calc(100vw-2rem)]">
          <DialogHeader><DialogTitle>Add Lens</DialogTitle></DialogHeader>
          <LensForm onSubmit={handleAdd} submitLabel="Add Lens" saving={saving} lensSign={lensSign} setLensSign={setLensSign} />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={(o) => { setEditDialogOpen(o); if (!o) { setEditItem(null); setLensSign(""); } }}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto w-[calc(100vw-2rem)]">
          <DialogHeader><DialogTitle>Edit Lens</DialogTitle></DialogHeader>
          {editItem && <LensForm key={editItem.id} onSubmit={handleEdit} defaults={editItem} submitLabel="Save Changes" saving={saving} lensSign={lensSign} setLensSign={setLensSign} />}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog open={deleteId !== null} onOpenChange={(o) => { if (!o) setDeleteId(null); }} title="Delete Lens"
        description="Are you sure you want to permanently delete this lens? This action cannot be undone."
        confirmLabel="Delete" onConfirm={handleDelete} variant="destructive" />
    </div>
  );
}
