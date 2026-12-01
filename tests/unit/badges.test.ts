import { describe, expect, it } from "vitest";
import { badgeProgress, type AthleteStats, type BadgeRow } from "@/lib/badges";

const stats: AthleteStats = {
  presentCount: 7,
  streak: 4,
  bestByLift: { back_squat: 92.5 },
  records: 2,
  maxChallengeWeeks: 3,
};

function badge(criteria_config: BadgeRow["criteria_config"]): BadgeRow {
  return { id: "1", code: "x", name: "X", description: "", icon: "🏅", color: "#FF0000", criteria_config };
}

describe("progreso hacia logros", () => {
  it("asistencias totales", () => {
    expect(badgeProgress(badge({ type: "attendance", min_count: 1 }), stats)).toEqual({ value: 7, target: 1, unit: "asistencias" });
  });

  it("racha de asistencias", () => {
    expect(badgeProgress(badge({ type: "attendance_streak", min_count: 10 }), stats)).toEqual({ value: 4, target: 10, unit: "seguidas" });
  });

  it("mejor marca por levantamiento", () => {
    expect(badgeProgress(badge({ type: "rm", lift: "back_squat", threshold_kg: 100 }), stats)).toEqual({ value: 92.5, target: 100, unit: "kg" });
  });

  it("levantamiento sin registros empieza en 0", () => {
    expect(badgeProgress(badge({ type: "rm", lift: "deadlift", threshold_kg: 150 }), stats)?.value).toBe(0);
  });

  it("récords superados", () => {
    expect(badgeProgress(badge({ type: "rm", scope: "new_max" }), stats)).toEqual({ value: 2, target: 1, unit: "récords" });
  });

  it("semanas de reto completado", () => {
    expect(badgeProgress(badge({ type: "challenge", min_weeks: 4 }), stats)).toEqual({ value: 3, target: 4, unit: "semanas" });
  });

  it("criterio desconocido no tiene progreso", () => {
    expect(badgeProgress(badge({ type: "otro" }), stats)).toBeNull();
  });
});
