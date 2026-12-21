"use server";

import { signIn, signOut } from "@/lib/auth";
import { AuthError } from "next-auth";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export async function loginAction(formData: FormData) {
  const email = (formData.get("email") as string || "").toLowerCase().trim();
  const password = formData.get("password") as string;

  // Input validation
  if (!email || !password) {
    return { error: "Email and password are required" };
  }
  if (email.length > 255 || password.length > 128) {
    return { error: "Invalid credentials" };
  }

  // Rate limiting by email to prevent brute-force
  if (!rateLimit(`login-${email}`, RATE_LIMITS.LOGIN.maxAttempts, RATE_LIMITS.LOGIN.windowMs)) {
    return { error: "Too many login attempts. Please wait a minute before trying again." };
  }

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return { error: "Invalid email or password" };
        default:
          return { error: "Something went wrong" };
      }
    }
    throw error;
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
