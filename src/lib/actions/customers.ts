"use server";

import { db } from "@/lib/db";
import { customers } from "@/lib/db/schema";
import { createCustomerSchema, updateCustomerSchema } from "@/lib/validations";
import { generateCustomerId } from "@/lib/utils";
import { eq, desc, ilike, or, isNull, sql, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { logActivity } from "./activity-logs";
import { requireAuth, validateId } from "@/lib/auth-guard";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

// Get all customers with optional search and filtering
export async function getCustomers(options?: {
  search?: string;
  starRating?: number;
  status?: string;
}): Promise<ActionResult<typeof customers.$inferSelect[]>> {
  try {
    await requireAuth();
    const conditions = [isNull(customers.deletedAt)];

    if (options?.search) {
      const searchTerm = `%${String(options.search).slice(0, 100)}%`;
      conditions.push(
        or(
          ilike(customers.fullName, searchTerm),
          ilike(customers.phone, searchTerm),
          ilike(customers.customerId, searchTerm)
        )!
      );
    }

    if (options?.starRating !== undefined && options.starRating > 0) {
      conditions.push(eq(customers.starRating, options.starRating));
    }

    if (options?.status && options.status !== "all") {
      conditions.push(eq(customers.status, options.status));
    }

    const result = await db
      .select()
      .from(customers)
      .where(and(...conditions))
      .orderBy(desc(customers.createdAt))
      .limit(200);

    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch customers:", error);
    return { success: false, error: "Failed to fetch customers" };
  }
}

// Get single customer by ID
export async function getCustomerById(
  id: number
): Promise<ActionResult<typeof customers.$inferSelect>> {
  try {
    await requireAuth();
    const validId = validateId(id);

    const [customer] = await db
      .select()
      .from(customers)
      .where(eq(customers.id, validId))
      .limit(1);

    if (!customer) {
      return { success: false, error: "Customer not found" };
    }

    return { success: true, data: customer };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch customer:", error);
    return { success: false, error: "Failed to fetch customer" };
  }
}

import { z } from "zod";

type QueryExecutor = {
  select: typeof db.select;
  insert: typeof db.insert;
};

// Get next customer number for ID generation
async function getNextCustomerNumber(executor: QueryExecutor = db): Promise<number> {
  const [result] = await (executor as unknown as typeof db)
    .select({
      maxSeq: sql<number>`coalesce(max(cast(substring(customer_id from '[0-9]+$') as integer)), 0)`,
    })
    .from(customers);
  return (result?.maxSeq || 0) + 1;
}

// Transaction-capable core - can be called with tx or db
export async function createCustomerCore(
  executor: QueryExecutor,
  data: z.infer<typeof createCustomerSchema>
) {
  const nextNum = await getNextCustomerNumber(executor);
  const customerId = generateCustomerId(nextNum);

  const [newCustomer] = await (executor as unknown as typeof db)
    .insert(customers)
    .values({
      customerId,
      fullName: data.fullName,
      phone: data.phone,
      address: data.address || null,
      starRating: data.starRating || 0,
      notes: data.notes || null,
      status: data.status || "active",
    })
    .returning();

  return newCustomer;
}

// Create customer
export async function createCustomer(
  input: unknown
): Promise<ActionResult<typeof customers.$inferSelect>> {
  try {
    await requireAuth();

    const parsed = createCustomerSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const newCustomer = await createCustomerCore(db, parsed.data);

    revalidatePath("/customers");
    revalidatePath("/");

    await logActivity({ action: "Created customer", entityType: "customer", entityId: newCustomer.id, details: { customerId: newCustomer.customerId, fullName: parsed.data.fullName } });

    return { success: true, data: newCustomer };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create customer:", error);
    return { success: false, error: "Failed to create customer" };
  }
}

// Update customer
export async function updateCustomer(
  id: number,
  input: unknown
): Promise<ActionResult<typeof customers.$inferSelect>> {
  try {
    await requireAuth();
    const validId = validateId(id);

    const parsed = updateCustomerSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const [updated] = await db
      .update(customers)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(customers.id, validId))
      .returning();

    if (!updated) {
      return { success: false, error: "Customer not found" };
    }

    revalidatePath("/customers");
    revalidatePath(`/customers/${validId}`);
    revalidatePath("/");

    return { success: true, data: updated };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update customer:", error);
    return { success: false, error: "Failed to update customer" };
  }
}

// Hard delete customer and all related records
export async function deleteCustomer(id: number): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(id);

    // Verify customer exists
    const [customer] = await db
      .select({ id: customers.id, fullName: customers.fullName })
      .from(customers)
      .where(eq(customers.id, validId))
      .limit(1);

    if (!customer) {
      return { success: false, error: "Customer not found" };
    }

    // Get all orders for this customer (needed to delete their payments)
    const { orders, payments } = await import("@/lib/db/schema");
    const customerOrders = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.customerId, validId));

    // Delete payments linked to customer's orders
    for (const order of customerOrders) {
      await db.delete(payments).where(eq(payments.orderId, order.id));
    }

    // Delete any remaining payments linked directly to this customer
    await db.delete(payments).where(eq(payments.customerId, validId));

    // Delete all orders for this customer
    await db.delete(orders).where(eq(orders.customerId, validId));

    // Delete the customer (family_members & prescriptions cascade automatically)
    await db.delete(customers).where(eq(customers.id, validId));

    revalidatePath("/customers");
    revalidatePath("/orders");
    revalidatePath("/payments");
    revalidatePath("/");

    await logActivity({ action: "Permanently deleted customer", entityType: "customer", entityId: validId, details: { fullName: customer.fullName } });

    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to delete customer:", error);
    return { success: false, error: "Failed to delete customer" };
  }
}

// Get customer count for dashboard
export async function getCustomerCount(): Promise<number> {
  try {
    await requireAuth();
    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(customers)
      .where(isNull(customers.deletedAt));
    return result?.count || 0;
  } catch {
    return 0;
  }
}
