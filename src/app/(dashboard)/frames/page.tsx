"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Search, Glasses, Pencil, Trash2, Package, ShoppingBag, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { getFrames, createFrame, updateFrame, deleteFrame, getInventoryValuation } from "@/lib/actions/inventory";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RevenueToggle } from "@/components/shared/revenue-toggle";
import { formatCurrency, getCurrencySymbol } from "@/lib/utils";
import { toast } from "sonner";

type Frame = {
  id: number;
  brand: string | null;
  modelNo: string | null;
  frameType: string | null;
  color: string | null;
  material: string | null;
  size: string | null;
  category: string | null;
  quantity: number;
  sellingPrice: string;
  purchasingPrice: string;
  status: string;
  notes: string | null;
  createdAt: Date;
};

function FrameForm({ onSubmit, defaults, submitLabel, saving: isSaving }: { onSubmit: (e: React.FormEvent<HTMLFormElement>) => void; defaults?: Frame | null; submitLabel: string; saving: boolean }) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label>Brand</Label><Input name="brand" placeholder="e.g. Ray-Ban" defaultValue={defaults?.brand || ""} /></div>
        <div className="space-y-1.5"><Label>Model No</Label><Input name="modelNo" placeholder="e.g. RB5154" defaultValue={defaults?.modelNo || ""} /></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label>Frame Type</Label><Input name="frameType" placeholder="e.g. Full Rim, Half Rim" defaultValue={defaults?.frameType || ""} /></div>
        <div className="space-y-1.5"><Label>Color</Label><Input name="color" placeholder="e.g. Black" defaultValue={defaults?.color || ""} /></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Material</Label>
          <Select name="material" defaultValue={defaults?.material || ""}>
            <SelectTrigger><SelectValue placeholder="Select material" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Plastic">Plastic</SelectItem>
              <SelectItem value="Metal">Metal</SelectItem>
              <SelectItem value="Titanium">Titanium</SelectItem>
              <SelectItem value="Acetate">Acetate</SelectItem>
              <SelectItem value="TR-90">TR-90</SelectItem>
              <SelectItem value="Stainless Steel">Stainless Steel</SelectItem>
              <SelectItem value="Sheet">Sheet</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5"><Label>Size</Label><Input name="size" placeholder="e.g. 52-18-140" defaultValue={defaults?.size || ""} /></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label>Category</Label><Input name="category" placeholder="e.g. Sunglasses, Optical, Kids" defaultValue={defaults?.category || ""} /></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5"><Label>Quantity</Label><Input name="quantity" type="number" min="0" placeholder="1" defaultValue={defaults?.quantity ?? 1} /></div>
        <div className="space-y-1.5"><Label>Selling Price ({getCurrencySymbol()})</Label><Input name="sellingPrice" type="number" min="0" placeholder="0" defaultValue={Number(defaults?.sellingPrice || 0)} /></div>
        <div className="space-y-1.5"><Label>Purchasing Price ({getCurrencySymbol()})</Label><Input name="purchasingPrice" type="number" min="0" placeholder="0" defaultValue={Number(defaults?.purchasingPrice || 0)} /></div>
      </div>
      <div className="space-y-1.5"><Label>Notes</Label><Textarea name="notes" rows={2} placeholder="Optional notes..." defaultValue={defaults?.notes || ""} /></div>
      <DialogFooter>
        <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
        <Button type="submit" disabled={isSaving}>{isSaving ? "Saving..." : submitLabel}</Button>
      </DialogFooter>
    </form>
  );
}

