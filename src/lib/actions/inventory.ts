"use server";

import { db } from "@/lib/db";
import { frames, lenses, contactLenses } from "@/lib/db/schema";
import { createFrameSchema, createLensSchema, createContactLensSchema, updateFrameSchema, updateLensSchema, updateContactLensSchema } from "@/lib/validations";
import { eq, desc, ilike, or, and, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAuth, validateId } from "@/lib/auth-guard";

type ActionResult<T = null> = { success: true; data: T } | { success: false; error: string };

// ─── Frames ────────────────────────────────────────────────────────

export async function getFrames(options?: {
  search?: string;
  status?: string;
}): Promise<ActionResult<typeof frames.$inferSelect[]>> {
  try {
    await requireAuth();
    const conditions = [];

    if (options?.search) {
      const searchTerm = `%${String(options.search).slice(0, 100)}%`;
      conditions.push(
        or(
          ilike(frames.brand, searchTerm),
          ilike(frames.modelNo, searchTerm),
          ilike(frames.color, searchTerm)
        )!
      );
    }

    if (options?.status && options.status !== "all") {
      conditions.push(eq(frames.status, options.status));
    }

    const result = await db
      .select()
      .from(frames)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(frames.createdAt));

    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch frames:", error);
    return { success: false, error: "Failed to fetch frames" };
  }
}

export async function createFrame(
  input: unknown
): Promise<ActionResult<typeof frames.$inferSelect>> {
  try {
    await requireAuth();

    const parsed = createFrameSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const [newFrame] = await db
      .insert(frames)
      .values({
        ...parsed.data,
        quantity: Math.max(0, parsed.data.quantity || 1),
        sellingPrice: String(Math.max(0, Number(parsed.data.sellingPrice || 0))),
        purchasingPrice: String(Math.max(0, Number(parsed.data.purchasingPrice || 0))),
        discount: String(Math.max(0, Number(parsed.data.discount || 0))),
      })
      .returning();

    revalidatePath("/frames");
    return { success: true, data: newFrame };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create frame:", error);
    return { success: false, error: "Failed to create frame" };
  }
}

export async function updateFrame(
  id: number,
  input: unknown
): Promise<ActionResult<typeof frames.$inferSelect>> {
  try {
    await requireAuth();
    const validId = validateId(id);

    const parsed = updateFrameSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    const d = parsed.data;
    if (d.brand !== undefined) updateData.brand = d.brand;
    if (d.modelNo !== undefined) updateData.modelNo = d.modelNo;
    if (d.frameType !== undefined) updateData.frameType = d.frameType;
    if (d.color !== undefined) updateData.color = d.color;
    if (d.material !== undefined) updateData.material = d.material;
    if (d.size !== undefined) updateData.size = d.size;
    if (d.category !== undefined) updateData.category = d.category;
    if (d.quantity !== undefined) updateData.quantity = Math.max(0, d.quantity);
    if (d.sellingPrice !== undefined) updateData.sellingPrice = String(Math.max(0, d.sellingPrice));
    if (d.purchasingPrice !== undefined) updateData.purchasingPrice = String(Math.max(0, d.purchasingPrice));
    if (d.discount !== undefined) updateData.discount = String(Math.max(0, d.discount));
    if (d.notes !== undefined) updateData.notes = d.notes;
    if (d.status !== undefined) updateData.status = d.status;

    const [updated] = await db.update(frames).set(updateData).where(eq(frames.id, validId)).returning();
    revalidatePath("/frames");
    return { success: true, data: updated };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update frame:", error);
    return { success: false, error: "Failed to update frame" };
  }
}

export async function deleteFrame(id: number): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(id);

    await db.delete(frames).where(eq(frames.id, validId));
    revalidatePath("/frames");
    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to delete frame:", error);
    return { success: false, error: "Failed to delete frame" };
  }
}

// ─── Lenses ────────────────────────────────────────────────────────

export async function getLenses(options?: {
  search?: string;
}): Promise<ActionResult<typeof lenses.$inferSelect[]>> {
  try {
    await requireAuth();
    const conditions = [];

    if (options?.search) {
      const searchTerm = `%${String(options.search).slice(0, 100)}%`;
      conditions.push(
        or(
          ilike(lenses.material, searchTerm),
          ilike(lenses.lensType, searchTerm)
        )!
      );
    }

    const result = await db
      .select()
      .from(lenses)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(lenses.createdAt));

    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch lenses:", error);
    return { success: false, error: "Failed to fetch lenses" };
  }
}

