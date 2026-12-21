"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CURRENCY_SYMBOL, DEFAULT_CURRENCY, getCurrencyMeta } from "@/lib/constants";
import { setActiveCurrency } from "@/lib/utils";

interface CurrencyContextValue {
  currency: string;
  symbol: string;
  setCurrency: (code?: string | null, symbol?: string | null) => void;
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: DEFAULT_CURRENCY,
  symbol: CURRENCY_SYMBOL,
  setCurrency: () => {},
});

export function CurrencyProvider({
  initialCurrency,
  initialSymbol,
  children,
}: {
  initialCurrency: string;
  initialSymbol: string;
  children: React.ReactNode;
}) {
  const [override, setOverride] = useState<{ currency: string; symbol: string } | null>(null);
  const initialMeta = getCurrencyMeta(initialCurrency, initialSymbol);
  const currency = override?.currency ?? initialMeta.code;
  const symbol = override?.symbol ?? initialMeta.symbol;

  // Keep module-level formatter synchronized during render and after hydration
  setActiveCurrency(currency, symbol);

  useEffect(() => {
    setActiveCurrency(currency, symbol);
  }, [currency, symbol]);

  const setCurrency = useCallback((code?: string | null, nextSymbol?: string | null) => {
    const meta = getCurrencyMeta(code, nextSymbol);
    setActiveCurrency(meta.code, meta.symbol);
    setOverride({ currency: meta.code, symbol: meta.symbol });
  }, []);

  return (
    <CurrencyContext.Provider value={{ currency, symbol, setCurrency }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
