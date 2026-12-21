"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Search, X, Plus, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { LENS_FEATURES, PAYMENT_METHODS, DEFAULT_PRESCRIPTION_SOURCE } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency, getCurrencySymbol, parseQuantityMultiplier } from "@/lib/utils";
import { getCustomers, createCustomer } from "@/lib/actions/customers";
import { createOrderV2 } from "@/lib/actions/orders";
import { getFrames } from "@/lib/actions/inventory";
import { toast } from "sonner";

type InventoryFrame = {
  id: number; brand: string | null; modelNo: string | null; frameType: string | null;
  color: string | null; material: string | null; size: string | null;
  quantity: number; sellingPrice: string; purchasingPrice: string; status: string;
};
type Customer = { id: number; customerId: string; fullName: string; phone: string };

// --- Multi-item types ---
type FrameItem = { id: string; source: "inventory" | "manual"; frameId: number | null; brand: string; model: string; type: string; color: string; material: string; size: string; price: number; discount: number; quantity: number };
type LensItem = { id: string; material: string; lensType: string; lensIndex: string; features: string[]; price: number; discount: number; quantity: string | number };
type ContactItem = { id: string; itemType: "contact_lens" | "cosmetic_lens"; brand: string; color: string; power: string; price: number; discount: number; quantity: string | number };
type RxItem = { id: string; personName: string; source: string; prescriptionDate: string; odSph: string; odCyl: string; odAxis: string; odVa: string; odAdd: string; osSph: string; osCyl: string; osAxis: string; osVa: string; osAdd: string; pd: string; nearPd: string; prism: string };
type ExtraItem = { id: string; name: string; quantity: number; price: number; discount: number; notes: string };

const newFrame = (): FrameItem => ({ id: crypto.randomUUID(), source: "manual", frameId: null, brand: "", model: "", type: "", color: "", material: "", size: "", price: 0, discount: 0, quantity: 1 });
const newLens = (): LensItem => ({ id: crypto.randomUUID(), material: "", lensType: "", lensIndex: "", features: [], price: 0, discount: 0, quantity: "1" });
const newContact = (t: "contact_lens" | "cosmetic_lens" = "contact_lens"): ContactItem => ({ id: crypto.randomUUID(), itemType: t, brand: "", color: "", power: "", price: 0, discount: 0, quantity: "1" });
const newRx = (): RxItem => ({ id: crypto.randomUUID(), personName: "", source: DEFAULT_PRESCRIPTION_SOURCE, prescriptionDate: "", odSph: "", odCyl: "", odAxis: "", odVa: "", odAdd: "", osSph: "", osCyl: "", osAxis: "", osVa: "", osAdd: "", pd: "", nearPd: "", prism: "" });
const newExtra = (): ExtraItem => ({ id: crypto.randomUUID(), name: "", quantity: 1, price: 0, discount: 0, notes: "" });

