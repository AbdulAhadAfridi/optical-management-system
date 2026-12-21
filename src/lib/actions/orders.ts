"use server";

import { db, dbPool } from "@/lib/db";
import { orders, payments, customers, frames, orderItems, orderPrescriptions, orderExtras } from "@/lib/db/schema";
import { createOrderSchema, updateOrderSchema, createPaymentSchema } from "@/lib/validations";
import { generateOrderNumber, generatePaymentId, parseQuantityMultiplier } from "@/lib/utils";
import { eq, desc, and, sql, ilike, or, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { logActivity } from "./activity-logs";
import { requireAuth, validateId } from "@/lib/auth-guard";
import { DEFAULT_PRESCRIPTION_SOURCE } from "@/lib/constants";
import crypto from "crypto";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

type QueryRows<T = Record<string, unknown>> = { rows?: T[] } & T[];

function getFirstRow<T = Record<string, unknown>>(result: unknown): T | undefined {
  const r = result as QueryRows<T> | undefined;
  return r?.rows?.[0] ?? (Array.isArray(r) ? r[0] : undefined);
}

function getRows<T = Record<string, unknown>>(result: unknown): T[] {
  const r = result as QueryRows<T> | undefined;
  if (r?.rows && Array.isArray(r.rows)) return r.rows;
  if (Array.isArray(r)) return r;
  return [];
}

// ─── Orders ────────────────────────────────────────────────────────

export async function getOrders(options?: {
  search?: string;
  status?: string;
}): Promise<ActionResult<typeof orders.$inferSelect[]>> {
  try {
    await requireAuth();
    const conditions = [];

    if (options?.search) {
      const searchTerm = `%${String(options.search).slice(0, 100)}%`;
      conditions.push(
        or(
          ilike(orders.orderNumber, searchTerm),
          ilike(orders.frameBrand, searchTerm)
        )!
      );
    }

    if (options?.status && options.status !== "all") {
      conditions.push(eq(orders.status, options.status));
    }

    const result = await db
      .select()
      .from(orders)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(orders.createdAt))
      .limit(200);

    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch orders:", error);
    return { success: false, error: "Failed to fetch orders" };
  }
}

export async function createOrder(
  input: unknown
): Promise<ActionResult<typeof orders.$inferSelect>> {
  try {
    await requireAuth();

    const parsed = createOrderSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    // Server-side financial validation: ensure no negative totals
    const total = Math.max(0, Number(parsed.data.total || 0));
    const advance = Math.max(0, Math.min(Number(parsed.data.advance || 0), total));
    const amountReceived = Math.max(0, Number(parsed.data.amountReceived || 0));
    const remaining = Math.max(0, total - amountReceived);

    // Generate order number (use MAX sequence from existing order_numbers to avoid collisions after deletions)
    const [seqResult] = await db
      .select({ maxSeq: sql<number>`coalesce(max(cast(substring(order_number from '[0-9]+$') as integer)), 0)` })
      .from(orders);
    const orderNumber = generateOrderNumber((seqResult?.maxSeq || 0) + 1);

    const [newOrder] = await db
      .insert(orders)
      .values({
        orderNumber,
        ...parsed.data,
        framePrice: String(Math.max(0, Number(parsed.data.framePrice || 0))),
        frameDiscount: String(Math.max(0, Number(parsed.data.frameDiscount || 0))),
        lensPrice: String(Math.max(0, Number(parsed.data.lensPrice || 0))),
        lensDiscount: String(Math.max(0, Number(parsed.data.lensDiscount || 0))),
        contactLensPrice: String(Math.max(0, Number(parsed.data.contactLensPrice || 0))),
        contactLensDiscount: String(Math.max(0, Number(parsed.data.contactLensDiscount || 0))),
        cosmeticLensPrice: String(Math.max(0, Number(parsed.data.cosmeticLensPrice || 0))),
        cosmeticLensDiscount: String(Math.max(0, Number(parsed.data.cosmeticLensDiscount || 0))),
        subtotal: String(Math.max(0, Number(parsed.data.subtotal || 0))),
        discount: String(Math.max(0, Number(parsed.data.discount || 0))),
        total: String(total),
        advance: String(advance),
        amountReceived: String(amountReceived),
        remaining: String(remaining),
      })
      .returning();

    revalidatePath("/orders");
    revalidatePath("/");

    // Auto-deduct frame inventory if a frame from inventory was selected
    if (parsed.data.frameId) {
      const [frame] = await db
        .select({ id: frames.id, quantity: frames.quantity })
        .from(frames)
        .where(eq(frames.id, parsed.data.frameId))
        .limit(1);
      if (frame && frame.quantity > 0) {
        const newQty = frame.quantity - 1;
        await db.update(frames).set({
          quantity: newQty,
          status: newQty === 0 ? "sold" : "available",
          updatedAt: new Date(),
        }).where(eq(frames.id, frame.id));
      }
      revalidatePath("/frames");
    }

    await logActivity({ action: "Created order", entityType: "order", entityId: newOrder.id, details: { orderNumber } });

    return { success: true, data: newOrder };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create order:", error);
    return { success: false, error: "Failed to create order" };
  }
}

