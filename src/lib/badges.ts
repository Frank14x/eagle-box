export type BadgeCriteria = {
  type: string;
  min_count?: number;
  lift?: string;
  exercise_id?: string;
  exercise_name?: string;
  threshold_kg?: number;
  scope?: string;
  min_weeks?: number;
};

export type NewBadgeCriterion =
  | { kind: "attendance"; target: number }
  | { kind: "attendance_streak"; target: number }
  | { kind: "rm_threshold"; target: number; exerciseId: string; exerciseName: string }
  | { kind: "rm_record" }
  | { kind: "challenge"; target: number };

export function badgeCodeFromName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function buildBadgeCriteria(input: NewBadgeCriterion): BadgeCriteria {
  if (input.kind === "attendance") {
    return { type: "attendance", min_count: Math.max(1, Math.floor(input.target)) };
  }
  if (input.kind === "attendance_streak") {
    return { type: "attendance_streak", min_count: Math.max(1, Math.floor(input.target)) };
  }
  if (input.kind === "rm_threshold") {
    return {
      type: "rm",
      exercise_id: input.exerciseId,
      exercise_name: input.exerciseName,
      threshold_kg: input.target,
    };
  }
  if (input.kind === "rm_record") return { type: "rm", scope: "new_max" };
  return { type: "challenge", min_weeks: Math.max(1, Math.floor(input.target)) };
}

export type BadgeRow = {
  id: string;
  code: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  criteria_config: BadgeCriteria;
};

export type AthleteStats = {
  presentCount: number;
  streak: number;
  bestByLift: Record<string, number>;
  bestByExercise: Record<string, number>;
  records: number;
  maxChallengeWeeks: number;
};

export type BadgeProgress = { value: number; target: number; unit: string };

/** Progreso hacia un logro. Devuelve null si el criterio no se puede medir aquí. */
export function badgeProgress(badge: BadgeRow, stats: AthleteStats): BadgeProgress | null {
  const c = badge.criteria_config;
  switch (c.type) {
    case "attendance":
      return { value: stats.presentCount, target: c.min_count ?? 1, unit: "asistencias" };
    case "attendance_streak":
      return { value: stats.streak, target: c.min_count ?? 10, unit: "seguidas" };
    case "rm":
      if (c.exercise_id) {
        return { value: stats.bestByExercise[c.exercise_id] ?? 0, target: c.threshold_kg ?? 100, unit: "kg" };
      }
      if (c.lift) return { value: stats.bestByLift[c.lift] ?? 0, target: c.threshold_kg ?? 100, unit: "kg" };
      return { value: stats.records, target: 1, unit: "récords" };
    case "challenge":
      return { value: stats.maxChallengeWeeks, target: c.min_weeks ?? 4, unit: "semanas" };
    default:
      return null;
  }
}
