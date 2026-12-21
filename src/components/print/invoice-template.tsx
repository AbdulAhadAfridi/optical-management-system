"use client";

import { formatCurrency, formatDate, parseQuantityMultiplier } from "@/lib/utils";

export interface PrintableItem {
  key: string;
  itemType: string;
  typeLabel: string;
  title: string;
  details: string;
  quantity: number | string;
  price: number;
  discount: number;
  net: number;
  selected?: boolean;
}

export interface PrintableRx {
  key: string;
  personName?: string;
  prescriptionDate?: string;
  odSph?: string;
  odCyl?: string;
  odAxis?: string;
  odVa?: string;
  odAdd?: string;
  osSph?: string;
  osCyl?: string;
  osAxis?: string;
  osVa?: string;
  osAdd?: string;
  pd?: string;
  nearPd?: string;
  prism?: string;
  remarks?: string;
}

export interface FinancialOverrides {
  subtotal?: number;
  discount?: number;
  total?: number;
  advance?: number;
  remaining?: number;
}

export interface PrintOptions {
  title?: string;
  subtitle?: string;
  tagline?: string;
  shopPhone?: string;
  shopAddress?: string;
  deliveryDateTime?: string;
  customNotes?: string;
  footerMessage?: string;
  footerDisclaimer?: string;
  showPricing?: boolean;
  showRx?: boolean;
  showCustomerContact?: boolean;
  showDeliveryTime?: boolean;
  showNotes?: boolean;
  selectedItemKeys?: string[];
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  customItems?: PrintableItem[];
  customRxList?: PrintableRx[];
  financialOverrides?: FinancialOverrides;
  layout?: "standard" | "thermal";
}

type OrderData = Record<string, unknown>;
type CustomerData = Record<string, unknown>;