export async function updateOrder(
  id: number,
  input: unknown
): Promise<ActionResult<typeof orders.$inferSelect>> {
  try {
    await requireAuth();
    const validId = validateId(id);

    const parsed = updateOrderSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const data = parsed.data;
    const updateValues: Record<string, unknown> = { updatedAt: new Date() };

    // String fields
    const stringFields = [
      "frameBrand", "frameModel", "frameType", "frameColor", "frameMaterial", "frameSize",
      "lensMaterial", "lensType", "lensIndex",
      "contactLensBrand", "contactLensColor", "contactLensPower",
      "cosmeticLensBrand", "cosmeticLensColor", "cosmeticLensPower",
      "paymentMethod", "status", "notes",
    ] as const;
    for (const f of stringFields) {
      if (f in data) updateValues[f] = (data as Record<string, unknown>)[f];
    }

    // Numeric fields (need to be stored as strings, enforce non-negative)
    const numericFields = [
      "framePrice", "frameDiscount", "lensPrice", "lensDiscount",
      "contactLensPrice", "contactLensDiscount", "cosmeticLensPrice", "cosmeticLensDiscount",
      "subtotal", "discount", "total", "advance", "amountReceived", "remaining",
    ] as const;
    for (const f of numericFields) {
      if (f in data) updateValues[f] = String(Math.max(0, Number((data as Record<string, unknown>)[f] || 0)));
    }

    // Relation IDs
    if ("customerId" in data) updateValues.customerId = data.customerId;
    if ("familyMemberId" in data) updateValues.familyMemberId = data.familyMemberId;
    if ("prescriptionId" in data) updateValues.prescriptionId = data.prescriptionId;
    if ("lensFeatures" in data) updateValues.lensFeatures = data.lensFeatures;

    const [updated] = await db
      .update(orders)
      .set(updateValues)
      .where(eq(orders.id, validId))
      .returning();

    revalidatePath("/orders");
    revalidatePath("/reports");
    revalidatePath("/");

    await logActivity({ action: "Updated order", entityType: "order", entityId: validId });

    return { success: true, data: updated };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update order:", error);
    return { success: false, error: "Failed to update order" };
  }
}

export async function updateOrderStatus(
  id: number,
  status: "pending" | "proceed" | "ready" | "delivered",
  deliveryOption?: "payment_received" | "payment_due"
): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(id);

    // Validate status is one of allowed values
    const allowedStatuses = ["pending", "proceed", "ready", "delivered"];
    if (!allowedStatuses.includes(status)) {
      return { success: false, error: "Invalid status" };
    }

    // Enforce one-way status flow: pending → proceed → ready → delivered
    const STATUS_ORDER: Record<string, number> = { pending: 0, proceed: 1, ready: 2, delivered: 3 };
    const [currentOrder] = await db
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, validId))
      .limit(1);
    if (!currentOrder) {
      return { success: false, error: "Order not found" };
    }
    const currentRank = STATUS_ORDER[currentOrder.status] ?? 0;
    const newRank = STATUS_ORDER[status] ?? 0;
    if (newRank <= currentRank) {
      return { success: false, error: `Cannot change status from "${currentOrder.status}" back to "${status}"` };
    }

    if (status === "delivered") {
      const option = deliveryOption || "payment_received";

      if (option === "payment_received") {
        // Delivered — Payment Received: transactional with locking
        await dbPool.transaction(async (tx) => {
          // Lock the order row
          const orderResult = await tx.execute(
            sql`SELECT * FROM orders WHERE id = ${validId} FOR UPDATE`
          );
          const order = getFirstRow<{
            id: number;
            remaining: string | number;
            total: string | number;
            customer_id: number;
            payment_method?: string | null;
            order_number: string;
          }>(orderResult);
          if (!order) throw new Error("Order not found");

          const orderRemaining = Number(order.remaining || 0);
          const orderTotal = Number(order.total || 0);

          // Generate payment ID
          const [paySeqResult] = await tx
            .select({ maxSeq: sql<number>`coalesce(max(cast(substring(payment_id from '[0-9]+$') as integer)), 0)` })
            .from(payments);
          const paymentId = generatePaymentId((paySeqResult?.maxSeq || 0) + 1);
          const idempotencyKey = crypto.randomUUID();

          // Create payment with idempotency
          if (orderRemaining > 0) {
            await tx.execute(sql`
              INSERT INTO payments (payment_id, customer_id, order_id, amount, payment_method, payment_date, idempotency_key, reference_notes)
              VALUES (${paymentId}, ${order.customer_id}, ${validId}, ${String(orderRemaining)}, ${order.payment_method || 'Cash'}, NOW(), ${idempotencyKey}, ${'Order ' + order.order_number + ' — Delivered (Full Settlement)'})
              ON CONFLICT (idempotency_key) DO NOTHING
            `);
          }

          // Update order
          await tx.update(orders).set({
            status: "delivered",
            updatedAt: new Date(),
            deliveredAt: new Date(),
            amountReceived: String(orderTotal),
            remaining: "0",
            paymentStatus: "paid",
          }).where(eq(orders.id, validId));
        });
      } else {
        // Delivered — Payment Due: simple update, no payment created
        const [order] = await db
          .select({ amountReceived: orders.amountReceived })
          .from(orders)
          .where(eq(orders.id, validId))
          .limit(1);

        const received = Number(order?.amountReceived || 0);
        const paymentStatus = received > 0 ? "partially_paid" : "unpaid";

        await db
          .update(orders)
          .set({
            status: "delivered",
            updatedAt: new Date(),
            deliveredAt: new Date(),
            paymentStatus,
          })
          .where(eq(orders.id, validId));
      }

      await logActivity({ action: `Delivered order (${deliveryOption || "payment_received"})`, entityType: "order", entityId: validId });
    } else {
      await db
        .update(orders)
        .set({
          status,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, validId));
    }

    revalidatePath("/orders");
    revalidatePath("/reports");
    revalidatePath("/payments");
    revalidatePath("/");

    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update order status:", error);
    return { success: false, error: "Failed to update order status" };
  }
}

