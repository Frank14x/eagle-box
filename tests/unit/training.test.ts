import { describe, expect, it } from "vitest";
import { barbellTotalPounds, dayDiff, estimateOneRm, kgToPounds, poundsToKg, roundKg, weightToKg, weeklyWeightCheck } from "@/lib/training";

describe("conversión de peso", () => {
  it("convierte lb a kg y kg a lb", () => {
    expect(poundsToKg(100)).toBeCloseTo(45.3592, 3);
    expect(kgToPounds(45.359237)).toBeCloseTo(100, 8);
  });

  it("normaliza según la unidad de entrada", () => {
    expect(weightToKg(100, "lb")).toBeCloseTo(45.3592, 3);
    expect(weightToKg(100, "kg")).toBe(100);
  });

  it("suma barra olímpica de 20 kg y discos por ambos lados", () => {
    expect(barbellTotalPounds(20, { 45: 1, 25: 1 })).toBeCloseTo(20 / 0.45359237 + 140, 5);
  });

  it("admite barra olímpica femenina de 15 kg y trata conteos inválidos como cero", () => {
    expect(barbellTotalPounds(15, { 10: 2, 5: -1 })).toBeCloseTo(15 / 0.45359237 + 40, 5);
  });
});

describe("estimación de 1RM (Epley)", () => {
  it("con 1 repetición el 1RM es el mismo peso", () => {
    expect(estimateOneRm(100, 1)).toBe(100);
  });

  it("aplica la fórmula peso × (1 + reps / 30)", () => {
    expect(estimateOneRm(100, 5)).toBeCloseTo(116.67, 2);
  });

  it("redondea a un decimal", () => {
    expect(roundKg(116.6666)).toBe(116.7);
  });
});

describe("dayDiff", () => {
  it("cuenta días completos entre fechas", () => {
    expect(dayDiff("2026-11-08", "2026-11-01")).toBe(7);
    expect(dayDiff("2026-11-01", "2026-11-08")).toBe(-7);
  });
});

describe("weeklyWeightCheck", () => {
  it("sin medidas muestra alerta", () => {
    const result = weeklyWeightCheck([], "2026-11-10");
    expect(result.delta7).toBeNull();
    expect(result.alerts).toEqual(["Sin medidas"]);
  });

  it("calcula el cambio de la última semana y avisa si baja 1 kg o más", () => {
    const result = weeklyWeightCheck(
      [
        { date: "2026-11-01", weight: 80 },
        { date: "2026-11-08", weight: 78.5 },
      ],
      "2026-11-08"
    );
    expect(result.delta7).toBe(-1.5);
    expect(result.daysSince).toBe(0);
    expect(result.alerts).toEqual(["Bajó 1.5 kg en 7 días"]);
  });

  it("avisa cuando el atleta no registra medidas hace 7 días o más", () => {
    const result = weeklyWeightCheck([{ date: "2026-11-01", weight: 80 }], "2026-11-10");
    expect(result.daysSince).toBe(9);
    expect(result.delta7).toBeNull();
    expect(result.alerts).toContain("Sin medida hace 9 días");
  });

  it("no alerta por cambios menores a 1 kg", () => {
    const result = weeklyWeightCheck(
      [
        { date: "2026-11-01", weight: 80 },
        { date: "2026-11-08", weight: 79.6 },
      ],
      "2026-11-08"
    );
    expect(result.alerts).toEqual([]);
  });

  it("ordena los puntos aunque lleguen desordenados", () => {
    const result = weeklyWeightCheck(
      [
        { date: "2026-11-08", weight: 78 },
        { date: "2026-11-01", weight: 80 },
      ],
      "2026-11-08"
    );
    expect(result.delta7).toBe(-2);
  });
});
