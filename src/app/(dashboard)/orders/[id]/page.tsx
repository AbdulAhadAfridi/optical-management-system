"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, Edit2, X, Save, DollarSign, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LENS_FEATURES, PAYMENT_METHODS, DEFAULT_PRESCRIPTION_SOURCE } from "@/lib/constants";
import { updateOrderV2, receiveDuePayment, getOrderDetails } from "@/lib/actions/orders";
import { getPrescriptions } from "@/lib/actions/prescriptions";
import { formatDate, formatCurrency, getCurrencySymbol, getInitials, parseQuantityMultiplier } from "@/lib/utils";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { PrintOrderDialog } from "@/components/print/print-order-dialog";

type AnyRecord = Record<string, unknown>;

// Multi-item editable types
type FrameItem = {
  id: string;
  source: "inventory" | "manual";
  frameId: number | null;
  brand: string;
  model: string;
  type: string;
  color: string;
  material: string;
  size: string;
  price: number;
  discount: number;
  quantity: number;
  notes?: string;
};

type LensItem = {
  id: string;
  material: string;
  lensType: string;
  lensIndex: string;
  features: string[];
  price: number;
  discount: number;
  quantity: number | string;
  notes?: string;
};

type ContactItem = {
  id: string;
  itemType: "contact_lens" | "cosmetic_lens";
  brand: string;
  color: string;
  power: string;
  price: number;
  discount: number;
  quantity: number | string;
  notes?: string;
};

type RxItem = {
  id: string;
  personName: string;
  source: string;
  prescriptionDate: string;
  odSph: string;
  odCyl: string;
  odAxis: string;
  odVa: string;
  odAdd: string;
  osSph: string;
  osCyl: string;
  osAxis: string;
  osVa: string;
  osAdd: string;
  pd: string;
  nearPd: string;
  prism: string;
  remarks: string;
};

type ExtraItem = {
  id: string;
  name: string;
  quantity: number;
  price: number;
  discount: number;
  notes: string;
};

const newFrame = (): FrameItem => ({
  id: crypto.randomUUID(),
  source: "manual",
  frameId: null,
  brand: "",
  model: "",
  type: "",
  color: "",
  material: "",
  size: "",
  price: 0,
  discount: 0,
  quantity: 1,
});

const newLens = (): LensItem => ({
  id: crypto.randomUUID(),
  material: "",
  lensType: "",
  lensIndex: "",
  features: [],
  price: 0,
  discount: 0,
  quantity: "1",
});

const newContact = (t: "contact_lens" | "cosmetic_lens" = "contact_lens"): ContactItem => ({
  id: crypto.randomUUID(),
  itemType: t,
  brand: "",
  color: "",
  power: "",
  price: 0,
  discount: 0,
  quantity: "1",
});

const newRx = (): RxItem => ({
  id: crypto.randomUUID(),
  personName: "",
  source: DEFAULT_PRESCRIPTION_SOURCE,
  prescriptionDate: "",
  odSph: "",
  odCyl: "",
  odAxis: "",
  odVa: "",
  odAdd: "",
  osSph: "",
  osCyl: "",
  osAxis: "",
  osVa: "",
  osAdd: "",
  pd: "",
  nearPd: "",
  prism: "",
  remarks: "",
});