// ─── Cancel (Hard Delete) Order — Genuine Transaction ──────────────

export async function cancelOrder(id: number): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(id);

    // Use genuine transaction for atomic cancellation
    await dbPool.transaction(async (tx) => {
      // Lock and fetch the order
      const orderResult = await tx.execute(
        sql`SELECT * FROM orders WHERE id = ${validId} FOR UPDATE`
      );
      const order = getFirstRow<{ id: number; is_multi_item?: boolean | null; frame_id?: number | null }>(orderResult);
      if (!order) throw new Error("Order not found");

      const isMulti = order.is_multi_item;

      // Restore frame inventory
      if (isMulti) {
        // Multi-item order: restore exact quantities from order_items
        const items = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, validId));

        for (const item of items) {
          if (item.frameId && item.quantity) {
            await tx.execute(sql`
              UPDATE frames
              SET quantity = quantity + ${item.quantity},
                  status = 'available',
                  updated_at = NOW()
              WHERE id = ${item.frameId}
            `);
          }
        }
      } else {
        // Legacy single-item order: restore +1 if frameId exists
        if (order.frame_id) {
          await tx.execute(sql`
            UPDATE frames
            SET quantity = quantity + 1,
                status = 'available',
                updated_at = NOW()
            WHERE id = ${order.frame_id}
          `);
        }
      }

      // Delete payments for this order
      await tx.delete(payments).where(eq(payments.orderId, validId));

      // Delete order (cascades to order_items, order_prescriptions, order_extras via ON DELETE CASCADE)
      await tx.delete(orders).where(eq(orders.id, validId));
    });

    revalidatePath("/orders");
    revalidatePath("/reports");
    revalidatePath("/payments");
    revalidatePath("/frames");
    revalidatePath("/");

    await logActivity({ action: "Cancelled and deleted order", entityType: "order", entityId: validId });

    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to cancel order:", error);
    return { success: false, error: "Failed to cancel order" };
  }
}

// ─── Payments ──────────────────────────────────────────────────────

export async function getPayments(): Promise<ActionResult<typeof payments.$inferSelect[]>> {
  try {
    await requireAuth();
    const result = await db
      .select()
      .from(payments)
      .orderBy(desc(payments.createdAt));

    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch payments:", error);
    return { success: false, error: "Failed to fetch payments" };
  }
}

export async function createPayment(
  input: unknown
): Promise<ActionResult<typeof payments.$inferSelect>> {
  try {
    await requireAuth();

    const parsed = createPaymentSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    // Generate payment ID using MAX from existing payment_ids
    const [paySeqResult] = await db
      .select({ maxSeq: sql<number>`coalesce(max(cast(substring(payment_id from '[0-9]+$') as integer)), 0)` })
      .from(payments);
    const paymentId = generatePaymentId((paySeqResult?.maxSeq || 0) + 1);

    const [newPayment] = await db
      .insert(payments)
      .values({
        paymentId,
        customerId: parsed.data.customerId,
        orderId: parsed.data.orderId || null,
        amount: String(Math.max(0, parsed.data.amount)),
        paymentMethod: parsed.data.paymentMethod,
        referenceNotes: parsed.data.referenceNotes || null,
      })
      .returning();

    // Update order's received amount if order ID provided
    if (parsed.data.orderId) {
      const [order] = await db
        .select()
        .from(orders)
        .where(eq(orders.id, parsed.data.orderId))
        .limit(1);

      if (order) {
        const newReceived =
          Number(order.amountReceived || 0) + parsed.data.amount;
        const newRemaining = Number(order.total || 0) - newReceived;

        await db
          .update(orders)
          .set({
            amountReceived: String(newReceived),
            remaining: String(Math.max(0, newRemaining)),
            updatedAt: new Date(),
          })
          .where(eq(orders.id, parsed.data.orderId));
      }
    }

    revalidatePath("/payments");
    revalidatePath("/orders");
    revalidatePath("/");

    await logActivity({ action: "Recorded payment", entityType: "payment", entityId: newPayment.id, details: { paymentId, amount: parsed.data.amount } });

    return { success: true, data: newPayment };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create payment:", error);
    return { success: false, error: "Failed to create payment" };
  }
}

