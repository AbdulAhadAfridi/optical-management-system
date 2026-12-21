"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@/lib/constants";
import {
  Menu,
  X,
  Eye,
  LayoutDashboard,
  Users,
  Glasses,
  CircleDot,
  Disc3,
  ShoppingBag,
  CreditCard,
  BarChart3,
  Settings,
  Package,
  Wallet,
} from "lucide-react";

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Users,
  Eye,
  Glasses,
  CircleDot,
  Disc3,
  ShoppingBag,
  CreditCard,
  BarChart3,
  Settings,
  Package,
  Wallet,
};

export function MobileNav() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  return (
    <>
      {/* Hamburger button — visible on mobile/tablet */}
      <button
        onClick={() => setIsOpen(true)}
        aria-label="Open navigation menu"
        className="lg:hidden flex items-center justify-center w-10 h-10 rounded-lg border-2 border-gray-300 bg-white text-gray-800 hover:bg-gray-100 active:bg-gray-200 shadow-sm transition-colors"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Drawer */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 ease-in-out lg:hidden",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
        style={{ backgroundColor: "#023020", color: "#008000" }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between h-16 px-6"
          style={{ borderBottom: "1px solid #1e3a26" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex items-center justify-center w-8 h-8 rounded-lg"
              style={{ backgroundColor: "rgba(34,197,94,0.2)" }}
            >
              <Eye className="w-4 h-4" style={{ color: "#22c55e" }} />
            </div>
            <span className="text-sm font-bold text-white">Optical Management System</span>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="hover:text-white cursor-pointer transition-colors"
            style={{ color: "#a0aec0" }}
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <div
          className="overflow-y-auto"
          style={{
            height: "calc(100vh - 4rem)",
            backgroundColor: "#0f1a12",
          }}
        >
          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = iconMap[item.icon];
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all"
                  style={{
                    backgroundColor: isActive
                      ? "rgba(34,197,94,0.15)"
                      : "transparent",
                    color: isActive ? "#22c55e" : "#e2e8f0",
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                        "rgba(255,255,255,0.07)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) {
                      (e.currentTarget as HTMLAnchorElement).style.backgroundColor =
                        "transparent";
                    }
                  }}
                >
                  {Icon && <Icon className="w-5 h-5 shrink-0" />}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </>
  );
}
