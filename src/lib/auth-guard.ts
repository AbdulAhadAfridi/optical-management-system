import { auth } from "@/lib/auth";

/**
 * Server-side authentication guard.
 * Call at the top of every Server Action to enforce authentication.
 * Throws if user is not authenticated — no data is returned.
 */
export async function requireAuth() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  return session;
}

/**
 * Validate that an ID is a positive integer.
 * Prevents IDOR via manipulated IDs (negative, NaN, etc.)
 */
export function validateId(id: unknown): number {
  const num = Number(id);
  if (!Number.isInteger(num) || num <= 0) {
    throw new Error("Invalid ID");
  }
  return num;
}