// ─── Receive Due Payment — Transactional with locking ──────────────

export async function receiveDuePayment(input: {
  orderId: number;
  amount: number;
  paymentMethod: string;
  paymentDate?: string;
  referenceNotes?: string;
  idempotencyKey: string;
}): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(input.orderId);
    const amount = Math.max(0, input.amount);

    if (amount <= 0) {
      return { success: false, error: "Amount must be greater than 0" };
    }

    await dbPool.transaction(async (tx) => {
      // Lock the order row
      const orderResult = await tx.execute(
        sql`SELECT * FROM orders WHERE id = ${validId} FOR UPDATE`
      );
      const order = getFirstRow<{
        id: number;
        remaining: string | number;
        customer_id: number;
        order_number: string;
        amount_received?: string | number | null;
      }>(orderResult);
      if (!order) throw new Error("Order not found");

      const currentRemaining = Number(order.remaining || 0);

      // Revalidate after lock
      if (currentRemaining <= 0) {
        throw new Error("No balance due on this order");
      }
      if (amount > currentRemaining) {
        throw new Error(`Amount (${amount}) exceeds remaining balance (${currentRemaining})`);
      }

      // Generate payment ID
      const [paySeqResult] = await tx
        .select({ maxSeq: sql<number>`coalesce(max(cast(substring(payment_id from '[0-9]+$') as integer)), 0)` })
        .from(payments);
      const paymentId = generatePaymentId((paySeqResult?.maxSeq || 0) + 1);

      // Insert payment with idempotency key (ON CONFLICT for safe retry)
      const paymentDateValue = input.paymentDate ? new Date(input.paymentDate) : new Date();
      await tx.execute(sql`
        INSERT INTO payments (payment_id, customer_id, order_id, amount, payment_method, payment_date, idempotency_key, reference_notes)
        VALUES (${paymentId}, ${order.customer_id}, ${validId}, ${String(amount)}, ${input.paymentMethod}, ${paymentDateValue}, ${input.idempotencyKey}, ${input.referenceNotes || `Due payment for order ${order.order_number}`})
        ON CONFLICT (idempotency_key) DO NOTHING
      `);

      // Update order balances
      const newReceived = Number(order.amount_received || 0) + amount;
      const newRemaining = currentRemaining - amount;
      const newPaymentStatus = newRemaining <= 0 ? "paid" : "partially_paid";

      await tx.update(orders).set({
        amountReceived: String(newReceived),
        remaining: String(Math.max(0, newRemaining)),
        paymentStatus: newPaymentStatus,
        updatedAt: new Date(),
      }).where(eq(orders.id, validId));
    });

    revalidatePath("/payments");
    revalidatePath("/orders");
    revalidatePath("/reports");
    revalidatePath("/");

    await logActivity({ action: "Received due payment", entityType: "payment", entityId: validId, details: { amount } });

    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    if (error instanceof Error && (error.message.includes("No balance") || error.message.includes("exceeds"))) {
      return { success: false, error: error.message };
    }
    console.error("Failed to receive due payment:", error);
    return { success: false, error: "Failed to receive due payment" };
  }
}

// ─── Dashboard Stats ───────────────────────────────────────────────

