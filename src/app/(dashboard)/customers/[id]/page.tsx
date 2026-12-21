"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, User, Phone, MapPin, Star, Edit2, Trash2, Plus, Clock, FileText, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { getCustomerById, deleteCustomer } from "@/lib/actions/customers";
import { getOrders } from "@/lib/actions/orders";
import { getPrescriptions, createPrescription } from "@/lib/actions/prescriptions";
import { getFamilyMembers, createFamilyMember } from "@/lib/actions/family";
import { formatDate, formatCurrency, getInitials } from "@/lib/utils";
import { DEFAULT_PRESCRIPTION_SOURCE } from "@/lib/constants";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

type AnyRecord = Record<string, unknown>;

export default function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [customer, setCustomer] = useState<AnyRecord | null>(null);
  const [orders, setOrders] = useState<AnyRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<AnyRecord[]>([]);
  const [family, setFamily] = useState<AnyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [familyDialogOpen, setFamilyDialogOpen] = useState(false);
  const [savingFamily, setSavingFamily] = useState(false);
  const [rxDialogOpen, setRxDialogOpen] = useState(false);
  const [savingRx, setSavingRx] = useState(false);

  useEffect(() => {
    async function load() {
      const custId = Number(id);
      const [custRes, ordRes, rxRes, famRes] = await Promise.all([
        getCustomerById(custId),
        getOrders({ search: undefined }),
        getPrescriptions(custId),
        getFamilyMembers(custId),
      ]);
      if (custRes.success) setCustomer(custRes.data as unknown as AnyRecord);
      else { toast.error(custRes.error); router.push("/customers"); return; }
      if (ordRes.success) {
        const custOrders = (ordRes.data as unknown as AnyRecord[]).filter(
          (o) => o.customerId === custId
        );
        setOrders(custOrders);
      }
      if (rxRes.success) setPrescriptions(rxRes.data as unknown as AnyRecord[]);
      if (famRes.success) setFamily(famRes.data as unknown as AnyRecord[]);
      setLoading(false);
    }
    load();
  }, [id, router]);

  async function handleDelete() {
    const result = await deleteCustomer(Number(id));
    if (result.success) { toast.success("Customer deleted"); router.push("/customers"); }
    else toast.error(result.error);
  }

  async function handleAddFamily(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingFamily(true);
    const fd = new FormData(e.currentTarget);
    const res = await createFamilyMember({
      customerId: Number(id),
      name: fd.get("name") as string,
      relationship: fd.get("relationship") as string || null,
    });
    if (res.success) {
      toast.success("Family member added!");
      setFamily(prev => [res.data as unknown as AnyRecord, ...prev]);
      setFamilyDialogOpen(false);
    } else toast.error(res.error);
    setSavingFamily(false);
  }

  async function handleAddPrescription(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingRx(true);
    const fd = new FormData(e.currentTarget);
    const res = await createPrescription({
      customerId: Number(id),
      source: fd.get("source") as string || DEFAULT_PRESCRIPTION_SOURCE,
      odSph: fd.get("odSph") as string || null,
      odCyl: fd.get("odCyl") as string || null,
      odAxis: fd.get("odAxis") as string || null,
      odVa: fd.get("odVa") as string || null,
      odAdd: fd.get("odAdd") as string || null,
      osSph: fd.get("osSph") as string || null,
      osCyl: fd.get("osCyl") as string || null,
      osAxis: fd.get("osAxis") as string || null,
      osVa: fd.get("osVa") as string || null,
      osAdd: fd.get("osAdd") as string || null,
      pd: fd.get("pd") as string || null,
      nearPd: fd.get("nearPd") as string || null,
      prism: fd.get("prism") as string || null,
      remarks: fd.get("remarks") as string || null,
      prescriptionDate: fd.get("prescriptionDate") as string || null,
    });
    if (res.success) {
      toast.success("Prescription added!");
      setPrescriptions(prev => [res.data as unknown as AnyRecord, ...prev]);
      setRxDialogOpen(false);
    } else toast.error(res.error);
    setSavingRx(false);
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center gap-4"><Skeleton className="w-10 h-10 rounded-lg" /><div className="space-y-2"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-32" /></div></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6"><Skeleton className="h-48" /><Skeleton className="h-48 md:col-span-2" /></div>
      </div>
    );
  }
  if (!customer) return null;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <Link href="/customers"><Button variant="ghost" size="icon" className="shrink-0"><ArrowLeft className="w-4 h-4" /></Button></Link>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-primary/10 text-primary font-bold text-sm sm:text-lg flex items-center justify-center shrink-0">{getInitials(customer.fullName as string)}</div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold truncate">{customer.fullName as string}</h1>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <Badge variant="outline" className="text-xs">{customer.customerId as string}</Badge>
                <Badge variant={customer.status === "active" ? "default" : "secondary"} className="text-xs">{customer.status as string}</Badge>
                {(customer.starRating as number) > 0 && (
                  <div className="flex items-center gap-0.5">{Array.from({ length: customer.starRating as number }).map((_, i) => (<Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />))}</div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
          <Link href={`/customers/${id}/edit`}><Button variant="outline" size="sm" className="gap-1.5"><Edit2 className="w-3.5 h-3.5" /> Edit</Button></Link>
          <Button variant="outline" size="sm" className="gap-1.5 text-destructive hover:text-destructive" onClick={() => setDeleteOpen(true)}><Trash2 className="w-3.5 h-3.5" /> Delete</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Info Sidebar */}
        <Card>
          <CardHeader><CardTitle className="text-base">Customer Information</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <InfoRow icon={<User className="w-4 h-4" />} label="Full Name" value={customer.fullName as string} />
            <InfoRow icon={<Phone className="w-4 h-4" />} label="Phone" value={customer.phone as string} />
            {customer.address ? <InfoRow icon={<MapPin className="w-4 h-4" />} label="Address" value={String(customer.address)} /> : null}
            <Separator />
            <InfoRow icon={<Clock className="w-4 h-4" />} label="Registered" value={formatDate(customer.createdAt as string)} />
            {customer.notes ? (<div className="p-3 rounded-lg bg-muted/50 text-sm"><p className="text-xs font-medium text-muted-foreground mb-1">Notes</p><p>{String(customer.notes)}</p></div>) : null}
          </CardContent>
        </Card>

        {/* Tabs */}
        <div className="lg:col-span-2">
          <Tabs defaultValue="orders" className="w-full">
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="orders" className="gap-1.5 text-xs sm:text-sm"><FileText className="w-3.5 h-3.5" /> Orders ({orders.length})</TabsTrigger>
              <TabsTrigger value="prescriptions" className="gap-1.5 text-xs sm:text-sm"><Eye className="w-3.5 h-3.5" /> Prescriptions ({prescriptions.length})</TabsTrigger>
              <TabsTrigger value="family" className="gap-1.5 text-xs sm:text-sm"><User className="w-3.5 h-3.5" /> Family ({family.length})</TabsTrigger>
            </TabsList>

            {/* Orders Tab */}
            <TabsContent value="orders" className="mt-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div><CardTitle className="text-base">Order History</CardTitle><CardDescription>All orders for this customer</CardDescription></div>
                  <Link href={`/orders/new?customerId=${customer.id}`}><Button size="sm" className="gap-1.5"><Plus className="w-3.5 h-3.5" /> New Order</Button></Link>
                </CardHeader>
                <CardContent>
                  {orders.length === 0 ? (
                    <EmptyState icon={<FileText className="w-10 h-10" />} title="No orders yet" description="Create an order for this customer." />
                  ) : (
                    <>
                    {/* Desktop */}
                    <div className="hidden md:block">
                    <Table>
                      <TableHeader><TableRow><TableHead>Order #</TableHead><TableHead>Total</TableHead><TableHead>Balance</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {orders.map(o => (
                          <TableRow key={o.id as number}>
                            <TableCell><Link href={`/orders/${o.id}`} className="hover:underline"><Badge variant="outline" className="font-mono text-xs cursor-pointer hover:bg-primary/10">{o.orderNumber as string}</Badge></Link></TableCell>
                            <TableCell className="font-medium">{formatCurrency(Number(o.total))}</TableCell>
                            <TableCell>{Number(o.remaining) > 0 ? <span className="text-rose-500">{formatCurrency(Number(o.remaining))}</span> : <span className="text-emerald-500">Paid</span>}</TableCell>
                            <TableCell><StatusBadge status={o.status as string} /></TableCell>
                            <TableCell className="text-muted-foreground">{formatDate(o.createdAt as string)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    </div>
                    {/* Mobile */}
                    <div className="md:hidden space-y-3">
                      {orders.map(o => (
                        <Link key={o.id as number} href={`/orders/${o.id}`} className="block">
                          <div className="mobile-card">
                            <div className="mobile-card-header">
                              <Badge variant="outline" className="font-mono text-xs">{o.orderNumber as string}</Badge>
                              <StatusBadge status={o.status as string} />
                            </div>
                            <div className="space-y-1 mt-1">
                              <div className="mobile-card-row"><span className="mobile-card-label">Total</span><span className="mobile-card-value font-semibold">{formatCurrency(Number(o.total))}</span></div>
                              <div className="mobile-card-row"><span className="mobile-card-label">Balance</span><span className={`mobile-card-value ${Number(o.remaining) > 0 ? "text-rose-500" : "text-emerald-500"}`}>{Number(o.remaining) > 0 ? formatCurrency(Number(o.remaining)) : "Paid"}</span></div>
                              <div className="mobile-card-row"><span className="mobile-card-label">Date</span><span className="mobile-card-value text-xs text-muted-foreground">{formatDate(o.createdAt as string)}</span></div>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Prescriptions Tab */}
            <TabsContent value="prescriptions" className="mt-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div><CardTitle className="text-base">Eye Prescriptions</CardTitle></div>
                  <Button size="sm" className="gap-1.5" onClick={() => setRxDialogOpen(true)}><Plus className="w-3.5 h-3.5" /> Add Prescription</Button>
                </CardHeader>
                <CardContent>
                  {prescriptions.length === 0 ? (
                    <EmptyState icon={<Eye className="w-10 h-10" />} title="No prescriptions" description="No eye prescriptions recorded yet." />
                  ) : (
                    <Table>
                      <TableHeader><TableRow><TableHead>Source</TableHead><TableHead>OD</TableHead><TableHead>OS</TableHead><TableHead>PD</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {prescriptions.map(rx => (
                          <TableRow key={rx.id as number}>
                            <TableCell className="font-medium">{(rx.source as string) || "—"}</TableCell>
                            <TableCell className="font-mono text-xs">{[rx.odSph, rx.odCyl, rx.odAxis].filter(Boolean).join("/") || "—"}</TableCell>
                            <TableCell className="font-mono text-xs">{[rx.osSph, rx.osCyl, rx.osAxis].filter(Boolean).join("/") || "—"}</TableCell>
                            <TableCell>{(rx.pd as string) || "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{formatDate((rx.prescriptionDate || rx.createdAt) as string)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Family Tab */}
            <TabsContent value="family" className="mt-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div><CardTitle className="text-base">Family Members</CardTitle></div>
                  <Button size="sm" className="gap-1.5" onClick={() => setFamilyDialogOpen(true)}><Plus className="w-3.5 h-3.5" /> Add Member</Button>
                </CardHeader>
                <CardContent>
                  {family.length === 0 ? (
                    <EmptyState icon={<User className="w-10 h-10" />} title="No family members" description="No family members linked yet." />
                  ) : (
                    <Table>
                      <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Relationship</TableHead><TableHead>Added</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {family.map(m => (
                          <TableRow key={m.id as number}>
                            <TableCell className="font-medium">{m.name as string}</TableCell>
                            <TableCell>{(m.relationship as string) || "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{formatDate(m.createdAt as string)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Family Member Dialog */}
      <Dialog open={familyDialogOpen} onOpenChange={setFamilyDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add Family Member</DialogTitle></DialogHeader>
          <form onSubmit={handleAddFamily} className="space-y-4">
            <div className="space-y-2"><Label>Name *</Label><Input name="name" required placeholder="Full name" /></div>
            <div className="space-y-2"><Label>Relationship</Label><Input name="relationship" placeholder="e.g. Wife, Son, Father, Mother, Brother" /></div>
            <DialogFooter>
              <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
              <Button type="submit" disabled={savingFamily}>{savingFamily ? "Saving..." : "Add Member"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Prescription Dialog */}
      <Dialog open={rxDialogOpen} onOpenChange={setRxDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto w-[calc(100vw-2rem)]">
          <DialogHeader><DialogTitle>Add Prescription</DialogTitle></DialogHeader>
          <form onSubmit={handleAddPrescription} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Source</Label><Input name="source" defaultValue={DEFAULT_PRESCRIPTION_SOURCE} /></div>
              <div className="space-y-1.5"><Label>Date</Label><Input name="prescriptionDate" type="date" defaultValue={new Date().toISOString().split('T')[0]} /></div>
            </div>
            {/* Desktop: Table layout */}
            <div className="hidden sm:block border rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50"><tr><th className="p-2 text-left text-xs font-medium">Eye</th><th className="p-2 text-left text-xs font-medium">SPH</th><th className="p-2 text-left text-xs font-medium">CYL</th><th className="p-2 text-left text-xs font-medium">AXIS</th><th className="p-2 text-left text-xs font-medium">V/A</th><th className="p-2 text-left text-xs font-medium">ADD</th></tr></thead>
                <tbody>
                  <tr className="border-t"><td className="p-2 font-medium text-xs">OD</td><td className="p-1"><Input className="h-7 text-xs" name="odSph" /></td><td className="p-1"><Input className="h-7 text-xs" name="odCyl" /></td><td className="p-1"><Input className="h-7 text-xs" name="odAxis" /></td><td className="p-1"><Input className="h-7 text-xs" name="odVa" /></td><td className="p-1"><Input className="h-7 text-xs" name="odAdd" /></td></tr>
                  <tr className="border-t"><td className="p-2 font-medium text-xs">OS</td><td className="p-1"><Input className="h-7 text-xs" name="osSph" /></td><td className="p-1"><Input className="h-7 text-xs" name="osCyl" /></td><td className="p-1"><Input className="h-7 text-xs" name="osAxis" /></td><td className="p-1"><Input className="h-7 text-xs" name="osVa" /></td><td className="p-1"><Input className="h-7 text-xs" name="osAdd" /></td></tr>
                </tbody>
              </table>
            </div>
            {/* Mobile: Stacked layout */}
            <div className="sm:hidden space-y-3">
              <div className="border rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-primary">OD (Right Eye)</p>
                <div className="grid grid-cols-3 gap-2"><div className="space-y-1"><Label className="text-[10px]">SPH</Label><Input className="h-8 text-xs" name="odSph" /></div><div className="space-y-1"><Label className="text-[10px]">CYL</Label><Input className="h-8 text-xs" name="odCyl" /></div><div className="space-y-1"><Label className="text-[10px]">AXIS</Label><Input className="h-8 text-xs" name="odAxis" /></div></div>
                <div className="grid grid-cols-2 gap-2"><div className="space-y-1"><Label className="text-[10px]">V/A</Label><Input className="h-8 text-xs" name="odVa" /></div><div className="space-y-1"><Label className="text-[10px]">ADD</Label><Input className="h-8 text-xs" name="odAdd" /></div></div>
              </div>
              <div className="border rounded-lg p-3 space-y-2">
                <p className="text-xs font-semibold text-primary">OS (Left Eye)</p>
                <div className="grid grid-cols-3 gap-2"><div className="space-y-1"><Label className="text-[10px]">SPH</Label><Input className="h-8 text-xs" name="osSph" /></div><div className="space-y-1"><Label className="text-[10px]">CYL</Label><Input className="h-8 text-xs" name="osCyl" /></div><div className="space-y-1"><Label className="text-[10px]">AXIS</Label><Input className="h-8 text-xs" name="osAxis" /></div></div>
                <div className="grid grid-cols-2 gap-2"><div className="space-y-1"><Label className="text-[10px]">V/A</Label><Input className="h-8 text-xs" name="osVa" /></div><div className="space-y-1"><Label className="text-[10px]">ADD</Label><Input className="h-8 text-xs" name="osAdd" /></div></div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1"><Label className="text-xs">PD</Label><Input className="h-8" name="pd" /></div>
              <div className="space-y-1"><Label className="text-xs">Near PD</Label><Input className="h-8" name="nearPd" /></div>
              <div className="space-y-1"><Label className="text-xs">Prism</Label><Input className="h-8" name="prism" /></div>
            </div>
            <div className="space-y-1"><Label className="text-xs">Remarks</Label><Textarea name="remarks" rows={2} /></div>
            <DialogFooter>
              <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
              <Button type="submit" disabled={savingRx}>{savingRx ? "Saving..." : "Save Prescription"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={deleteOpen} onOpenChange={setDeleteOpen} title="Delete Customer"
        description={`Are you sure you want to permanently delete "${customer.fullName}"? This will remove all their orders, payments, prescriptions, and family members. This action cannot be undone.`}
        confirmLabel="Delete" onConfirm={handleDelete} variant="destructive" />
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0 text-muted-foreground">{icon}</div>
      <div><p className="text-muted-foreground text-xs">{label}</p><p className="font-medium">{value}</p></div>
    </div>
  );
}