export function getPrintableItems(
  order: OrderData,
  items: OrderData[] = [],
  extras: OrderData[] = []
): PrintableItem[] {
  const result: PrintableItem[] = [];
  const hasMultiItems = items.length > 0 || extras.length > 0;

  if (hasMultiItems) {
    items.forEach((it, idx) => {
      const qtyDisplay = String(it.quantity || "1");
      const qtyMultiplier = parseQuantityMultiplier(it.quantity);
      const price = Number(it.price || 0);
      const disc = Number(it.discount || 0);
      const net = Math.max(0, price * qtyMultiplier - disc);
      const itemType = String(it.itemType || "");
      const typeLabel =
        itemType === "frame"
          ? "Frame"
          : itemType === "lens"
          ? "Lens"
          : itemType === "contact_lens"
          ? "Contact Lens"
          : itemType === "cosmetic_lens"
          ? "Cosmetic Lens"
          : "Item";

      let details = "";
      let title = typeLabel;
      if (itemType === "frame") {
        title = String(it.brand || "Frame");
        details = [it.brand, it.model, it.color, it.size].filter(Boolean).join(" • ");
      } else if (itemType === "lens") {
        title = String(it.itemTypeDetail || it.material || "Lens");
        details = [it.material, it.itemTypeDetail, it.lensIndex].filter(Boolean).join(" • ");
      } else {
        title = String(it.brand || typeLabel);
        details = [it.brand, it.color, it.power].filter(Boolean).join(" • ");
      }

      result.push({
        key: `item_${it.id ?? idx}`,
        itemType,
        typeLabel,
        title,
        details: details || "—",
        quantity: qtyDisplay,
        price,
        discount: disc,
        net,
        selected: true,
      });
    });

    extras.forEach((ex, idx) => {
      const qty = Number(ex.quantity || 1);
      const price = Number(ex.price || 0);
      const disc = Number(ex.discount || 0);
      const net = Math.max(0, price * qty - disc);
      result.push({
        key: `extra_${ex.id ?? idx}`,
        itemType: "extra",
        typeLabel: "Extra",
        title: String(ex.name || "Extra Item"),
        details: String(ex.name || "Extra Item"),
        quantity: qty,
        price,
        discount: disc,
        net,
        selected: true,
      });
    });
  } else {
    // Legacy single-item order
    if (Number(order.framePrice || 0) > 0 || order.frameBrand) {
      const p = Number(order.framePrice || 0);
      const d = Number(order.frameDiscount || 0);
      result.push({
        key: "legacy_frame",
        itemType: "frame",
        typeLabel: "Frame",
        title: String(order.frameBrand || "Frame"),
        details:
          [order.frameBrand, order.frameModel, order.frameColor, order.frameSize]
            .filter(Boolean)
            .join(" • ") || "—",
        quantity: 1,
        price: p,
        discount: d,
        net: Math.max(0, p - d),
        selected: true,
      });
    }

    if (Number(order.lensPrice || 0) > 0 || order.lensMaterial) {
      const p = Number(order.lensPrice || 0);
      const d = Number(order.lensDiscount || 0);
      result.push({
        key: "legacy_lens",
        itemType: "lens",
        typeLabel: "Lens",
        title: String(order.lensType || "Lens"),
        details:
          [order.lensMaterial, order.lensType, order.lensIndex]
            .filter(Boolean)
            .join(" • ") || "—",
        quantity: 1,
        price: p,
        discount: d,
        net: Math.max(0, p - d),
        selected: true,
      });
    }

    if (Number(order.contactLensPrice || 0) > 0 || order.contactLensBrand) {
      const p = Number(order.contactLensPrice || 0);
      const d = Number(order.contactLensDiscount || 0);
      result.push({
        key: "legacy_contact",
        itemType: "contact_lens",
        typeLabel: "Contact Lens",
        title: String(order.contactLensBrand || "Contact Lens"),
        details:
          [order.contactLensBrand, order.contactLensColor, order.contactLensPower]
            .filter(Boolean)
            .join(" • ") || "—",
        quantity: 1,
        price: p,
        discount: d,
        net: Math.max(0, p - d),
        selected: true,
      });
    }

    if (Number(order.cosmeticLensPrice || 0) > 0 || order.cosmeticLensBrand) {
      const p = Number(order.cosmeticLensPrice || 0);
      const d = Number(order.cosmeticLensDiscount || 0);
      result.push({
        key: "legacy_cosmetic",
        itemType: "cosmetic_lens",
        typeLabel: "Cosmetic Lens",
        title: String(order.cosmeticLensBrand || "Cosmetic Lens"),
        details:
          [order.cosmeticLensBrand, order.cosmeticLensColor, order.cosmeticLensPower]
            .filter(Boolean)
            .join(" • ") || "—",
        quantity: 1,
        price: p,
        discount: d,
        net: Math.max(0, p - d),
        selected: true,
      });
    }
  }

  return result;
}

