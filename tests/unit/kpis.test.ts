import { describe, expect, it } from "vitest";
import { addMonths, formatPct, lastMonths, monthLabel, monthOf, monthlyRevenue, paymentUsd, pctChange, rate } from "@/lib/kpis";

describe("meses", () => {
  it("extrae el mes de una fecha", () => {
    expect(monthOf("2026-11-30T12:00:00Z")).toBe("2026-11");
  });

  it("suma y resta meses cruzando años", () => {
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-11", 2)).toBe("2027-01");
    expect(addMonths("2026-11", -6)).toBe("2026-05");
  });

  it("lista los últimos meses en orden", () => {
    expect(lastMonths("2026-11-30", 3)).toEqual(["2026-09", "2026-10", "2026-11"]);
  });

  it("etiqueta el mes en español corto", () => {
    expect(monthLabel("2026-11")).toBe("nov 26");
    expect(monthLabel("2027-01")).toBe("ene 27");
  });
});

describe("montos de pago", () => {
  it("usa amount_usd si existe", () => {
    expect(paymentUsd({ amount: 45000, currency: "VES", amount_usd: 48.46, exchange_rate: 928.5, created_at: "" })).toBe(48.46);
  });

  it("si está en dólares usa el monto", () => {
    expect(paymentUsd({ amount: 45, currency: "USD", amount_usd: null, exchange_rate: null, created_at: "" })).toBe(45);
  });

  it("convierte bolívares sin amount_usd", () => {
    expect(paymentUsd({ amount: 928.55, currency: "VES", amount_usd: null, exchange_rate: 928.55, created_at: "" })).toBe(1);
  });

  it("no inventa monto sin tasa", () => {
    expect(paymentUsd({ amount: 1000, currency: "VES", amount_usd: null, exchange_rate: null, created_at: "" })).toBe(0);
  });
});

describe("ingresos por mes", () => {
  const payments = [
    { amount: 45, currency: "USD", amount_usd: 45, exchange_rate: null, created_at: "2026-11-02T10:00:00Z" },
    { amount: 45, currency: "USD", amount_usd: 45, exchange_rate: null, created_at: "2026-11-20T10:00:00Z" },
    { amount: 45, currency: "USD", amount_usd: 45, exchange_rate: null, created_at: "2026-10-05T10:00:00Z" },
  ];

  it("agrupa y suma por mes", () => {
    expect(monthlyRevenue(payments, ["2026-09", "2026-10", "2026-11"])).toEqual([
      { month: "2026-09", label: "sep 26", total: 0 },
      { month: "2026-10", label: "oct 26", total: 45 },
      { month: "2026-11", label: "nov 26", total: 90 },
    ]);
  });

  it("ignora pagos de otros meses", () => {
    expect(monthlyRevenue(payments, ["2026-08"]).every((row) => row.total === 0)).toBe(true);
  });
});

describe("variaciones y tasas", () => {
  it("calcula la variación porcentual", () => {
    expect(pctChange(120, 100)).toBe(20);
    expect(pctChange(80, 100)).toBe(-20);
    expect(pctChange(100, 100)).toBe(0);
  });

  it("sin base de comparación no hay variación", () => {
    expect(pctChange(50, 0)).toBeNull();
  });

  it("calcula tasas y protege la división por cero", () => {
    expect(rate(3, 4)).toBe(75);
    expect(rate(0, 0)).toBeNull();
  });

  it("formatea porcentajes con coma decimal", () => {
    expect(formatPct(12.5)).toBe("+12,5%");
    expect(formatPct(-3)).toBe("-3,0%");
    expect(formatPct(null)).toBe("—");
  });
});
