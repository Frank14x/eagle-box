import { describe, expect, it } from "vitest";
import { formatDays, formatHour, nowMinutesInCaracas, toMinutes, todayInCaracas, weekdayOf } from "@/lib/attendance";

describe("días de clase", () => {
  it("resume lunes a viernes", () => {
    expect(formatDays([1, 2, 3, 4, 5])).toBe("Lun a Vie");
  });

  it("no depende del orden de los días", () => {
    expect(formatDays([5, 1, 2, 3, 4])).toBe("Lun a Vie");
  });

  it("lista los demás días", () => {
    expect(formatDays([0, 6])).toBe("Dom, Sáb");
    expect(formatDays([1, 3])).toBe("Lun, Mié");
  });
});

describe("horas", () => {
  it("convierte HH:MM a minutos", () => {
    expect(toMinutes("06:30")).toBe(390);
    expect(toMinutes("19:40")).toBe(1180);
  });

  it("muestra solo HH:MM", () => {
    expect(formatHour("06:00:00")).toBe("06:00");
  });
});

describe("fechas de Venezuela", () => {
  it("calcula el día de la semana de una fecha", () => {
    expect(weekdayOf("2026-11-30")).toBe(1);
    expect(weekdayOf("2026-12-06")).toBe(0);
  });

  it("devuelve la fecha de hoy en formato YYYY-MM-DD", () => {
    expect(todayInCaracas()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("devuelve minutos del día válidos", () => {
    const minutes = nowMinutesInCaracas();
    expect(minutes).toBeGreaterThanOrEqual(0);
    expect(minutes).toBeLessThan(24 * 60);
  });
});
