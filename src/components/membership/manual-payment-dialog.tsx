"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { formatBs, formatUsd, manualPaymentAmounts, methodLabels, type PaymentCurrency, type PaymentMethod } from "@/lib/membership";
import { PAYMENT_METHOD_IDS } from "@/lib/payment-methods";
import type { PlanRow } from "@/components/membership/admin-plans";

type AthleteOption = { id: string; full_name: string; email: string | null };

export function ManualPaymentDialog({
  adminId,
  athletes,
  plans,
  exchangeRate,
}: {
  adminId: string;
  athletes: AthleteOption[];
  plans: PlanRow[];
  exchangeRate: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [athleteId, setAthleteId] = useState(athletes[0]?.id || "");
  const [planId, setPlanId] = useState(plans[0]?.id || "");
  const [athleteSearch, setAthleteSearch] = useState("");
  const [planSearch, setPlanSearch] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("pago_movil");
  const [currency, setCurrency] = useState<PaymentCurrency>("VES");
  const [amount, setAmount] = useState("");

  const selectedPlan = plans.find((plan) => plan.id === planId);
  const filteredAthletes = athletes.filter((athlete) =>
    (athlete.full_name + " " + (athlete.email || "")).toLowerCase().includes(athleteSearch.trim().toLowerCase())
  );
  const filteredPlans = plans.filter((plan) => plan.name.toLowerCase().includes(planSearch.trim().toLowerCase()));
  const parsedAmount = Number(amount);
  const totals = manualPaymentAmounts(parsedAmount, currency, exchangeRate > 0 ? exchangeRate : null);

  const changePlan = (id: string) => {
    setPlanId(id);
    const plan = plans.find((item) => item.id === id);
    if (plan) {
      setAmount(currency === "USD"
        ? String(plan.price)
        : exchangeRate > 0
          ? String(Math.round(plan.price * exchangeRate * 100) / 100)
          : "");
    }
  };

  const changeCurrency = (next: PaymentCurrency) => {
    setCurrency(next);
    if (selectedPlan) {
      setAmount(next === "USD"
        ? String(selectedPlan.price)
        : exchangeRate > 0
          ? String(Math.round(selectedPlan.price * exchangeRate * 100) / 100)
          : "");
    }
  };

  const submit = async () => {
    if (!athleteId || !selectedPlan) {
      toast.error("Selecciona atleta y plan");
      return;
    }
    if (!totals) {
      toast.error(currency === "VES" && exchangeRate <= 0
        ? "No hay tasa BCV disponible para registrar el pago en Bs."
        : "Ingresa un monto válido.");
      return;
    }

    setSaving(true);
    const { error } = await createClient().from("payments").insert({
      athlete_id: athleteId,
      plan_id: selectedPlan.id,
      amount: totals.amount,
      currency,
      exchange_rate: totals.exchange_rate,
      amount_usd: totals.amount_usd,
      method,
      receipt_url: null,
      status: "approved",
      reviewed_by: adminId,
      reviewed_at: new Date().toISOString(),
      challenge_id: null,
    });

    if (error) {
      toast.error("No se pudo registrar el pago", { description: error.message });
    } else {
      toast.success("Pago registrado y aprobado", {
        description: "Se activó la membresía de " + athletes.find((athlete) => athlete.id === athleteId)?.full_name + ".",
      });
      setOpen(false);
      setAmount("");
      router.refresh();
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-red-600 hover:bg-red-700">
          <Plus className="mr-2 h-4 w-4" /> Registrar pago recibido
        </Button>
      </DialogTrigger>
      <DialogContent className="border-neutral-800 bg-neutral-950">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wide">REGISTRAR PAGO RECIBIDO</DialogTitle>
          <DialogDescription>
            Para pagos recibidos fuera de la app. Se registrará como aprobado y activará la membresía sin comprobante.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="manual-athlete-search">Buscar atleta por nombre o correo</Label>
            <Input
              id="manual-athlete-search"
              value={athleteSearch}
              onChange={(e) => {
                const query = e.target.value;
                setAthleteSearch(query);
                const selectedAthlete = athletes.find((athlete) => athlete.id === athleteId);
                if (selectedAthlete && !(selectedAthlete.full_name + " " + (selectedAthlete.email || "")).toLowerCase().includes(query.trim().toLowerCase())) {
                  setAthleteId("");
                }
              }}
              placeholder="Escribe nombre o correo…"
              className="bg-black"
            />
            <Select value={athleteId} onValueChange={setAthleteId}>
              <SelectTrigger className="bg-black"><SelectValue placeholder="Selecciona un atleta…" /></SelectTrigger>
              <SelectContent className="border-neutral-800 bg-neutral-950">
              {filteredAthletes.map((athlete) => (
                  <SelectItem key={athlete.id} value={athlete.id}>{athlete.full_name}{athlete.email ? " · " + athlete.email : ""}</SelectItem>
              ))}
              </SelectContent>
            </Select>
            {filteredAthletes.length === 0 ? <p className="text-[11px] text-neutral-500">No hay atletas que coincidan con la búsqueda.</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="manual-plan-search">Buscar plan por nombre</Label>
            <Input
              id="manual-plan-search"
              value={planSearch}
              onChange={(e) => {
                const query = e.target.value;
                setPlanSearch(query);
                const selected = plans.find((plan) => plan.id === planId);
                if (selected && !selected.name.toLowerCase().includes(query.trim().toLowerCase())) {
                  setPlanId("");
                  setAmount("");
                }
              }}
              placeholder="Escribe el nombre del plan…"
              className="bg-black"
            />
            <Select value={planId} onValueChange={changePlan}>
              <SelectTrigger className="bg-black"><SelectValue placeholder="Selecciona un plan…" /></SelectTrigger>
              <SelectContent className="border-neutral-800 bg-neutral-950">
              {filteredPlans.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>{plan.name} · {formatUsd(plan.price)}</SelectItem>
              ))}
              </SelectContent>
            </Select>
            {filteredPlans.length === 0 ? <p className="text-[11px] text-neutral-500">No hay planes que coincidan con la búsqueda.</p> : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Método</Label>
              <Select value={method} onValueChange={(value) => setMethod(value as PaymentMethod)}>
                <SelectTrigger className="bg-black"><SelectValue /></SelectTrigger>
                <SelectContent className="border-neutral-800 bg-neutral-950">
                  {PAYMENT_METHOD_IDS.map((id) => <SelectItem key={id} value={id}>{methodLabels[id]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Moneda recibida</Label>
              <Select value={currency} onValueChange={(value) => changeCurrency(value as PaymentCurrency)}>
                <SelectTrigger className="bg-black"><SelectValue /></SelectTrigger>
                <SelectContent className="border-neutral-800 bg-neutral-950">
                  <SelectItem value="VES">Bolívares (Bs)</SelectItem>
                  <SelectItem value="USD">Dólares (USD)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="manual-amount">Monto recibido ({currency === "VES" ? "Bs" : "USD"})</Label>
            <Input id="manual-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="bg-black" />
            {selectedPlan ? (
              <p className="text-[11px] text-neutral-500">
                Precio del plan: {formatUsd(selectedPlan.price)}
                {exchangeRate > 0 ? " ≈ " + formatBs(selectedPlan.price * exchangeRate) : ""}
              </p>
            ) : null}
            {currency === "VES" && exchangeRate > 0 ? (
              <p className="text-[11px] text-neutral-500">
                Tasa BCV {formatBs(exchangeRate)} · equivalente: {totals ? formatUsd(totals.amount_usd) : "—"}
              </p>
            ) : null}
            {currency === "VES" && exchangeRate <= 0 ? (
              <p className="text-[11px] text-amber-400">Tasa BCV no disponible; no se puede registrar un pago en Bs.</p>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button onClick={submit} disabled={saving || athletes.length === 0 || plans.length === 0} className="w-full bg-red-600 hover:bg-red-700">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />} Registrar y activar membresía
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