export default function FramesPage() {
  const [frames, setFrames] = useState<Frame[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editItem, setEditItem] = useState<Frame | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [valuation, setValuation] = useState<{ purchasing: number; selling: number; totalStock: number } | null>(null);

  const loadFrames = useCallback(async () => {
    setLoading(true);
    const [result, valRes] = await Promise.all([
      getFrames({ search: search || undefined }),
      getInventoryValuation(),
    ]);
    if (result.success) {
      setFrames(result.data as unknown as Frame[]);
    }
    if (valRes.success && valRes.data) {
      setValuation(valRes.data.frames);
    }
    setLoading(false);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => loadFrames(), 300);
    return () => clearTimeout(timer);
  }, [loadFrames]);

  function getFormData(form: HTMLFormElement) {
    const fd = new FormData(form);
    return {
      brand: fd.get("brand") as string,
      modelNo: fd.get("modelNo") as string,
      frameType: fd.get("frameType") as string,
      color: fd.get("color") as string,
      material: fd.get("material") as string,
      size: fd.get("size") as string,
      category: fd.get("category") as string,
      quantity: Number(fd.get("quantity")) || 1,
      sellingPrice: Number(fd.get("sellingPrice")) || 0,
      purchasingPrice: Number(fd.get("purchasingPrice")) || 0,
      notes: fd.get("notes") as string,
      status: "available" as const,
    };
  }

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const result = await createFrame(getFormData(e.currentTarget));
    if (result.success) {
      toast.success("Frame added!");
      setDialogOpen(false);
      loadFrames();
    } else toast.error(result.error);
    setSaving(false);
  }

  async function handleEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editItem) return;
    setSaving(true);
    const result = await updateFrame(editItem.id, getFormData(e.currentTarget));
    if (result.success) {
      toast.success("Frame updated!");
      setEditDialogOpen(false);
      setEditItem(null);
      loadFrames();
    } else toast.error(result.error);
    setSaving(false);
  }

  async function handleDelete() {
    if (!deleteId) return;
    const result = await deleteFrame(deleteId);
    if (result.success) {
      toast.success("Frame deleted successfully!");
      setFrames(prev => prev.filter(f => f.id !== deleteId));
      loadFrames();
    } else toast.error(result.error);
    setDeleteId(null);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Frames</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage your frame inventory — {frames.length} items</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild><Button className="gap-2"><Plus className="w-4 h-4" /> Add Frame</Button></DialogTrigger>
          <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto w-[calc(100vw-2rem)]">
            <DialogHeader><DialogTitle>Add New Frame</DialogTitle></DialogHeader>
            <FrameForm onSubmit={handleAdd} submitLabel="Add Frame" saving={saving} />
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search by brand, model, or color..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Inventory Valuation */}
      {valuation && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="bg-slate-800 dark:bg-slate-900 text-white border-0 shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">Total Stock</p>
                  <p className="text-2xl font-bold text-white mt-1">{valuation.totalStock} units</p>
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
        <CardHeader><CardTitle className="text-base">Frame Inventory</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : frames.length === 0 ? (
            <EmptyState icon={<Glasses className="w-10 h-10" />} title={search ? "No frames found" : "No frames in inventory"} description={search ? `No results for "${search}".` : "Add your first frame to the inventory."} />
          ) : (
            <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Brand</TableHead><TableHead>Model</TableHead><TableHead>Type</TableHead>
                    <TableHead>Color</TableHead><TableHead>Material</TableHead><TableHead>Category</TableHead><TableHead>Qty</TableHead>
                    <TableHead>Selling</TableHead><TableHead>Purchasing</TableHead><TableHead>Status</TableHead>
                    <TableHead className="w-8" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {frames.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="font-medium text-sm">{f.brand || "—"}</TableCell>
                      <TableCell className="text-sm">{f.modelNo || "—"}</TableCell>
                      <TableCell className="text-sm">{f.frameType || "—"}</TableCell>
                      <TableCell className="text-sm">{f.color || "—"}</TableCell>
                      <TableCell className="text-sm">{f.material || "—"}</TableCell>
                      <TableCell className="text-sm">{f.category || "—"}</TableCell>
                      <TableCell className="text-sm">{f.quantity}</TableCell>
                      <TableCell className="text-sm font-medium">{formatCurrency(Number(f.sellingPrice))}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{formatCurrency(Number(f.purchasingPrice))}</TableCell>
                      <TableCell><Badge variant={f.status === "available" ? "default" : "secondary"} className="text-xs">{f.status}</Badge></TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => { setEditItem(f); setEditDialogOpen(true); }} className="text-muted-foreground hover:text-primary cursor-pointer"><Pencil className="w-4 h-4" /></button>
                          <button onClick={() => setDeleteId(f.id)} className="text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {frames.map((f) => (
                <div key={f.id} className="mobile-card">
                  <div className="mobile-card-header">
                    <span className="text-sm font-semibold">{f.brand || "No Brand"}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={f.status === "available" ? "default" : "secondary"} className="text-[11px] px-2 py-0.5">{f.status}</Badge>
                      <button onClick={() => { setEditItem(f); setEditDialogOpen(true); }} className="text-muted-foreground hover:text-primary cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setDeleteId(f.id)} className="text-muted-foreground hover:text-destructive cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                  <div className="mobile-card-divider" />
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">Model</span><span className="font-medium">{f.modelNo || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Type</span><span className="font-medium">{f.frameType || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Color</span><span className="font-medium">{f.color || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Material</span><span className="font-medium">{f.material || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Size</span><span className="font-medium">{f.size || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Quantity</span><span className="font-medium">{f.quantity}</span></div>
                  </div>
                  <div className="mobile-card-divider" />
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between"><span className="text-muted-foreground">Selling Price</span><span className="font-bold text-emerald-600">{formatCurrency(Number(f.sellingPrice))}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Purchasing Price</span><span className="font-medium">{formatCurrency(Number(f.purchasingPrice))}</span></div>
                  </div>
                </div>
              ))}
            </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={(o) => { setEditDialogOpen(o); if (!o) setEditItem(null); }}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto w-[calc(100vw-2rem)]">
          <DialogHeader><DialogTitle>Edit Frame</DialogTitle></DialogHeader>
          {editItem && <FrameForm key={editItem.id} onSubmit={handleEdit} defaults={editItem} submitLabel="Save Changes" saving={saving} />}
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={deleteId !== null} onOpenChange={(o) => { if (!o) setDeleteId(null); }} title="Delete Frame"
        description="Are you sure you want to permanently delete this frame? This action cannot be undone."
        confirmLabel="Delete" onConfirm={handleDelete} variant="destructive" />
    </div>
  );
}
