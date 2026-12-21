"use server";

import { db } from "@/lib/db";
import { prescriptions } from "@/lib/db/schema";
import { createPrescriptionSchema } from "@/lib/validations";
import { eq, desc, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAuth, validateId } from "@/lib/auth-guard";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

export async function getPrescriptions(
  customerId?: number
): Promise<ActionResult<typeof prescriptions.$inferSelect[]>> {
  try {
    await requireAuth();
    const conditions = customerId ? [eq(prescriptions.customerId, validateId(customerId))] : [];

    const result = await db
      .select()
      .from(prescriptions)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(prescriptions.createdAt));

    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch prescriptions:", error);
    return { success: false, error: "Failed to fetch prescriptions" };
  }
}

export async function createPrescription(
  input: unknown
): Promise<ActionResult<typeof prescriptions.$inferSelect>> {
  try {
    await requireAuth();

    const parsed = createPrescriptionSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    // Validate prescription date format if provided
    if (parsed.data.prescriptionDate) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(parsed.data.prescriptionDate)) {
        return { success: false, error: "Invalid date format" };
      }
      const dateObj = new Date(parsed.data.prescriptionDate);
      if (isNaN(dateObj.getTime())) {
        return { success: false, error: "Invalid date value" };
      }
    }

    const [newPrescription] = await db
      .insert(prescriptions)
      .values({
        ...parsed.data,
        prescriptionDate: parsed.data.prescriptionDate
          ? parsed.data.prescriptionDate
          : new Date().toISOString().slice(0, 10),
      })
      .returning();

    revalidatePath("/prescriptions");
    revalidatePath(`/customers/${parsed.data.customerId}`);

    return { success: true, data: newPrescription };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create prescription:", error);
    return { success: false, error: "Failed to create prescription" };
  }
}
export async function updatePrescription(
  id: number,
  input: unknown
): Promise<ActionResult<typeof prescriptions.$inferSelect>> {
  try {
    await requireAuth();
    const validId = validateId(id);

    const parsed = createPrescriptionSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const [updated] = await db
      .update(prescriptions)
      .set({
        ...parsed.data,
        prescriptionDate: parsed.data.prescriptionDate || new Date().toISOString().slice(0, 10),
      })
      .where(eq(prescriptions.id, validId))
      .returning();

    revalidatePath("/prescriptions");
    revalidatePath(`/customers/${parsed.data.customerId}`);

    return { success: true, data: updated };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update prescription:", error);
    return { success: false, error: "Failed to update prescription" };
  }
}

export async function deletePrescription(id: number): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(id);

    await db.delete(prescriptions).where(eq(prescriptions.id, validId));
    revalidatePath("/prescriptions");
    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to delete prescription:", error);
    return { success: false, error: "Failed to delete prescription" };
  }
}
