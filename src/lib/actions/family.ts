"use server";

import { db } from "@/lib/db";
import { familyMembers } from "@/lib/db/schema";
import { createFamilyMemberSchema } from "@/lib/validations";
import { eq, desc } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAuth, validateId } from "@/lib/auth-guard";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

export async function getFamilyMembers(
  customerId: number
): Promise<ActionResult<typeof familyMembers.$inferSelect[]>> {
  try {
    await requireAuth();
    const validId = validateId(customerId);

    const result = await db
      .select()
      .from(familyMembers)
      .where(eq(familyMembers.customerId, validId))
      .orderBy(desc(familyMembers.createdAt));
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch family members:", error);
    return { success: false, error: "Failed to fetch family members" };
  }
}

export async function createFamilyMember(
  input: unknown
): Promise<ActionResult<typeof familyMembers.$inferSelect>> {
  try {
    await requireAuth();

    const parsed = createFamilyMemberSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }
    const [member] = await db.insert(familyMembers).values(parsed.data).returning();
    revalidatePath(`/customers/${parsed.data.customerId}`);
    return { success: true, data: member };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create family member:", error);
    return { success: false, error: "Failed to create family member" };
  }
}

export async function deleteFamilyMember(id: number, customerId: number): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(id);
    const validCustomerId = validateId(customerId);

    // Verify the family member belongs to the specified customer
    const [member] = await db
      .select()
      .from(familyMembers)
      .where(eq(familyMembers.id, validId))
      .limit(1);

    if (!member || member.customerId !== validCustomerId) {
      return { success: false, error: "Family member not found" };
    }

    await db.delete(familyMembers).where(eq(familyMembers.id, validId));
    revalidatePath(`/customers/${validCustomerId}`);
    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to delete family member:", error);
    return { success: false, error: "Failed to delete family member" };
  }
}