export function getInitialRxList(
  prescriptions: OrderData[] = [],
  prescription: OrderData | null = null
): PrintableRx[] {
  if (prescriptions.length > 0) {
    return prescriptions.map((rx, idx) => ({
      key: `rx_${rx.id ?? idx}`,
      personName: rx.personName ? String(rx.personName) : "",
      prescriptionDate: rx.prescriptionDate ? String(rx.prescriptionDate) : "",
      odSph: rx.odSph ? String(rx.odSph) : "",
      odCyl: rx.odCyl ? String(rx.odCyl) : "",
      odAxis: rx.odAxis ? String(rx.odAxis) : "",
      odVa: rx.odVa ? String(rx.odVa) : "",
      odAdd: rx.odAdd ? String(rx.odAdd) : "",
      osSph: rx.osSph ? String(rx.osSph) : "",
      osCyl: rx.osCyl ? String(rx.osCyl) : "",
      osAxis: rx.osAxis ? String(rx.osAxis) : "",
      osVa: rx.osVa ? String(rx.osVa) : "",
      osAdd: rx.osAdd ? String(rx.osAdd) : "",
      pd: rx.pd ? String(rx.pd) : "",
      nearPd: rx.nearPd ? String(rx.nearPd) : "",
      prism: rx.prism ? String(rx.prism) : "",
      remarks: rx.remarks ? String(rx.remarks) : "",
    }));
  }
  if (prescription) {
    return [
      {
        key: "rx_legacy",
        personName: prescription.personName ? String(prescription.personName) : "",
        prescriptionDate: prescription.prescriptionDate ? String(prescription.prescriptionDate) : "",
        odSph: prescription.odSph ? String(prescription.odSph) : "",
        odCyl: prescription.odCyl ? String(prescription.odCyl) : "",
        odAxis: prescription.odAxis ? String(prescription.odAxis) : "",
        odVa: prescription.odVa ? String(prescription.odVa) : "",
        odAdd: prescription.odAdd ? String(prescription.odAdd) : "",
        osSph: prescription.osSph ? String(prescription.osSph) : "",
        osCyl: prescription.osCyl ? String(prescription.osCyl) : "",
        osAxis: prescription.osAxis ? String(prescription.osAxis) : "",
        osVa: prescription.osVa ? String(prescription.osVa) : "",
        osAdd: prescription.osAdd ? String(prescription.osAdd) : "",
        pd: prescription.pd ? String(prescription.pd) : "",
        nearPd: prescription.nearPd ? String(prescription.nearPd) : "",
        prism: prescription.prism ? String(prescription.prism) : "",
        remarks: prescription.remarks ? String(prescription.remarks) : "",
      },
    ];
  }
  return [];
}

