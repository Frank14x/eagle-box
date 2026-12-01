export type ApprovedPayment = {
  amount: number;
  currency: string;
  amount_usd: number | null;
  exchange_rate: number | null;
  created_at: string;
};

/** "2026-11-30" → "2026-11" */
export function monthOf(dateISO: string): string {
  return dateISO.slice(0, 7);
}

/** Suma o resta meses a un "YYYY-MM". */
export function addMonths(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const zeroBased = year * 12 + (monthNumber - 1) + delta;
  const newYear = Math.floor(zeroBased / 12);
  const newMonth = (zeroBased % 12 + 12) % 12 + 1;
  return String(newYear) + "-" + String(newMonth).padStart(2, "0");
}

export function lastMonths(todayISO: string, count: number): string[] {
  const current = monthOf(todayISO);
  return Array.from({ length: count }, (_, index) => addMonths(current, index - (count - 1)));
}

const SHORT_MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function monthLabel(month: string): string {
  const [year, number] = month.split("-").map(Number);
  return SHORT_MONTHS[number - 1] + " " + String(year).slice(2);
}

/** Monto en dólares de un pago, aunque se haya cobrado en bolívares. */
export function paymentUsd(payment: ApprovedPayment): number {
  if (payment.amount_usd !== null && payment.amount_usd !== undefined) return Number(payment.amount_usd);
  if (payment.currency === "USD") return Number(payment.amount);
  const rate = Number(payment.exchange_rate);
  return rate > 0 ? Number(payment.amount) / rate : 0;
}

export function monthlyRevenue(
  payments: ApprovedPayment[],
  months: string[]
): { month: string; label: string; total: number }[] {
  return months.map((month) => ({
    month,
    label: monthLabel(month),
    total: Math.round(
      payments
        .filter((payment) => monthOf(payment.created_at) === month)
        .reduce((sum, payment) => sum + paymentUsd(payment), 0) * 100
    ) / 100,
  }));
}

/** Variación porcentual. Sin base previa devuelve null. */
export function pctChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function rate(part: number, total: number): number | null {
  if (!total) return null;
  return Math.round((part / total) * 1000) / 10;
}

export function formatPct(value: number | null): string {
  if (value === null) return "—";
  return (value > 0 ? "+" : "") + value.toFixed(1).replace(".", ",") + "%";
}

export function formatUsdCompact(value: number): string {
  return "$" + new Intl.NumberFormat("es-VE", { maximumFractionDigits: 0 }).format(value);
}
