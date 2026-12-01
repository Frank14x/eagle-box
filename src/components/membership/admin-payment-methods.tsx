"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import type { PaymentDetail, PaymentMethodInfo } from "@/lib/payment-methods";

export function AdminPaymentMethods({ methods }: { methods: PaymentMethodInfo[] }) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<PaymentMethodInfo[]>(methods);
  const [savingId, setSavingId] = useState<string | null>(null);

  const patch = (id: string, values: Partial<PaymentMethodInfo>) =>
    setDrafts((prev) => prev.map((m) => (m.id === id ? { ...m, ...values } : m)));

  const patchDetail = (id: string, index: number, values: Partial<PaymentDetail>) =>
    setDrafts((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, details: m.details.map((d, i) => (i === index ? { ...d, ...values } : d)) } : m
      )
    );

  const addDetail = (id: string) =>
    setDrafts((prev) => prev.map((m) => (m.id === id ? { ...m, details: [...m.details, { label: "", value: "" }] } : m)));

  const removeDetail = (id: string, index: number) =>
    setDrafts((prev) =>
      prev.map((m) => (m.id === id ? { ...m, details: m.details.filter((_, i) => i !== index) } : m))
    );

  const save = async (method: PaymentMethodInfo) => {
    const details = method.details
      .map((d) => ({ label: d.label.trim(), value: d.value.trim() }))
      .filter((d) => d.label || d.value);
    if (details.some((d) => !d.label || !d.value)) {
      toast.error("Cada dato necesita nombre y valor");
      return;
    }
    setSavingId(method.id);
    const { error } = await createClient()
      .from("payment_method_details")
      .update({
        label: method.label.trim(),
        short_label: method.shortLabel.trim(),
        description: method.description.trim(),
        note: method.note?.trim() || null,
        details,
      })
      .eq("id", method.id);
    if (error) toast.error("No se pudieron guardar los datos", { description: error.message });
    else {
      toast.success("Datos de pago actualizados");
      router.refresh();
    }
    setSavingId(null);
  };

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader>
        <CardTitle className="font-display text-2xl tracking-wide">DATOS DE PAGO</CardTitle>
        <p className="text-xs text-neutral-500">
          Estos datos los ven los atletas al reportar un pago. Cámbialos cuando cambie tu cuenta o número.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {drafts.map((method) => (
          <div key={method.id} className="space-y-3 rounded-lg border border-neutral-800 bg-black/40 p-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[10px] text-neutral-500">Nombre</Label>
                <Input value={method.label} onChange={(e) => patch(method.id, { label: e.target.value })} className="h-9 bg-black" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-neutral-500">Nombre corto</Label>
                <Input value={method.shortLabel} onChange={(e) => patch(method.id, { shortLabel: e.target.value })} className="h-9 bg-black" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-neutral-500">Descripción</Label>
                <Input value={method.description} onChange={(e) => patch(method.id, { description: e.target.value })} className="h-9 bg-black" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-neutral-500">Nota (opcional)</Label>
                <Input value={method.note ?? ""} onChange={(e) => patch(method.id, { note: e.target.value })} className="h-9 bg-black" />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px] text-neutral-500">Datos para el atleta</Label>
              {method.details.map((detail, index) => (
                <div key={index} className="grid grid-cols-[1fr_1.5fr_auto] items-center gap-2">
                  <Input placeholder="Nombre (ej. Teléfono)" value={detail.label} onChange={(e) => patchDetail(method.id, index, { label: e.target.value })} className="h-9 bg-black" />
                  <Input placeholder="Valor" value={detail.value} onChange={(e) => patchDetail(method.id, index, { value: e.target.value })} className="h-9 bg-black" />
                  <button type="button" onClick={() => removeDetail(method.id, index)} className="text-neutral-500 hover:text-red-400" aria-label="Quitar dato">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => addDetail(method.id)} className="flex items-center gap-1 text-[11px] font-medium text-red-400 hover:text-red-300">
                <Plus className="h-3.5 w-3.5" /> Agregar dato
              </button>
            </div>

            <div className="flex justify-end">
              <Button size="sm" className="bg-red-600 hover:bg-red-700" disabled={savingId === method.id} onClick={() => save(method)}>
                {savingId === method.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar"}
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