const newExtra = (): ExtraItem => ({
  id: crypto.randomUUID(),
  name: "",
  quantity: 1,
  price: 0,
  discount: 0,
  notes: "",
});

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [order, setOrder] = useState<AnyRecord | null>(null);
  const [customer, setCustomer] = useState<AnyRecord | null>(null);
  const [prescription, setPrescription] = useState<AnyRecord | null>(null);
  const [orderPayments, setOrderPayments] = useState<AnyRecord[]>([]);
  const [orderItemsList, setOrderItemsList] = useState<AnyRecord[]>([]);
  const [orderRxList, setOrderRxList] = useState<AnyRecord[]>([]);
  const [orderExtrasList, setOrderExtrasList] = useState<AnyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPrintDialog, setShowPrintDialog] = useState(false);

  // Multi-item editing state
  const [editFrames, setEditFrames] = useState<FrameItem[]>([]);
  const [editLenses, setEditLenses] = useState<LensItem[]>([]);
  const [editContacts, setEditContacts] = useState<ContactItem[]>([]);
  const [editRx, setEditRx] = useState<RxItem[]>([]);
  const [editExtras, setEditExtras] = useState<ExtraItem[]>([]);
  const [editDiscount, setEditDiscount] = useState<number>(0);
  const [editAdvance, setEditAdvance] = useState<number>(0);
  const [editNotes, setEditNotes] = useState<string>("");
  const [editPaymentMethod, setEditPaymentMethod] = useState<string>("cash");

  // Due payment dialog state
  const [showDuePayment, setShowDuePayment] = useState(false);
  const [dueAmount, setDueAmount] = useState("");
  const [dueMethod, setDueMethod] = useState("Cash");
  const [dueDate, setDueDate] = useState("");
  const [dueNotes, setDueNotes] = useState("");
  const [dueKey, setDueKey] = useState("");
  const [dueSubmitting, setDueSubmitting] = useState(false);

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    async function fetchOrder() {
      const detailsRes = await getOrderDetails(Number(id));
      if (ignore) return;
      if (detailsRes.success && detailsRes.data) {
        const { order: ord, customer: cust, items, prescriptions: rxList, extras, payments: pays } = detailsRes.data;
        const ordRecord = ord as unknown as AnyRecord;
        setOrder(ordRecord);
        if (cust) setCustomer(cust as unknown as AnyRecord);
        setOrderItemsList((items || []) as unknown as AnyRecord[]);
        setOrderRxList((rxList || []) as unknown as AnyRecord[]);
        setOrderExtrasList((extras || []) as unknown as AnyRecord[]);
        setOrderPayments((pays || []) as unknown as AnyRecord[]);

        // Legacy prescription fallback
        if ((!rxList || rxList.length === 0) && ord.prescriptionId) {
          const rxRes = await getPrescriptions(ord.customerId);
          if (rxRes.success && !ignore) {
            const rx = (rxRes.data as unknown as AnyRecord[]).find(p => p.id === ord.prescriptionId);
            if (rx) setPrescription(rx);
          }
        }
      } else {
        toast.error("Order not found");
        router.push("/orders");
      }
      setLoading(false);
    }

    void fetchOrder();
    return () => {
      ignore = true;
    };
  }, [id, router, refreshKey]);

  function openDuePaymentDialog() {
    const rem = Number(order?.remaining || 0);
    setDueAmount(String(rem));
    setDueMethod("cash");
    setDueDate(new Date().toISOString().slice(0, 16));
    setDueNotes("");
    setDueKey(crypto.randomUUID());
    setShowDuePayment(true);
  }

  async function handleDuePaymentSubmit() {
    if (!order) return;
    setDueSubmitting(true);
    const res = await receiveDuePayment({
      orderId: order.id as number,
      amount: Number(dueAmount),
      paymentMethod: dueMethod,
      paymentDate: new Date(dueDate).toISOString(),
      referenceNotes: dueNotes || undefined,
      idempotencyKey: dueKey,
    });
    if (res.success) {
      toast.success("Payment received!");
      setShowDuePayment(false);
      setRefreshKey(k => k + 1);
    } else toast.error(res.error);
    setDueSubmitting(false);
  }

  function startEditing() {
    if (!order) return;

    // 1. Populate Frames
    const frames: FrameItem[] = orderItemsList
      .filter(i => i.itemType === 'frame')
      .map(f => ({
        id: String(f.id || crypto.randomUUID()),
        source: (f.frameId ? "inventory" : "manual") as "inventory" | "manual",
        frameId: f.frameId ? Number(f.frameId) : null,
        brand: String(f.brand || ""),
        model: String(f.model || ""),
        type: String(f.itemTypeDetail || ""),
        color: String(f.color || ""),
        material: String(f.material || ""),
        size: String(f.size || ""),
        price: Number(f.price || 0),
        discount: Number(f.discount || 0),
        quantity: Math.max(1, Number(f.quantity || 1)),
        notes: String(f.notes || ""),
      }));

    if (frames.length === 0 && (order.frameBrand || Number(order.framePrice || 0) > 0)) {
      frames.push({
        id: crypto.randomUUID(),
        source: order.frameId ? "inventory" : "manual",
        frameId: order.frameId ? Number(order.frameId) : null,
        brand: String(order.frameBrand || ""),
        model: String(order.frameModel || ""),
        type: String(order.frameType || ""),
        color: String(order.frameColor || ""),
        material: String(order.frameMaterial || ""),
        size: String(order.frameSize || ""),
        price: Number(order.framePrice || 0),
        discount: Number(order.frameDiscount || 0),
        quantity: 1,
      });
    }

    // 2. Populate Lenses
    const lenses: LensItem[] = orderItemsList
      .filter(i => i.itemType === 'lens')
      .map(l => ({
        id: String(l.id || crypto.randomUUID()),
        material: String(l.material || ""),
        lensType: String(l.itemTypeDetail || ""),
        lensIndex: String(l.lensIndex || ""),
        features: Array.isArray(l.features) ? (l.features as string[]) : [],
        price: Number(l.price || 0),
        discount: Number(l.discount || 0),
        quantity: Math.max(1, Number(l.quantity || 1)),
        notes: String(l.notes || ""),
      }));

    if (lenses.length === 0 && (order.lensMaterial || Number(order.lensPrice || 0) > 0)) {
      lenses.push({
        id: crypto.randomUUID(),
        material: String(order.lensMaterial || ""),
        lensType: String(order.lensType || ""),
        lensIndex: String(order.lensIndex || ""),
        features: Array.isArray(order.lensFeatures) ? (order.lensFeatures as string[]) : [],
        price: Number(order.lensPrice || 0),
        discount: Number(order.lensDiscount || 0),
        quantity: 1,
      });
    }

    // 3. Populate Contacts & Cosmetics
    const contacts: ContactItem[] = orderItemsList
      .filter(i => i.itemType === 'contact_lens' || i.itemType === 'cosmetic_lens')
      .map(c => ({
        id: String(c.id || crypto.randomUUID()),
        itemType: (c.itemType === 'cosmetic_lens' ? 'cosmetic_lens' : 'contact_lens') as "contact_lens" | "cosmetic_lens",
        brand: String(c.brand || ""),
        color: String(c.color || ""),
        power: String(c.power || ""),
        price: Number(c.price || 0),
        discount: Number(c.discount || 0),
        quantity: Math.max(1, Number(c.quantity || 1)),
        notes: String(c.notes || ""),
      }));

    if (contacts.length === 0) {
      if (order.contactLensBrand || Number(order.contactLensPrice || 0) > 0) {
        contacts.push({
          id: crypto.randomUUID(),
          itemType: "contact_lens",
          brand: String(order.contactLensBrand || ""),
          color: String(order.contactLensColor || ""),
          power: String(order.contactLensPower || ""),
          price: Number(order.contactLensPrice || 0),
          discount: Number(order.contactLensDiscount || 0),
          quantity: 1,
        });
      }
      if (order.cosmeticLensBrand || Number(order.cosmeticLensPrice || 0) > 0) {
        contacts.push({
          id: crypto.randomUUID(),
          itemType: "cosmetic_lens",
          brand: String(order.cosmeticLensBrand || ""),
          color: String(order.cosmeticLensColor || ""),
          power: String(order.cosmeticLensPower || ""),
          price: Number(order.cosmeticLensPrice || 0),
          discount: Number(order.cosmeticLensDiscount || 0),
          quantity: 1,
        });
      }
    }

    // 4. Populate Prescriptions
    const rxs: RxItem[] = orderRxList.map(r => ({
      id: String(r.id || crypto.randomUUID()),
      personName: String(r.personName || ""),
      source: String(r.source || DEFAULT_PRESCRIPTION_SOURCE),
      prescriptionDate: r.prescriptionDate ? String(r.prescriptionDate).slice(0, 10) : "",
      odSph: String(r.odSph || ""),
      odCyl: String(r.odCyl || ""),
      odAxis: String(r.odAxis || ""),
      odVa: String(r.odVa || ""),
      odAdd: String(r.odAdd || ""),
      osSph: String(r.osSph || ""),
      osCyl: String(r.osCyl || ""),
      osAxis: String(r.osAxis || ""),
      osVa: String(r.osVa || ""),
      osAdd: String(r.osAdd || ""),
      pd: String(r.pd || ""),
      nearPd: String(r.nearPd || ""),
      prism: String(r.prism || ""),
      remarks: String(r.remarks || ""),
    }));

    if (rxs.length === 0 && prescription) {
      rxs.push({
        id: crypto.randomUUID(),
        personName: String(prescription.personName || customer?.fullName || "Customer"),
        source: String(prescription.source || DEFAULT_PRESCRIPTION_SOURCE),
        prescriptionDate: prescription.prescriptionDate ? String(prescription.prescriptionDate).slice(0, 10) : "",
        odSph: String(prescription.odSph || ""),
        odCyl: String(prescription.odCyl || ""),
        odAxis: String(prescription.odAxis || ""),
        odVa: String(prescription.odVa || ""),
        odAdd: String(prescription.odAdd || ""),
        osSph: String(prescription.osSph || ""),
        osCyl: String(prescription.osCyl || ""),
        osAxis: String(prescription.osAxis || ""),
        osVa: String(prescription.osVa || ""),
        osAdd: String(prescription.osAdd || ""),
        pd: String(prescription.pd || ""),
        nearPd: String(prescription.nearPd || ""),
        prism: String(prescription.prism || ""),
        remarks: String(prescription.remarks || ""),
      });
    }

    // 5. Populate Extras
    const extras: ExtraItem[] = orderExtrasList.map(e => ({
      id: String(e.id || crypto.randomUUID()),
      name: String(e.name || ""),
      quantity: Math.max(1, Number(e.quantity || 1)),
      price: Number(e.price || 0),
      discount: Number(e.discount || 0),
      notes: String(e.notes || ""),
    }));

    setEditFrames(frames);
    setEditLenses(lenses);
    setEditContacts(contacts);
    setEditRx(rxs);
    setEditExtras(extras);
    setEditDiscount(Number(order.discount || 0));
    setEditAdvance(Number(order.advance || 0));
    setEditNotes(String(order.notes || ""));
    setEditPaymentMethod(String(order.paymentMethod || "cash"));

    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
  }

  // Update item helpers
  function updateEditFrame(id: string, updates: Partial<FrameItem>) {
    setEditFrames(prev => prev.map(f => f.id === id ? { ...f, ...updates } : f));
  }

  function updateEditLens(id: string, updates: Partial<LensItem>) {
    setEditLenses(prev => prev.map(l => l.id === id ? { ...l, ...updates } : l));
  }

  function updateEditContact(id: string, updates: Partial<ContactItem>) {
    setEditContacts(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
  }

  function updateEditRx(id: string, updates: Partial<RxItem>) {
    setEditRx(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
  }

  function updateEditExtra(id: string, updates: Partial<ExtraItem>) {
    setEditExtras(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
  }

  // Live calculated financials during edit
  const framesTot = editFrames.reduce((s, f) => s + Math.max(0, (f.price * f.quantity) - f.discount), 0);
  const lensesTot = editLenses.reduce((s, l) => s + Math.max(0, (l.price * parseQuantityMultiplier(l.quantity)) - l.discount), 0);
  const contactsTot = editContacts.reduce((s, c) => s + Math.max(0, (c.price * parseQuantityMultiplier(c.quantity)) - c.discount), 0);
  const extrasTot = editExtras.reduce((s, e) => s + Math.max(0, (e.price * e.quantity) - e.discount), 0);
  const editSubtotal = framesTot + lensesTot + contactsTot + extrasTot;
  const editTotal = Math.max(0, editSubtotal - editDiscount);
  const priorReceived = Number(order?.amountReceived || 0);
  const effectiveReceived = Math.max(editAdvance, priorReceived);
  const editRemaining = Math.max(0, editTotal - effectiveReceived);

  async function handleSave() {
    if (!order) return;
    setSaving(true);

    const items = [
      ...editFrames.filter(f => f.brand || f.frameId || f.price > 0).map(f => ({
        itemType: "frame" as const,
        frameId: f.frameId,
        brand: f.brand || null,
        model: f.model || null,
        itemTypeDetail: f.type || null,
        color: f.color || null,
        material: f.material || null,
        size: f.size || null,
        price: f.price,
        discount: f.discount,
        quantity: f.quantity,
        notes: f.notes || null,
      })),
      ...editLenses.filter(l => l.material || l.lensType || l.price > 0).map(l => ({
        itemType: "lens" as const,
        material: l.material || null,
        itemTypeDetail: l.lensType || null,
        lensIndex: l.lensIndex || null,
        features: l.features,
        price: l.price,
        discount: l.discount,
        quantity: String(l.quantity || "1"),
        notes: l.notes || null,
      })),
      ...editContacts.filter(c => c.brand || c.price > 0).map(c => ({
        itemType: c.itemType,
        brand: c.brand || null,
        color: c.color || null,
        power: c.power || null,
        price: c.price,
        discount: c.discount,
        quantity: String(c.quantity || "1"),
        notes: c.notes || null,
      })),
    ];

    const prescriptions = editRx.filter(r =>
      r.personName || [r.odSph, r.odCyl, r.odAxis, r.osSph, r.osCyl, r.osAxis, r.pd].some(v => v.trim())
    ).map(r => ({
      personName: r.personName || "Customer",
      source: r.source || DEFAULT_PRESCRIPTION_SOURCE,
      prescriptionDate: r.prescriptionDate || null,
      odSph: r.odSph || null,
      odCyl: r.odCyl || null,
      odAxis: r.odAxis || null,
      odVa: r.odVa || null,
      odAdd: r.odAdd || null,
      osSph: r.osSph || null,
      osCyl: r.osCyl || null,
      osAxis: r.osAxis || null,
      osVa: r.osVa || null,
      osAdd: r.osAdd || null,
      pd: r.pd || null,
      nearPd: r.nearPd || null,
      prism: r.prism || null,
      remarks: r.remarks || null,
    }));

    const extras = editExtras.filter(e => e.name).map(e => ({
      name: e.name,
      quantity: e.quantity,
      price: e.price,
      discount: e.discount,
      notes: e.notes || null,
    }));

    const res = await updateOrderV2({
      orderId: Number(order.id),
      items,
      prescriptions,
      extras,
      discount: editDiscount,
      advance: editAdvance,
      notes: editNotes,
      paymentMethod: editPaymentMethod,
    });

    if (res.success) {
      toast.success("Order updated successfully!");
      setEditing(false);
      setRefreshKey(k => k + 1);
    } else {
      toast.error(res.error);
    }
    setSaving(false);
  }

  if (loading) return <div className="space-y-6"><Skeleton className="h-8 w-64" /><Skeleton className="h-96 w-full" /></div>;
  if (!order) return null;

  // ─── View Mode ────────────────────────────────────────────────────
  if (!editing) {
    const lensFeatures = Array.isArray(order.lensFeatures) ? order.lensFeatures as string[] : [];
    const sections = [
      { title: "Frame", items: [
        { label: "Brand", value: order.frameBrand }, { label: "Model", value: order.frameModel },
        { label: "Type", value: order.frameType }, { label: "Color", value: order.frameColor },
        { label: "Material", value: order.frameMaterial }, { label: "Size", value: order.frameSize },
        { label: "Price", value: formatCurrency(Number(order.framePrice)) },
        { label: "Discount", value: Number(order.frameDiscount) > 0 ? formatCurrency(Number(order.frameDiscount)) : null },
      ].filter(i => i.value && i.value !== formatCurrency(0)) },
      { title: "Lens", items: [
        { label: "Material", value: order.lensMaterial }, { label: "Type", value: order.lensType },
        { label: "Index", value: order.lensIndex },
        ...(lensFeatures.length > 0 ? [{ label: "Features", value: lensFeatures.join(", ") }] : []),
        { label: "Price", value: formatCurrency(Number(order.lensPrice)) },
        { label: "Discount", value: Number(order.lensDiscount) > 0 ? formatCurrency(Number(order.lensDiscount)) : null },
      ].filter(i => i.value && i.value !== formatCurrency(0)) },
      { title: "Contact Lens", items: [
        { label: "Brand", value: order.contactLensBrand }, { label: "Color", value: order.contactLensColor },
        { label: "Power", value: order.contactLensPower },
        { label: "Price", value: formatCurrency(Number(order.contactLensPrice)) },
        { label: "Discount", value: Number(order.contactLensDiscount) > 0 ? formatCurrency(Number(order.contactLensDiscount)) : null },
      ].filter(i => i.value && i.value !== formatCurrency(0)) },
      { title: "Cosmetic Lens", items: [
        { label: "Brand", value: order.cosmeticLensBrand }, { label: "Color", value: order.cosmeticLensColor },
        { label: "Power", value: order.cosmeticLensPower },
        { label: "Price", value: formatCurrency(Number(order.cosmeticLensPrice)) },
      ].filter(i => i.value && i.value !== formatCurrency(0)) },
    ];

    const frameItems = orderItemsList.filter(i => i.itemType === 'frame');
    const lensItems = orderItemsList.filter(i => i.itemType === 'lens');
    const contactItems = orderItemsList.filter(i => i.itemType === 'contact_lens' || i.itemType === 'cosmetic_lens');
    const hasMultiItems = orderItemsList.length > 0 || orderExtrasList.length > 0;

    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <Button variant="ghost" size="icon" className="shrink-0" onClick={() => router.back()}><ArrowLeft className="w-4 h-4" /></Button>
            <div className="min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold">Order {order.orderNumber as string}</h1>
                <StatusBadge status={order.status as string} />
                {String(order.paymentStatus || '') && (
                  <Badge variant={order.paymentStatus === 'paid' ? 'default' : order.paymentStatus === 'partially_paid' ? 'secondary' : 'destructive'}
                    className={order.paymentStatus === 'paid' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300' : order.paymentStatus === 'partially_paid' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300' : ''}>
                    {order.paymentStatus === 'paid' ? 'Paid' : order.paymentStatus === 'partially_paid' ? 'Partially Paid' : 'Unpaid'}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">Created {formatDate(order.createdAt as string)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
            {Number(order.remaining) > 0 && (
              <Button size="sm" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={openDuePaymentDialog}>
                <DollarSign className="w-3.5 h-3.5" /> Receive Payment
              </Button>
            )}
            <Button variant="outline" size="sm" className="gap-1.5" onClick={startEditing}>
              <Edit2 className="w-3.5 h-3.5" /> Edit Order
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setShowPrintDialog(true)}>
              <Printer className="w-3.5 h-3.5" /> Print
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Customer</CardTitle></CardHeader>
            <CardContent>
              {customer ? (
                <Link href={`/customers/${customer.id}`} className="flex items-center gap-3 hover:bg-muted/50 p-2 rounded-lg -m-2 transition-colors">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary font-bold text-sm flex items-center justify-center">{getInitials(customer.fullName as string)}</div>
                  <div>
                    <p className="font-medium text-sm">{customer.fullName as string}</p>
                    <p className="text-xs text-muted-foreground">{customer.customerId as string} • {customer.phone as string}</p>
                  </div>
                </Link>
              ) : <p className="text-sm text-muted-foreground">Customer not found</p>}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="text-base">Financial Summary</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div><p className="text-xs text-muted-foreground">Subtotal</p><p className="text-lg font-bold">{formatCurrency(Number(order.subtotal))}</p></div>
                <div><p className="text-xs text-muted-foreground">Discount</p><p className="text-lg font-bold text-amber-500">{formatCurrency(Number(order.discount))}</p></div>
                <div><p className="text-xs text-muted-foreground">Total</p><p className="text-lg font-bold">{formatCurrency(Number(order.total))}</p></div>
                <div><p className="text-xs text-muted-foreground">Advance</p><p className="text-lg font-bold text-emerald-500">{formatCurrency(Number(order.advance))}</p></div>
                <div><p className="text-xs text-muted-foreground">Received</p><p className="text-lg font-bold">{formatCurrency(Number(order.amountReceived))}</p></div>
                <div><p className="text-xs text-muted-foreground">Remaining</p><p className="text-lg font-bold text-rose-500">{formatCurrency(Number(order.remaining))}</p></div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Prescriptions Section */}
        {orderRxList.length > 0 ? (
          <div className="space-y-4">
            {orderRxList.map((rx, idx) => (
              <Card key={`rx-${idx}`}>
                <CardHeader className="py-3 px-4 bg-muted/20 border-b">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base font-semibold">
                        Prescription {orderRxList.length > 1 ? `#${idx + 1}` : ""}
                      </CardTitle>
                      {Boolean(rx.personName) && (
                        <Badge variant="outline" className="text-xs font-medium bg-primary/10 text-primary border-primary/20">
                          For: {String(rx.personName)}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      {rx.source ? <span>Source: <strong className="text-foreground">{String(rx.source)}</strong></span> : null}
                      {rx.prescriptionDate ? <span>Date: <strong className="text-foreground">{String(rx.prescriptionDate)}</strong></span> : null}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  <div className="border rounded-lg overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="p-2.5 text-left font-medium text-xs">Eye</th>
                          <th className="p-2.5 text-left font-medium text-xs">SPH</th>
                          <th className="p-2.5 text-left font-medium text-xs">CYL</th>
                          <th className="p-2.5 text-left font-medium text-xs">AXIS</th>
                          <th className="p-2.5 text-left font-medium text-xs">V/A</th>
                          <th className="p-2.5 text-left font-medium text-xs">ADD</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-t">
                          <td className="p-2.5 font-bold text-xs">OD (Right)</td>
                          <td className="p-2.5 font-mono text-xs">{String(rx.odSph || "—")}</td>
                          <td className="p-2.5 font-mono text-xs">{String(rx.odCyl || "—")}</td>
                          <td className="p-2.5 font-mono text-xs">{String(rx.odAxis || "—")}</td>
                          <td className="p-2.5 font-mono text-xs">{String(rx.odVa || "—")}</td>
                          <td className="p-2.5 font-mono text-xs">{String(rx.odAdd || "—")}</td>
                        </tr>
                        <tr className="border-t">
                          <td className="p-2.5 font-bold text-xs">OS (Left)</td>
                          <td className="p-2.5 font-mono text-xs">{String(rx.osSph || "—")}</td>
                          <td className="p-2.5 font-mono text-xs">{String(rx.osCyl || "—")}</td>
                          <td className="p-2.5 font-mono text-xs">{String(rx.osAxis || "—")}</td>
                          <td className="p-2.5 font-mono text-xs">{String(rx.osVa || "—")}</td>
                          <td className="p-2.5 font-mono text-xs">{String(rx.osAdd || "—")}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    {rx.pd ? <div><span className="text-muted-foreground">PD:</span> <span className="font-semibold">{String(rx.pd)}</span></div> : null}
                    {rx.nearPd ? <div><span className="text-muted-foreground">Near PD:</span> <span className="font-semibold">{String(rx.nearPd)}</span></div> : null}
                    {rx.prism ? <div><span className="text-muted-foreground">Prism:</span> <span className="font-semibold">{String(rx.prism)}</span></div> : null}
                  </div>

                  {rx.remarks ? <p className="text-xs text-muted-foreground italic border-t pt-2">Remarks: {String(rx.remarks)}</p> : null}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : prescription ? (
          <Card>
            <CardHeader><CardTitle className="text-base">Prescription</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="border rounded-lg overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr><th className="p-3 text-left font-medium">Eye</th><th className="p-3 text-left font-medium">SPH</th><th className="p-3 text-left font-medium">CYL</th><th className="p-3 text-left font-medium">AXIS</th><th className="p-3 text-left font-medium">V/A</th><th className="p-3 text-left font-medium">ADD</th></tr>
                  </thead>
                  <tbody>
                    <tr className="border-t">
                      <td className="p-3 font-medium">OD</td>
                      <td className="p-3">{String(prescription.odSph || "—")}</td>
                      <td className="p-3">{String(prescription.odCyl || "—")}</td>
                      <td className="p-3">{String(prescription.odAxis || "—")}</td>
                      <td className="p-3">{String(prescription.odVa || "—")}</td>
                      <td className="p-3">{String(prescription.odAdd || "—")}</td>
                    </tr>
                    <tr className="border-t">
                      <td className="p-3 font-medium">OS</td>
                      <td className="p-3">{String(prescription.osSph || "—")}</td>
                      <td className="p-3">{String(prescription.osCyl || "—")}</td>
                      <td className="p-3">{String(prescription.osAxis || "—")}</td>
                      <td className="p-3">{String(prescription.osVa || "—")}</td>
                      <td className="p-3">{String(prescription.osAdd || "—")}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {!!prescription.pd && <div><p className="text-xs text-muted-foreground">PD</p><p className="text-sm font-medium">{String(prescription.pd)}</p></div>}
                {!!prescription.nearPd && <div><p className="text-xs text-muted-foreground">Near PD</p><p className="text-sm font-medium">{String(prescription.nearPd)}</p></div>}
                {!!prescription.prism && <div><p className="text-xs text-muted-foreground">Prism</p><p className="text-sm font-medium">{String(prescription.prism)}</p></div>}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Order Items Section */}
        {hasMultiItems ? (
          <div className="space-y-4">
            {/* Frames */}
            {frameItems.length > 0 && (
              <Card>
                <CardHeader className="py-4 border-b">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      Frames <Badge variant="secondary" className="text-xs">{frameItems.length}</Badge>
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-3">
                  {frameItems.map((frame, idx) => {
                    const price = Number(frame.price || 0);
                    const qty = Number(frame.quantity || 1);
                    const disc = Number(frame.discount || 0);
                    const net = Math.max(0, (price * qty) - disc);
                    return (
                      <div key={`frame-${idx}`} className="border rounded-lg p-3.5 space-y-2 bg-muted/10">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="font-semibold text-sm">
                            Frame {frameItems.length > 1 ? `#${idx + 1}` : ""}: {[frame.brand, frame.model].filter(Boolean).join(" ") || "Custom Frame"}
                          </div>
                          <div className="text-xs font-semibold">
                            Net: <span className="text-foreground font-bold">{formatCurrency(net)}</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          {frame.itemTypeDetail ? <div><span className="text-muted-foreground">Type:</span> <span className="font-medium">{String(frame.itemTypeDetail)}</span></div> : null}
                          {frame.color ? <div><span className="text-muted-foreground">Color:</span> <span className="font-medium">{String(frame.color)}</span></div> : null}
                          {frame.material ? <div><span className="text-muted-foreground">Material:</span> <span className="font-medium">{String(frame.material)}</span></div> : null}
                          {frame.size ? <div><span className="text-muted-foreground">Size:</span> <span className="font-medium">{String(frame.size)}</span></div> : null}
                          <div><span className="text-muted-foreground">Qty:</span> <span className="font-medium">{qty}</span></div>
                          <div><span className="text-muted-foreground">Price:</span> <span className="font-medium">{formatCurrency(price)}</span></div>
                          {disc > 0 ? <div><span className="text-muted-foreground">Disc:</span> <span className="font-medium text-amber-600">-{formatCurrency(disc)}</span></div> : null}
                        </div>
                        {frame.notes ? <p className="text-xs text-muted-foreground italic pt-1">Note: {String(frame.notes)}</p> : null}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* Lenses */}
            {lensItems.length > 0 && (
              <Card>
                <CardHeader className="py-4 border-b">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      Lenses <Badge variant="secondary" className="text-xs">{lensItems.length}</Badge>
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-3">
                  {lensItems.map((lens, idx) => {
                    const price = Number(lens.price || 0);
                    const qtyMultiplier = parseQuantityMultiplier(lens.quantity);
                    const disc = Number(lens.discount || 0);
                    const net = Math.max(0, (price * qtyMultiplier) - disc);
                    const features = Array.isArray(lens.features) ? (lens.features as string[]) : [];
                    return (
                      <div key={`lens-${idx}`} className="border rounded-lg p-3.5 space-y-2 bg-muted/10">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="font-semibold text-sm">
                            Lens {lensItems.length > 1 ? `#${idx + 1}` : ""}: {[lens.material, lens.itemTypeDetail].filter(Boolean).join(" • ") || "Prescription Lens"}
                          </div>
                          <div className="text-xs font-semibold">
                            Net: <span className="text-foreground font-bold">{formatCurrency(net)}</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          {lens.lensIndex ? <div><span className="text-muted-foreground">Index:</span> <span className="font-medium">{String(lens.lensIndex)}</span></div> : null}
                          <div><span className="text-muted-foreground">Pieces:</span> <span className="font-medium">{String(lens.quantity || 1)}</span></div>
                          <div><span className="text-muted-foreground">Price:</span> <span className="font-medium">{formatCurrency(price)}</span></div>
                          {disc > 0 ? <div><span className="text-muted-foreground">Disc:</span> <span className="font-medium text-amber-600">-{formatCurrency(disc)}</span></div> : null}
                        </div>
                        {features.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {features.map((f, i) => (
                              <Badge key={i} variant="outline" className="text-[11px] font-normal">{f}</Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* Contact & Cosmetic Lenses */}
            {contactItems.length > 0 && (
              <Card>
                <CardHeader className="py-4 border-b">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      Contact & Cosmetic Lenses <Badge variant="secondary" className="text-xs">{contactItems.length}</Badge>
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-3">
                  {contactItems.map((cl, idx) => {
                    const price = Number(cl.price || 0);
                    const qtyMultiplier = parseQuantityMultiplier(cl.quantity);
                    const disc = Number(cl.discount || 0);
                    const net = Math.max(0, (price * qtyMultiplier) - disc);
                    const typeLabel = cl.itemType === "cosmetic_lens" ? "Cosmetic Lens" : "Contact Lens";
                    return (
                      <div key={`cl-${idx}`} className="border rounded-lg p-3.5 space-y-2 bg-muted/10">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="font-semibold text-sm">
                            {typeLabel} {contactItems.length > 1 ? `#${idx + 1}` : ""}: {String(cl.brand || "—")}
                          </div>
                          <div className="text-xs font-semibold">
                            Net: <span className="text-foreground font-bold">{formatCurrency(net)}</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          {cl.color ? <div><span className="text-muted-foreground">Color:</span> <span className="font-medium">{String(cl.color)}</span></div> : null}
                          {cl.power ? <div><span className="text-muted-foreground">Power:</span> <span className="font-medium font-mono">{String(cl.power)}</span></div> : null}
                          <div><span className="text-muted-foreground">Pieces:</span> <span className="font-medium">{String(cl.quantity || 1)}</span></div>
                          <div><span className="text-muted-foreground">Price:</span> <span className="font-medium">{formatCurrency(price)}</span></div>
                          {disc > 0 ? <div><span className="text-muted-foreground">Disc:</span> <span className="font-medium text-amber-600">-{formatCurrency(disc)}</span></div> : null}
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            {/* Extra Items */}
            {orderExtrasList.length > 0 && (
              <Card>
                <CardHeader className="py-4 border-b">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      Extra Items & Accessories <Badge variant="secondary" className="text-xs">{orderExtrasList.length}</Badge>
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-3">
                  {orderExtrasList.map((extra, idx) => {
                    const price = Number(extra.price || 0);
                    const qty = Number(extra.quantity || 1);
                    const disc = Number(extra.discount || 0);
                    const net = Math.max(0, (price * qty) - disc);
                    return (
                      <div key={`extra-${idx}`} className="border rounded-lg p-3 flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <p className="font-semibold text-sm">{String(extra.name)}</p>
                          <p className="text-xs text-muted-foreground">Qty: {qty} • {formatCurrency(price)} each {disc > 0 ? `• Disc: -${formatCurrency(disc)}` : ""}</p>
                        </div>
                        <div className="text-sm font-bold">{formatCurrency(net)}</div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          /* Legacy single-item order cards */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {sections.map(s => (
              <Card key={s.title}>
                <CardHeader><CardTitle className="text-base">{s.title}</CardTitle></CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {s.items.map(i => (
                      <div key={i.label}>
                        <p className="text-xs text-muted-foreground">{i.label}</p>
                        <p className="font-medium">{String(i.value)}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Payments History */}
        {orderPayments.length > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Payment History</CardTitle></CardHeader>
            <CardContent>
              <div className="border rounded-lg overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="p-2.5 text-left text-xs font-medium">Receipt #</th>
                      <th className="p-2.5 text-left text-xs font-medium">Date</th>
                      <th className="p-2.5 text-left text-xs font-medium">Method</th>
                      <th className="p-2.5 text-left text-xs font-medium">Notes</th>
                      <th className="p-2.5 text-right text-xs font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderPayments.map((p, idx) => (
                      <tr key={`pay-${idx}`} className="border-t">
                        <td className="p-2.5 font-mono text-xs">{String(p.paymentId || "—")}</td>
                        <td className="p-2.5 text-xs text-muted-foreground">{formatDate(String(p.paymentDate || p.createdAt))}</td>
                        <td className="p-2.5 text-xs uppercase">{String(p.paymentMethod || "—")}</td>
                        <td className="p-2.5 text-xs text-muted-foreground">{String(p.referenceNotes || "—")}</td>
                        <td className="p-2.5 text-xs font-bold text-right text-emerald-600">{formatCurrency(Number(p.amount || 0))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Notes */}
        {Boolean(order.notes) && (
          <Card>
            <CardHeader><CardTitle className="text-base">Notes</CardTitle></CardHeader>
            <CardContent><p className="text-sm text-muted-foreground whitespace-pre-wrap">{order.notes as string}</p></CardContent>
          </Card>
        )}

        {/* Receive Payment Dialog */}
        <Dialog open={showDuePayment} onOpenChange={setShowDuePayment}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Receive Due Payment</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label>Amount ({getCurrencySymbol()}) *</Label>
                <Input
                  type="number"
                  min="1"
                  max={Number(order?.remaining || 0)}
                  value={dueAmount}
                  onChange={(e) => setDueAmount(e.target.value)}
                  placeholder="Enter amount"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Payment Method *</Label>
                <Select value={dueMethod} onValueChange={setDueMethod}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Payment Date & Time</Label>
                <Input
                  type="datetime-local"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Reference / Notes</Label>
                <Input
                  value={dueNotes}
                  onChange={(e) => setDueNotes(e.target.value)}
                  placeholder="e.g. Cash collected by shop assistant"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setShowDuePayment(false)}>Cancel</Button>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
                  onClick={handleDuePaymentSubmit}
                  disabled={dueSubmitting || !dueAmount || Number(dueAmount) <= 0}
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  {dueSubmitting ? "Processing..." : "Confirm Payment"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Print Order Slip Dialog */}
        <PrintOrderDialog
          open={showPrintDialog}
          onOpenChange={setShowPrintDialog}
          order={order}
          customer={customer}
          items={orderItemsList}
          extras={orderExtrasList}
          prescriptions={orderRxList}
          prescription={prescription}
        />
      </div>
    );
  }

  // ─── Multi-Item Edit Mode ─────────────────────────────────────────
  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <Button variant="ghost" size="icon" className="shrink-0" onClick={cancelEditing}><X className="w-4 h-4" /></Button>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold truncate">Editing Order: {order.orderNumber as string}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Edit all items, prescriptions, pricing, advance, and discount
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
          <Button variant="outline" size="sm" onClick={cancelEditing}>Cancel</Button>
          <Button size="sm" className="gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={handleSave} disabled={saving}>
            <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      {/* 1. Frames Section */}
      <Card>
        <CardHeader className="py-3 px-4 bg-muted/20 border-b flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            Frames <Badge variant="secondary" className="text-xs">{editFrames.length}</Badge>
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setEditFrames(prev => [...prev, newFrame()])}
          >
            <Plus className="w-3.5 h-3.5" /> Add Frame
          </Button>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          {editFrames.length === 0 ? (
            <p className="text-xs text-muted-foreground italic text-center py-2">No frames in this order.</p>
          ) : (
            editFrames.map((frame, idx) => (
              <div key={frame.id} className="border rounded-lg p-3.5 space-y-3 bg-card relative">
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-xs font-semibold text-primary">Frame #{idx + 1}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-destructive hover:bg-destructive/10"
                    onClick={() => setEditFrames(prev => prev.filter(f => f.id !== frame.id))}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="space-y-1"><Label className="text-xs">Brand</Label><Input className="h-8 text-sm" value={frame.brand} onChange={e => updateEditFrame(frame.id, { brand: e.target.value })} placeholder="Frame brand" /></div>
                  <div className="space-y-1"><Label className="text-xs">Model</Label><Input className="h-8 text-sm" value={frame.model} onChange={e => updateEditFrame(frame.id, { model: e.target.value })} placeholder="Model number" /></div>
                  <div className="space-y-1"><Label className="text-xs">Type</Label><Input className="h-8 text-sm" value={frame.type} onChange={e => updateEditFrame(frame.id, { type: e.target.value })} placeholder="Full rim, half rim..." /></div>
                  <div className="space-y-1"><Label className="text-xs">Color</Label><Input className="h-8 text-sm" value={frame.color} onChange={e => updateEditFrame(frame.id, { color: e.target.value })} placeholder="Color" /></div>
                  <div className="space-y-1"><Label className="text-xs">Material</Label><Input className="h-8 text-sm" value={frame.material} onChange={e => updateEditFrame(frame.id, { material: e.target.value })} placeholder="Metal, TR90..." /></div>
                  <div className="space-y-1"><Label className="text-xs">Size</Label><Input className="h-8 text-sm" value={frame.size} onChange={e => updateEditFrame(frame.id, { size: e.target.value })} placeholder="e.g. 52-18-140" /></div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="space-y-1"><Label className="text-xs">Price ({getCurrencySymbol()})</Label><Input type="number" min="0" className="h-8 text-sm" value={frame.price || ""} onChange={e => updateEditFrame(frame.id, { price: Number(e.target.value) })} /></div>
                  <div className="space-y-1"><Label className="text-xs">Pieces / Qty</Label><Input type="number" min="1" className="h-8 text-sm" value={frame.quantity} onChange={e => updateEditFrame(frame.id, { quantity: Math.max(1, Number(e.target.value)) })} /></div>
                  <div className="space-y-1"><Label className="text-xs">Discount ({getCurrencySymbol()})</Label><Input type="number" min="0" className="h-8 text-sm" value={frame.discount || ""} onChange={e => updateEditFrame(frame.id, { discount: Number(e.target.value) })} /></div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 2. Lenses Section */}
      <Card>
        <CardHeader className="py-3 px-4 bg-muted/20 border-b flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            Lenses <Badge variant="secondary" className="text-xs">{editLenses.length}</Badge>
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setEditLenses(prev => [...prev, newLens()])}
          >
            <Plus className="w-3.5 h-3.5" /> Add Lens
          </Button>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          {editLenses.length === 0 ? (
            <p className="text-xs text-muted-foreground italic text-center py-2">No lenses in this order.</p>
          ) : (
            editLenses.map((lens, idx) => (
              <div key={lens.id} className="border rounded-lg p-3.5 space-y-3 bg-card relative">
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-xs font-semibold text-primary">Lens #{idx + 1}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-destructive hover:bg-destructive/10"
                    onClick={() => setEditLenses(prev => prev.filter(l => l.id !== lens.id))}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="space-y-1"><Label className="text-xs">Material</Label><Input className="h-8 text-sm" value={lens.material} onChange={e => updateEditLens(lens.id, { material: e.target.value })} placeholder="Glass, plastic..." /></div>
                  <div className="space-y-1"><Label className="text-xs">Lens Type</Label><Input className="h-8 text-sm" value={lens.lensType} onChange={e => updateEditLens(lens.id, { lensType: e.target.value })} placeholder="Single vision, bifocal..." /></div>
                  <div className="space-y-1"><Label className="text-xs">Index</Label><Input className="h-8 text-sm" value={lens.lensIndex} onChange={e => updateEditLens(lens.id, { lensIndex: e.target.value })} placeholder="1.56, 1.67..." /></div>
                </div>

                {/* Features */}
                <div className="space-y-1.5 pt-1">
                  <Label className="text-xs text-muted-foreground">Lens Features / Coatings</Label>
                  <div className="flex flex-wrap gap-2">
                    {LENS_FEATURES.map(f => (
                      <label key={f} className="flex items-center gap-1.5 text-xs cursor-pointer border rounded px-2 py-1 bg-muted/20 hover:bg-muted/40 transition-colors">
                        <Checkbox
                          checked={lens.features.includes(f)}
                          onCheckedChange={checked => {
                            updateEditLens(lens.id, {
                              features: checked ? [...lens.features, f] : lens.features.filter(x => x !== f)
                            });
                          }}
                        />
                        <span>{f}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Pieces, Price, Discount */}
                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="space-y-1"><Label className="text-xs">Price ({getCurrencySymbol()})</Label><Input type="number" min="0" className="h-8 text-sm" value={lens.price || ""} onChange={e => updateEditLens(lens.id, { price: Number(e.target.value) })} /></div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-primary">Pieces (Qty)</Label>
                    <Input
                      type="text"
                      placeholder="e.g. 1, 1/2, 2/1"
                      className="h-8 text-sm font-semibold"
                      value={lens.quantity !== undefined && lens.quantity !== null ? String(lens.quantity) : ""}
                      onChange={e => updateEditLens(lens.id, { quantity: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1"><Label className="text-xs">Discount ({getCurrencySymbol()})</Label><Input type="number" min="0" className="h-8 text-sm" value={lens.discount || ""} onChange={e => updateEditLens(lens.id, { discount: Number(e.target.value) })} /></div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 3. Contact & Cosmetic Lenses Section */}
      <Card>
        <CardHeader className="py-3 px-4 bg-muted/20 border-b flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            Contact & Cosmetic Lenses <Badge variant="secondary" className="text-xs">{editContacts.length}</Badge>
          </CardTitle>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => setEditContacts(prev => [...prev, newContact("contact_lens")])}
            >
              <Plus className="w-3.5 h-3.5" /> Add Contact
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => setEditContacts(prev => [...prev, newContact("cosmetic_lens")])}
            >
              <Plus className="w-3.5 h-3.5" /> Add Cosmetic
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          {editContacts.length === 0 ? (
            <p className="text-xs text-muted-foreground italic text-center py-2">No contact or cosmetic lenses in this order.</p>
          ) : (
            editContacts.map((cl, idx) => (
              <div key={cl.id} className="border rounded-lg p-3.5 space-y-3 bg-card relative">
                <div className="flex items-center justify-between border-b pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-primary">#{idx + 1}</span>
                    <Select value={cl.itemType} onValueChange={v => updateEditContact(cl.id, { itemType: v as "contact_lens" | "cosmetic_lens" })}>
                      <SelectTrigger className="h-7 w-[130px] text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="contact_lens">Contact Lens</SelectItem>
                        <SelectItem value="cosmetic_lens">Cosmetic Lens</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-destructive hover:bg-destructive/10"
                    onClick={() => setEditContacts(prev => prev.filter(c => c.id !== cl.id))}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="space-y-1"><Label className="text-xs">Brand</Label><Input className="h-8 text-sm" value={cl.brand} onChange={e => updateEditContact(cl.id, { brand: e.target.value })} placeholder="Brand" /></div>
                  <div className="space-y-1"><Label className="text-xs">Color</Label><Input className="h-8 text-sm" value={cl.color} onChange={e => updateEditContact(cl.id, { color: e.target.value })} placeholder="Color" /></div>
                  <div className="space-y-1"><Label className="text-xs">Power</Label><Input className="h-8 text-sm font-mono" value={cl.power} onChange={e => updateEditContact(cl.id, { power: e.target.value })} placeholder="e.g. -2.50" /></div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="space-y-1"><Label className="text-xs">Price ({getCurrencySymbol()})</Label><Input type="number" min="0" className="h-8 text-sm" value={cl.price || ""} onChange={e => updateEditContact(cl.id, { price: Number(e.target.value) })} /></div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-primary">Pieces (Qty)</Label>
                    <Input
                      type="text"
                      placeholder="e.g. 1, 1/2, 2/1"
                      className="h-8 text-sm font-semibold"
                      value={cl.quantity !== undefined && cl.quantity !== null ? String(cl.quantity) : ""}
                      onChange={e => updateEditContact(cl.id, { quantity: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1"><Label className="text-xs">Discount ({getCurrencySymbol()})</Label><Input type="number" min="0" className="h-8 text-sm" value={cl.discount || ""} onChange={e => updateEditContact(cl.id, { discount: Number(e.target.value) })} /></div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 4. Prescriptions Section */}
      <Card>
        <CardHeader className="py-3 px-4 bg-muted/20 border-b flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            Prescriptions <Badge variant="secondary" className="text-xs">{editRx.length}</Badge>
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setEditRx(prev => [...prev, newRx()])}
          >
            <Plus className="w-3.5 h-3.5" /> Add Prescription
          </Button>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          {editRx.length === 0 ? (
            <p className="text-xs text-muted-foreground italic text-center py-2">No prescriptions linked to this order.</p>
          ) : (
            editRx.map((rx, idx) => (
              <div key={rx.id} className="border rounded-lg p-3.5 space-y-3 bg-card relative">
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-xs font-semibold text-primary">Prescription #{idx + 1}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-destructive hover:bg-destructive/10"
                    onClick={() => setEditRx(prev => prev.filter(r => r.id !== rx.id))}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Prescription For / Person Name</Label>
                    <Input
                      className="h-8 text-sm"
                      value={rx.personName}
                      onChange={e => updateEditRx(rx.id, { personName: e.target.value })}
                      placeholder="e.g. Taha's Wife, Daughter, etc."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Source</Label>
                    <Input className="h-8 text-sm" value={rx.source} onChange={e => updateEditRx(rx.id, { source: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Date</Label>
                    <Input type="date" className="h-8 text-sm" value={rx.prescriptionDate} onChange={e => updateEditRx(rx.id, { prescriptionDate: e.target.value })} />
                  </div>
                </div>

                {/* OD / OS Table */}
                <div className="border rounded-lg overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="p-2 text-left text-xs font-medium">Eye</th>
                        <th className="p-2 text-left text-xs font-medium">SPH</th>
                        <th className="p-2 text-left text-xs font-medium">CYL</th>
                        <th className="p-2 text-left text-xs font-medium">AXIS</th>
                        <th className="p-2 text-left text-xs font-medium">V/A</th>
                        <th className="p-2 text-left text-xs font-medium">ADD</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-t">
                        <td className="p-2 font-bold text-xs">OD (R)</td>
                        <td className="p-1"><Input className="h-7 text-xs font-mono" value={rx.odSph} onChange={e => updateEditRx(rx.id, { odSph: e.target.value })} /></td>
                        <td className="p-1"><Input className="h-7 text-xs font-mono" value={rx.odCyl} onChange={e => updateEditRx(rx.id, { odCyl: e.target.value })} /></td>
                        <td className="p-1"><Input className="h-7 text-xs font-mono" value={rx.odAxis} onChange={e => updateEditRx(rx.id, { odAxis: e.target.value })} /></td>
                        <td className="p-1"><Input className="h-7 text-xs font-mono" value={rx.odVa} onChange={e => updateEditRx(rx.id, { odVa: e.target.value })} /></td>
                        <td className="p-1"><Input className="h-7 text-xs font-mono" value={rx.odAdd} onChange={e => updateEditRx(rx.id, { odAdd: e.target.value })} /></td>
                      </tr>
                      <tr className="border-t">
                        <td className="p-2 font-bold text-xs">OS (L)</td>
                        <td className="p-1"><Input className="h-7 text-xs font-mono" value={rx.osSph} onChange={e => updateEditRx(rx.id, { osSph: e.target.value })} /></td>
                        <td className="p-1"><Input className="h-7 text-xs font-mono" value={rx.osCyl} onChange={e => updateEditRx(rx.id, { osCyl: e.target.value })} /></td>
                        <td className="p-1"><Input className="h-7 text-xs font-mono" value={rx.osAxis} onChange={e => updateEditRx(rx.id, { osAxis: e.target.value })} /></td>
                        <td className="p-1"><Input className="h-7 text-xs font-mono" value={rx.osVa} onChange={e => updateEditRx(rx.id, { osVa: e.target.value })} /></td>
                        <td className="p-1"><Input className="h-7 text-xs font-mono" value={rx.osAdd} onChange={e => updateEditRx(rx.id, { osAdd: e.target.value })} /></td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1"><Label className="text-xs">PD</Label><Input className="h-8 text-sm" value={rx.pd} onChange={e => updateEditRx(rx.id, { pd: e.target.value })} /></div>
                  <div className="space-y-1"><Label className="text-xs">Near PD</Label><Input className="h-8 text-sm" value={rx.nearPd} onChange={e => updateEditRx(rx.id, { nearPd: e.target.value })} /></div>
                  <div className="space-y-1"><Label className="text-xs">Prism</Label><Input className="h-8 text-sm" value={rx.prism} onChange={e => updateEditRx(rx.id, { prism: e.target.value })} /></div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Remarks / Notes</Label>
                  <Input className="h-8 text-sm" value={rx.remarks} onChange={e => updateEditRx(rx.id, { remarks: e.target.value })} placeholder="Bifocal, progressive, etc." />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 5. Extra Items Section */}
      <Card>
        <CardHeader className="py-3 px-4 bg-muted/20 border-b flex flex-row items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            Extras & Accessories <Badge variant="secondary" className="text-xs">{editExtras.length}</Badge>
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setEditExtras(prev => [...prev, newExtra()])}
          >
            <Plus className="w-3.5 h-3.5" /> Add Extra
          </Button>
        </CardHeader>
        <CardContent className="pt-4 space-y-3">
          {editExtras.length === 0 ? (
            <p className="text-xs text-muted-foreground italic text-center py-2">No extra items in this order.</p>
          ) : (
            editExtras.map((ex, idx) => (
              <div key={ex.id} className="border rounded-lg p-3 space-y-2 bg-card">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Extra #{idx + 1}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-destructive hover:bg-destructive/10"
                    onClick={() => setEditExtras(prev => prev.filter(e => e.id !== ex.id))}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="space-y-1 sm:col-span-2"><Label className="text-xs">Item Name</Label><Input className="h-8 text-sm" value={ex.name} onChange={e => updateEditExtra(ex.id, { name: e.target.value })} placeholder="e.g. Eyewear cleaner, hard case" /></div>
                  <div className="space-y-1"><Label className="text-xs">Price ({getCurrencySymbol()})</Label><Input type="number" min="0" className="h-8 text-sm" value={ex.price || ""} onChange={e => updateEditExtra(ex.id, { price: Number(e.target.value) })} /></div>
                  <div className="space-y-1"><Label className="text-xs">Pieces</Label><Input type="number" min="1" className="h-8 text-sm" value={ex.quantity} onChange={e => updateEditExtra(ex.id, { quantity: Math.max(1, Number(e.target.value)) })} /></div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 6. Financial Summary (All fully editable where requested!) */}
      <Card>
        <CardHeader className="py-3 px-4 bg-muted/20 border-b">
          <CardTitle className="text-base">Financial Summary</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Items Subtotal</p>
              <p className="text-xl font-bold">{formatCurrency(editSubtotal)}</p>
            </div>

            {/* EDITABLE DISCOUNT */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-amber-600">Order Discount ({getCurrencySymbol()})</Label>
              <Input
                type="number"
                min="0"
                value={editDiscount || ""}
                onChange={e => setEditDiscount(Math.max(0, Number(e.target.value)))}
                className="h-9 font-bold text-amber-600"
                placeholder="0"
              />
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Net Order Total</p>
              <p className="text-xl font-bold text-foreground">{formatCurrency(editTotal)}</p>
            </div>

            {/* EDITABLE ADVANCE */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-emerald-600">Advance Paid ({getCurrencySymbol()})</Label>
              <Input
                type="number"
                min="0"
                value={editAdvance || ""}
                onChange={e => setEditAdvance(Math.max(0, Number(e.target.value)))}
                className="h-9 font-bold text-emerald-600"
                placeholder="0"
              />
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Total Received</p>
              <p className="text-lg font-bold text-emerald-600">{formatCurrency(effectiveReceived)}</p>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Remaining Balance</p>
              <p className="text-xl font-bold text-rose-500">{formatCurrency(editRemaining)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 7. Order Notes & Payment Method */}
      <Card>
        <CardHeader className="py-3 px-4 bg-muted/20 border-b">
          <CardTitle className="text-base">Order Notes & Details</CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Payment Method</Label>
              <Select value={editPaymentMethod} onValueChange={setEditPaymentMethod}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map(m => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Order Notes</Label>
            <Textarea
              value={editNotes}
              onChange={e => setEditNotes(e.target.value)}
              rows={3}
              placeholder="Any special workshop instructions, pickup times, etc."
            />
          </div>
        </CardContent>
      </Card>

      {/* Save Action Bar */}
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="outline" onClick={cancelEditing}>Cancel</Button>
        <Button className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 px-6 font-semibold" onClick={handleSave} disabled={saving}>
          <Save className="w-4 h-4" /> {saving ? "Saving Changes..." : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}
