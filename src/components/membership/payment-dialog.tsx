"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Bitcoin,
  Check,
  ChevronDown,
  Landmark,
  Loader2,
  Smartphone,
  Upload,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CopyButton } from "@/components/membership/copy-button";
import { createClient } from "@/lib/supabase/client";
import {
  formatBs,
  formatUsd,
  planTypeLabels,
  type PaymentCurrency,
  type PaymentMethod,
  type PlanType,
} from "@/lib/membership";
import type { PaymentMethodId, PaymentMethodInfo } from "@/lib/payment-methods";
import { cn } from "@/lib/utils";

export type PlanOption = { id: string; name: string; price: number; plan_type: PlanType };

const methodIcons: Record<PaymentMethodId, LucideIcon> = {
  binance: Bitcoin,
  pago_movil: Smartphone,
  transferencia: Landmark,
  efectivo: Banknote,
};

export function PaymentDialog({
  athleteId,
  plans,
  currentPlanId,
  exchangeRate,
  activeChallenge,
  methods,
}: {
  athleteId: string;
  plans: PlanOption[];
  currentPlanId?: string | null;
  exchangeRate: number;
  activeChallenge?: { id: string; name: string; end_date: string } | null;
  methods: PaymentMethodInfo[];
}) {
  const router = useRouter();
  const initialPlan = plans.find((plan) => plan.id === currentPlanId) || plans[0] || null;
  const rate = exchangeRate > 0 ? exchangeRate : null;

  const [open, setOpen] = useState(false);
  const [planId, setPlanId] = useState(initialPlan?.id || "");
  const [showPlanPicker, setShowPlanPicker] = useState(!currentPlanId);
  const [method, setMethod] = useState<PaymentMethod>("pago_movil");
  const [file, setFile] = useState<File | null>(null);
  const [challengeOptIn, setChallengeOptIn] = useState(false);
  const [sending, setSending] = useState(false);

  const selectedPlan = plans.find((plan) => plan.id === planId) || null;
  const methodInfo = methods.find((item) => item.id === method) || methods[0];
  // Binance se paga en dólares/USDT. El resto de métodos se cobra en bolívares a la tasa BCV.
  const methodCurrency: PaymentCurrency = method === "binance" ? "USD" : "VES";
  const amount = selectedPlan
    ? methodCurrency === "USD"
      ? selectedPlan.price
      : rate
        ? Math.round(selectedPlan.price * rate * 100) / 100
        : 0
    : 0;
  const needsRate = methodCurrency === "VES";
  const amountText = amount.toFixed(2);
  const amountDisplay = methodCurrency === "USD" ? formatUsd(amount) : formatBs(amount);
  const copyAllText = [...methodInfo.details.map((d) => d.label + ": " + d.value), "Monto: " + amountText].join("\n");

  const selectPlan = (value: string) => {
    setPlanId(value);
  };

  const onSubmit = async () => {
    if (!selectedPlan) {
      toast.error("Selecciona un plan");
      return;
    }
    if (needsRate && !rate) {
      toast.error("No hay tasa BCV disponible para este método de pago.");
      return;
    }
    if (!amount || amount <= 0) {
      toast.error("No se pudo calcular el monto a pagar.");
      return;
    }
    if (method !== "efectivo" && !file) {
      toast.error("Sube tu comprobante de pago");
      return;
    }

    setSending(true);
    const supabase = createClient();
    let receiptPath: string | null = null;

    if (file) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      receiptPath = athleteId + "/" + Date.now() + "-" + safeName;
      const upload = await supabase.storage.from("payment-receipts").upload(receiptPath, file, { contentType: file.type });
      if (upload.error) {
        toast.error("No se pudo subir el comprobante", { description: upload.error.message });
        setSending(false);
        return;
      }
    }

    const insert = await supabase.from("payments").insert({
      athlete_id: athleteId,
      plan_id: selectedPlan.id,
      amount,
      currency: methodCurrency,
      exchange_rate: rate,
      amount_usd: selectedPlan.price,
      method,
      receipt_url: receiptPath,
      challenge_id: challengeOptIn && activeChallenge ? activeChallenge.id : null,
    });

    if (insert.error) {
      const missingColumns = /column .* does not exist|schema cache/i.test(insert.error.message);
      toast.error("No se pudo reportar el pago", {
        description: missingColumns
          ? "Falta aplicar la migración de pagos en Supabase (supabase/phase3-payments-ve.sql)."
          : insert.error.message,
      });
      setSending(false);
      return;
    }

    toast.success("Pago reportado", {
      description: challengeOptIn && activeChallenge
        ? "El admin lo revisará y quedarás inscrito en el reto al aprobarlo."
        : "El admin lo revisará y activará tu membresía.",
    });
    setFile(null);
    setChallengeOptIn(false);
    setOpen(false);
    setSending(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full bg-red-600 hover:bg-red-700">
          <Wallet className="mr-2 h-4 w-4" /> Reportar pago
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto border-neutral-800 bg-neutral-950">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl tracking-wide">REPORTAR PAGO</DialogTitle>
          <DialogDescription>
            Elige tu plan y método de pago. El monto se calcula automáticamente con la tasa BCV del día.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border border-neutral-800 bg-black/40 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-neutral-500">Plan a pagar</p>
                <p className="mt-0.5 text-base font-semibold">{selectedPlan?.name || "Selecciona un plan"}</p>
                {selectedPlan ? (
                  <p className="text-xs text-neutral-500">{planTypeLabels[selectedPlan.plan_type]}</p>
                ) : null}
              </div>
              <div className="text-right">
                {selectedPlan ? <p className="font-display text-2xl text-red-500">{formatUsd(selectedPlan.price)}</p> : null}
                {selectedPlan && rate ? <p className="text-[11px] text-neutral-500">≈ {formatBs(selectedPlan.price * rate)}</p> : null}
                {currentPlanId === selectedPlan?.id ? (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-green-500/10 px-2 py-0.5 text-[10px] text-green-400">
                    <Check className="h-3 w-3" /> Tu plan actual
                  </span>
                ) : null}
              </div>
            </div>

            {currentPlanId ? (
              <button
                type="button"
                onClick={() => setShowPlanPicker((value) => !value)}
                className="mt-2 flex items-center gap-1 text-[11px] font-medium text-red-400 hover:text-red-300"
              >
                <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showPlanPicker && "rotate-180")} />
                {showPlanPicker ? "Ocultar cambio de plan" : "Cambiar de plan"}
              </button>
            ) : null}

            {showPlanPicker ? (
              <div className="mt-2">
                <Select value={planId} onValueChange={selectPlan}>
                  <SelectTrigger className="bg-neutral-950"><SelectValue placeholder="Selecciona un plan" /></SelectTrigger>
                  <SelectContent>
                    {plans.map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>
                        {plan.name} · {formatUsd(plan.price)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label>Método de pago</Label>
            <div className="grid grid-cols-4 gap-2">
              {methods.map((item) => {
                const Icon = methodIcons[item.id];
                const selected = method === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMethod(item.id)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-center transition-colors",
                      selected ? "border-red-500 bg-red-600/10 text-white" : "border-neutral-800 bg-black text-neutral-400 hover:border-neutral-700"
                    )}
                  >
                    <Icon className={cn("h-4 w-4", selected && "text-red-500")} />
                    <span className="text-[10px] font-medium leading-tight">{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <div className="rounded-lg border border-neutral-800 bg-black/40 p-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-neutral-200">{methodInfo.label}</p>
                  <p className="mt-0.5 text-neutral-500">{methodInfo.description}</p>
                </div>
                <CopyButton text={copyAllText} label="todos los datos" withLabel />
              </div>
              <dl className="mt-2 space-y-1.5">
                {methodInfo.details.map((detail) => (
                  <div key={detail.label} className="flex items-center justify-between gap-2">
                    <dt className="text-neutral-500">{detail.label}</dt>
                    <dd className="flex items-center gap-1.5 text-right font-medium text-neutral-200">
                      {detail.value}
                      <CopyButton text={detail.value} label={detail.label} />
                    </dd>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-2 border-t border-neutral-800 pt-1.5">
                  <dt className="text-neutral-500">Monto</dt>
                  <dd className="flex items-center gap-1.5 text-right font-semibold text-white">
                    {amount ? amountDisplay : "—"}
                    {amount ? <CopyButton text={amountText} label="monto" /> : null}
                  </dd>
                </div>
              </dl>
              {methodInfo.note ? <p className="mt-2 text-[11px] text-amber-400/90">{methodInfo.note}</p> : null}
            </div>
          </div>

          <div className="rounded-xl border border-red-900/40 bg-red-950/20 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-red-300/70">Total a pagar</p>
                <p className="font-display text-2xl text-white">{amount ? amountDisplay : "—"}</p>
                <p className="text-[11px] text-neutral-400">
                  {methodCurrency === "USD"
                    ? rate
                      ? "Equivale a " + formatBs(amount * rate)
                      : "Pago en dólares"
                    : "Equivale a " + formatUsd(selectedPlan?.price ?? 0)}
                </p>
              </div>
              <div className="text-right text-[10px] text-neutral-500">
                <p>Tasa BCV</p>
                <p className="text-neutral-300">{rate ? formatBs(rate) + " / $1" : "No disponible"}</p>
              </div>
            </div>
            {method === "efectivo" ? (
              <p className="mt-2 text-[11px] text-amber-300/90">
                Puedes pagar en Bs o entregar el equivalente en dólares en recepción.
              </p>
            ) : null}
            {!rate && needsRate ? (
              <p className="mt-2 text-[11px] text-red-400">
                No se pudo consultar la tasa BCV. Elige Binance o intenta más tarde.
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="receipt">Comprobante {method === "efectivo" ? "(opcional)" : ""}</Label>
            <label htmlFor="receipt" className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-neutral-700 bg-black p-3 text-sm text-neutral-400 hover:border-red-600">
              <Upload className="h-4 w-4 text-red-500" />
              {file ? file.name : "Selecciona imagen o PDF"}
            </label>
            <Input id="receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(event) => setFile(event.target.files?.[0] || null)} />
          </div>

          {activeChallenge ? (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm">
              <input
                type="checkbox"
                checked={challengeOptIn}
                onChange={(event) => setChallengeOptIn(event.target.checked)}
                className="mt-0.5 accent-red-600"
              />
              <span>
                <span className="block font-medium text-amber-100">Inscribirme en el reto «{activeChallenge.name}»</span>
                <span className="text-[11px] text-amber-200/70">Se activa cuando el admin apruebe tu pago.</span>
              </span>
            </label>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            onClick={onSubmit}
            disabled={sending || (!rate && needsRate)}
            className="w-full bg-red-600 hover:bg-red-700"
          >
            {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Enviar para revisión
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