// Collapsible section
function Section({ title, count, children, defaultOpen = true }: { title: string; count?: number; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card>
      <CardHeader className="cursor-pointer select-none py-3 px-4" onClick={() => setOpen(!open)}>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            {title} {count !== undefined && count > 0 && <Badge variant="secondary" className="text-xs">{count}</Badge>}
          </CardTitle>
          {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </CardHeader>
      {open && <CardContent className="pt-0">{children}</CardContent>}
    </Card>
  );
}

export default function NewOrderPage() {
  return (
    <Suspense fallback={<div className="space-y-6"><div className="h-8 w-64 bg-muted animate-pulse rounded" /><div className="h-96 w-full bg-muted animate-pulse rounded" /></div>}>
      <NewOrderContent />
    </Suspense>
  );
}

function NewOrderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [saving, setSaving] = useState(false);

  // Customer
  const [customerSearch, setCustomerSearch] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [showInlineCustomer, setShowInlineCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ fullName: "", phone: "", address: "", starRating: 0, status: "active", notes: "" });
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  // Multi-item state
  const [frameItems, setFrameItems] = useState<FrameItem[]>([newFrame()]);
  const [lensItems, setLensItems] = useState<LensItem[]>([newLens()]);
  const [contactItems, setContactItems] = useState<ContactItem[]>([]);
  const [rxItems, setRxItems] = useState<RxItem[]>([newRx()]);
  const [extraItems, setExtraItems] = useState<ExtraItem[]>([]);

  // Frame inventory search
  const [frameSearches, setFrameSearches] = useState<Record<string, string>>({});
  const [inventoryFrames, setInventoryFrames] = useState<InventoryFrame[]>([]);

  // Financials
  const [orderDiscount, setOrderDiscount] = useState(0);
  const [advance, setAdvance] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [notes, setNotes] = useState("");

  // Computed totals
  const framesTot = frameItems.reduce((s, f) => s + Math.max(0, (f.price * f.quantity) - f.discount), 0);
  const lensesTot = lensItems.reduce((s, l) => s + Math.max(0, (l.price * parseQuantityMultiplier(l.quantity)) - l.discount), 0);
  const contactsTot = contactItems.reduce((s, c) => s + Math.max(0, (c.price * parseQuantityMultiplier(c.quantity)) - c.discount), 0);
  const extrasTot = extraItems.reduce((s, e) => s + Math.max(0, (e.price * e.quantity) - e.discount), 0);
  const subtotal = framesTot + lensesTot + contactsTot + extrasTot;
  const total = Math.max(0, subtotal - orderDiscount);
  const remaining = Math.max(0, total - advance);

  // Customer search
  const searchCustomers = useCallback(async () => {
    if (!customerSearch) { setCustomers([]); return; }
    const res = await getCustomers({ search: customerSearch });
    if (res.success) setCustomers(res.data as unknown as Customer[]);
  }, [customerSearch]);

  useEffect(() => { const t = setTimeout(searchCustomers, 300); return () => clearTimeout(t); }, [searchCustomers]);

  // Pre-select customer from URL param
  useEffect(() => {
    const cid = searchParams.get("customerId");
    if (cid) {
      (async () => {
        const { getCustomerById } = await import("@/lib/actions/customers");
        const res = await getCustomerById(Number(cid));
        if (res.success) setSelectedCustomer(res.data as unknown as Customer);
      })();
    }
  }, [searchParams]);

  // Frame inventory search
  async function searchFrameInventory(query: string) {
    if (!query) { setInventoryFrames([]); return; }
    const res = await getFrames({ search: query });
    if (res.success) setInventoryFrames(res.data as unknown as InventoryFrame[]);
  }

  // Helpers
  function updateFrame(id: string, updates: Partial<FrameItem>) {
    setFrameItems(items => items.map(f => f.id === id ? { ...f, ...updates } : f));
  }
  function updateLens(id: string, updates: Partial<LensItem>) {
    setLensItems(items => items.map(l => l.id === id ? { ...l, ...updates } : l));
  }
  function updateContact(id: string, updates: Partial<ContactItem>) {
    setContactItems(items => items.map(c => c.id === id ? { ...c, ...updates } : c));
  }
  function updateRx(id: string, updates: Partial<RxItem>) {
    setRxItems(items => items.map(r => r.id === id ? { ...r, ...updates } : r));
  }
  function updateExtra(id: string, updates: Partial<ExtraItem>) {
    setExtraItems(items => items.map(e => e.id === id ? { ...e, ...updates } : e));
  }

  async function handleSave() {
    if (!selectedCustomer) { toast.error("Please select a customer"); return; }
    setSaving(true);

    // Build items array
    const items = [
      ...frameItems.filter(f => f.brand || f.frameId).map(f => ({
        itemType: "frame" as const, frameId: f.frameId, brand: f.brand || null, model: f.model || null,
        itemTypeDetail: f.type || null, color: f.color || null, material: f.material || null, size: f.size || null,
        price: f.price, discount: f.discount, quantity: f.quantity, notes: null as string | null,
      })),
      ...lensItems.filter(l => l.material || l.lensType || l.price > 0).map(l => ({
        itemType: "lens" as const, material: l.material || null, itemTypeDetail: l.lensType || null,
        lensIndex: l.lensIndex || null, features: l.features,
        price: l.price, discount: l.discount, quantity: String(l.quantity || "1"), notes: null as string | null,
      })),
      ...contactItems.filter(c => c.brand || c.price > 0).map(c => ({
        itemType: c.itemType, brand: c.brand || null, color: c.color || null, power: c.power || null,
        price: c.price, discount: c.discount, quantity: String(c.quantity || "1"), notes: null as string | null,
      })),
    ];

    // Build prescriptions
    const prescriptions = rxItems.filter(r =>
      r.personName || [r.odSph, r.odCyl, r.odAxis, r.osSph, r.osCyl, r.osAxis, r.pd].some(v => v.trim())
    ).map(r => ({
      personName: r.personName || "Customer",
      source: r.source || DEFAULT_PRESCRIPTION_SOURCE, prescriptionDate: r.prescriptionDate || null,
      odSph: r.odSph || null, odCyl: r.odCyl || null, odAxis: r.odAxis || null, odVa: r.odVa || null, odAdd: r.odAdd || null,
      osSph: r.osSph || null, osCyl: r.osCyl || null, osAxis: r.osAxis || null, osVa: r.osVa || null, osAdd: r.osAdd || null,
      pd: r.pd || null, nearPd: r.nearPd || null, prism: r.prism || null,
    }));

    // Build extras
    const extras = extraItems.filter(e => e.name).map(e => ({
      name: e.name, quantity: e.quantity, price: e.price, discount: e.discount, notes: e.notes || null,
    }));

    const res = await createOrderV2({
      customerId: selectedCustomer.id, items, prescriptions, extras,
      discount: orderDiscount, advance, paymentMethod: paymentMethod || null, notes: notes || null,
    });

    if (res.success) {
      toast.success("Order created!");
      router.push("/orders");
    } else toast.error(res.error);
    setSaving(false);
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center gap-4">
        <Link href="/orders"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
        <div>
          <h1 className="text-2xl font-bold">Create New Order</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Single-page order creation</p>
        </div>
      </div>

      {/* ── 1. CUSTOMER ────────────────────────────── */}
      <Section title="Customer" count={selectedCustomer ? 1 : 0}>
        {selectedCustomer ? (
          <div className="flex items-center justify-between bg-primary/5 rounded-lg p-3">
            <div>
              <p className="font-medium">{selectedCustomer.fullName}</p>
              <p className="text-xs text-muted-foreground">{selectedCustomer.customerId} · {selectedCustomer.phone}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelectedCustomer(null)}><X className="w-4 h-4" /></Button>
          </div>
        ) : (
          <>
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search by name, phone, ID..." className="pl-9" value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} />
            </div>
            {customers.length > 0 && (
              <div className="border rounded-md max-h-40 overflow-y-auto mt-2">
                {customers.map(c => (
                  <button key={c.id} className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm flex justify-between cursor-pointer" onClick={() => { setSelectedCustomer(c); setCustomerSearch(""); setCustomers([]); }}>
                    <span className="font-medium">{c.fullName}</span>
                    <span className="text-muted-foreground text-xs">{c.customerId} · {c.phone}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="mt-3">
              {!showInlineCustomer ? (
                <Button variant="outline" size="sm" onClick={() => setShowInlineCustomer(true)} className="gap-2"><Plus className="w-3 h-3" /> Create New Customer</Button>
              ) : (
                <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">Create New Customer</p>
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setShowInlineCustomer(false)}><X className="w-3 h-3" /></Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1"><Label className="text-xs">Full Name *</Label><Input className="h-9" value={newCustomer.fullName} onChange={e => setNewCustomer(nc => ({ ...nc, fullName: e.target.value }))} placeholder="Customer name" /></div>
                    <div className="space-y-1"><Label className="text-xs">Phone *</Label><Input className="h-9" value={newCustomer.phone} onChange={e => setNewCustomer(nc => ({ ...nc, phone: e.target.value }))} placeholder="03001234567" /></div>
                  </div>
                  <div className="space-y-1"><Label className="text-xs">Address</Label><Input className="h-9" value={newCustomer.address} onChange={e => setNewCustomer(nc => ({ ...nc, address: e.target.value }))} placeholder="Optional" /></div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Star Rating</Label>
                      <Select value={String(newCustomer.starRating)} onValueChange={v => setNewCustomer(nc => ({ ...nc, starRating: Number(v) }))}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>{[0,1,2,3,4,5].map(n => <SelectItem key={n} value={String(n)}>{n === 0 ? "No Rating" : "★".repeat(n)}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Status</Label>
                      <Select value={newCustomer.status} onValueChange={v => setNewCustomer(nc => ({ ...nc, status: v }))}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1"><Label className="text-xs">Notes</Label><Input className="h-9" value={newCustomer.notes} onChange={e => setNewCustomer(nc => ({ ...nc, notes: e.target.value }))} placeholder="Optional" /></div>
                  </div>
                  <Button size="sm" disabled={creatingCustomer || !newCustomer.fullName || !newCustomer.phone} onClick={async () => {
                    setCreatingCustomer(true);
                    const res = await createCustomer({ fullName: newCustomer.fullName, phone: newCustomer.phone, address: newCustomer.address || null, starRating: newCustomer.starRating, status: newCustomer.status, notes: newCustomer.notes || null });
                    if (res.success && res.data) {
                      const c = res.data as unknown as Customer;
                      setSelectedCustomer(c); setShowInlineCustomer(false);
                      setNewCustomer({ fullName: "", phone: "", address: "", starRating: 0, status: "active", notes: "" });
                      toast.success("Customer created!");
                    } else toast.error((res as { error: string }).error || "Failed");
                    setCreatingCustomer(false);
                  }}>{creatingCustomer ? "Creating..." : "Create & Select"}</Button>
                </div>
              )}
            </div>
          </>
        )}
      </Section>

      {/* ── 2. FRAMES ──────────────────────────────── */}
      <Section title="Frames" count={frameItems.filter(f => f.brand || f.frameId).length}>
        <div className="space-y-4">
          {frameItems.map((frame, idx) => (
            <div key={frame.id} className="border rounded-lg p-3 space-y-3 relative">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <p className="text-sm font-medium">Frame {idx + 1}</p>
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-muted border border-border">
                    <Button
                      type="button"
                      size="sm"
                      variant={frame.source === "inventory" ? "default" : "ghost"}
                      className={`h-7 px-2.5 text-xs font-medium rounded-md transition-all ${
                        frame.source === "inventory"
                          ? "shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                      onClick={() => {
                        if (frame.source !== "inventory") {
                          updateFrame(frame.id, {
                            source: "inventory",
                            frameId: null,
                            brand: "",
                            model: "",
                            type: "",
                            color: "",
                            material: "",
                            size: "",
                            price: 0,
                          });
                        }
                      }}
                    >
                      From Inventory
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={frame.source === "manual" ? "default" : "ghost"}
                      className={`h-7 px-2.5 text-xs font-medium rounded-md transition-all ${
                        frame.source === "manual"
                          ? "shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                      onClick={() => {
                        if (frame.source !== "manual") {
                          updateFrame(frame.id, {
                            source: "manual",
                            frameId: null,
                            brand: "",
                            model: "",
                            type: "",
                            color: "",
                            material: "",
                            size: "",
                            price: 0,
                          });
                        }
                      }}
                    >
                      Manual Entry
                    </Button>
                  </div>
                  {frameItems.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => setFrameItems(items => items.filter(f => f.id !== frame.id))}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
              {frame.source === "inventory" ? (
                <div className="space-y-2">
                  <div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input placeholder="Search frames by brand/model..." className="pl-9 h-9" value={frameSearches[frame.id] || ""} onChange={e => { setFrameSearches(fs => ({ ...fs, [frame.id]: e.target.value })); searchFrameInventory(e.target.value); }} /></div>
                  {frame.frameId ? (
                    <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/20 rounded-md p-2">
                      <div className="text-sm"><span className="font-medium">{frame.brand}</span> {frame.model} <span className="text-muted-foreground">— {formatCurrency(frame.price)}</span></div>
                      <Button variant="ghost" size="sm" className="h-7" onClick={() => updateFrame(frame.id, { frameId: null, brand: "", model: "", price: 0 })}><X className="w-3 h-3" /></Button>
                    </div>
                  ) : (
                    inventoryFrames.length > 0 && frameSearches[frame.id] && (
                      <div className="border rounded-md max-h-32 overflow-y-auto">
                        {inventoryFrames.filter(f => f.quantity > 0).map(inv => (
                          <button key={inv.id} className="w-full text-left px-3 py-2 hover:bg-muted/50 text-xs flex justify-between cursor-pointer" onClick={() => { updateFrame(frame.id, { frameId: inv.id, brand: inv.brand || "", model: inv.modelNo || "", type: inv.frameType || "", color: inv.color || "", material: inv.material || "", size: inv.size || "", price: Number(inv.sellingPrice) }); setFrameSearches(fs => ({ ...fs, [frame.id]: "" })); setInventoryFrames([]); }}>
                            <span>{inv.brand} {inv.modelNo}</span><span className="text-muted-foreground">Qty: {inv.quantity} · {formatCurrency(Number(inv.sellingPrice))}</span>
                          </button>
                        ))}
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="space-y-1"><Label className="text-xs">Brand</Label><Input className="h-8 text-sm" value={frame.brand} onChange={e => updateFrame(frame.id, { brand: e.target.value })} /></div>
                  <div className="space-y-1"><Label className="text-xs">Model</Label><Input className="h-8 text-sm" value={frame.model} onChange={e => updateFrame(frame.id, { model: e.target.value })} /></div>
                  <div className="space-y-1"><Label className="text-xs">Type</Label><Input className="h-8 text-sm" value={frame.type} onChange={e => updateFrame(frame.id, { type: e.target.value })} /></div>
                  <div className="space-y-1"><Label className="text-xs">Color</Label><Input className="h-8 text-sm" value={frame.color} onChange={e => updateFrame(frame.id, { color: e.target.value })} /></div>
                  <div className="space-y-1"><Label className="text-xs">Material</Label><Input className="h-8 text-sm" value={frame.material} onChange={e => updateFrame(frame.id, { material: e.target.value })} /></div>
                  <div className="space-y-1"><Label className="text-xs">Size</Label><Input className="h-8 text-sm" value={frame.size} onChange={e => updateFrame(frame.id, { size: e.target.value })} /></div>
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1"><Label className="text-xs">Price ({getCurrencySymbol()})</Label><Input type="number" className="h-8 text-sm" value={frame.price || ""} onChange={e => updateFrame(frame.id, { price: Number(e.target.value) })} /></div>
                <div className="space-y-1"><Label className="text-xs">Discount ({getCurrencySymbol()})</Label><Input type="number" className="h-8 text-sm" value={frame.discount || ""} onChange={e => updateFrame(frame.id, { discount: Number(e.target.value) })} /></div>
                <div className="space-y-1"><Label className="text-xs">Qty</Label><Input type="number" min={1} className="h-8 text-sm" value={frame.quantity} onChange={e => updateFrame(frame.id, { quantity: Math.max(1, Number(e.target.value)) })} /></div>
              </div>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setFrameItems(items => [...items, newFrame()])} className="gap-2"><Plus className="w-3 h-3" /> Add Another Frame</Button>
        </div>
      </Section>

      {/* ── 3. LENSES ──────────────────────────────── */}
      <Section title="Lenses" count={lensItems.filter(l => l.material || l.lensType || l.price > 0).length}>
        <div className="space-y-4">
          {lensItems.map((lens, idx) => (
            <div key={lens.id} className="border rounded-lg p-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Lens {idx + 1}</p>
                {lensItems.length > 1 && <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setLensItems(items => items.filter(l => l.id !== lens.id))}><Trash2 className="w-3.5 h-3.5" /></Button>}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="space-y-1"><Label className="text-xs">Material</Label><Input className="h-8 text-sm" value={lens.material} onChange={e => updateLens(lens.id, { material: e.target.value })} /></div>
                <div className="space-y-1"><Label className="text-xs">Lens Type</Label><Input className="h-8 text-sm" value={lens.lensType} onChange={e => updateLens(lens.id, { lensType: e.target.value })} /></div>
                <div className="space-y-1"><Label className="text-xs">Index</Label><Input className="h-8 text-sm" value={lens.lensIndex} onChange={e => updateLens(lens.id, { lensIndex: e.target.value })} /></div>
              </div>
              {LENS_FEATURES && LENS_FEATURES.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {LENS_FEATURES.map(f => (
                    <label key={f} className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <Checkbox checked={lens.features.includes(f)} onCheckedChange={checked => { updateLens(lens.id, { features: checked ? [...lens.features, f] : lens.features.filter(x => x !== f) }); }} />
                      {f}
                    </label>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1"><Label className="text-xs">Price ({getCurrencySymbol()})</Label><Input type="number" className="h-8 text-sm" value={lens.price || ""} onChange={e => updateLens(lens.id, { price: Number(e.target.value) })} /></div>
                <div className="space-y-1">
                  <Label className="text-xs">Pieces</Label>
                  <Input
                    type="text"
                    placeholder="e.g. 1, 1/2, 2/1"
                    className="h-8 text-sm"
                    value={lens.quantity !== undefined && lens.quantity !== null ? String(lens.quantity) : ""}
                    onChange={e => updateLens(lens.id, { quantity: e.target.value })}
                  />
                </div>
                <div className="space-y-1"><Label className="text-xs">Discount ({getCurrencySymbol()})</Label><Input type="number" className="h-8 text-sm" value={lens.discount || ""} onChange={e => updateLens(lens.id, { discount: Number(e.target.value) })} /></div>
              </div>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setLensItems(items => [...items, newLens()])} className="gap-2"><Plus className="w-3 h-3" /> Add Another Lens</Button>
        </div>
      </Section>

      {/* ── 4. CONTACT / COSMETIC LENSES ────────────── */}
      <Section title="Contact / Cosmetic Lenses" count={contactItems.filter(c => c.brand || c.price > 0).length} defaultOpen={false}>
        <div className="space-y-4">
          {contactItems.map((cl, idx) => (
            <div key={cl.id} className="border rounded-lg p-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{cl.itemType === "contact_lens" ? "Contact" : "Cosmetic"} Lens {idx + 1}</p>
                <div className="flex items-center gap-2">
                  <Select value={cl.itemType} onValueChange={v => updateContact(cl.id, { itemType: v as "contact_lens" | "cosmetic_lens" })}>
                    <SelectTrigger className="h-7 w-[120px] text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="contact_lens">Contact</SelectItem><SelectItem value="cosmetic_lens">Cosmetic</SelectItem></SelectContent>
                  </Select>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setContactItems(items => items.filter(c => c.id !== cl.id))}><Trash2 className="w-3.5 h-3.5" /></Button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="space-y-1"><Label className="text-xs">Brand</Label><Input className="h-8 text-sm" value={cl.brand} onChange={e => updateContact(cl.id, { brand: e.target.value })} /></div>
                <div className="space-y-1"><Label className="text-xs">Color</Label><Input className="h-8 text-sm" value={cl.color} onChange={e => updateContact(cl.id, { color: e.target.value })} /></div>
                <div className="space-y-1"><Label className="text-xs">Power</Label><Input className="h-8 text-sm" value={cl.power} onChange={e => updateContact(cl.id, { power: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1"><Label className="text-xs">Price ({getCurrencySymbol()})</Label><Input type="number" className="h-8 text-sm" value={cl.price || ""} onChange={e => updateContact(cl.id, { price: Number(e.target.value) })} /></div>
                <div className="space-y-1">
                  <Label className="text-xs">Pieces</Label>
                  <Input
                    type="text"
                    placeholder="e.g. 1, 1/2, 2/1"
                    className="h-8 text-sm"
                    value={cl.quantity !== undefined && cl.quantity !== null ? String(cl.quantity) : ""}
                    onChange={e => updateContact(cl.id, { quantity: e.target.value })}
                  />
                </div>
                <div className="space-y-1"><Label className="text-xs">Discount ({getCurrencySymbol()})</Label><Input type="number" className="h-8 text-sm" value={cl.discount || ""} onChange={e => updateContact(cl.id, { discount: Number(e.target.value) })} /></div>
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setContactItems(items => [...items, newContact("contact_lens")])} className="gap-2"><Plus className="w-3 h-3" /> Add Contact Lens</Button>
            <Button variant="outline" size="sm" onClick={() => setContactItems(items => [...items, newContact("cosmetic_lens")])} className="gap-2"><Plus className="w-3 h-3" /> Add Cosmetic Lens</Button>
          </div>
        </div>
      </Section>

      {/* ── 5. PRESCRIPTIONS ───────────────────────── */}
      <Section title="Prescriptions" count={rxItems.filter(r => r.personName || r.odSph || r.osSph || r.pd).length}>
        <div className="space-y-4">
          {rxItems.map((rx, idx) => (
            <div key={rx.id} className="border rounded-lg p-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Prescription {idx + 1}</p>
                {rxItems.length > 1 && <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setRxItems(items => items.filter(r => r.id !== rx.id))}><Trash2 className="w-3.5 h-3.5" /></Button>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1"><Label className="text-xs">Prescription For / Person Name</Label><Input className="h-8 text-sm" value={rx.personName} onChange={e => updateRx(rx.id, { personName: e.target.value })} placeholder="e.g. Taha's Wife" /></div>
                <div className="space-y-1"><Label className="text-xs">Date</Label><Input type="date" className="h-8 text-sm" value={rx.prescriptionDate} onChange={e => updateRx(rx.id, { prescriptionDate: e.target.value })} /></div>
                <div className="space-y-1"><Label className="text-xs">Source</Label><Input className="h-8 text-sm" value={rx.source} onChange={e => updateRx(rx.id, { source: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-5 gap-2">
                <Label className="text-[10px] text-muted-foreground col-span-5 mb-0">OD (Right Eye)</Label>
                <div className="space-y-0.5"><Label className="text-[10px]">SPH</Label><Input className="h-7 text-xs font-mono" value={rx.odSph} onChange={e => updateRx(rx.id, { odSph: e.target.value })} /></div>
                <div className="space-y-0.5"><Label className="text-[10px]">CYL</Label><Input className="h-7 text-xs font-mono" value={rx.odCyl} onChange={e => updateRx(rx.id, { odCyl: e.target.value })} /></div>
                <div className="space-y-0.5"><Label className="text-[10px]">Axis</Label><Input className="h-7 text-xs font-mono" value={rx.odAxis} onChange={e => updateRx(rx.id, { odAxis: e.target.value })} /></div>
                <div className="space-y-0.5"><Label className="text-[10px]">VA</Label><Input className="h-7 text-xs font-mono" value={rx.odVa} onChange={e => updateRx(rx.id, { odVa: e.target.value })} /></div>
                <div className="space-y-0.5"><Label className="text-[10px]">ADD</Label><Input className="h-7 text-xs font-mono" value={rx.odAdd} onChange={e => updateRx(rx.id, { odAdd: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-5 gap-2">
                <Label className="text-[10px] text-muted-foreground col-span-5 mb-0">OS (Left Eye)</Label>
                <div className="space-y-0.5"><Label className="text-[10px]">SPH</Label><Input className="h-7 text-xs font-mono" value={rx.osSph} onChange={e => updateRx(rx.id, { osSph: e.target.value })} /></div>
                <div className="space-y-0.5"><Label className="text-[10px]">CYL</Label><Input className="h-7 text-xs font-mono" value={rx.osCyl} onChange={e => updateRx(rx.id, { osCyl: e.target.value })} /></div>
                <div className="space-y-0.5"><Label className="text-[10px]">Axis</Label><Input className="h-7 text-xs font-mono" value={rx.osAxis} onChange={e => updateRx(rx.id, { osAxis: e.target.value })} /></div>
                <div className="space-y-0.5"><Label className="text-[10px]">VA</Label><Input className="h-7 text-xs font-mono" value={rx.osVa} onChange={e => updateRx(rx.id, { osVa: e.target.value })} /></div>
                <div className="space-y-0.5"><Label className="text-[10px]">ADD</Label><Input className="h-7 text-xs font-mono" value={rx.osAdd} onChange={e => updateRx(rx.id, { osAdd: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1"><Label className="text-xs">PD</Label><Input className="h-8 text-sm font-mono" value={rx.pd} onChange={e => updateRx(rx.id, { pd: e.target.value })} /></div>
                <div className="space-y-1"><Label className="text-xs">Near PD</Label><Input className="h-8 text-sm font-mono" value={rx.nearPd} onChange={e => updateRx(rx.id, { nearPd: e.target.value })} /></div>
                <div className="space-y-1"><Label className="text-xs">Prism</Label><Input className="h-8 text-sm font-mono" value={rx.prism} onChange={e => updateRx(rx.id, { prism: e.target.value })} /></div>
              </div>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setRxItems(items => [...items, newRx()])} className="gap-2"><Plus className="w-3 h-3" /> Add Another Prescription</Button>
        </div>
      </Section>

      {/* ── 6. EXTRA ITEMS ─────────────────────────── */}
      <Section title="Extra Items" count={extraItems.filter(e => e.name).length} defaultOpen={false}>
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">Lens solution, case, cleaning cloth, accessories, repair/service, etc.</p>
          {extraItems.map((extra, idx) => (
            <div key={extra.id} className="border rounded-lg p-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Item {idx + 1}</p>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setExtraItems(items => items.filter(e => e.id !== extra.id))}><Trash2 className="w-3.5 h-3.5" /></Button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1 col-span-2"><Label className="text-xs">Item Name / Description</Label><Input className="h-8 text-sm" value={extra.name} onChange={e => updateExtra(extra.id, { name: e.target.value })} placeholder="e.g. Lens Solution" /></div>
                <div className="space-y-1"><Label className="text-xs">Qty</Label><Input type="number" min={1} className="h-8 text-sm" value={extra.quantity} onChange={e => updateExtra(extra.id, { quantity: Math.max(1, Number(e.target.value)) })} /></div>
                <div className="space-y-1"><Label className="text-xs">Price ({getCurrencySymbol()})</Label><Input type="number" className="h-8 text-sm" value={extra.price || ""} onChange={e => updateExtra(extra.id, { price: Number(e.target.value) })} /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label className="text-xs">Discount ({getCurrencySymbol()})</Label><Input type="number" className="h-8 text-sm" value={extra.discount || ""} onChange={e => updateExtra(extra.id, { discount: Number(e.target.value) })} /></div>
                <div className="space-y-1"><Label className="text-xs">Notes</Label><Input className="h-8 text-sm" value={extra.notes} onChange={e => updateExtra(extra.id, { notes: e.target.value })} /></div>
              </div>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setExtraItems(items => [...items, newExtra()])} className="gap-2"><Plus className="w-3 h-3" /> Add Extra Item</Button>
        </div>
      </Section>

      {/* ── 7. PRICING & PAYMENT ──────────────────── */}
      <Section title="Pricing & Payment">
        <div className="space-y-4">
          {/* Summary */}
          <div className="rounded-lg border p-4 bg-muted/30 space-y-2 text-sm">
            {framesTot > 0 && <div className="flex justify-between"><span>Frames Total</span><span>{formatCurrency(framesTot)}</span></div>}
            {lensesTot > 0 && <div className="flex justify-between"><span>Lenses Total</span><span>{formatCurrency(lensesTot)}</span></div>}
            {contactsTot > 0 && <div className="flex justify-between"><span>Contact/Cosmetic Lenses</span><span>{formatCurrency(contactsTot)}</span></div>}
            {extrasTot > 0 && <div className="flex justify-between"><span>Extra Items</span><span>{formatCurrency(extrasTot)}</span></div>}
            <div className="flex justify-between border-t pt-2"><span>Subtotal</span><span className="font-medium">{formatCurrency(subtotal)}</span></div>
            {orderDiscount > 0 && <div className="flex justify-between text-rose-500"><span>Discount</span><span>-{formatCurrency(orderDiscount)}</span></div>}
            <div className="flex justify-between border-t pt-2 font-bold text-base"><span>Total</span><span>{formatCurrency(total)}</span></div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2"><Label>Extra Discount ({getCurrencySymbol()})</Label><Input type="number" value={orderDiscount || ""} onChange={e => setOrderDiscount(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label className="font-bold">Total ({getCurrencySymbol()})</Label><Input type="number" value={total} readOnly className="font-bold bg-muted/50" /></div>
            <div className="space-y-2"><Label>Advance / Received ({getCurrencySymbol()})</Label><Input type="number" value={advance || ""} onChange={e => setAdvance(Number(e.target.value))} /></div>
            <div className="space-y-2"><Label>Remaining ({getCurrencySymbol()})</Label><Input type="number" value={remaining} readOnly className="bg-muted/50" /></div>
            <div className="space-y-2"><Label>Payment Method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>{PAYMENT_METHODS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2"><Label>Notes</Label><Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Any additional notes..." /></div>
        </div>
      </Section>

      {/* ── SUBMIT ─────────────────────────────────── */}
      <div className="flex items-center justify-between py-4">
        <Link href="/orders"><Button variant="outline" className="gap-2"><ArrowLeft className="w-4 h-4" /> Cancel</Button></Link>
        <Button onClick={handleSave} disabled={saving || !selectedCustomer} size="lg" className="gap-2">
          {saving ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</> : <><Check className="w-4 h-4" /> Create Order</>}
        </Button>
      </div>
    </div>
  );
}
