"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
// import { Badge } from "@/components/ui/badge";
import { getPrescriptions } from "@/lib/actions/prescriptions";
import { getCustomerById } from "@/lib/actions/customers";
import { formatDate, getInitials } from "@/lib/utils";
import { DEFAULT_PRESCRIPTION_SOURCE } from "@/lib/constants";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { PrescriptionPrint } from "@/components/print/prescription-print";

type AnyRecord = Record<string, unknown>;

export default function PrescriptionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [rx, setRx] = useState<AnyRecord | null>(null);
  const [customer, setCustomer] = useState<AnyRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const printRef = useRef<HTMLDivElement>(null);

  function handlePrint() {
    const content = printRef.current;
    if (!content) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`<html><head><title>Prescription</title><style>body{margin:0;font-family:Inter,sans-serif;font-size:14px}table{border-collapse:collapse}th,td{border:1px solid #000;padding:6px 8px}.font-bold{font-weight:700}.font-semibold{font-weight:600}.font-medium{font-weight:500}.font-mono{font-family:monospace}.text-xs{font-size:11px}.text-sm{font-size:13px}.text-lg{font-size:18px}.text-2xl{font-size:24px}.text-center{text-align:center}.text-right{text-align:right}.text-left{text-align:left}.bg-gray-100{background:#f3f4f6}.border-2{border:2px solid #000}.border-t{border-top:1px solid #000}.border-b-2{border-bottom:2px solid #000}.mb-4{margin-bottom:16px}.mb-6{margin-bottom:24px}.mb-1{margin-bottom:4px}.mt-1{margin-top:4px}.mt-2{margin-top:8px}.mt-12{margin-top:48px}.p-2{padding:8px}.p-3{padding:12px}.p-4{padding:16px}.p-8{padding:32px}.pb-4{padding-bottom:16px}.pt-4{padding-top:16px}.w-full{width:100%}.w-16{width:64px}.w-40{width:160px}.mx-auto{margin:0 auto}.max-w-\\[800px\\]{max-width:800px}.flex{display:flex}.justify-between{justify-content:space-between}.items-end{align-items:flex-end}.grid{display:grid}.grid-cols-3{grid-template-columns:repeat(3,1fr)}.gap-4{gap:16px}.tracking-wide{letter-spacing:0.05em}.rounded{border-radius:4px}@media print{body{margin:0}}</style></head><body>`);
    printWindow.document.write(content.innerHTML);
    printWindow.document.write("</body></html>");
    printWindow.document.close();
    printWindow.onload = () => { printWindow.print(); printWindow.close(); };
  }

  useEffect(() => {
    async function load() {
      // We need to find this specific prescription — getPrescriptions returns by customer, so we need a different approach
      // For now load all and filter
      const allRes = await getPrescriptions();
      if (allRes.success) {
        const found = (allRes.data as unknown as AnyRecord[]).find(r => r.id === Number(id));
        if (found) {
          setRx(found);
          const custRes = await getCustomerById(found.customerId as number);
          if (custRes.success) setCustomer(custRes.data as unknown as AnyRecord);
        } else { toast.error("Prescription not found"); router.push("/prescriptions"); }
      }
      setLoading(false);
    }
    load();
  }, [id, router]);

  if (loading) return <div className="space-y-6"><Skeleton className="h-8 w-64" /><Skeleton className="h-64 w-full" /></div>;
  if (!rx) return null;

  const eyeData = [
    { eye: "OD (Right)", sph: rx.odSph, cyl: rx.odCyl, axis: rx.odAxis, va: rx.odVa, add: rx.odAdd },
    { eye: "OS (Left)", sph: rx.osSph, cyl: rx.osCyl, axis: rx.osAxis, va: rx.osVa, add: rx.osAdd },
  ];

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div className="flex items-center gap-4">
        <Link href="/prescriptions"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
        <div>
          <h1 className="text-2xl font-bold">Prescription Detail</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Source: {(rx.source as string) || DEFAULT_PRESCRIPTION_SOURCE} • {formatDate((rx.prescriptionDate || rx.createdAt) as string)}</p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5 ml-auto" onClick={handlePrint}>
          <Printer className="w-3.5 h-3.5" /> Print Rx
        </Button>
      </div>

      {customer && (
        <Card>
          <CardContent className="pt-6">
            <Link href={`/customers/${customer.id}`} className="flex items-center gap-3 hover:bg-muted/50 p-2 rounded-lg -m-2 transition-colors">
              <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary font-bold text-sm flex items-center justify-center">{getInitials(customer.fullName as string)}</div>
              <div><p className="font-medium text-sm">{customer.fullName as string}</p><p className="text-xs text-muted-foreground">{customer.customerId as string}</p></div>
            </Link>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Eye Prescription</CardTitle></CardHeader>
        <CardContent>
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr><th className="p-3 text-left font-medium">Eye</th><th className="p-3 text-left font-medium">SPH</th><th className="p-3 text-left font-medium">CYL</th><th className="p-3 text-left font-medium">AXIS</th><th className="p-3 text-left font-medium">V/A</th><th className="p-3 text-left font-medium">ADD</th></tr>
              </thead>
              <tbody>
                {eyeData.map(e => (
                  <tr key={e.eye} className="border-t">
                    <td className="p-3 font-medium">{e.eye}</td>
                    <td className="p-3 font-mono">{(e.sph as string) || "—"}</td>
                    <td className="p-3 font-mono">{(e.cyl as string) || "—"}</td>
                    <td className="p-3 font-mono">{(e.axis as string) || "—"}</td>
                    <td className="p-3 font-mono">{(e.va as string) || "—"}</td>
                    <td className="p-3 font-mono">{(e.add as string) || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-3 gap-4 mt-4">
            <div><p className="text-xs text-muted-foreground">PD</p><p className="font-medium font-mono">{(rx.pd as string) || "—"}</p></div>
            <div><p className="text-xs text-muted-foreground">Near PD</p><p className="font-medium font-mono">{(rx.nearPd as string) || "—"}</p></div>
            <div><p className="text-xs text-muted-foreground">Prism</p><p className="font-medium font-mono">{(rx.prism as string) || "—"}</p></div>
          </div>
          {rx.remarks ? <div className="mt-4 p-3 bg-muted/50 rounded-lg"><p className="text-xs text-muted-foreground mb-1">Remarks</p><p className="text-sm">{String(rx.remarks)}</p></div> : null}
        </CardContent>
      </Card>

      {/* Hidden print container */}
      <div ref={printRef} className="hidden">
        <PrescriptionPrint prescription={rx} customer={customer} />
      </div>
    </div>
  );
}
