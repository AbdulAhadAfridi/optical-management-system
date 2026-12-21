"use server";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { compare, hash } from "bcryptjs";
import { requireAuth } from "@/lib/auth-guard";

type ActionResult = { success: true } | { success: false; error: string };

export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const userId = Number(session.user?.id);

    console.log("[changePassword] called for userId:", userId);

    if (!userId || isNaN(userId)) {
      return { success: false, error: "Could not identify user" };
    }

    if (!input.currentPassword || !input.newPassword) {
      return { success: false, error: "Both fields are required" };
    }

    if (input.newPassword.length < 6) {
      return { success: false, error: "New password must be at least 6 characters" };
    }

    if (input.newPassword.length > 128) {
      return { success: false, error: "Password is too long" };
    }

    if (input.currentPassword === input.newPassword) {
      return { success: false, error: "New password must be different from current password" };
    }

    // Get current user from DB
    const [user] = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      return { success: false, error: "User not found" };
    }

    // Verify current password
    const isValid = await compare(input.currentPassword, user.passwordHash);
    if (!isValid) {
      return { success: false, error: "Current password is incorrect" };
    }

    // Hash new password and update
    const newHash = await hash(input.newPassword, 12);
    await db
      .update(users)
      .set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(users.id, userId));

    return { success: true };
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return { success: false, error: "Unauthorized" };
    }
    console.error("Failed to change password:", error);
    return { success: false, error: "Failed to change password" };
  }
}
