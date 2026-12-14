import { describe, expect, it } from "vitest";
import { bsEquivalent, formatBs, formatPaymentAmount, formatUsd, manualPaymentAmounts, paymentStatusMeta, statusMeta, usdEquivalent } from "@/lib/membership";

describe("conversión Bs / USD", () => {
  it("convierte dólares a bolívares con la tasa BCV", () => {
    expect(bsEquivalent(45, 928.5454)).toBe(41784.54);
  });

  it("no convierte sin tasa válida", () => {
    expect(bsEquivalent(45, 0)).toBeNull();
    expect(bsEquivalent(45, null)).toBeNull();
  });

  it("convierte bolívares a dólares y redondea a centavos", () => {
    expect(usdEquivalent(45000, "VES", 928.5454)).toBe(48.46);
  });

  it("devuelve el mismo monto si ya está en dólares", () => {
    expect(usdEquivalent(45, "USD", null)).toBe(45);
  });

  it("no puede calcular equivalente en dólares sin tasa", () => {
    expect(usdEquivalent(45000, "VES", 0)).toBeNull();
  });
});

describe("formato de montos", () => {
  it("formatea bolívares con separador de miles venezolano", () => {
    expect(formatBs(41784.54)).toMatch(/^Bs 41.784,54$/);
  });

  it("formatea dólares", () => {
    expect(formatUsd(45)).toBe("$45");
  });

  it("usa la moneda del pago", () => {
    expect(formatPaymentAmount(45, "USD")).toBe("$45");
    expect(formatPaymentAmount(45000, "VES")).toMatch(/^Bs 45.000$/);
  });
});

describe("montos de pago manual", () => {
  it("guarda el pago en dólares sin conversión", () => {
    expect(manualPaymentAmounts(45.129, "USD", 900)).toEqual({
      amount: 45.13,
      amount_usd: 45.13,
      exchange_rate: null,
    });
  });

  it("convierte bolívares a USD con la tasa recibida", () => {
    expect(manualPaymentAmounts(45000, "VES", 928.5454)).toEqual({
      amount: 45000,
      amount_usd: 48.46,
      exchange_rate: 928.5454,
    });
  });

  it("rechaza montos inválidos y Bs sin tasa", () => {
    expect(manualPaymentAmounts(0, "USD", 900)).toBeNull();
    expect(manualPaymentAmounts(45000, "VES", null)).toBeNull();
  });
});

describe("estados", () => {
  it("tiene etiqueta para cada estado de membresía y pago", () => {
    for (const key of ["active", "expiring", "expired", "pending", "paused", "cancelled"] as const) {
      expect(statusMeta[key].label.length).toBeGreaterThan(0);
    }
    for (const key of ["pending", "approved", "rejected"] as const) {
      expect(paymentStatusMeta[key].label.length).toBeGreaterThan(0);
    }
  });
});