export async function createLens(
  input: unknown
): Promise<ActionResult<typeof lenses.$inferSelect>> {
  try {
    await requireAuth();

    const parsed = createLensSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const [newLens] = await db
      .insert(lenses)
      .values({
        ...parsed.data,
        pieces: Math.max(0, parsed.data.pieces || 1),
        sellingPrice: String(Math.max(0, Number(parsed.data.sellingPrice || 0))),
        purchasingPrice: String(Math.max(0, Number(parsed.data.purchasingPrice || 0))),
        discount: String(Math.max(0, Number(parsed.data.discount || 0))),
      })
      .returning();

    revalidatePath("/lenses");
    return { success: true, data: newLens };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create lens:", error);
    return { success: false, error: "Failed to create lens" };
  }
}

export async function updateLens(
  id: number,
  input: unknown
): Promise<ActionResult<typeof lenses.$inferSelect>> {
  try {
    await requireAuth();
    const validId = validateId(id);

    const parsed = updateLensSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    const d = parsed.data;
    if (d.material !== undefined) updateData.material = d.material;
    if (d.lensType !== undefined) updateData.lensType = d.lensType;
    if (d.lensSign !== undefined) updateData.lensSign = d.lensSign;
    if (d.lensIndex !== undefined) updateData.lensIndex = d.lensIndex;
    if (d.features !== undefined) updateData.features = d.features;
    if (d.pieces !== undefined) updateData.pieces = Math.max(0, d.pieces);
    if (d.sellingPrice !== undefined) updateData.sellingPrice = String(Math.max(0, d.sellingPrice));
    if (d.purchasingPrice !== undefined) updateData.purchasingPrice = String(Math.max(0, d.purchasingPrice));
    if (d.discount !== undefined) updateData.discount = String(Math.max(0, d.discount));
    if (d.notes !== undefined) updateData.notes = d.notes;

    const [updated] = await db.update(lenses).set(updateData).where(eq(lenses.id, validId)).returning();
    revalidatePath("/lenses");
    return { success: true, data: updated };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update lens:", error);
    return { success: false, error: "Failed to update lens" };
  }
}

export async function deleteLens(id: number): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(id);

    await db.delete(lenses).where(eq(lenses.id, validId));
    revalidatePath("/lenses");
    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to delete lens:", error);
    return { success: false, error: "Failed to delete lens" };
  }
}

// ─── Contact / Cosmetic Lenses ─────────────────────────────────────

export async function getContactLenses(options?: {
  search?: string;
  type?: string;
}): Promise<ActionResult<typeof contactLenses.$inferSelect[]>> {
  try {
    await requireAuth();
    const conditions = [];

    if (options?.search) {
      const searchTerm = `%${String(options.search).slice(0, 100)}%`;
      conditions.push(
        or(
          ilike(contactLenses.brand, searchTerm),
          ilike(contactLenses.color, searchTerm)
        )!
      );
    }

    if (options?.type && options.type !== "all") {
      conditions.push(eq(contactLenses.type, options.type));
    }

    const result = await db
      .select()
      .from(contactLenses)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(contactLenses.createdAt));

    return { success: true, data: result };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to fetch contact lenses:", error);
    return { success: false, error: "Failed to fetch contact lenses" };
  }
}

export async function createContactLens(
  input: unknown
): Promise<ActionResult<typeof contactLenses.$inferSelect>> {
  try {
    await requireAuth();

    const parsed = createContactLensSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const [newLens] = await db
      .insert(contactLenses)
      .values({
        ...parsed.data,
        pieces: Math.max(0, parsed.data.pieces || 1),
        sellingPrice: String(Math.max(0, Number(parsed.data.sellingPrice || 0))),
        purchasingPrice: String(Math.max(0, Number(parsed.data.purchasingPrice || 0))),
        discount: String(Math.max(0, Number(parsed.data.discount || 0))),
      })
      .returning();

    revalidatePath("/contact-lenses");
    return { success: true, data: newLens };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to create contact lens:", error);
    return { success: false, error: "Failed to create contact lens" };
  }
}

