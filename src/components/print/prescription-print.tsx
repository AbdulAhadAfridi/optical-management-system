"use client";

import { formatDate } from "@/lib/utils";

type RxData = Record<string, unknown>;
type CustomerData = Record<string, unknown>;

export function PrescriptionPrint({
  prescription,
  customer,
}: {
  prescription: RxData;
  customer: CustomerData | null;
}) {
  return (
    <div className="print-content bg-white text-black p-8 max-w-[800px] mx-auto text-sm">
      {/* Header */}
      <div className="text-center border-b-2 border-black pb-4 mb-6">
        <h1 className="text-2xl font-bold tracking-wide">OPTICAL MANAGEMENT SYSTEM</h1>
        <p className="text-xs text-gray-600 mt-1">Eye Care & Optical Solutions</p>
        <p className="text-lg font-semibold mt-2">EYE PRESCRIPTION</p>
      </div>

      {/* Patient Info */}
      <div className="flex justify-between mb-6">
        <div>
          <p className="text-xs text-gray-600">Patient Name</p>
          <p className="font-semibold">{customer ? (customer.fullName as string) : "—"}</p>
          {customer?.phone ? <p className="text-xs">{String(customer.phone)}</p> : null}
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-600">Date</p>
          <p className="font-medium">
            {prescription.prescriptionDate
              ? formatDate(prescription.prescriptionDate as string)
              : formatDate(prescription.createdAt as string)}
          </p>
          <p className="text-xs text-gray-600 mt-1">Source: {String(prescription.source || "Optical Management System")}</p>
        </div>
      </div>

      {/* Prescription Table */}
      <table className="w-full border-collapse border-2 border-black mb-6">
        <thead>
          <tr className="bg-gray-100">
            <th className="border border-black p-2 text-left text-xs font-bold w-16">EYE</th>
            <th className="border border-black p-2 text-center text-xs font-bold">SPH</th>
            <th className="border border-black p-2 text-center text-xs font-bold">CYL</th>
            <th className="border border-black p-2 text-center text-xs font-bold">AXIS</th>
            <th className="border border-black p-2 text-center text-xs font-bold">V/A</th>
            <th className="border border-black p-2 text-center text-xs font-bold">ADD</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-black p-2 text-xs font-bold">OD (R)</td>
            <td className="border border-black p-2 text-center text-xs font-mono">{(prescription.odSph as string) || "—"}</td>
            <td className="border border-black p-2 text-center text-xs font-mono">{(prescription.odCyl as string) || "—"}</td>
            <td className="border border-black p-2 text-center text-xs font-mono">{(prescription.odAxis as string) || "—"}</td>
            <td className="border border-black p-2 text-center text-xs font-mono">{(prescription.odVa as string) || "—"}</td>
            <td className="border border-black p-2 text-center text-xs font-mono">{(prescription.odAdd as string) || "—"}</td>
          </tr>
          <tr>
            <td className="border border-black p-2 text-xs font-bold">OS (L)</td>
            <td className="border border-black p-2 text-center text-xs font-mono">{(prescription.osSph as string) || "—"}</td>
            <td className="border border-black p-2 text-center text-xs font-mono">{(prescription.osCyl as string) || "—"}</td>
            <td className="border border-black p-2 text-center text-xs font-mono">{(prescription.osAxis as string) || "—"}</td>
            <td className="border border-black p-2 text-center text-xs font-mono">{(prescription.osVa as string) || "—"}</td>
            <td className="border border-black p-2 text-center text-xs font-mono">{(prescription.osAdd as string) || "—"}</td>
          </tr>
        </tbody>
      </table>

      {/* Additional Measurements */}
      <div className="grid grid-cols-3 gap-4 mb-6 border border-gray-300 p-4 rounded">
        <div>
          <p className="text-xs text-gray-600">PD (Distance)</p>
          <p className="font-mono font-medium">{(prescription.pd as string) || "—"}</p>
        </div>
        <div>
          <p className="text-xs text-gray-600">Near PD</p>
          <p className="font-mono font-medium">{(prescription.nearPd as string) || "—"}</p>
        </div>
        <div>
          <p className="text-xs text-gray-600">Prism</p>
          <p className="font-mono font-medium">{(prescription.prism as string) || "—"}</p>
        </div>
      </div>

      {/* Remarks */}
      {prescription.remarks ? (
        <div className="mb-6 border border-gray-300 p-3 rounded">
          <p className="text-xs text-gray-600 mb-1">Remarks</p>
          <p className="text-sm">{String(prescription.remarks)}</p>
        </div>
      ) : null}

      {/* Footer */}
      <div className="flex justify-between items-end mt-12">
        <div className="text-xs text-gray-500">
          <p>Optical Management System</p>
          <p>This is a computer-generated prescription.</p>
        </div>
        <div className="text-center">
          <div className="border-t border-black w-40 mb-1"></div>
          <p className="text-xs">Authorized Signature</p>
        </div>
      </div>
    </div>
  );
}
