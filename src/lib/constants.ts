export const APP_NAME = "Optical Management System";
export const APP_DESCRIPTION = "Optical Management System";
export const DEFAULT_PRESCRIPTION_SOURCE = "Optical Management System";
export const DEFAULT_CURRENCY = "PKR";
export const CURRENCY_SYMBOL = "₨";

export interface CurrencyOption {
  code: string;
  symbol: string;
  name: string;
  locale: string;
}

export const CURRENCIES: CurrencyOption[] = [
  { code: "PKR", symbol: "₨", name: "Pakistani Rupee", locale: "en-PK" },
  { code: "USD", symbol: "$", name: "US Dollar", locale: "en-US" },
  { code: "EUR", symbol: "€", name: "Euro", locale: "en-IE" },
  { code: "GBP", symbol: "£", name: "British Pound", locale: "en-GB" },
  { code: "AED", symbol: "AED", name: "UAE Dirham", locale: "en-AE" },
  { code: "SAR", symbol: "SAR", name: "Saudi Riyal", locale: "en-SA" },
  { code: "INR", symbol: "₹", name: "Indian Rupee", locale: "en-IN" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar", locale: "en-CA" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar", locale: "en-AU" },
  { code: "QAR", symbol: "QAR", name: "Qatari Riyal", locale: "en-QA" },
  { code: "OMR", symbol: "OMR", name: "Omani Rial", locale: "en-OM" },
  { code: "KWD", symbol: "KWD", name: "Kuwaiti Dinar", locale: "en-KW" },
  { code: "BHD", symbol: "BHD", name: "Bahraini Dinar", locale: "en-BH" },
  { code: "MYR", symbol: "RM", name: "Malaysian Ringgit", locale: "en-MY" },
  { code: "TRY", symbol: "₺", name: "Turkish Lira", locale: "tr-TR" },
];

export function getCurrencyMeta(code?: string | null, symbolOverride?: string | null): CurrencyOption {
  const normalizedCode = (code || DEFAULT_CURRENCY).trim().toUpperCase() || DEFAULT_CURRENCY;
  const preset = CURRENCIES.find((c) => c.code === normalizedCode);
  const customSymbol = symbolOverride?.trim();

  if (preset) {
    return {
      ...preset,
      symbol: customSymbol || preset.symbol,
    };
  }

  return {
    code: normalizedCode,
    symbol: customSymbol || normalizedCode,
    name: normalizedCode,
    locale: "en-US",
  };
}

export const ORDER_STATUSES = [
  { value: "pending", label: "Pending" },
  { value: "proceed", label: "Proceed" },
  { value: "ready", label: "Ready" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "bank", label: "Bank" },
  { value: "easypaisa", label: "Easypaisa" },
  { value: "jazzcash", label: "JazzCash" },
] as const;

export const PRESCRIPTION_SOURCES = [
  { value: "Optical Management System", label: "Optical Management System" },
  { value: "Others", label: "Others" },
] as const;

export const LENS_MATERIALS = [
  { value: "Glass", label: "Glass" },
  { value: "Plastic", label: "Plastic" },
  { value: "Polycarbonate", label: "Polycarbonate" },
  { value: "Polarized", label: "Polarized" },
] as const;

export const LENS_TYPES = [
  { value: "Single Vision", label: "Single Vision" },
  { value: "Bifocal", label: "Bifocal" },
  { value: "Flat Top", label: "Flat Top" },
  { value: "Progression", label: "Progression" },
] as const;

export const LENS_INDEXES = [
  { value: "1.51", label: "1.51" },
  { value: "1.56", label: "1.56" },
  { value: "1.61", label: "1.61" },
  { value: "1.67", label: "1.67" },
  { value: "1.71", label: "1.71" },
  { value: "1.74", label: "1.74" },
] as const;

export const LENS_FEATURES = [
  "Multicoated",
  "UV 400",
  "Antiglare",
  "Anti Blue Ray",
  "Photosun",
  "Transition",
  "Antifog",
  "Hydrophobic",
  "Silk Coated",
  "Polarized",
  "EMI",
  "Antireflection",
  "Hard Coated",
  "Scratch Resistance",
  "Night Vision",
  "High Transmission",
  "Aspheric",
  "Based",
  "Normal",
  "Colored",
  "Gradient Colored",
] as const;

export const STAR_LEVELS = [1, 2, 3, 4, 5] as const;

export const CUSTOMER_STATUSES = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
] as const;

export const FAMILY_RELATIONSHIPS = [
  "Father",
  "Mother",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Husband",
  "Wife",
  "Grandfather",
  "Grandmother",
  "Uncle",
  "Aunt",
  "Cousin",
  "Nephew",
  "Niece",
  "Friend",
  "Other",
] as const;

export const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: "LayoutDashboard" },
  { href: "/customers", label: "Customers", icon: "Users" },
  { href: "/orders", label: "Orders", icon: "ShoppingBag" },
  { href: "/prescriptions", label: "Prescriptions", icon: "Eye" },
  { href: "/frames", label: "Frames", icon: "Glasses" },
  { href: "/lenses", label: "Lenses", icon: "CircleDot" },
  { href: "/contact-lenses", label: "Contact / Cosmetic Lenses", icon: "Disc3" },
  { href: "/reports", label: "Reports", icon: "BarChart3" },
  { href: "/loose-items", label: "Loose Items", icon: "Package" },
  { href: "/daily-expenses", label: "Daily Expenses", icon: "Wallet" },
  { href: "/payments", label: "Payments", icon: "CreditCard" },
  { href: "/settings", label: "Settings", icon: "Settings" },
] as const;

export const ITEMS_PER_PAGE = 20;
