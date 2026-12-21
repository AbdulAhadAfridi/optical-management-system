"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Eye, Edit2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { getPrescriptions, createPrescription, updatePrescription, deletePrescription } from "@/lib/actions/prescriptions";
import { getCustomers } from "@/lib/actions/customers";
import { formatDate } from "@/lib/utils";
import { DEFAULT_PRESCRIPTION_SOURCE } from "@/lib/constants";
import { toast } from "sonner";

type Rx = { id: number; customerId: number; source: string | null; personName: string | null; odSph: string | null; odCyl: string | null; odAxis: string | null; odVa: string | null; odAdd: string | null; osSph: string | null; osCyl: string | null; osAxis: string | null; osVa: string | null; osAdd: string | null; pd: string | null; nearPd: string | null; prism: string | null; remarks: string | null; prescriptionDate: Date | null; createdAt: Date };
type Cust = { id: number; fullName: string; customerId: string };

export default function PrescriptionsPage() {
  const [prescriptions, setPrescriptions] = useState<Rx[]>([]);
  const [customers, setCustomers] = useState<Cust[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedCustId, setSelectedCustId] = useState("");
  const [personName, setPersonName] = useState("");
  const [relationship, setRelationship] = useState("self");
  const [editItem, setEditItem] = useState<Rx | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Rx | null>(null);
  const [rxSearch, setRxSearch] = useState("");

  async function reload() {
    const [rxRes, custRes] = await Promise.all([getPrescriptions(), getCustomers()]);
    if (rxRes.success) setPrescriptions(rxRes.data as unknown as Rx[]);
    if (custRes.success) setCustomers(custRes.data as unknown as Cust[]);
  }

  useEffect(() => {
    async function load() {
      await reload();
      setLoading(false);
    }
    load();
  }, []);

  const getCustName = (cid: number) => customers.find(c => c.id === cid)?.fullName || "—";

  const RELATIONSHIPS = [
    { value: "self", label: "Self / Customer" },
    { value: "daughter", label: "Daughter" },
    { value: "son", label: "Son" },
    { value: "father", label: "Father" },
    { value: "mother", label: "Mother" },
    { value: "brother", label: "Brother" },
    { value: "sister", label: "Sister" },
    { value: "husband", label: "Husband" },
    { value: "wife", label: "Wife" },
    { value: "other", label: "Other / Custom" },
  ];

  function handleCustomerChange(custId: string) {
    setSelectedCustId(custId);
    const cust = customers.find(c => String(c.id) === custId);
    if (!cust) return;
    if (relationship === "self") {
      setPersonName(cust.fullName);
    } else if (relationship !== "other") {
      const relLabel = RELATIONSHIPS.find(r => r.value === relationship)?.label || relationship;
      setPersonName(`${cust.fullName}'s ${relLabel}`);
    }
  }

  function handleRelationshipChange(rel: string) {
    setRelationship(rel);
    const cust = customers.find(c => String(c.id) === selectedCustId);
    if (!cust) return;
    if (rel === "self") {
      setPersonName(cust.fullName);
    } else if (rel === "other") {
      setPersonName("");
    } else {
      const relLabel = RELATIONSHIPS.find(r => r.value === rel)?.label || rel;
      setPersonName(`${cust.fullName}'s ${relLabel}`);
    }
  }

  function getFormData(form: HTMLFormElement) {
    const fd = new FormData(form);
    return {
      personName: (fd.get("personName") as string)?.trim() || null,
      source: fd.get("source") as string || DEFAULT_PRESCRIPTION_SOURCE,
      odSph: fd.get("odSph") as string || null, odCyl: fd.get("odCyl") as string || null, odAxis: fd.get("odAxis") as string || null,
      odVa: fd.get("odVa") as string || null, odAdd: fd.get("odAdd") as string || null,
      osSph: fd.get("osSph") as string || null, osCyl: fd.get("osCyl") as string || null, osAxis: fd.get("osAxis") as string || null,
      osVa: fd.get("osVa") as string || null, osAdd: fd.get("osAdd") as string || null,
      pd: fd.get("pd") as string || null, nearPd: fd.get("nearPd") as string || null,
      prism: fd.get("prism") as string || null, remarks: fd.get("remarks") as string || null,
      prescriptionDate: fd.get("prescriptionDate") as string || null,
    };
  }

  async function handleAdd(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    const data = getFormData(e.currentTarget);
    const res = await createPrescription({ customerId: Number(selectedCustId), ...data });
    if (res.success) {
      toast.success("Prescription added!");
      setDialogOpen(false);
      await reload();
    } else toast.error(res.error);
    setSaving(false);
  }

  async function handleEdit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editItem) return;
    setSaving(true);
    const data = getFormData(e.currentTarget);
    const res = await updatePrescription(editItem.id, { customerId: editItem.customerId, ...data });
    if (res.success) {
      toast.success("Prescription updated!");
      setEditDialogOpen(false);
      setEditItem(null);
      await reload();
    } else toast.error(res.error);
    setSaving(false);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const res = await deletePrescription(deleteTarget.id);
    if (res.success) {
      toast.success("Prescription deleted!");
      setDeleteTarget(null);
      await reload();
    } else toast.error(res.error);
  }

  function openAddDialog() {
    setSelectedCustId("");
    setRelationship("self");
    setPersonName("");
    setDialogOpen(true);
  }

  function openEditDialog(rx: Rx) {
    setEditItem(rx);
    setPersonName(rx.personName || "");
    setEditDialogOpen(true);
  }

  function renderRxFields(defaults?: Rx | null) {
    return (
      <>
        {!defaults && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Customer *</Label>
                <Select value={selectedCustId} onValueChange={handleCustomerChange}>
                  <SelectTrigger><SelectValue placeholder="Select Customer" /></SelectTrigger>
                  <SelectContent>{customers.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.fullName}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Belongs To / Relationship</Label>
                <Select value={relationship} onValueChange={handleRelationshipChange}>
                  <SelectTrigger><SelectValue placeholder="Select Relationship" /></SelectTrigger>
                  <SelectContent>
                    {RELATIONSHIPS.map(r => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Prescription For / Person Name</Label>
                <Input
                  name="personName"
                  value={personName}
                  onChange={e => setPersonName(e.target.value)}
                  placeholder="e.g. Customer Name, Daughter, Son..."
                />
              </div>
              <div className="space-y-1.5"><Label>Source</Label><Input name="source" defaultValue={DEFAULT_PRESCRIPTION_SOURCE} /></div>
            </div>
          </div>
        )}
        {defaults && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Prescription For / Person Name</Label>
              <Input
                name="personName"
                value={personName}
                onChange={e => setPersonName(e.target.value)}
                placeholder="Patient / Person name"
              />
            </div>
            <div className="space-y-1.5"><Label>Source</Label><Input name="source" defaultValue={defaults.source || DEFAULT_PRESCRIPTION_SOURCE} /></div>
          </div>
        )}
        <div className="space-y-1.5">
          <Label>Prescription Date</Label>
          <Input name="prescriptionDate" type="date" defaultValue={defaults?.prescriptionDate ? new Date(defaults.prescriptionDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]} />
        </div>
        {/* Desktop: Table layout */}
        <div className="hidden sm:block border rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50"><tr><th className="p-2 text-left text-xs font-medium">Eye</th><th className="p-2 text-left text-xs font-medium">SPH</th><th className="p-2 text-left text-xs font-medium">CYL</th><th className="p-2 text-left text-xs font-medium">AXIS</th><th className="p-2 text-left text-xs font-medium">V/A</th><th className="p-2 text-left text-xs font-medium">ADD</th></tr></thead>
            <tbody>
              <tr className="border-t"><td className="p-2 font-medium text-xs">OD</td>
                <td className="p-1"><Input className="h-7 text-xs" name="odSph" defaultValue={defaults?.odSph || ""} /></td><td className="p-1"><Input className="h-7 text-xs" name="odCyl" defaultValue={defaults?.odCyl || ""} /></td>
                <td className="p-1"><Input className="h-7 text-xs" name="odAxis" defaultValue={defaults?.odAxis || ""} /></td><td className="p-1"><Input className="h-7 text-xs" name="odVa" defaultValue={defaults?.odVa || ""} /></td>
                <td className="p-1"><Input className="h-7 text-xs" name="odAdd" defaultValue={defaults?.odAdd || ""} /></td>
              </tr>
              <tr className="border-t"><td className="p-2 font-medium text-xs">OS</td>
                <td className="p-1"><Input className="h-7 text-xs" name="osSph" defaultValue={defaults?.osSph || ""} /></td><td className="p-1"><Input className="h-7 text-xs" name="osCyl" defaultValue={defaults?.osCyl || ""} /></td>
                <td className="p-1"><Input className="h-7 text-xs" name="osAxis" defaultValue={defaults?.osAxis || ""} /></td><td className="p-1"><Input className="h-7 text-xs" name="osVa" defaultValue={defaults?.osVa || ""} /></td>
                <td className="p-1"><Input className="h-7 text-xs" name="osAdd" defaultValue={defaults?.osAdd || ""} /></td>
              </tr>
            </tbody>
          </table>
        </div>
        {/* Mobile: Stacked layout */}
        <div className="sm:hidden space-y-3">
          <div className="border rounded-lg p-3 space-y-2">
            <p className="text-xs font-semibold text-primary">OD (Right Eye)</p>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1"><Label className="text-[10px]">SPH</Label><Input className="h-8 text-xs" name="odSph" defaultValue={defaults?.odSph || ""} /></div>
              <div className="space-y-1"><Label className="text-[10px]">CYL</Label><Input className="h-8 text-xs" name="odCyl" defaultValue={defaults?.odCyl || ""} /></div>
              <div className="space-y-1"><Label className="text-[10px]">AXIS</Label><Input className="h-8 text-xs" name="odAxis" defaultValue={defaults?.odAxis || ""} /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1"><Label className="text-[10px]">V/A</Label><Input className="h-8 text-xs" name="odVa" defaultValue={defaults?.odVa || ""} /></div>
              <div className="space-y-1"><Label className="text-[10px]">ADD</Label><Input className="h-8 text-xs" name="odAdd" defaultValue={defaults?.odAdd || ""} /></div>
            </div>
          </div>
          <div className="border rounded-lg p-3 space-y-2">
            <p className="text-xs font-semibold text-primary">OS (Left Eye)</p>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1"><Label className="text-[10px]">SPH</Label><Input className="h-8 text-xs" name="osSph" defaultValue={defaults?.osSph || ""} /></div>
              <div className="space-y-1"><Label className="text-[10px]">CYL</Label><Input className="h-8 text-xs" name="osCyl" defaultValue={defaults?.osCyl || ""} /></div>
              <div className="space-y-1"><Label className="text-[10px]">AXIS</Label><Input className="h-8 text-xs" name="osAxis" defaultValue={defaults?.osAxis || ""} /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1"><Label className="text-[10px]">V/A</Label><Input className="h-8 text-xs" name="osVa" defaultValue={defaults?.osVa || ""} /></div>
              <div className="space-y-1"><Label className="text-[10px]">ADD</Label><Input className="h-8 text-xs" name="osAdd" defaultValue={defaults?.osAdd || ""} /></div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1"><Label className="text-xs">PD</Label><Input className="h-8" name="pd" defaultValue={defaults?.pd || ""} /></div>
          <div className="space-y-1"><Label className="text-xs">Near PD</Label><Input className="h-8" name="nearPd" defaultValue={defaults?.nearPd || ""} /></div>
          <div className="space-y-1"><Label className="text-xs">Prism</Label><Input className="h-8" name="prism" defaultValue={defaults?.prism || ""} /></div>
        </div>
        <div className="space-y-1"><Label className="text-xs">Remarks</Label><Textarea name="remarks" rows={2} defaultValue={defaults?.remarks || ""} /></div>
        <DialogFooter>
          <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
          <Button type="submit" disabled={saving || (!defaults && !selectedCustId)}>{saving ? "Saving..." : (defaults ? "Update Prescription" : "Save Prescription")}</Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Prescriptions</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Eye prescriptions — {prescriptions.length} total</p>
        </div>
        <Button className="gap-2" onClick={openAddDialog}><Plus className="w-4 h-4" /> Add Prescription</Button>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto w-[calc(100vw-2rem)]">
            <DialogHeader><DialogTitle>New Prescription</DialogTitle></DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4">{renderRxFields()}</form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Prescription Records</CardTitle>
          <div className="relative max-w-sm mt-2">
            <Input placeholder="Search by customer, person name, or source..." value={rxSearch} onChange={e => setRxSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent>
          {(() => {
            const q = rxSearch.toLowerCase();
            const filtered = q ? prescriptions.filter(rx => {
              const custName = getCustName(rx.customerId).toLowerCase();
              const personName = (rx.personName || "").toLowerCase();
              const source = (rx.source || "").toLowerCase();
              return custName.includes(q) || personName.includes(q) || source.includes(q);
            }) : prescriptions;
            return loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : filtered.length === 0 ? (
            <EmptyState icon={<Eye className="w-10 h-10" />} title="No prescriptions" description={rxSearch ? "No prescriptions match your search." : "Add your first prescription."} />
          ) : (
            <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>Person</TableHead><TableHead>Source</TableHead><TableHead>OD (SPH/CYL/Axis)</TableHead><TableHead>OS (SPH/CYL/Axis)</TableHead><TableHead>PD</TableHead><TableHead>Date</TableHead><TableHead className="w-[80px]">Actions</TableHead></TableRow></TableHeader>
                <TableBody>
                  {filtered.map(rx => (
                    <TableRow key={rx.id} className="group">
                      <TableCell className="text-sm font-medium">
                        <Link href={`/prescriptions/${rx.id}`} className="hover:underline">{getCustName(rx.customerId)}</Link>
                      </TableCell>
                      <TableCell className="text-sm">{rx.personName || "—"}</TableCell>
                      <TableCell className="text-sm">{rx.source || "—"}</TableCell>
                      <TableCell className="text-sm font-mono">{[rx.odSph, rx.odCyl, rx.odAxis].filter(Boolean).join(" / ") || "—"}</TableCell>
                      <TableCell className="text-sm font-mono">{[rx.osSph, rx.osCyl, rx.osAxis].filter(Boolean).join(" / ") || "—"}</TableCell>
                      <TableCell className="text-sm">{rx.pd || "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{rx.prescriptionDate ? formatDate(rx.prescriptionDate) : formatDate(rx.createdAt)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditDialog(rx)}>
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(rx)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden space-y-3">
              {filtered.map(rx => (
                <div key={rx.id} className="mobile-card">
                  <div className="mobile-card-header">
                    <Link href={`/prescriptions/${rx.id}`} className="text-sm font-semibold hover:underline">{getCustName(rx.customerId)}</Link>
                    <span className="text-xs text-muted-foreground">{rx.prescriptionDate ? formatDate(rx.prescriptionDate) : formatDate(rx.createdAt)}</span>
                  </div>
                  <div className="mobile-card-divider" />
                  <div className="space-y-1 text-xs">
                    {rx.personName && <div className="flex justify-between"><span className="text-muted-foreground">Person</span><span className="font-medium">{rx.personName}</span></div>}
                    <div className="flex justify-between"><span className="text-muted-foreground">Source</span><span className="font-medium">{rx.source || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">OD (Right)</span><span className="font-mono font-medium">{[rx.odSph, rx.odCyl, rx.odAxis].filter(Boolean).join(" / ") || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">OS (Left)</span><span className="font-mono font-medium">{[rx.osSph, rx.osCyl, rx.osAxis].filter(Boolean).join(" / ") || "—"}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">PD</span><span className="font-medium">{rx.pd || "—"}</span></div>
                  </div>
                  <div className="mobile-card-divider" />
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="ghost" size="sm" className="gap-1 text-xs h-8" onClick={() => openEditDialog(rx)}>
                      <Edit2 className="w-3 h-3" /> Edit
                    </Button>
                    <Button variant="ghost" size="sm" className="gap-1 text-xs h-8 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(rx)}>
                      <Trash2 className="w-3 h-3" /> Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            </>
          );
          })()}
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={(open) => { setEditDialogOpen(open); if (!open) setEditItem(null); }}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto w-[calc(100vw-2rem)]">
          <DialogHeader><DialogTitle>Edit Prescription</DialogTitle></DialogHeader>
          {editItem && <form onSubmit={handleEdit} className="space-y-4">{renderRxFields(editItem)}</form>}
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete Prescription"
        description="This prescription will be permanently deleted. This action cannot be undone."
        onConfirm={handleDelete}
        variant="destructive"
      />
    </div>
  );
}
