"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@/lib/constants";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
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

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-sidebar text-sidebar-foreground z-30">
      {/* Brand */}
      <div className="flex items-center gap-3 h-16 px-6 border-b border-sidebar-border">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-sidebar-accent/20">
          <Eye className="w-5 h-5 text-sidebar-accent" />
        </div>
        <div>
          <h1 className="text-base font-bold text-white tracking-tight">OPTICAL</h1>
          <p className="text-[10px] text-sidebar-foreground/50 uppercase tracking-widest">Management System</p>
        </div>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 py-4">
        <nav className="px-3 space-y-1">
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
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-sidebar-accent/15 text-sidebar-accent"
                    : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-white/5"
                )}
              >
                {Icon && <Icon className={cn("w-5 h-5 shrink-0", isActive && "text-sidebar-accent")} />}
                <span>{item.label}</span>
                {isActive && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full bg-sidebar-accent" />
                )}
              </Link>
            );
          })}
        </nav>
      </ScrollArea>

      {/* Footer */}
      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3 px-2">
          <div className="w-8 h-8 rounded-full bg-sidebar-accent/20 flex items-center justify-center">
            <span className="text-xs font-bold text-sidebar-accent">OMS</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-white truncate">Admin</p>
            <p className="text-[10px] text-sidebar-foreground/50 truncate">Optical Management System</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