export async function getDashboardStats() {
  try {
    await requireAuth();

    const [customerCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(customers)
      .where(isNull(customers.deletedAt));

    const [totalOrders] = await db
      .select({ count: sql<number>`count(*)` })
      .from(orders);

    const [pendingOrders] = await db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(eq(orders.status, "pending"));

    const [readyOrders] = await db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(eq(orders.status, "ready"));

    const [totalRevenue] = await db
      .select({ sum: sql<string>`COALESCE(SUM(amount_received::numeric), 0)` })
      .from(orders);

    return {
      success: true,
      data: {
        totalCustomers: customerCount?.count || 0,
        totalOrders: totalOrders?.count || 0,
        pendingOrders: pendingOrders?.count || 0,
        readyOrders: readyOrders?.count || 0,
        totalRevenue: Number(totalRevenue?.sum || 0),
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch dashboard stats:", error);
    return {
      success: false,
      error: "Failed to fetch dashboard stats",
    };
  }
}

// ─── Multi-Item Order Creation (V2) ──────────────────────────────

type OrderItemInput = {
  itemType: string;
  frameId?: number | null;
  lensId?: number | null;
  contactLensId?: number | null;
  brand?: string | null;
  model?: string | null;
  itemTypeDetail?: string | null;
  color?: string | null;
  material?: string | null;
  size?: string | null;
  lensIndex?: string | null;
  lensSign?: string | null;
  features?: string[];
  power?: string | null;
  isClear?: boolean;
  price: number;
  discount: number;
  quantity: number | string;
  notes?: string | null;
};

type OrderPrescriptionInput = {
  personName: string;
  source?: string | null;
  prescriptionDate?: string | null;
  odSph?: string | null; odCyl?: string | null; odAxis?: string | null;
  odVa?: string | null; odAdd?: string | null;
  osSph?: string | null; osCyl?: string | null; osAxis?: string | null;
  osVa?: string | null; osAdd?: string | null;
  pd?: string | null; nearPd?: string | null; prism?: string | null;
  remarks?: string | null;
};

type OrderExtraInput = {
  name: string;
  quantity: number;
  price: number;
  discount: number;
  notes?: string | null;
};

type CreateOrderV2Input = {
  customerId: number;
  items: OrderItemInput[];
  prescriptions: OrderPrescriptionInput[];
  extras: OrderExtraInput[];
  discount: number;
  advance: number;
  paymentMethod?: string | null;
  notes?: string | null;
};

export async function createOrderV2(
  input: CreateOrderV2Input
): Promise<ActionResult<{ id: number; orderNumber: string }>> {
  try {
    await requireAuth();
    const { customerId, items, prescriptions: rxInputs, extras, discount, advance, paymentMethod, notes } = input;

    if (!customerId) return { success: false, error: "Customer is required" };
    if (items.length === 0 && extras.length === 0) return { success: false, error: "At least one item is required" };

    // Server-side total calculation
    const itemsSubtotal = items.reduce((sum, it) => sum + Math.max(0, (it.price * parseQuantityMultiplier(it.quantity)) - it.discount), 0);
    const extrasSubtotal = extras.reduce((sum, ex) => sum + Math.max(0, (ex.price * ex.quantity) - ex.discount), 0);
    const subtotal = itemsSubtotal + extrasSubtotal;
    const total = Math.max(0, subtotal - discount);
    const safeAdvance = Math.max(0, Math.min(advance, total));
    const remaining = Math.max(0, total - safeAdvance);
    const paymentStatus = safeAdvance >= total ? "paid" : safeAdvance > 0 ? "partially_paid" : "unpaid";

    // Determine legacy denormalized fields from first items of each type
    const firstFrame = items.find(i => i.itemType === "frame");
    const firstLens = items.find(i => i.itemType === "lens");
    const firstContact = items.find(i => i.itemType === "contact_lens");
    const firstCosmetic = items.find(i => i.itemType === "cosmetic_lens");

    const result = await dbPool.transaction(async (tx) => {
      // 1. Generate order number
      const seqResult = await tx.execute(
        sql`SELECT coalesce(max(cast(substring(order_number from '[0-9]+$') as integer)), 0) as max_seq FROM orders`
      );
      const seqRow = getFirstRow<{ max_seq: string | number }>(seqResult);
      const maxSeq = seqRow?.max_seq ?? 0;
      const orderNumber = generateOrderNumber(Number(maxSeq) + 1);

      // 2. Create prescriptions in prescriptions table and collect IDs
      const prescriptionIds: number[] = [];
      for (const rx of rxInputs) {
        const hasPrescription = [rx.odSph, rx.odCyl, rx.odAxis, rx.odVa, rx.odAdd,
          rx.osSph, rx.osCyl, rx.osAxis, rx.osVa, rx.osAdd,
          rx.pd, rx.nearPd, rx.prism].some(v => v && v.trim() !== "");
        if (hasPrescription || rx.personName) {
          const rxResult = await tx.execute(sql`
            INSERT INTO prescriptions (customer_id, source, person_name, prescription_date,
              od_sph, od_cyl, od_axis, od_va, od_add,
              os_sph, os_cyl, os_axis, os_va, os_add,
              pd, near_pd, prism)
            VALUES (${customerId}, ${rx.source || DEFAULT_PRESCRIPTION_SOURCE}, ${rx.personName || null}, ${rx.prescriptionDate || null},
              ${rx.odSph || null}, ${rx.odCyl || null}, ${rx.odAxis || null}, ${rx.odVa || null}, ${rx.odAdd || null},
              ${rx.osSph || null}, ${rx.osCyl || null}, ${rx.osAxis || null}, ${rx.osVa || null}, ${rx.osAdd || null},
              ${rx.pd || null}, ${rx.nearPd || null}, ${rx.prism || null})
            RETURNING id
          `);
          const rxRow = getFirstRow<{ id: number }>(rxResult);
          const rxId = rxRow?.id;
          if (rxId) prescriptionIds.push(Number(rxId));
        }
      }

      // 3. Create order record (backward-compatible with legacy denormalized columns)
      const firstRxId = prescriptionIds[0] || null;
      const orderResult = await tx.execute(sql`
        INSERT INTO orders (order_number, customer_id, prescription_id, is_multi_item, payment_status,
          frame_id, frame_brand, frame_model, frame_type, frame_color, frame_material, frame_size,
          frame_price, frame_discount,
          lens_material, lens_type, lens_index, lens_price, lens_discount,
          contact_lens_brand, contact_lens_color, contact_lens_power, contact_lens_price, contact_lens_discount,
          cosmetic_lens_brand, cosmetic_lens_color, cosmetic_lens_power, cosmetic_lens_price, cosmetic_lens_discount,
          subtotal, discount, total, advance, amount_received, remaining,
          payment_method, status, notes)
        VALUES (${orderNumber}, ${customerId}, ${firstRxId}, ${items.length > 1 || extras.length > 0}, ${paymentStatus},
          ${firstFrame?.frameId || null}, ${firstFrame?.brand || null}, ${firstFrame?.model || null},
          ${firstFrame?.itemTypeDetail || null}, ${firstFrame?.color || null}, ${firstFrame?.material || null}, ${firstFrame?.size || null},
          ${String(firstFrame ? firstFrame.price : 0)}, ${String(firstFrame ? firstFrame.discount : 0)},
          ${firstLens?.material || null}, ${firstLens?.itemTypeDetail || null}, ${firstLens?.lensIndex || null},
          ${String(firstLens ? firstLens.price : 0)}, ${String(firstLens ? firstLens.discount : 0)},
          ${firstContact?.brand || null}, ${firstContact?.color || null}, ${firstContact?.power || null},
          ${String(firstContact ? firstContact.price : 0)}, ${String(firstContact ? firstContact.discount : 0)},
          ${firstCosmetic?.brand || null}, ${firstCosmetic?.color || null}, ${firstCosmetic?.power || null},
          ${String(firstCosmetic ? firstCosmetic.price : 0)}, ${String(firstCosmetic ? firstCosmetic.discount : 0)},
          ${String(subtotal)}, ${String(discount)}, ${String(total)}, ${String(safeAdvance)}, ${String(safeAdvance)}, ${String(remaining)},
          ${paymentMethod || null}, ${"pending"}, ${notes || null})
        RETURNING id, order_number
      `);
      const newOrder = getFirstRow<{ id: number; order_number: string }>(orderResult);
      if (!newOrder) throw new Error("Failed to create order");
      const orderId = Number(newOrder.id);

      // 4. Insert order_items
      for (const item of items) {
        await tx.execute(sql`
          INSERT INTO order_items (order_id, item_type, frame_id, lens_id, contact_lens_id,
            brand, model, item_type_detail, color, material, size,
            lens_index, lens_sign, features, power, is_clear,
            price, discount, quantity, notes)
          VALUES (${orderId}, ${item.itemType}, ${item.frameId || null}, ${item.lensId || null}, ${item.contactLensId || null},
            ${item.brand || null}, ${item.model || null}, ${item.itemTypeDetail || null}, ${item.color || null},
            ${item.material || null}, ${item.size || null},
            ${item.lensIndex || null}, ${item.lensSign || null}, ${JSON.stringify(item.features || [])}, ${item.power || null}, ${item.isClear || false},
            ${String(item.price)}, ${String(item.discount)}, ${String(item.quantity || "1")}, ${item.notes || null})
        `);

        // 5. Atomic stock guard for inventory frames
        if (item.itemType === "frame" && item.frameId) {
          const stockResult = await tx.execute(sql`
            UPDATE frames SET quantity = quantity - ${item.quantity},
              status = CASE WHEN quantity - ${item.quantity} <= 0 THEN 'sold' ELSE status END,
              updated_at = NOW()
            WHERE id = ${item.frameId} AND quantity >= ${item.quantity}
            RETURNING id
          `);
          const updated = getRows<{ id: number }>(stockResult);
          if (!updated || updated.length === 0) {
            throw new Error(`Insufficient stock for frame ID ${item.frameId}`);
          }
        }
      }

      // 6. Insert order_prescriptions
      for (let i = 0; i < rxInputs.length; i++) {
        const rx = rxInputs[i];
        await tx.execute(sql`
          INSERT INTO order_prescriptions (order_id, prescription_id, person_name, source, prescription_date,
            od_sph, od_cyl, od_axis, od_va, od_add,
            os_sph, os_cyl, os_axis, os_va, os_add,
            pd, near_pd, prism, remarks)
          VALUES (${orderId}, ${prescriptionIds[i] || null}, ${rx.personName || "Customer"}, ${rx.source || DEFAULT_PRESCRIPTION_SOURCE},
            ${rx.prescriptionDate || null},
            ${rx.odSph || null}, ${rx.odCyl || null}, ${rx.odAxis || null}, ${rx.odVa || null}, ${rx.odAdd || null},
            ${rx.osSph || null}, ${rx.osCyl || null}, ${rx.osAxis || null}, ${rx.osVa || null}, ${rx.osAdd || null},
            ${rx.pd || null}, ${rx.nearPd || null}, ${rx.prism || null}, ${rx.remarks || null})
        `);
      }

      // 7. Insert order_extras
      for (const extra of extras) {
        await tx.execute(sql`
          INSERT INTO order_extras (order_id, name, quantity, price, discount, notes)
          VALUES (${orderId}, ${extra.name}, ${extra.quantity}, ${String(extra.price)}, ${String(extra.discount)}, ${extra.notes || null})
        `);
      }

      // 8. Create payment if advance > 0
      if (safeAdvance > 0) {
        const paySeqResult = await tx.execute(sql`SELECT coalesce(max(cast(substring(payment_id from '[0-9]+$') as integer)), 0) as max_seq FROM payments`);
        const paySeqRow = getFirstRow<{ max_seq: string | number }>(paySeqResult);
        const payMaxSeq = paySeqRow?.max_seq ?? 0;
        const paymentId = generatePaymentId(Number(payMaxSeq) + 1);
        const idempotencyKey = crypto.randomUUID();
        await tx.execute(sql`
          INSERT INTO payments (payment_id, customer_id, order_id, amount, payment_method, payment_date, idempotency_key)
          VALUES (${paymentId}, ${customerId}, ${orderId}, ${String(safeAdvance)}, ${paymentMethod || "cash"}, NOW(), ${idempotencyKey})
          ON CONFLICT (idempotency_key) DO NOTHING
        `);
      }

      return { id: orderId, orderNumber: newOrder.order_number };
    });

    revalidatePath("/orders");
    revalidatePath("/");
    revalidatePath("/frames");
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create order:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed to create order" };
  }
}

export type UpdateOrderV2Input = {
  orderId: number;
  items: OrderItemInput[];
  prescriptions: OrderPrescriptionInput[];
  extras: OrderExtraInput[];
  discount: number;
  advance: number;
  paymentMethod?: string | null;
  notes?: string | null;
  status?: string | null;
};

export async function updateOrderV2(
  input: UpdateOrderV2Input
): Promise<ActionResult<{ id: number }>> {
  try {
    await requireAuth();
    const validId = validateId(input.orderId);

    const [existingOrder] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, validId))
      .limit(1);

    if (!existingOrder) {
      return { success: false, error: "Order not found" };
    }

    // Financial calculations
    const itemsSubtotal = input.items.reduce(
      (sum, it) => sum + Math.max(0, (Number(it.price || 0) * parseQuantityMultiplier(it.quantity)) - Number(it.discount || 0)),
      0
    );
    const extrasSubtotal = input.extras.reduce(
      (sum, ex) => sum + Math.max(0, (Number(ex.price || 0) * Math.max(1, Number(ex.quantity || 1))) - Number(ex.discount || 0)),
      0
    );
    const subtotal = itemsSubtotal + extrasSubtotal;
    const discount = Math.max(0, Number(input.discount || 0));
    const total = Math.max(0, subtotal - discount);
    const advance = Math.max(0, Number(input.advance || 0));
    const priorReceived = Number(existingOrder.amountReceived || 0);
    const effectiveReceived = Math.max(advance, priorReceived);
    const remaining = Math.max(0, total - effectiveReceived);
    const paymentStatus =
      effectiveReceived >= total
        ? "paid"
        : effectiveReceived > 0
        ? "partially_paid"
        : "unpaid";

    const firstFrame = input.items.find((i) => i.itemType === "frame");
    const firstLens = input.items.find((i) => i.itemType === "lens");
    const firstContact = input.items.find((i) => i.itemType === "contact_lens");
    const firstCosmetic = input.items.find((i) => i.itemType === "cosmetic_lens");

    await dbPool.transaction(async (tx) => {
      // 1. Clear existing items and re-insert
      await tx.execute(sql`DELETE FROM order_items WHERE order_id = ${validId}`);
      for (const item of input.items) {
        await tx.execute(sql`
          INSERT INTO order_items (order_id, item_type, frame_id, lens_id, contact_lens_id,
            brand, model, item_type_detail, color, material, size,
            lens_index, lens_sign, features, power, is_clear,
            price, discount, quantity, notes)
          VALUES (${validId}, ${item.itemType}, ${item.frameId || null}, ${item.lensId || null}, ${item.contactLensId || null},
            ${item.brand || null}, ${item.model || null}, ${item.itemTypeDetail || null}, ${item.color || null},
            ${item.material || null}, ${item.size || null},
            ${item.lensIndex || null}, ${item.lensSign || null}, ${JSON.stringify(item.features || [])}, ${item.power || null}, ${item.isClear || false},
            ${String(item.price || 0)}, ${String(item.discount || 0)}, ${String(item.quantity || "1")}, ${item.notes || null})
        `);
      }

      // 2. Clear existing prescriptions and re-insert
      await tx.execute(sql`DELETE FROM order_prescriptions WHERE order_id = ${validId}`);
      for (const rx of input.prescriptions) {
        await tx.execute(sql`
          INSERT INTO order_prescriptions (order_id, prescription_id, person_name, source, prescription_date,
            od_sph, od_cyl, od_axis, od_va, od_add,
            os_sph, os_cyl, os_axis, os_va, os_add,
            pd, near_pd, prism, remarks)
          VALUES (${validId}, null, ${rx.personName || "Customer"}, ${rx.source || DEFAULT_PRESCRIPTION_SOURCE},
            ${rx.prescriptionDate || null},
            ${rx.odSph || null}, ${rx.odCyl || null}, ${rx.odAxis || null}, ${rx.odVa || null}, ${rx.odAdd || null},
            ${rx.osSph || null}, ${rx.osCyl || null}, ${rx.osAxis || null}, ${rx.osVa || null}, ${rx.osAdd || null},
            ${rx.pd || null}, ${rx.nearPd || null}, ${rx.prism || null}, ${rx.remarks || null})
        `);
      }

      // 3. Clear existing extras and re-insert
      await tx.execute(sql`DELETE FROM order_extras WHERE order_id = ${validId}`);
      for (const extra of input.extras) {
        await tx.execute(sql`
          INSERT INTO order_extras (order_id, name, quantity, price, discount, notes)
          VALUES (${validId}, ${extra.name}, ${Math.max(1, Number(extra.quantity || 1))}, ${String(extra.price || 0)}, ${String(extra.discount || 0)}, ${extra.notes || null})
        `);
      }

      // 4. Update the order row
      await tx.execute(sql`
        UPDATE orders SET
          is_multi_item = true,
          payment_status = ${paymentStatus},
          frame_id = ${firstFrame?.frameId || null},
          frame_brand = ${firstFrame?.brand || null},
          frame_model = ${firstFrame?.model || null},
          frame_type = ${firstFrame?.itemTypeDetail || null},
          frame_color = ${firstFrame?.color || null},
          frame_material = ${firstFrame?.material || null},
          frame_size = ${firstFrame?.size || null},
          frame_price = ${String(firstFrame ? firstFrame.price : 0)},
          frame_discount = ${String(firstFrame ? firstFrame.discount : 0)},
          lens_material = ${firstLens?.material || null},
          lens_type = ${firstLens?.itemTypeDetail || null},
          lens_index = ${firstLens?.lensIndex || null},
          lens_price = ${String(firstLens ? firstLens.price : 0)},
          lens_discount = ${String(firstLens ? firstLens.discount : 0)},
          contact_lens_brand = ${firstContact?.brand || null},
          contact_lens_color = ${firstContact?.color || null},
          contact_lens_power = ${firstContact?.power || null},
          contact_lens_price = ${String(firstContact ? firstContact.price : 0)},
          contact_lens_discount = ${String(firstContact ? firstContact.discount : 0)},
          cosmetic_lens_brand = ${firstCosmetic?.brand || null},
          cosmetic_lens_color = ${firstCosmetic?.color || null},
          cosmetic_lens_power = ${firstCosmetic?.power || null},
          cosmetic_lens_price = ${String(firstCosmetic ? firstCosmetic.price : 0)},
          cosmetic_lens_discount = ${String(firstCosmetic ? firstCosmetic.discount : 0)},
          subtotal = ${String(subtotal)},
          discount = ${String(discount)},
          total = ${String(total)},
          advance = ${String(advance)},
          amount_received = ${String(effectiveReceived)},
          remaining = ${String(remaining)},
          payment_method = ${input.paymentMethod !== undefined ? input.paymentMethod : existingOrder.paymentMethod},
          notes = ${input.notes !== undefined ? input.notes : existingOrder.notes},
          status = ${input.status || existingOrder.status},
          updated_at = NOW()
        WHERE id = ${validId}
      `);
    });

    revalidatePath("/orders");
    revalidatePath(`/orders/${validId}`);
    revalidatePath("/");
    revalidatePath("/reports");

    return { success: true, data: { id: validId } };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update order V2:", error);
    return { success: false, error: error instanceof Error ? error.message : "Failed to update order" };
  }
}

// ─── Complete Order Details ──────────────────────────────────────

export type OrderDetailsData = {
  order: typeof orders.$inferSelect;
  customer: typeof customers.$inferSelect | null;
  items: typeof orderItems.$inferSelect[];
  prescriptions: typeof orderPrescriptions.$inferSelect[];
  extras: typeof orderExtras.$inferSelect[];
  payments: typeof payments.$inferSelect[];
};

export async function getOrderDetails(
  id: number
): Promise<ActionResult<OrderDetailsData>> {
  try {
    await requireAuth();
    const validId = validateId(id);

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, validId))
      .limit(1);

    if (!order) {
      return { success: false, error: "Order not found" };
    }

    const [customerList, itemsList, rxList, extrasList, payList] = await Promise.all([
      db.select().from(customers).where(eq(customers.id, order.customerId)).limit(1),
      db.select().from(orderItems).where(eq(orderItems.orderId, validId)).orderBy(orderItems.id),
      db.select().from(orderPrescriptions).where(eq(orderPrescriptions.orderId, validId)).orderBy(orderPrescriptions.id),
      db.select().from(orderExtras).where(eq(orderExtras.orderId, validId)).orderBy(orderExtras.id),
      db.select().from(payments).where(eq(payments.orderId, validId)).orderBy(desc(payments.createdAt)),
    ]);

    return {
      success: true,
      data: {
        order,
        customer: customerList[0] || null,
        items: itemsList,
        prescriptions: rxList,
        extras: extrasList,
        payments: payList,
      },
    };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch order details:", error);
    return { success: false, error: "Failed to fetch order details" };
  }
}

