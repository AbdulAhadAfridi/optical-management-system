"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useCurrency } from "@/components/providers/currency-provider";

interface RevenueToggleProps {
  value: string;
  className?: string;
}

export function RevenueToggle({ value, className = "" }: RevenueToggleProps) {
  const [visible, setVisible] = useState(false);
  const { symbol } = useCurrency();

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span>{visible ? value : `${symbol} •••••`}</span>
      <button
        onClick={() => setVisible(!visible)}
        className="text-current opacity-70 hover:opacity-100 transition-opacity cursor-pointer p-0.5"
        aria-label={visible ? "Hide revenue" : "Show revenue"}
        type="button"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </span>
  );
}
