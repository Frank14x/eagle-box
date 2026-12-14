import { describe, expect, it } from "vitest";
import { addDaysToDateISO, daysUntilDate, isDueWithinDays } from "@/lib/admin-operations";

describe("operaciones administrativas con fechas", () => {
  it("extiende fechas a través de cambios de mes y año", () => {
    expect(addDaysToDateISO("2026-12-20", 30)).toBe("2027-01-19");
    expect(addDaysToDateISO("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("calcula días hasta el vencimiento", () => {
    expect(daysUntilDate("2026-12-07", "2026-12-03")).toBe(4);
    expect(daysUntilDate("2026-12-02", "2026-12-03")).toBe(-1);
  });

  it("detecta si un vencimiento cae en los próximos días, inclusive", () => {
    expect(isDueWithinDays("2026-12-03", "2026-12-03", 7)).toBe(true);
    expect(isDueWithinDays("2026-12-10", "2026-12-03", 7)).toBe(true);
    expect(isDueWithinDays("2026-12-11", "2026-12-03", 7)).toBe(false);
    expect(isDueWithinDays(null, "2026-12-03", 7)).toBe(false);
  });
});
