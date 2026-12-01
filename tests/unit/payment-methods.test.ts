import { describe, expect, it } from "vitest";
import { PAYMENT_METHOD_DEFAULTS, PAYMENT_METHOD_IDS } from "@/lib/payment-methods";

describe("datos de pago de respaldo", () => {
  it("tiene un método por cada id", () => {
    expect(PAYMENT_METHOD_DEFAULTS.map((m) => m.id).sort()).toEqual([...PAYMENT_METHOD_IDS].sort());
  });

  it("cada método tiene datos para copiar", () => {
    for (const method of PAYMENT_METHOD_DEFAULTS) {
      expect(method.details.length).toBeGreaterThan(0);
      for (const detail of method.details) {
        expect(detail.label.trim()).not.toBe("");
        expect(detail.value.trim()).not.toBe("");
      }
    }
  });
});