export function InvoiceTemplate({
  order,
  customer,
  items = [],
  extras = [],
  prescriptions = [],
  prescription = null,
  options = {},
}: {
  order: OrderData;
  customer: CustomerData | null;
  items?: OrderData[];
  extras?: OrderData[];
  prescriptions?: OrderData[];
  prescription?: OrderData | null;
  options?: PrintOptions;
}) {
  const showPricing = options.showPricing !== false;
  const showRx = options.showRx !== false;
  const showCustomerContact = options.showCustomerContact !== false;
  const showDeliveryTime = options.showDeliveryTime !== false && Boolean(options.deliveryDateTime);
  const showNotes = options.showNotes !== false && Boolean(options.customNotes);

  // Customer info overrides
  const displayCustomerName =
    options.customerName !== undefined
      ? options.customerName
      : customer
      ? String(customer.fullName)
      : "Walk-in Customer";

  const displayCustomerPhone =
    options.customerPhone !== undefined
      ? options.customerPhone
      : customer?.phone
      ? String(customer.phone)
      : "";

  const displayCustomerAddress =
    options.customerAddress !== undefined
      ? options.customerAddress
      : customer?.address
      ? String(customer.address)
      : "";

  // Items: use customized items array if provided, otherwise compute from raw props
  let displayedItems: PrintableItem[] = [];
  if (options.customItems && options.customItems.length > 0) {
    displayedItems = options.customItems.filter((it) => it.selected !== false);
  } else {
    const rawItems = getPrintableItems(order, items, extras);
    displayedItems = options.selectedItemKeys
      ? rawItems.filter((it) => options.selectedItemKeys?.includes(it.key))
      : rawItems;
  }

  // Prescriptions: use customized Rx list if provided
  const rxList: PrintableRx[] =
    options.customRxList !== undefined
      ? options.customRxList
      : getInitialRxList(prescriptions, prescription);

  // Financial calculations
  const calcSubtotal = displayedItems.reduce((acc, it) => acc + it.price * parseQuantityMultiplier(it.quantity), 0);
  const calcDiscount = displayedItems.reduce((acc, it) => acc + it.discount, 0);
  const calcTotal = displayedItems.reduce((acc, it) => acc + it.net, 0);
  const calcAdvance = Math.min(calcTotal, Number(order.advance || 0));

  const displaySubtotal =
    options.financialOverrides?.subtotal !== undefined
      ? options.financialOverrides.subtotal
      : calcSubtotal;

  const displayDiscount =
    options.financialOverrides?.discount !== undefined
      ? options.financialOverrides.discount
      : calcDiscount;

  const displayTotal =
    options.financialOverrides?.total !== undefined
      ? options.financialOverrides.total
      : calcTotal;

  const displayAdvance =
    options.financialOverrides?.advance !== undefined
      ? options.financialOverrides.advance
      : calcAdvance;

  const displayRemaining =
    options.financialOverrides?.remaining !== undefined
      ? options.financialOverrides.remaining
      : Math.max(0, displayTotal - displayAdvance);

  const shopHeaderContact = [
    options.shopPhone ? `Phone: ${options.shopPhone}` : null,
    options.shopAddress || null,
  ]
    .filter(Boolean)
    .join(" • ");

  const isThermal = options.layout === "thermal";

  return (
    <div
      className={`print-content bg-white text-black ${
        isThermal ? "p-5 max-w-[420px] text-xs leading-tight" : "p-8 max-w-[800px] text-sm"
      } mx-auto font-sans transition-all`}
    >
      {/* Header */}
      <div
        className={`text-center ${
          isThermal ? "border-b-2 border-dashed border-black pb-3 mb-3" : "border-b-2 border-black pb-4 mb-4"
        }`}
      >
        <h1
          className={`${
            isThermal ? "text-xl font-bold tracking-tight" : "text-2xl font-bold tracking-wide"
          }`}
        >
          {options.title || "OPTICAL MANAGEMENT SYSTEM"}
        </h1>
        <p className="text-xs text-gray-600 mt-0.5">
          {options.tagline || "Eye Care & Optical Solutions"}
        </p>
        {shopHeaderContact ? (
          <p className="text-[11px] text-gray-500 mt-0.5">{shopHeaderContact}</p>
        ) : null}
        {options.subtitle ? (
          <div className="mt-2">
            <span
              className={`inline-block ${
                isThermal ? "px-2 py-0.5 text-[10px]" : "px-3 py-1 text-xs"
              } font-bold uppercase tracking-wider border border-black rounded`}
            >
              {options.subtitle}
            </span>
          </div>
        ) : null}
      </div>

      {/* Invoice Info & Bill To */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wide">Bill To:</p>
          <p className="font-semibold text-base">{displayCustomerName || "—"}</p>
          {showCustomerContact && displayCustomerPhone ? (
            <p className="text-xs text-gray-700">Phone: {displayCustomerPhone}</p>
          ) : null}
          {showCustomerContact && displayCustomerAddress ? (
            <p className="text-xs text-gray-700">Address: {displayCustomerAddress}</p>
          ) : null}
        </div>
        <div className="text-right">
          <p className="font-bold text-sm">Order #: {String(order.orderNumber)}</p>
          <p className="text-xs text-gray-700">Date: {formatDate(String(order.createdAt))}</p>
          <p className="text-xs text-gray-700">
            Status: <span className="font-semibold uppercase">{String(order.status || "PENDING")}</span>
          </p>
        </div>
      </div>

      {/* Prominent Promised Delivery Date & Time */}
      {showDeliveryTime && (
        <div className="border-2 border-black rounded p-3 mb-6 bg-gray-50 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-700">
              Promised Delivery Date & Time:
            </span>
            <p className="text-base font-bold text-black mt-0.5">{options.deliveryDateTime}</p>
          </div>
          <div className="text-right">
            <span className="inline-block px-2.5 py-1 text-[11px] font-bold border border-black rounded bg-white">
              DELIVERY SCHEDULE
            </span>
          </div>
        </div>
      )}

      {/* Items Table */}
      <div className="mb-6">
        <table className="w-full border-collapse border border-gray-300">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 p-2 text-left text-xs font-semibold w-24">Item</th>
              <th className="border border-gray-300 p-2 text-left text-xs font-semibold">Specifications / Details</th>
              <th className="border border-gray-300 p-2 text-center text-xs font-semibold w-14">Qty</th>
              {showPricing && (
                <>
                  <th className="border border-gray-300 p-2 text-right text-xs font-semibold w-24">Price</th>
                  <th className="border border-gray-300 p-2 text-right text-xs font-semibold w-20">Disc.</th>
                  <th className="border border-gray-300 p-2 text-right text-xs font-semibold w-24">Net</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {displayedItems.length > 0 ? (
              displayedItems.map((it, idx) => (
                <tr key={it.key || idx}>
                  <td className="border border-gray-300 p-2 text-xs font-medium">{it.typeLabel}</td>
                  <td className="border border-gray-300 p-2 text-xs">
                    <div className="font-medium text-black">{it.title}</div>
                    {it.details && it.details !== it.title ? (
                      <div className="text-[11px] text-gray-600 mt-0.5">{it.details}</div>
                    ) : null}
                  </td>
                  <td className="border border-gray-300 p-2 text-xs text-center font-mono">{it.quantity}</td>
                  {showPricing && (
                    <>
                      <td className="border border-gray-300 p-2 text-xs text-right font-mono">
                        {formatCurrency(it.price)}
                      </td>
                      <td className="border border-gray-300 p-2 text-xs text-right font-mono">
                        {it.discount > 0 ? formatCurrency(it.discount) : "—"}
                      </td>
                      <td className="border border-gray-300 p-2 text-xs text-right font-mono font-medium">
                        {formatCurrency(it.net)}
                      </td>
                    </>
                  )}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={showPricing ? 6 : 3}
                  className="border border-gray-300 p-4 text-center text-xs text-gray-500 italic"
                >
                  No items selected for this slip.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Optical Prescriptions (Rx) Section */}
      {showRx && rxList.length > 0 && (
        <div className="mb-6 space-y-4">
          {rxList.map((rx, idx) => (
            <div key={rx.key || `rx-${idx}`} className="border border-gray-300 rounded p-3">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold uppercase tracking-wider">
                  Prescription {rxList.length > 1 ? `#${idx + 1}` : ""}
                  {Boolean(rx.personName) ? ` (${String(rx.personName)})` : ""}
                </span>
                {rx.prescriptionDate ? (
                  <span className="text-[11px] text-gray-600">Date: {String(rx.prescriptionDate)}</span>
                ) : null}
              </div>

              <table className="w-full border-collapse border border-gray-300 mb-2">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 p-1.5 text-left text-xs font-bold w-16">EYE</th>
                    <th className="border border-gray-300 p-1.5 text-center text-xs font-bold">SPH</th>
                    <th className="border border-gray-300 p-1.5 text-center text-xs font-bold">CYL</th>
                    <th className="border border-gray-300 p-1.5 text-center text-xs font-bold">AXIS</th>
                    <th className="border border-gray-300 p-1.5 text-center text-xs font-bold">V/A</th>
                    <th className="border border-gray-300 p-1.5 text-center text-xs font-bold">ADD</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-gray-300 p-1.5 text-xs font-bold">OD (R)</td>
                    <td className="border border-gray-300 p-1.5 text-center text-xs font-mono">{String(rx.odSph || "—")}</td>
                    <td className="border border-gray-300 p-1.5 text-center text-xs font-mono">{String(rx.odCyl || "—")}</td>
                    <td className="border border-gray-300 p-1.5 text-center text-xs font-mono">{String(rx.odAxis || "—")}</td>
                    <td className="border border-gray-300 p-1.5 text-center text-xs font-mono">{String(rx.odVa || "—")}</td>
                    <td className="border border-gray-300 p-1.5 text-center text-xs font-mono">{String(rx.odAdd || "—")}</td>
                  </tr>
                  <tr>
                    <td className="border border-gray-300 p-1.5 text-xs font-bold">OS (L)</td>
                    <td className="border border-gray-300 p-1.5 text-center text-xs font-mono">{String(rx.osSph || "—")}</td>
                    <td className="border border-gray-300 p-1.5 text-center text-xs font-mono">{String(rx.osCyl || "—")}</td>
                    <td className="border border-gray-300 p-1.5 text-center text-xs font-mono">{String(rx.osAxis || "—")}</td>
                    <td className="border border-gray-300 p-1.5 text-center text-xs font-mono">{String(rx.osVa || "—")}</td>
                    <td className="border border-gray-300 p-1.5 text-center text-xs font-mono">{String(rx.osAdd || "—")}</td>
                  </tr>
                </tbody>
              </table>

              <div className="grid grid-cols-3 gap-2 text-xs text-gray-700">
                {Boolean(rx.pd) && (
                  <div>
                    <span className="text-gray-500 font-medium">PD: </span>
                    <span className="font-mono font-semibold">{String(rx.pd)}</span>
                  </div>
                )}
                {Boolean(rx.nearPd) && (
                  <div>
                    <span className="text-gray-500 font-medium">Near PD: </span>
                    <span className="font-mono font-semibold">{String(rx.nearPd)}</span>
                  </div>
                )}
                {Boolean(rx.prism) && (
                  <div>
                    <span className="text-gray-500 font-medium">Prism: </span>
                    <span className="font-mono font-semibold">{String(rx.prism)}</span>
                  </div>
                )}
              </div>
              {Boolean(rx.remarks) && (
                <div className="mt-1 text-xs text-gray-600">
                  <span className="font-semibold">Rx Note: </span>
                  {String(rx.remarks)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Special Instructions / Notes Section */}
      {showNotes && (
        <div className="border border-gray-400 rounded p-3 mb-6 bg-gray-50">
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
            Special Instructions / Notes:
          </p>
          <p className="text-xs whitespace-pre-wrap text-black">{options.customNotes}</p>
        </div>
      )}

      {/* Financial Totals OR Workshop Sign-off */}
      {showPricing ? (
        <div className="flex justify-end mb-6">
          <div className="w-64 space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-gray-600">Subtotal</span>
              <span className="font-mono">{formatCurrency(displaySubtotal)}</span>
            </div>
            {displayDiscount > 0 && (
              <div className="flex justify-between text-xs text-amber-700">
                <span>Discount</span>
                <span className="font-mono">-{formatCurrency(displayDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold border-t border-gray-300 pt-1 text-sm">
              <span>Total</span>
              <span className="font-mono">{formatCurrency(displayTotal)}</span>
            </div>
            <div className="flex justify-between text-xs text-green-700">
              <span>Advance Paid</span>
              <span className="font-mono">{formatCurrency(displayAdvance)}</span>
            </div>
            {displayRemaining > 0 ? (
              <div className="flex justify-between font-bold text-red-600 border-t border-gray-300 pt-1">
                <span>Balance Due</span>
                <span className="font-mono">{formatCurrency(displayRemaining)}</span>
              </div>
            ) : (
              <div className="flex justify-between font-semibold text-green-700 border-t border-gray-300 pt-1 text-xs">
                <span>Payment Status</span>
                <span>Fully Paid</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="border-t-2 border-black pt-4 mb-6 flex justify-between items-end text-xs text-gray-700">
          <div>
            <p className="font-bold text-black uppercase tracking-wide">Workshop / Lab Job Copy</p>
            <p className="text-gray-500 mt-0.5">Please inspect prescription and frame alignment before final delivery.</p>
          </div>
          <div className="text-right">
            <div className="border-b border-black w-44 inline-block mb-1"></div>
            <p className="text-[11px] text-gray-600">Lab Technician / QC Sign</p>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="text-center text-xs text-gray-500 border-t border-gray-300 pt-4 space-y-1">
        <p className="font-medium text-gray-700">
          {options.footerMessage || "Thank you for choosing Optical Management System!"}
        </p>
        <p className="text-[11px] text-gray-500">
          {options.footerDisclaimer || "Eye Care & Optical Solutions • Computer-generated Document"}
        </p>
      </div>
    </div>
  );
}
