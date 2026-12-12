import { describe, expect, it } from "vitest";
import { badgeCodeFromName, badgeProgress, buildBadgeCriteria, type AthleteStats, type BadgeRow } from "@/lib/badges";

const stats: AthleteStats = {
  presentCount: 7,
  streak: 4,
  bestByLift: { back_squat: 92.5 },
  bestByExercise: { "exercise-1": 80 },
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

  it("mejor marca por ejercicio dinámico del catálogo", () => {
    expect(badgeProgress(badge({ type: "rm", exercise_id: "exercise-1", threshold_kg: 90 }), stats)).toEqual({ value: 80, target: 90, unit: "kg" });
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

describe("creación de criterios de logros", () => {
  it("crea códigos limpios a partir de nombres en español", () => {
    expect(badgeCodeFromName("¡Fuerza Élite!")).toBe("fuerza_elite");
  });

  it("construye criterios válidos para cada tipo de logro", () => {
    expect(buildBadgeCriteria({ kind: "attendance", target: 20 })).toEqual({ type: "attendance", min_count: 20 });
    expect(buildBadgeCriteria({ kind: "attendance_streak", target: 8 })).toEqual({ type: "attendance_streak", min_count: 8 });
    expect(buildBadgeCriteria({ kind: "rm_threshold", target: 80, exerciseId: "ex-1", exerciseName: "Push press" })).toEqual({
      type: "rm",
      exercise_id: "ex-1",
      exercise_name: "Push press",
      threshold_kg: 80,
    });
    expect(buildBadgeCriteria({ kind: "rm_record" })).toEqual({ type: "rm", scope: "new_max" });
    expect(buildBadgeCriteria({ kind: "challenge", target: 4 })).toEqual({ type: "challenge", min_weeks: 4 });
  });
});
