export type MembershipStatus = "active" | "expiring" | "expired" | "pending" | "paused" | "cancelled";
export type PlanType = "monthly" | "annual" | "class_pack";
export type PaymentStatus = "pending" | "approved" | "rejected";
export type PaymentCurrency = "USD" | "VES";
export type PaymentMethod =
  | "binance"
  | "pago_movil"
  | "transferencia"
  | "efectivo"
  | "tarjeta"
  | "mercadopago"
  | "otro";

export const statusMeta: Record<MembershipStatus, { label: string; className: string }> = {
  active: { label: "Activa", className: "bg-green-500/15 text-green-400 border-green-500/40" },
  expiring: { label: "Por vencer", className: "bg-amber-500/15 text-amber-400 border-amber-500/40" },
  expired: { label: "Vencida", className: "bg-red-500/15 text-red-400 border-red-500/40" },
  pending: { label: "Pendiente", className: "bg-neutral-500/15 text-neutral-300 border-neutral-500/40" },
  paused: { label: "Pausada", className: "bg-blue-500/15 text-blue-300 border-blue-500/40" },
  cancelled: { label: "Cancelada", className: "bg-neutral-700/30 text-neutral-400 border-neutral-700" },
};

export const paymentStatusMeta: Record<PaymentStatus, { label: string; className: string }> = {
  pending: { label: "Pendiente", className: "bg-amber-500/15 text-amber-400 border-amber-500/40" },
  approved: { label: "Aprobado", className: "bg-green-500/15 text-green-400 border-green-500/40" },
  rejected: { label: "Rechazado", className: "bg-red-500/15 text-red-400 border-red-500/40" },
};

export const methodLabels: Record<PaymentMethod, string> = {
  binance: "Binance",
  pago_movil: "Pago Móvil",
  transferencia: "Transferencia",
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  mercadopago: "Mercado Pago",
  otro: "Otro",
};

export const planTypeLabels: Record<PlanType, string> = {
  monthly: "Mensual",
  annual: "Anual",
  class_pack: "Paquete de clases",
};

export const currencyLabels: Record<PaymentCurrency, string> = {
  USD: "Dólares",
  VES: "Bolívares",
};

export function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value + (value.length === 10 ? "T12:00:00" : ""));
  return date.toLocaleDateString("es-VE", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatUsd(value: number): string {
  return "$" + new Intl.NumberFormat("es-VE", { maximumFractionDigits: 2 }).format(value);
}

export function formatBs(value: number): string {
  return "Bs " + new Intl.NumberFormat("es-VE", { maximumFractionDigits: 2 }).format(value);
}

export function formatPaymentAmount(amount: number, currency: PaymentCurrency): string {
  return currency === "VES" ? formatBs(amount) : formatUsd(amount);
}

export function usdEquivalent(amount: number, currency: PaymentCurrency, rate: number | null): number | null {
  if (currency === "USD") return amount;
  if (!rate || rate <= 0) return null;
  return Math.round((amount / rate) * 100) / 100;
}

export function bsEquivalent(amountUsd: number, rate: number | null): number | null {
  if (!rate || rate <= 0) return null;
  return Math.round(amountUsd * rate * 100) / 100;
}

export function manualPaymentAmounts(
  amount: number,
  currency: PaymentCurrency,
  rate: number | null
): { amount: number; amount_usd: number; exchange_rate: number | null } | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const roundedAmount = Math.round(amount * 100) / 100;
  if (currency === "USD") {
    return { amount: roundedAmount, amount_usd: roundedAmount, exchange_rate: null };
  }
  if (!rate || !Number.isFinite(rate) || rate <= 0) return null;
  return {
    amount: roundedAmount,
    amount_usd: Math.round((roundedAmount / rate) * 100) / 100,
    exchange_rate: rate,
  };
}
