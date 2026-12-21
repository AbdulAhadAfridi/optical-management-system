import { z } from "zod";
import { DEFAULT_PRESCRIPTION_SOURCE } from "./constants";

// ─── Customer ──────────────────────────────────────────────────────
export const createCustomerSchema = z.object({
  fullName: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(255, "Name too long"),
  phone: z
    .string()
    .min(10, "Phone must be at least 10 digits")
    .max(20, "Phone too long"),
  address: z.string().max(500).optional().nullable(),
  starRating: z.coerce.number().min(0).max(5).optional().default(0),
  notes: z.string().max(1000).optional().nullable(),
  status: z.enum(["active", "inactive"]).optional().default("active"),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;

// ─── Family Member ─────────────────────────────────────────────────
export const createFamilyMemberSchema = z.object({
  customerId: z.coerce.number().positive(),
  name: z.string().min(2).max(255),
  relationship: z.string().max(100).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export type CreateFamilyMemberInput = z.infer<typeof createFamilyMemberSchema>;

// ─── Prescription ──────────────────────────────────────────────────
export const createPrescriptionSchema = z.object({
  customerId: z.coerce.number().positive(),
  familyMemberId: z.coerce.number().positive().optional().nullable(),
  personName: z.string().max(255).optional().nullable(),
  source: z.string().max(50).optional().default(DEFAULT_PRESCRIPTION_SOURCE),
  otherSourceName: z.string().max(255).optional().nullable(),

  // OD (Right Eye)
  odSph: z.string().max(20).optional().nullable(),
  odCyl: z.string().max(20).optional().nullable(),
  odAxis: z.string().max(20).optional().nullable(),
  odVa: z.string().max(20).optional().nullable(),
  odAdd: z.string().max(20).optional().nullable(),

  // OS (Left Eye)
  osSph: z.string().max(20).optional().nullable(),
  osCyl: z.string().max(20).optional().nullable(),
  osAxis: z.string().max(20).optional().nullable(),
  osVa: z.string().max(20).optional().nullable(),
  osAdd: z.string().max(20).optional().nullable(),

  // Additional
  pd: z.string().max(20).optional().nullable(),
  nearPd: z.string().max(20).optional().nullable(),
  prism: z.string().max(50).optional().nullable(),
  remarks: z.string().max(500).optional().nullable(),
  prescriptionDate: z.string().optional().nullable(),
});

export type CreatePrescriptionInput = z.infer<typeof createPrescriptionSchema>;

// ─── Frame ─────────────────────────────────────────────────────────
export const createFrameSchema = z.object({
  brand: z.string().max(255).optional().nullable(),
  modelNo: z.string().max(255).optional().nullable(),
  frameType: z.string().max(100).optional().nullable(),
  color: z.string().max(100).optional().nullable(),
  material: z.string().max(100).optional().nullable(),
  size: z.string().max(50).optional().nullable(),
  category: z.string().max(100).optional().nullable(),
  quantity: z.coerce.number().min(0).optional().default(1),
  sellingPrice: z.coerce.number().min(0).optional().default(0),
  purchasingPrice: z.coerce.number().min(0).optional().default(0),
  discount: z.coerce.number().min(0).optional().default(0),
  notes: z.string().max(500).optional().nullable(),
  status: z.enum(["available", "sold", "damaged"]).optional().default("available"),
});

export const updateFrameSchema = createFrameSchema.partial();
export type UpdateFrameInput = z.infer<typeof updateFrameSchema>;

export type CreateFrameInput = z.infer<typeof createFrameSchema>;

// ─── Lens ──────────────────────────────────────────────────────────
export const createLensSchema = z.object({
  material: z.string().max(100).optional().nullable(),
  lensType: z.string().max(100).optional().nullable(),
  lensSign: z.enum(["positive", "negative"]).optional().nullable(),
  lensIndex: z.string().max(10).optional().nullable(),
  features: z.array(z.string()).optional().default([]),
  pieces: z.coerce.number().min(0).optional().default(1),
  sellingPrice: z.coerce.number().min(0).optional().default(0),
  purchasingPrice: z.coerce.number().min(0).optional().default(0),
  discount: z.coerce.number().min(0).optional().default(0),
  notes: z.string().max(500).optional().nullable(),
});

export const updateLensSchema = createLensSchema.partial();
export type UpdateLensInput = z.infer<typeof updateLensSchema>;

export type CreateLensInput = z.infer<typeof createLensSchema>;

// ─── Contact / Cosmetic Lens ───────────────────────────────────────
export const createContactLensSchema = z.object({
  type: z.enum(["contact", "cosmetic"]).default("contact"),
  brand: z.string().max(255).optional().nullable(),
  color: z.string().max(100).optional().nullable(),
  isClear: z.boolean().optional().default(false),
  lensPower: z.string().max(50).optional().nullable(),
  pieces: z.coerce.number().min(0).optional().default(1),
  sellingPrice: z.coerce.number().min(0).optional().default(0),
  purchasingPrice: z.coerce.number().min(0).optional().default(0),
  discount: z.coerce.number().min(0).optional().default(0),
});

export const updateContactLensSchema = createContactLensSchema.partial();
export type UpdateContactLensInput = z.infer<typeof updateContactLensSchema>;

export type CreateContactLensInput = z.infer<typeof createContactLensSchema>;

// ─── Order ─────────────────────────────────────────────────────────
export const createOrderSchema = z.object({
  customerId: z.coerce.number().positive(),
  familyMemberId: z.coerce.number().positive().optional().nullable(),
  prescriptionId: z.coerce.number().positive().optional().nullable(),

  // Frame
  frameId: z.coerce.number().positive().optional().nullable(),
  frameBrand: z.string().max(255).optional().nullable(),
  frameModel: z.string().max(255).optional().nullable(),
  frameType: z.string().max(100).optional().nullable(),
  frameColor: z.string().max(100).optional().nullable(),
  frameMaterial: z.string().max(100).optional().nullable(),
  frameSize: z.string().max(50).optional().nullable(),
  framePrice: z.coerce.number().min(0).optional().default(0),
  frameDiscount: z.coerce.number().min(0).optional().default(0),

  // Lens
  lensMaterial: z.string().max(100).optional().nullable(),
  lensType: z.string().max(100).optional().nullable(),
  lensIndex: z.string().max(10).optional().nullable(),
  lensFeatures: z.array(z.string()).optional().default([]),
  lensPrice: z.coerce.number().min(0).optional().default(0),
  lensDiscount: z.coerce.number().min(0).optional().default(0),

  // Contact Lens
  contactLensBrand: z.string().max(255).optional().nullable(),
  contactLensColor: z.string().max(100).optional().nullable(),
  contactLensPower: z.string().max(50).optional().nullable(),
  contactLensPrice: z.coerce.number().min(0).optional().default(0),
  contactLensDiscount: z.coerce.number().min(0).optional().default(0),

  // Cosmetic Lens
  cosmeticLensBrand: z.string().max(255).optional().nullable(),
  cosmeticLensColor: z.string().max(100).optional().nullable(),
  cosmeticLensPower: z.string().max(50).optional().nullable(),
  cosmeticLensPrice: z.coerce.number().min(0).optional().default(0),
  cosmeticLensDiscount: z.coerce.number().min(0).optional().default(0),

  // Financials
  subtotal: z.coerce.number().min(0).optional().default(0),
  discount: z.coerce.number().min(0).optional().default(0),
  total: z.coerce.number().min(0).optional().default(0),
  advance: z.coerce.number().min(0).optional().default(0),
  amountReceived: z.coerce.number().min(0).optional().default(0),
  remaining: z.coerce.number().min(0).optional().default(0),

  paymentMethod: z.string().max(50).optional().nullable(),
  status: z.enum(["pending", "proceed", "ready", "delivered", "cancelled"]).optional().default("pending"),
  notes: z.string().max(1000).optional().nullable(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const updateOrderSchema = createOrderSchema.partial();
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;

// ─── Payment ───────────────────────────────────────────────────────
export const createPaymentSchema = z.object({
  customerId: z.coerce.number().positive(),
  orderId: z.coerce.number().positive().optional().nullable(),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  paymentMethod: z.string().min(1, "Payment method required").max(50),
  referenceNotes: z.string().max(500).optional().nullable(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

// ─── Auth ──────────────────────────────────────────────────────────
export const loginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;

// ─── Loose Item ────────────────────────────────────────────────────
export const looseItemEntrySchema = z.object({
  name: z.string().min(1, "Item name required").max(255),
  price: z.coerce.number().min(0),
});

export const createLooseItemSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  items: z.array(looseItemEntrySchema).optional().default([]),
  total: z.coerce.number().min(0).optional().default(0),
  lensSolution: z.coerce.number().min(0).optional().default(0),
  onlyFrames: z.coerce.number().min(0).optional().default(0),
  onlySunglasses: z.coerce.number().min(0).optional().default(0),
  colorLens: z.coerce.number().min(0).optional().default(0),
  clearLens: z.coerce.number().min(0).optional().default(0),
  eyeTesting: z.coerce.number().min(0).optional().default(0),
  cleaner: z.coerce.number().min(0).optional().default(0),
  repairingService: z.coerce.number().min(0).optional().default(0),
  others: z.coerce.number().min(0).optional().default(0),
  halfEye: z.coerce.number().min(0).optional().default(0),
  note: z.string().max(500).optional().nullable(),
});

export type CreateLooseItemInput = z.infer<typeof createLooseItemSchema>;

// ─── Daily Expense ─────────────────────────────────────────────────
export const expenseItemSchema = z.object({
  name: z.string().min(1, "Item name required").max(255),
  price: z.coerce.number().min(0),
});

export const createDailyExpenseSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format"),
  items: z.array(expenseItemSchema).min(1, "At least one expense item required"),
  total: z.coerce.number().min(0).optional().default(0),
});

export const updateDailyExpenseSchema = createDailyExpenseSchema.partial();
export type CreateDailyExpenseInput = z.infer<typeof createDailyExpenseSchema>;
export type UpdateDailyExpenseInput = z.infer<typeof updateDailyExpenseSchema>;

