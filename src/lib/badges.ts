export type BadgeCriteria = {
  type: string;
  min_count?: number;
  lift?: string;
  threshold_kg?: number;
  scope?: string;
  min_weeks?: number;
};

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
      if (c.lift) return { value: stats.bestByLift[c.lift] ?? 0, target: c.threshold_kg ?? 100, unit: "kg" };
      return { value: stats.records, target: 1, unit: "récords" };
    case "challenge":
      return { value: stats.maxChallengeWeeks, target: c.min_weeks ?? 4, unit: "semanas" };
    default:
      return null;
  }
}
