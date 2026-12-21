import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { orders, customers, payments, frames } from "@/lib/db/schema";
import { desc } from "drizzle-orm";
import { logActivity } from "@/lib/actions/activity-logs";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit";

/**
 * Sanitize a CSV cell value to prevent formula injection.
 * Values starting with =, +, -, @, \t, \r are prefixed with a single quote.
 */
function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  // Escape quotes and wrap in quotes if contains comma
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function csvRow(cells: (string | number | null | undefined)[]): string {
  return cells.map(sanitizeCsvCell).join(",");
}

export async function GET(request: Request) {
  // Authentication check
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate limiting
  if (!rateLimit(`export-${session.user.id}`, RATE_LIMITS.EXPORT.maxAttempts, RATE_LIMITS.EXPORT.windowMs)) {
    return NextResponse.json({ error: "Too many export requests. Please wait." }, { status: 429 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "orders";

  // Validate export type
  const allowedTypes = ["orders", "customers", "payments", "frames"];
  if (!allowedTypes.includes(type)) {
    return NextResponse.json({ error: "Invalid export type" }, { status: 400 });
  }

  try {
    let csv = "";

    if (type === "orders") {
      const data = await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(500);
      csv = csvRow(["Order #", "Frame Brand", "Lens Type", "Total", "Advance", "Remaining", "Status", "Payment Status", "Date"]) + "\n";
      for (const o of data) {
        csv += csvRow([o.orderNumber, o.frameBrand, o.lensType, o.total, o.advance, o.remaining, o.status, o.paymentStatus, o.createdAt.toISOString().slice(0, 10)]) + "\n";
      }
    } else if (type === "customers") {
      const data = await db.select().from(customers).orderBy(desc(customers.createdAt)).limit(500);
      csv = csvRow(["Customer ID", "Name", "Phone", "Address", "Star Rating", "Status", "Registered"]) + "\n";
      for (const c of data) {
        csv += csvRow([c.customerId, c.fullName, c.phone, c.address, c.starRating, c.status, c.createdAt.toISOString().slice(0, 10)]) + "\n";
      }
    } else if (type === "payments") {
      const data = await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(500);
      csv = csvRow(["Payment ID", "Amount", "Method", "Notes", "Date", "Payment Date"]) + "\n";
      for (const p of data) {
        csv += csvRow([p.paymentId, p.amount, p.paymentMethod, p.referenceNotes, p.createdAt.toISOString().slice(0, 10), p.paymentDate ? p.paymentDate.toISOString().slice(0, 10) : ""]) + "\n";
      }
    } else if (type === "frames") {
      const data = await db.select().from(frames).orderBy(desc(frames.createdAt)).limit(500);
      csv = csvRow(["Frame ID", "Brand", "Model No", "Type", "Category", "Selling Price", "Quantity", "Status", "Date"]) + "\n";
      for (const f of data) {
        csv += csvRow([f.id, f.brand, f.modelNo, f.frameType, f.category, f.sellingPrice, f.quantity, f.status, f.createdAt.toISOString().slice(0, 10)]) + "\n";
      }
    }

    // Log the export activity
    await logActivity({
      action: `Exported ${type} data as CSV`,
      entityType: "export",
      details: { exportType: type, userId: session.user.id },
    });

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename=optical-management-${type}-${new Date().toISOString().slice(0, 10)}.csv`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
