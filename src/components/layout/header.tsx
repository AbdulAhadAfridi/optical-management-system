"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { MobileNav } from "./mobile-nav";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Search, Bell, LogOut, User, ShoppingBag, Glasses } from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants";
import { logoutAction } from "@/lib/actions/auth";
import { globalSearch } from "@/lib/actions/search";

type SearchResult = { type: string; id: number; title: string; subtitle: string; href: string };

function getPageTitle(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  const item = NAV_ITEMS.find((item) => item.href !== "/" ? pathname.startsWith(item.href) : false);
  return item?.label || "Optical Management System";
}

const iconMap: Record<string, React.ReactNode> = {
  Customer: <User className="w-4 h-4 text-blue-500" />,
  Order: <ShoppingBag className="w-4 h-4 text-primary" />,
  Frame: <Glasses className="w-4 h-4 text-amber-500" />,
};

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const title = getPageTitle(pathname);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  function handleQueryChange(value: string) {
    setQuery(value);
    if (!value || value.length < 2) {
      setResults([]);
      setShowResults(false);
    }
  }

  useEffect(() => {
    if (!query || query.length < 2) return;
    const t = setTimeout(async () => {
      const res = await globalSearch(query);
      if (res.success) { setResults(res.data); setShowResults(true); }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowResults(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSelect(href: string) {
    setQuery(""); setShowResults(false); router.push(href);
  }

  return (
    <header className="sticky top-0 z-20 flex items-center gap-4 h-16 px-4 lg:px-8 bg-white/80 backdrop-blur-md border-b border-border">
      <MobileNav />
      <h2 className="text-lg font-semibold text-foreground hidden sm:block">{title}</h2>
      <div className="flex-1" />

      {/* Global Search */}
      <div ref={searchRef} className="hidden md:flex relative max-w-sm w-full">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search customers, orders..."
          className="pl-9 bg-muted/50 border-0 focus-visible:ring-1"
          value={query}
          onChange={e => handleQueryChange(e.target.value)}
          onFocus={() => results.length > 0 && setShowResults(true)}
        />
        {showResults && results.length > 0 && (
          <div className="absolute top-full mt-1 left-0 right-0 bg-white rounded-lg shadow-lg border z-50 max-h-72 overflow-y-auto">
            {results.map(r => (
              <button key={`${r.type}-${r.id}`} onClick={() => handleSelect(r.href)}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/50 transition-colors cursor-pointer">
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">{iconMap[r.type]}</div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{r.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{r.subtitle}</p>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0">{r.type}</span>
              </button>
            ))}
          </div>
        )}
        {showResults && results.length === 0 && query.length >= 2 && (
          <div className="absolute top-full mt-1 left-0 right-0 bg-white rounded-lg shadow-lg border z-50 p-4 text-center">
            <p className="text-sm text-muted-foreground">No results for &quot;{query}&quot;</p>
          </div>
        )}
      </div>

      <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
        <Bell className="h-5 w-5 text-muted-foreground" />
        <span className="absolute top-1 right-1 w-2 h-2 bg-primary rounded-full" />
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="relative h-8 w-8 rounded-full">
            <Avatar className="h-8 w-8"><AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">OMS</AvatarFallback></Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">Admin</p>
              <p className="text-xs leading-none text-muted-foreground">admin@oms.com</p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link href="/profile" className="cursor-pointer"><User className="mr-2 h-4 w-4" /> Profile</Link></DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive cursor-pointer" onClick={() => logoutAction()}><LogOut className="mr-2 h-4 w-4" /> Log out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
