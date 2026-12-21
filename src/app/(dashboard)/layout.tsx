import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { CurrencyProvider } from "@/components/providers/currency-provider";
import { getCurrencySettings } from "@/lib/actions/settings";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { currency, symbol } = await getCurrencySettings();

  return (
    <CurrencyProvider initialCurrency={currency} initialSymbol={symbol}>
      <div className="min-h-screen bg-background overflow-x-hidden">
        <Sidebar />
        <div className="lg:pl-64 flex flex-col min-h-screen">
          <Header />
          <main className="flex-1 p-4 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </CurrencyProvider>
  );
}
