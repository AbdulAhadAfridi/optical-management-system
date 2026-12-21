"use client";

import { useState, useRef, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Printer,
  Wrench,
  Receipt,
  Clock,
  Sparkles,
  Eye,
  Plus,
  Trash2,
  RotateCcw,
  User,
  SlidersHorizontal,
  Glasses,
  Building,
} from "lucide-react";
import {
  InvoiceTemplate,
  PrintOptions,
  PrintableItem,
  PrintableRx,
  getPrintableItems,
  getInitialRxList,
} from "./invoice-template";
import { formatDate, formatCurrency, getCurrencySymbol, parseQuantityMultiplier } from "@/lib/utils";
import { toast } from "sonner";

type OrderData = Record<string, unknown>;
type CustomerData = Record<string, unknown>;

interface PrintOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: OrderData;
  customer: CustomerData | null;
  items?: OrderData[];
  extras?: OrderData[];
  prescriptions?: OrderData[];
  prescription?: OrderData | null;
}

function PrintOrderDialogInner({
  onOpenChange,
  order,
  customer,
  items = [],
  extras = [],
  prescriptions = [],
  prescription = null,
}: Omit<PrintOrderDialogProps, "open">) {
  const initialItems = useMemo(
    () => getPrintableItems(order, items, extras),
    [order, items, extras]
  );

  const initialRx = useMemo(
    () => getInitialRxList(prescriptions, prescription),
    [prescriptions, prescription]
  );

  const defaultDelivery = useMemo(() => {
    if (order.deliveredAt) {
      return formatDate(String(order.deliveredAt));
    }
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayStr = tomorrow.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    return `${dayStr}, 05:00 PM`;
  }, [order.deliveredAt]);

  // Tab State
  const [activeTab, setActiveTab] = useState<"basic" | "items" | "rx" | "branding">("basic");

  // Presets & Titles
  const [preset, setPreset] = useState<"customer" | "workshop" | "custom">("customer");
  const [subtitle, setSubtitle] = useState("Customer Receipt & Tax Invoice");

  // 1. Basic Info & Customer & Delivery
  const [deliveryDateTime, setDeliveryDateTime] = useState(defaultDelivery);
  const [customNotes, setCustomNotes] = useState(order.notes ? String(order.notes) : "");
  const [customerName, setCustomerName] = useState(
    customer ? String(customer.fullName) : "Walk-in Customer"
  );
  const [customerPhone, setCustomerPhone] = useState(
    customer?.phone ? String(customer.phone) : ""
  );
  const [customerAddress, setCustomerAddress] = useState(
    customer?.address ? String(customer.address) : ""
  );

  // Visibility Toggles
  const [showPricing, setShowPricing] = useState(true);
  const [showRx, setShowRx] = useState(true);
  const [showCustomerContact, setShowCustomerContact] = useState(true);
  const [showDeliveryTime, setShowDeliveryTime] = useState(true);
  const [showNotes, setShowNotes] = useState(true);

  // 2. Editable Items
  const [customItems, setCustomItems] = useState<PrintableItem[]>(initialItems);

  // 3. Financial Overrides
  const [overrideFinancials, setOverrideFinancials] = useState(false);
  const [manualSubtotal, setManualSubtotal] = useState(String(order.subtotal || 0));
  const [manualDiscount, setManualDiscount] = useState(String(order.discount || 0));
  const [manualTotal, setManualTotal] = useState(String(order.total || 0));
  const [manualAdvance, setManualAdvance] = useState(String(order.advance || 0));
  const [manualRemaining, setManualRemaining] = useState(String(order.remaining || 0));

  // 4. Editable Rx List
  const [customRxList, setCustomRxList] = useState<PrintableRx[]>(initialRx);

  // 5. Header & Footer (Branding)
  const [title, setTitle] = useState("OPTICAL MANAGEMENT SYSTEM");
  const [tagline, setTagline] = useState("Eye Care & Optical Solutions");
  const [shopPhone, setShopPhone] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [footerMessage, setFooterMessage] = useState("Thank you for choosing Optical Management System!");
  const [footerDisclaimer, setFooterDisclaimer] = useState(
    "Eye Care & Optical Solutions • Computer-generated Document"
  );

  const [layout, setLayout] = useState<"standard" | "thermal">("standard");
  const previewRef = useRef<HTMLDivElement>(null);

  // Preset Handlers
  function applyPreset(type: "customer" | "workshop") {
    setPreset(type);
    if (type === "customer") {
      setSubtitle("Customer Receipt & Tax Invoice");
      setShowPricing(true);
      setShowCustomerContact(true);
      setShowDeliveryTime(true);
      setShowRx(true);
      setShowNotes(true);
      setCustomItems((prev) => prev.map((it) => ({ ...it, selected: true })));
    } else if (type === "workshop") {
      setSubtitle("Workshop / Lab Job Slip");
      setShowPricing(false); // Hide prices and balances for workshop
      setShowCustomerContact(false); // Hide phone/address for workshop privacy
      setShowDeliveryTime(true); // Prominently show lab deadline
      setShowRx(true); // Lab needs Rx
      setShowNotes(true);
      setCustomItems((prev) => prev.map((it) => ({ ...it, selected: true })));
    }
  }

  // Quick delivery helpers
  function setQuickDelivery(type: "today" | "tomorrow" | "2days") {
    const d = new Date();
    if (type === "tomorrow") d.setDate(d.getDate() + 1);
    if (type === "2days") d.setDate(d.getDate() + 2);
    const dayStr = d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    setDeliveryDateTime(`${dayStr}, 05:00 PM`);
  }

  // Quick footer disclaimer presets
  function setQuickFooter(type: "pickup" | "noreturn" | "warranty") {
    if (type === "pickup") {
      setFooterDisclaimer(
        "Please present this slip when collecting eyewear. Orders ready in 24-48 hours."
      );
    } else if (type === "noreturn") {
      setFooterDisclaimer(
        "Lenses are custom cut for this order and are non-refundable. Please bring slip for pickup."
      );
    } else if (type === "warranty") {
      setFooterDisclaimer(
        "6-month lens coating warranty. Physical damage and scratches are excluded."
      );
    }
  }

  // Item manipulation functions
  function updateCustomItem(key: string, updates: Partial<PrintableItem>) {
    setPreset("custom");
    setCustomItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const updated = { ...item, ...updates };
        const qty = parseQuantityMultiplier(updated.quantity);
        const price = Number(updated.price || 0);
        const disc = Number(updated.discount || 0);
        updated.net = Math.max(0, price * qty - disc);
        return updated;
      })
    );
  }

  function toggleItemSelection(key: string) {
    setPreset("custom");
    setCustomItems((prev) =>
      prev.map((it) => (it.key === key ? { ...it, selected: it.selected === false } : it))
    );
  }

  function handleSelectAllItems() {
    setCustomItems((prev) => prev.map((it) => ({ ...it, selected: true })));
  }

  function handleDeselectAllItems() {
    setCustomItems((prev) => prev.map((it) => ({ ...it, selected: false })));
  }

  function addCustomItem() {
    setPreset("custom");
    const newItem: PrintableItem = {
      key: `custom_${Date.now()}`,
      itemType: "custom",
      typeLabel: "Item",
      title: "New Item",
      details: "",
      quantity: 1,
      price: 0,
      discount: 0,
      net: 0,
      selected: true,
    };
    setCustomItems((prev) => [...prev, newItem]);
  }

  function removeCustomItem(key: string) {
    setPreset("custom");
    setCustomItems((prev) => prev.filter((it) => it.key !== key));
  }

  // Financial Override Helpers
  function syncFinancialsFromItems() {
    const active = customItems.filter((i) => i.selected !== false);
    const sub = active.reduce((acc, i) => acc + i.price * parseQuantityMultiplier(i.quantity), 0);
    const disc = active.reduce((acc, i) => acc + i.discount, 0);
    const tot = active.reduce((acc, i) => acc + i.net, 0);
    const adv = Math.min(tot, Number(order.advance || 0));
    const rem = Math.max(0, tot - adv);
    setManualSubtotal(String(sub));
    setManualDiscount(String(disc));
    setManualTotal(String(tot));
    setManualAdvance(String(adv));
    setManualRemaining(String(rem));
    toast.success("Financials calculated from active items");
  }

  // Rx manipulation functions
  function updateRxItem(key: string, updates: Partial<PrintableRx>) {
    setPreset("custom");
    setCustomRxList((prev) =>
      prev.map((rx) => (rx.key === key ? { ...rx, ...updates } : rx))
    );
  }

  function addEmptyRx() {
    const newRx: PrintableRx = {
      key: `rx_custom_${Date.now()}`,
      personName: customerName,
      prescriptionDate: new Date().toLocaleDateString("en-GB"),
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
    };
    setCustomRxList((prev) => [...prev, newRx]);
    setShowRx(true);
  }

  function removeRxItem(key: string) {
    setCustomRxList((prev) => prev.filter((rx) => rx.key !== key));
  }

  // Compile full PrintOptions
  const printOptions: PrintOptions = {
    title,
    subtitle,
    tagline,
    shopPhone,
    shopAddress,
    deliveryDateTime,
    customNotes,
    footerMessage,
    footerDisclaimer,
    showPricing,
    showRx,
    showCustomerContact,
    showDeliveryTime,
    showNotes,
    customerName,
    customerPhone,
    customerAddress,
    customItems,
    customRxList,
    layout,
    financialOverrides: overrideFinancials
      ? {
          subtotal: Number(manualSubtotal) || 0,
          discount: Number(manualDiscount) || 0,
          total: Number(manualTotal) || 0,
          advance: Number(manualAdvance) || 0,
          remaining: Number(manualRemaining) || 0,
        }
      : undefined,
  };

  // Browser Print Action
  function handlePrintSlip() {
    const content = previewRef.current;
    if (!content) {
      toast.error("Preview content not ready");
      return;
    }

    const printWindow = window.open("", "_blank", "width=850,height=900");
    if (!printWindow) {
      toast.error("Please allow popups to print the order slip");
      return;
    }

    const isThermal = layout === "thermal";
    const printStyles = `
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: ${isThermal ? "8px" : "16px"};
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        color: #000;
        background: #fff;
        font-size: ${isThermal ? "11px" : "13px"};
        line-height: ${isThermal ? "1.25" : "1.4"};
      }
      @page {
        size: ${isThermal ? "80mm auto" : "auto"};
        margin: ${isThermal ? "2mm 4mm" : "8mm 12mm"};
      }
      @media print {
        body {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
      }
      table {
        width: 100%;
        border-collapse: collapse;
      }
      th, td {
        border: 1px solid #d1d5db;
        padding: 6px 8px;
        vertical-align: middle;
      }
      th {
        background-color: #f3f4f6 !important;
        font-weight: 600;
        font-size: 11px;
      }
      .font-bold { font-weight: 700; }
      .font-semibold { font-weight: 600; }
      .font-medium { font-weight: 500; }
      .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
      .text-\\[11px\\] { font-size: 11px; }
      .text-xs { font-size: 11px; }
      .text-sm { font-size: 13px; }
      .text-base { font-size: 14px; }
      .text-lg { font-size: 16px; }
      .text-2xl { font-size: 22px; }
      .text-center { text-align: center; }
      .text-right { text-align: right; }
      .text-left { text-align: left; }
      .text-green-700 { color: #15803d; }
      .text-red-600 { color: #dc2626; }
      .text-amber-700 { color: #b45309; }
      .text-gray-500 { color: #6b7280; }
      .text-gray-600 { color: #4b5563; }
      .text-gray-700 { color: #374151; }
      .text-black { color: #000; }
      .bg-white { background-color: #ffffff; }
      .bg-gray-50 { background-color: #f9fafb !important; }
      .bg-gray-100 { background-color: #f3f4f6 !important; }
      .border { border: 1px solid #d1d5db; }
      .border-2 { border-width: 2px !important; }
      .border-t { border-top: 1px solid #d1d5db; }
      .border-t-2 { border-top: 2px solid #000; }
      .border-b { border-bottom: 1px solid #d1d5db; }
      .border-b-2 { border-bottom: 2px solid #000; }
      .border-black { border-color: #000 !important; }
      .border-gray-300 { border-color: #d1d5db; }
      .border-gray-400 { border-color: #9ca3af; }
      .rounded { border-radius: 4px; }
      .p-1\\.5 { padding: 6px; }
      .p-2 { padding: 8px; }
      .p-3 { padding: 12px; }
      .p-4 { padding: 16px; }
      .p-8 { padding: 24px; }
      .py-0\\.5 { padding-top: 2px; padding-bottom: 2px; }
      .py-1 { padding-top: 4px; padding-bottom: 4px; }
      .px-2\\.5 { padding-left: 10px; padding-right: 10px; }
      .px-3 { padding-left: 12px; padding-right: 12px; }
      .mb-1 { margin-bottom: 4px; }
      .mb-2 { margin-bottom: 8px; }
      .mb-4 { margin-bottom: 16px; }
      .mb-6 { margin-bottom: 24px; }
      .mt-0\\.5 { margin-top: 2px; }
      .mt-1 { margin-top: 4px; }
      .mt-2 { margin-top: 8px; }
      .w-14 { width: 56px; }
      .w-16 { width: 64px; }
      .w-20 { width: 80px; }
      .w-24 { width: 96px; }
      .w-44 { width: 176px; }
      .w-64 { width: 256px; }
      .w-full { width: 100%; }
      .max-w-\\[800px\\] { max-width: 800px; }
      .mx-auto { margin-left: auto; margin-right: auto; }
      .flex { display: flex; }
      .inline-block { display: inline-block; }
      .items-start { align-items: flex-start; }
      .items-center { align-items: center; }
      .items-end { align-items: flex-end; }
      .justify-between { justify-content: space-between; }
      .justify-end { justify-content: flex-end; }
      .grid { display: grid; }
      .grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .gap-2 { gap: 8px; }
      .space-y-1 > * + * { margin-top: 4px; }
      .space-y-4 > * + * { margin-top: 16px; }
      .uppercase { text-transform: uppercase; }
      .tracking-wide { letter-spacing: 0.025em; }
      .tracking-wider { letter-spacing: 0.05em; }
      .whitespace-pre-wrap { white-space: pre-wrap; }
    `;

    printWindow.document.open();
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${order.orderNumber || "Order"} - ${subtitle}</title>
          <style>${printStyles}</style>
        </head>
        <body>
          ${content.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();

    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 250);
  }

  return (
    <DialogContent className="max-w-6xl w-[96vw] h-[92vh] flex flex-col p-0 overflow-hidden gap-0">
      {/* Modal Top Header */}
      <DialogHeader className="pl-6 pr-14 py-3.5 border-b shrink-0 bg-background flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              Print & Customize Order Slip
              <Badge
                variant="outline"
                className="font-mono text-xs font-semibold bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-700"
              >
                {String(order.orderNumber)}
              </Badge>
            </DialogTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Edit customer, items, prices, prescription, notes, or branding directly before printing.
            </p>
          </div>
        </div>

        {/* 1-Click Presets on Top Bar */}
        <div className="flex items-center gap-2 mr-2">
          <Button
            type="button"
            variant={preset === "customer" ? "default" : "outline"}
            size="sm"
            className={`h-8 text-xs gap-1.5 transition-all ${
              preset === "customer"
                ? "bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs ring-2 ring-emerald-500/30"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => applyPreset("customer")}
          >
            <Receipt className="w-3.5 h-3.5" /> Customer Receipt
          </Button>
          <Button
            type="button"
            variant={preset === "workshop" ? "default" : "outline"}
            size="sm"
            className={`h-8 text-xs gap-1.5 transition-all ${
              preset === "workshop"
                ? "bg-slate-800 hover:bg-slate-900 text-white font-medium shadow-xs ring-2 ring-slate-600/30 dark:bg-slate-700"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => applyPreset("workshop")}
          >
            <Wrench className="w-3.5 h-3.5" /> Workshop Slip
          </Button>
        </div>
      </DialogHeader>

      {/* Modal Body: Two Columns (Tabs Customizer + Live Preview) */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* Left Column: Tabbed Customizer (40% width) */}
        <div className="w-full md:w-[42%] lg:w-[40%] shrink-0 flex flex-col min-h-0 border-r bg-muted/20 p-4 overflow-hidden">
          <Tabs
            value={activeTab}
            onValueChange={(val) => setActiveTab(val as "basic" | "items" | "rx" | "branding")}
            className="w-full flex-1 flex flex-col min-h-0"
          >
            <TabsList className="grid grid-cols-4 w-full h-9 p-1 shrink-0 mb-3">
              <TabsTrigger value="basic" className="text-xs gap-1">
                <SlidersHorizontal className="w-3 h-3" /> Basic
              </TabsTrigger>
              <TabsTrigger value="items" className="text-xs gap-1">
                <Receipt className="w-3 h-3" /> Items ({customItems.filter((i) => i.selected !== false).length})
              </TabsTrigger>
              <TabsTrigger value="rx" className="text-xs gap-1">
                <Glasses className="w-3 h-3" /> Eye Rx
              </TabsTrigger>
              <TabsTrigger value="branding" className="text-xs gap-1">
                <Building className="w-3 h-3" /> Branding
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: BASIC INFO & DELIVERY & CUSTOMER */}
            <TabsContent
              value="basic"
              className="flex-1 overflow-y-auto space-y-3 pr-1.5 mt-0 [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:bg-slate-300 dark:[&::-webkit-scrollbar-thumb]:bg-slate-600 [&::-webkit-scrollbar-thumb]:rounded-full"
            >
              {/* Slip Type */}
              <div className="p-3 rounded-lg border bg-card space-y-2">
                <Label className="text-xs font-semibold text-foreground">Slip Type / Heading</Label>
                <Input
                  value={subtitle}
                  onChange={(e) => {
                    setSubtitle(e.target.value);
                    setPreset("custom");
                  }}
                  placeholder="e.g. Customer Receipt & Tax Invoice"
                  className="h-8 text-xs"
                />
              </div>

              {/* Promised Delivery Date & Time */}
              <div className="p-3 rounded-lg border bg-card space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-primary" /> Promised Delivery Time
                  </Label>
                  <span className="text-[10px] text-muted-foreground">Editable</span>
                </div>
                <Input
                  value={deliveryDateTime}
                  onChange={(e) => setDeliveryDateTime(e.target.value)}
                  placeholder="e.g. Tomorrow, 05:00 PM"
                  className="h-8 text-xs font-medium"
                />
                <div className="flex gap-1.5 pt-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[11px] px-2"
                    onClick={() => setQuickDelivery("today")}
                  >
                    Today 5 PM
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[11px] px-2"
                    onClick={() => setQuickDelivery("tomorrow")}
                  >
                    Tomorrow 5 PM
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[11px] px-2"
                    onClick={() => setQuickDelivery("2days")}
                  >
                    In 2 Days
                  </Button>
                </div>
              </div>

              {/* Customer & Bill To Information */}
              <div className="p-3 rounded-lg border bg-card space-y-2.5">
                <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-primary" /> Customer / Bill To Information
                </Label>
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Customer Name</Label>
                  <Input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer Name"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] text-muted-foreground">Phone Number</Label>
                    <Input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] text-muted-foreground">Address</Label>
                    <Input
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="Address / City"
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Special Instructions */}
              <div className="p-3 rounded-lg border bg-card space-y-2">
                <Label className="text-xs font-semibold text-foreground">
                  Special Instructions / Remarks
                </Label>
                <Textarea
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="e.g. Urgent lab order, anti-reflective coating requested..."
                  className="text-xs min-h-[56px] resize-none"
                  rows={2}
                />
              </div>

              {/* Visibility Switches */}
              <div className="p-3 rounded-lg border bg-card space-y-2">
                <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-primary" /> Section Visibility
                </Label>
                <div className="space-y-1.5">
                  <label className="flex items-center justify-between text-xs cursor-pointer p-1 rounded hover:bg-muted/50">
                    <span>Show Prices & Balance Due</span>
                    <Checkbox
                      checked={showPricing}
                      onCheckedChange={(c) => {
                        setShowPricing(Boolean(c));
                        setPreset("custom");
                      }}
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer p-1 rounded hover:bg-muted/50">
                    <span>Show Prescription (Rx)</span>
                    <Checkbox
                      checked={showRx}
                      onCheckedChange={(c) => {
                        setShowRx(Boolean(c));
                        setPreset("custom");
                      }}
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer p-1 rounded hover:bg-muted/50">
                    <span>Show Customer Phone & Address</span>
                    <Checkbox
                      checked={showCustomerContact}
                      onCheckedChange={(c) => {
                        setShowCustomerContact(Boolean(c));
                        setPreset("custom");
                      }}
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer p-1 rounded hover:bg-muted/50">
                    <span>Show Delivery Schedule Banner</span>
                    <Checkbox
                      checked={showDeliveryTime}
                      onCheckedChange={(c) => {
                        setShowDeliveryTime(Boolean(c));
                        setPreset("custom");
                      }}
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer p-1 rounded hover:bg-muted/50">
                    <span>Show Special Notes Box</span>
                    <Checkbox
                      checked={showNotes}
                      onCheckedChange={(c) => {
                        setShowNotes(Boolean(c));
                        setPreset("custom");
                      }}
                    />
                  </label>
                </div>
              </div>
            </TabsContent>

            {/* TAB 2: ITEMS & PRICING TABLE */}
            <TabsContent
              value="items"
              className="flex-1 overflow-y-auto space-y-3 pr-1.5 mt-0 [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:bg-slate-300 dark:[&::-webkit-scrollbar-thumb]:bg-slate-600 [&::-webkit-scrollbar-thumb]:rounded-full"
            >
              {/* Item selection & quick actions */}
              <div className="flex items-center justify-between bg-card p-2.5 rounded-lg border">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs px-2"
                    onClick={handleSelectAllItems}
                  >
                    Select All
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs px-2"
                    onClick={handleDeselectAllItems}
                  >
                    Deselect All
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1 bg-primary/5 hover:bg-primary/10 text-primary border-primary/20"
                  onClick={addCustomItem}
                >
                  <Plus className="w-3.5 h-3.5" /> Add Custom Item
                </Button>
              </div>

              {/* Items List (Editable) */}
              <div className="space-y-3">
                {customItems.map((item, idx) => {
                  const isChecked = item.selected !== false;
                  return (
                    <div
                      key={item.key || idx}
                      className={`p-3 rounded-lg border text-xs space-y-2 transition-all ${
                        isChecked
                          ? "bg-card border-border shadow-sm"
                          : "bg-muted/30 border-dashed opacity-60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={() => toggleItemSelection(item.key)}
                          />
                          <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-medium">
                            {item.typeLabel}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-foreground">
                            Net: {formatCurrency(item.net)}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            onClick={() => removeCustomItem(item.key)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>

                      {/* Item Title & Specs */}
                      <div className="space-y-1.5">
                        <Input
                          value={item.title}
                          onChange={(e) => updateCustomItem(item.key, { title: e.target.value })}
                          placeholder="Item Name / Title"
                          className="h-7 text-xs font-medium"
                        />
                        <Input
                          value={item.details}
                          onChange={(e) => updateCustomItem(item.key, { details: e.target.value })}
                          placeholder="Specifications / Color / Brand details"
                          className="h-7 text-[11px] text-muted-foreground"
                        />
                      </div>

                      {/* Qty, Price, Discount */}
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t">
                        <div>
                          <Label className="text-[10px] text-muted-foreground">Qty</Label>
                          <Input
                            type="text"
                            value={item.quantity}
                            onChange={(e) =>
                              updateCustomItem(item.key, { quantity: e.target.value })
                            }
                            className="h-7 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <Label className="text-[10px] text-muted-foreground">Price ({getCurrencySymbol()})</Label>
                          <Input
                            type="number"
                            min="0"
                            value={item.price}
                            onChange={(e) =>
                              updateCustomItem(item.key, { price: Number(e.target.value) || 0 })
                            }
                            className="h-7 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <Label className="text-[10px] text-muted-foreground">Disc ({getCurrencySymbol()})</Label>
                          <Input
                            type="number"
                            min="0"
                            value={item.discount}
                            onChange={(e) =>
                              updateCustomItem(item.key, { discount: Number(e.target.value) || 0 })
                            }
                            className="h-7 text-xs font-mono text-amber-600"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Financial Summary Overrides */}
              <div className="p-3.5 rounded-lg border bg-card space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-primary" /> Financial Summary Override
                  </Label>
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer font-medium">
                    <span>Manual Override</span>
                    <Checkbox
                      checked={overrideFinancials}
                      onCheckedChange={(c) => {
                        setOverrideFinancials(Boolean(c));
                        if (c) syncFinancialsFromItems();
                      }}
                    />
                  </label>
                </div>

                {overrideFinancials ? (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] text-muted-foreground">
                      Override figures directly for this print slip without altering the database.
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[10px]">Subtotal ({getCurrencySymbol()})</Label>
                        <Input
                          type="number"
                          value={manualSubtotal}
                          onChange={(e) => setManualSubtotal(e.target.value)}
                          className="h-7 text-xs font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px]">Discount ({getCurrencySymbol()})</Label>
                        <Input
                          type="number"
                          value={manualDiscount}
                          onChange={(e) => setManualDiscount(e.target.value)}
                          className="h-7 text-xs font-mono text-amber-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px]">Total ({getCurrencySymbol()})</Label>
                        <Input
                          type="number"
                          value={manualTotal}
                          onChange={(e) => setManualTotal(e.target.value)}
                          className="h-7 text-xs font-mono font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px]">Advance Paid ({getCurrencySymbol()})</Label>
                        <Input
                          type="number"
                          value={manualAdvance}
                          onChange={(e) => setManualAdvance(e.target.value)}
                          className="h-7 text-xs font-mono text-green-600 font-bold"
                        />
                      </div>
                      <div className="col-span-2 space-y-1">
                        <Label className="text-[10px]">Balance Due ({getCurrencySymbol()})</Label>
                        <Input
                          type="number"
                          value={manualRemaining}
                          onChange={(e) => setManualRemaining(e.target.value)}
                          className="h-7 text-xs font-mono text-red-600 font-bold"
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full h-7 text-xs gap-1.5 mt-1"
                      onClick={syncFinancialsFromItems}
                    >
                      <RotateCcw className="w-3 h-3" /> Recalculate from Active Items
                    </Button>
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground italic">
                    Totals are currently auto-calculated from active items. Enable checkbox above to edit values directly.
                  </p>
                )}
              </div>
            </TabsContent>

            {/* TAB 3: EYE PRESCRIPTION (Rx) */}
            <TabsContent
              value="rx"
              className="flex-1 overflow-y-auto space-y-3 pr-1.5 mt-0 [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:bg-slate-300 dark:[&::-webkit-scrollbar-thumb]:bg-slate-600 [&::-webkit-scrollbar-thumb]:rounded-full"
            >
              <div className="flex items-center justify-between bg-card p-2.5 rounded-lg border">
                <div className="flex items-center gap-2">
                  <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Glasses className="w-3.5 h-3.5 text-primary" /> Optical Prescription (Rx)
                  </Label>
                  <Badge variant="secondary" className="text-[10px]">
                    {customRxList.length} Attached
                  </Badge>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1 bg-primary/5 hover:bg-primary/10 text-primary border-primary/20"
                  onClick={addEmptyRx}
                >
                  <Plus className="w-3.5 h-3.5" /> Add Rx Table
                </Button>
              </div>

              {customRxList.length > 0 ? (
                customRxList.map((rx, idx) => (
                  <div key={rx.key || idx} className="p-3.5 rounded-lg border bg-card space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary">
                        Prescription {customRxList.length > 1 ? `#${idx + 1}` : ""}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-muted-foreground hover:text-destructive"
                        onClick={() => removeRxItem(rx.key)}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[10px]">For Person</Label>
                        <Input
                          value={rx.personName || ""}
                          onChange={(e) => updateRxItem(rx.key, { personName: e.target.value })}
                          placeholder="e.g. Self, Patient"
                          className="h-7 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px]">Rx Date</Label>
                        <Input
                          value={rx.prescriptionDate || ""}
                          onChange={(e) => updateRxItem(rx.key, { prescriptionDate: e.target.value })}
                          placeholder="DD/MM/YYYY"
                          className="h-7 text-xs"
                        />
                      </div>
                    </div>

                    {/* OD (Right Eye) Row */}
                    <div className="space-y-1 pt-1 border-t">
                      <Label className="text-[11px] font-bold text-foreground">OD (Right Eye)</Label>
                      <div className="grid grid-cols-5 gap-1.5">
                        <div>
                          <span className="text-[9px] text-muted-foreground">SPH</span>
                          <Input
                            value={rx.odSph || ""}
                            onChange={(e) => updateRxItem(rx.key, { odSph: e.target.value })}
                            placeholder="0.00"
                            className="h-7 text-xs font-mono px-1.5 text-center"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-muted-foreground">CYL</span>
                          <Input
                            value={rx.odCyl || ""}
                            onChange={(e) => updateRxItem(rx.key, { odCyl: e.target.value })}
                            placeholder="0.00"
                            className="h-7 text-xs font-mono px-1.5 text-center"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-muted-foreground">AXIS</span>
                          <Input
                            value={rx.odAxis || ""}
                            onChange={(e) => updateRxItem(rx.key, { odAxis: e.target.value })}
                            placeholder="180"
                            className="h-7 text-xs font-mono px-1.5 text-center"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-muted-foreground">V/A</span>
                          <Input
                            value={rx.odVa || ""}
                            onChange={(e) => updateRxItem(rx.key, { odVa: e.target.value })}
                            placeholder="6/6"
                            className="h-7 text-xs font-mono px-1.5 text-center"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-muted-foreground">ADD</span>
                          <Input
                            value={rx.odAdd || ""}
                            onChange={(e) => updateRxItem(rx.key, { odAdd: e.target.value })}
                            placeholder="+2.00"
                            className="h-7 text-xs font-mono px-1.5 text-center"
                          />
                        </div>
                      </div>
                    </div>

                    {/* OS (Left Eye) Row */}
                    <div className="space-y-1 pt-1 border-t">
                      <Label className="text-[11px] font-bold text-foreground">OS (Left Eye)</Label>
                      <div className="grid grid-cols-5 gap-1.5">
                        <div>
                          <span className="text-[9px] text-muted-foreground">SPH</span>
                          <Input
                            value={rx.osSph || ""}
                            onChange={(e) => updateRxItem(rx.key, { osSph: e.target.value })}
                            placeholder="0.00"
                            className="h-7 text-xs font-mono px-1.5 text-center"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-muted-foreground">CYL</span>
                          <Input
                            value={rx.osCyl || ""}
                            onChange={(e) => updateRxItem(rx.key, { osCyl: e.target.value })}
                            placeholder="0.00"
                            className="h-7 text-xs font-mono px-1.5 text-center"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-muted-foreground">AXIS</span>
                          <Input
                            value={rx.osAxis || ""}
                            onChange={(e) => updateRxItem(rx.key, { osAxis: e.target.value })}
                            placeholder="180"
                            className="h-7 text-xs font-mono px-1.5 text-center"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-muted-foreground">V/A</span>
                          <Input
                            value={rx.osVa || ""}
                            onChange={(e) => updateRxItem(rx.key, { osVa: e.target.value })}
                            placeholder="6/6"
                            className="h-7 text-xs font-mono px-1.5 text-center"
                          />
                        </div>
                        <div>
                          <span className="text-[9px] text-muted-foreground">ADD</span>
                          <Input
                            value={rx.osAdd || ""}
                            onChange={(e) => updateRxItem(rx.key, { osAdd: e.target.value })}
                            placeholder="+2.00"
                            className="h-7 text-xs font-mono px-1.5 text-center"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Measurements */}
                    <div className="grid grid-cols-3 gap-2 pt-1 border-t">
                      <div>
                        <Label className="text-[10px]">PD (Distance)</Label>
                        <Input
                          value={rx.pd || ""}
                          onChange={(e) => updateRxItem(rx.key, { pd: e.target.value })}
                          placeholder="62 mm"
                          className="h-7 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">Near PD</Label>
                        <Input
                          value={rx.nearPd || ""}
                          onChange={(e) => updateRxItem(rx.key, { nearPd: e.target.value })}
                          placeholder="59 mm"
                          className="h-7 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <Label className="text-[10px]">Prism</Label>
                        <Input
                          value={rx.prism || ""}
                          onChange={(e) => updateRxItem(rx.key, { prism: e.target.value })}
                          placeholder="—"
                          className="h-7 text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-[10px]">Remarks / Lab Rx Note</Label>
                      <Input
                        value={rx.remarks || ""}
                        onChange={(e) => updateRxItem(rx.key, { remarks: e.target.value })}
                        placeholder="e.g. Bifocal D-segment, High Index"
                        className="h-7 text-xs"
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center rounded-lg border border-dashed bg-card space-y-2">
                  <Glasses className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
                  <p className="text-xs text-muted-foreground">
                    No prescription is currently linked to this order slip.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={addEmptyRx}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Prescription Details
                  </Button>
                </div>
              )}
            </TabsContent>

            {/* TAB 4: HEADER & FOOTER (BRANDING) */}
            <TabsContent
              value="branding"
              className="flex-1 overflow-y-auto space-y-3 pr-1.5 mt-0 [scrollbar-gutter:stable] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:bg-slate-300 dark:[&::-webkit-scrollbar-thumb]:bg-slate-600 [&::-webkit-scrollbar-thumb]:rounded-full"
            >
              {/* Store Header Details */}
              <div className="p-3.5 rounded-lg border bg-card space-y-2.5">
                <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-primary" /> Store Header Information
                </Label>
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Store Name / Header</Label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="OPTICAL MANAGEMENT SYSTEM"
                    className="h-8 text-xs font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Tagline</Label>
                  <Input
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="Eye Care & Optical Solutions"
                    className="h-8 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] text-muted-foreground">Shop Phone</Label>
                    <Input
                      value={shopPhone}
                      onChange={(e) => setShopPhone(e.target.value)}
                      placeholder="e.g. 0300-1234567"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] text-muted-foreground">Shop Address</Label>
                    <Input
                      value={shopAddress}
                      onChange={(e) => setShopAddress(e.target.value)}
                      placeholder="Branch / Street"
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Footer Policies & Disclaimers */}
              <div className="p-3.5 rounded-lg border bg-card space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-primary" /> Footer Policy & Terms
                  </Label>
                  <span className="text-[10px] text-muted-foreground">Presets</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] px-2"
                    onClick={() => setQuickFooter("pickup")}
                  >
                    Pickup Policy
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] px-2"
                    onClick={() => setQuickFooter("noreturn")}
                  >
                    Custom Lens Policy
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[10px] px-2"
                    onClick={() => setQuickFooter("warranty")}
                  >
                    Warranty
                  </Button>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">Thank You Message</Label>
                  <Input
                    value={footerMessage}
                    onChange={(e) => setFooterMessage(e.target.value)}
                    placeholder="Thank you for choosing Optical Management System!"
                    className="h-8 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] text-muted-foreground">
                    Terms & Conditions / Disclaimer Text
                  </Label>
                  <Textarea
                    value={footerDisclaimer}
                    onChange={(e) => setFooterDisclaimer(e.target.value)}
                    placeholder="Policy notes on collection, warranty, etc."
                    className="text-xs min-h-[50px] resize-none"
                    rows={2}
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right Column: Live Print Preview */}
        <div className="flex-1 min-w-0 flex flex-col min-h-0 bg-muted/20 border-l overflow-hidden">
          {/* Top Sticky Toolbar for Preview Controls */}
          <div className="px-4 py-2.5 border-b bg-background/95 backdrop-blur shrink-0 flex items-center justify-between gap-3">
            {/* Left: Heading & Format Switcher */}
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-primary" /> Live Preview
              </span>
              <div className="inline-flex items-center rounded-md border p-0.5 bg-muted/40">
                <button
                  type="button"
                  onClick={() => setLayout("standard")}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-all cursor-pointer ${
                    layout === "standard"
                      ? "bg-background text-foreground shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Standard A4
                </button>
                <button
                  type="button"
                  onClick={() => setLayout("thermal")}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-all cursor-pointer ${
                    layout === "thermal"
                      ? "bg-background text-foreground shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  80mm Thermal
                </button>
              </div>
            </div>

            {/* Right: Preview status */}
            <div className="text-xs text-muted-foreground font-medium hidden sm:block">
              Full Receipt View
            </div>
          </div>

          {/* Dedicated Scroll Viewport with Scrollbar identical to the left side */}
          <div
            className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 pb-28 pr-1.5 [scrollbar-gutter:stable]
                       [&::-webkit-scrollbar]:w-2
                       [&::-webkit-scrollbar-thumb]:bg-slate-300
                       dark:[&::-webkit-scrollbar-thumb]:bg-slate-600
                       [&::-webkit-scrollbar-thumb]:rounded-full"
          >
            {/* Full Paper Sheet Preview Container */}
            <div
              className={`mx-auto w-full ${
                layout === "thermal" ? "max-w-[420px]" : "max-w-[800px]"
              } bg-white text-black shadow-xl rounded-md border border-slate-300 ring-1 ring-black/5 overflow-hidden my-2`}
            >
              <div ref={previewRef}>
                <InvoiceTemplate
                  order={order}
                  customer={customer}
                  items={items}
                  extras={extras}
                  prescriptions={prescriptions}
                  prescription={prescription}
                  options={printOptions}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Footer */}
      <DialogFooter className="px-6 py-3 border-t shrink-0 bg-background flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground text-center sm:text-left">
          All modifications here apply exclusively to this print slip and will not alter your saved order records.
        </p>
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            size="sm"
            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
            onClick={handlePrintSlip}
          >
            <Printer className="w-4 h-4" /> Print Order Slip
          </Button>
        </div>
      </DialogFooter>
    </DialogContent>
  );
}

export function PrintOrderDialog({
  open,
  onOpenChange,
  ...props
}: PrintOrderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <PrintOrderDialogInner
          onOpenChange={onOpenChange}
          {...props}
        />
      )}
    </Dialog>
  );
}