export async function updateContactLens(
  id: number,
  input: unknown
): Promise<ActionResult<typeof contactLenses.$inferSelect>> {
  try {
    await requireAuth();
    const validId = validateId(id);

    const parsed = updateContactLensSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: parsed.error.errors[0]?.message || "Invalid input" };
    }

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    const d = parsed.data;
    if (d.type !== undefined) updateData.type = d.type;
    if (d.brand !== undefined) updateData.brand = d.brand;
    if (d.color !== undefined) updateData.color = d.color;
    if (d.isClear !== undefined) updateData.isClear = d.isClear;
    if (d.lensPower !== undefined) updateData.lensPower = d.lensPower;
    if (d.pieces !== undefined) updateData.pieces = Math.max(0, d.pieces);
    if (d.sellingPrice !== undefined) updateData.sellingPrice = String(Math.max(0, d.sellingPrice));
    if (d.purchasingPrice !== undefined) updateData.purchasingPrice = String(Math.max(0, d.purchasingPrice));
    if (d.discount !== undefined) updateData.discount = String(Math.max(0, d.discount));

    const [updated] = await db.update(contactLenses).set(updateData).where(eq(contactLenses.id, validId)).returning();
    revalidatePath("/contact-lenses");
    return { success: true, data: updated };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to update contact lens:", error);
    return { success: false, error: "Failed to update contact lens" };
  }
}

export async function deleteContactLens(id: number): Promise<ActionResult> {
  try {
    await requireAuth();
    const validId = validateId(id);

    await db.delete(contactLenses).where(eq(contactLenses.id, validId));
    revalidatePath("/contact-lenses");
    return { success: true, data: null };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to delete contact lens:", error);
    return { success: false, error: "Failed to delete contact lens" };
  }
}

// ─── Inventory Counts ──────────────────────────────────────────────

export async function getInventoryCounts() {
  try {
    await requireAuth();

    const [frameCount] = await db.select({ count: sql<number>`count(*)` }).from(frames);
    const [lensCount] = await db.select({ count: sql<number>`count(*)` }).from(lenses);
    const [contactCount] = await db.select({ count: sql<number>`count(*)` }).from(contactLenses);

    return {
      frames: frameCount?.count || 0,
      lenses: lensCount?.count || 0,
      contactLenses: contactCount?.count || 0,
    };
  } catch {
    return { frames: 0, lenses: 0, contactLenses: 0 };
  }
}

export async function getInventoryValuation() {
  try {
    await requireAuth();

    const [framesResult, lensesResult, contactResult] = await Promise.all([
      db.select({
        purchasing: sql<string>`COALESCE(SUM(purchasing_price::numeric * quantity), 0)`,
        selling: sql<string>`COALESCE(SUM(selling_price::numeric * quantity), 0)`,
        totalStock: sql<string | number>`COALESCE(SUM(quantity), 0)`,
      }).from(frames),
      db.select({
        purchasing: sql<string>`COALESCE(SUM(purchasing_price::numeric * pieces), 0)`,
        selling: sql<string>`COALESCE(SUM(selling_price::numeric * pieces), 0)`,
        totalStock: sql<string | number>`COALESCE(SUM(pieces), 0)`,
      }).from(lenses),
      db.select({
        purchasing: sql<string>`COALESCE(SUM(purchasing_price::numeric * pieces), 0)`,
        selling: sql<string>`COALESCE(SUM(selling_price::numeric * pieces), 0)`,
        totalStock: sql<string | number>`COALESCE(SUM(pieces), 0)`,
      }).from(contactLenses),
    ]);

    const f = framesResult[0];
    const l = lensesResult[0];
    const c = contactResult[0];

    return {
      success: true,
      data: {
        frames: {
          purchasing: Number(f?.purchasing || 0),
          selling: Number(f?.selling || 0),
          totalStock: Number(f?.totalStock || 0),
        },
        lenses: {
          purchasing: Number(l?.purchasing || 0),
          selling: Number(l?.selling || 0),
          totalStock: Number(l?.totalStock || 0),
        },
        contactLenses: {
          purchasing: Number(c?.purchasing || 0),
          selling: Number(c?.selling || 0),
          totalStock: Number(c?.totalStock || 0),
        },
      },
    };
  } catch {
    return { success: false, data: null };
  }
}
