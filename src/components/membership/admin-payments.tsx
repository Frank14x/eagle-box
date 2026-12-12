"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ManualPaymentDialog } from "@/components/membership/manual-payment-dialog";
import type { PlanRow } from "@/components/membership/admin-plans";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createClient } from "@/lib/supabase/client";
import { formatBs, formatPaymentAmount, formatUsd, methodLabels, type PaymentCurrency, type PaymentMethod } from "@/lib/membership";

export type AdminPayment = {
  id: string;
  athlete_id: string;
  amount: number;
  currency: PaymentCurrency;
  exchange_rate: number | null;
  amount_usd: number | null;
  method: PaymentMethod;
  status: string;
  created_at: string;
  receipt_url: string | null;
  receiptSignedUrl: string | null;
  challenge_id: string | null;
  challenge_name: string | null;
  profiles: { full_name: string; email: string } | null;
  membership_plans: { name: string } | null;
};

export function AdminPayments({
  payments,
  adminId,
  exchangeRate,
  athletes,
  plans,
}: {
  payments: AdminPayment[];
  adminId: string;
  exchangeRate: number;
  athletes: { id: string; full_name: string; email: string | null }[];
  plans: PlanRow[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  const review = async (id: string, status: "approved" | "rejected") => {
    setBusyId(id);
    const supabase = createClient();
    const { error } = await supabase.from("payments").update({
      status,
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString(),
    }).eq("id", id).eq("status", "pending");
    if (error) {
      toast.error("No se pudo actualizar el pago", { description: error.message });
    } else {
      toast.success(status === "approved" ? "Pago aprobado y membresía activada" : "Pago rechazado");
      router.refresh();
    }
    setBusyId(null);
  };

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="font-display text-2xl tracking-wide">PAGOS POR REVISAR</CardTitle>
        <ManualPaymentDialog adminId={adminId} athletes={athletes} plans={plans.filter((plan) => plan.active)} exchangeRate={exchangeRate} />
        <div className="w-full">
        {exchangeRate > 0 ? (
          <p className="text-xs text-neutral-500">Tasa BCV del día: 1 $ = {formatBs(exchangeRate)}</p>
        ) : (
          <p className="text-xs text-amber-400">No se pudo obtener la tasa BCV. Los pagos en Bs están deshabilitados.</p>
        )}
        </div>
      </CardHeader>
      <CardContent>
        {payments.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500">No hay pagos pendientes.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-neutral-800">
                  <TableHead>Atleta</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Monto</TableHead>
                  <TableHead>Método</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Comprobante</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.id} className="border-neutral-900">
                    <TableCell>
                      <span className="block text-sm font-medium">{payment.profiles?.full_name || "Atleta"}</span>
                      <span className="block text-xs text-neutral-500">{payment.profiles?.email}</span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {payment.membership_plans?.name || "—"}
                      {payment.challenge_name ? (
                        <span className="mt-1 block text-[10px] text-amber-300">Reto: {payment.challenge_name}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm font-semibold">
                      {formatPaymentAmount(Number(payment.amount), payment.currency)}
                      {payment.currency === "VES" && payment.amount_usd !== null ? (
                        <span className="block text-[11px] font-normal text-neutral-500">
                          ≈ {formatUsd(Number(payment.amount_usd))}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm text-neutral-400">
                      {methodLabels[payment.method]}
                      {payment.currency === "VES" && payment.exchange_rate ? (
                        <span className="block text-[10px] text-neutral-500">
                          Tasa {Number(payment.exchange_rate).toLocaleString("es-VE")}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs text-neutral-500">
                      {new Date(payment.created_at).toLocaleDateString("es-MX")}
                    </TableCell>
                    <TableCell>
                      {payment.receiptSignedUrl ? (
                        <Link href={payment.receiptSignedUrl} target="_blank" className="text-xs text-red-500 hover:underline">
                          Ver archivo
                        </Link>
                      ) : (
                        <Badge variant="outline" className="border-neutral-800 text-neutral-500">Sin archivo</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" className="border-neutral-700" disabled={busyId === payment.id} onClick={() => review(payment.id, "rejected")}>
                          <X className="h-4 w-4 text-red-500" />
                        </Button>
                        <Button size="sm" className="bg-red-600 hover:bg-red-700" disabled={busyId === payment.id} onClick={() => review(payment.id, "approved")}>
                          <Check className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
