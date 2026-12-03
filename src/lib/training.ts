export type LiftType = "snatch" | "clean_jerk" | "back_squat" | "deadlift" | "bench_press";
export type PlanStatus = "draft" | "active" | "completed";
export type ChallengeStatus = "draft" | "active" | "completed";

export const LIFT_LABELS: Record<LiftType, string> = {
  snatch: "Arrancada",
  clean_jerk: "Cargada + jerk",
  back_squat: "Sentadilla trasera",
  deadlift: "Peso muerto",
  bench_press: "Press banca",
};

export const LIFT_TYPES = Object.keys(LIFT_LABELS) as LiftType[];
export const RM_PERCENTAGES = [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];
export const LB_TO_KG = 0.45359237;

export type WeightUnit = "kg" | "lb";

export function poundsToKg(pounds: number): number {
  return pounds * LB_TO_KG;
}

export function kgToPounds(kg: number): number {
  return kg / LB_TO_KG;
}

export function weightToKg(weight: number, unit: WeightUnit): number {
  return unit === "lb" ? poundsToKg(weight) : weight;
}

/** Barra base + discos a ambos lados; los discos se introducen en libras. */
export function barbellTotalPounds(barWeightKg: number, platesPerSideLb: Record<number, number>): number {
  const plateSum = Object.entries(platesPerSideLb).reduce((sum, [plateLb, count]) => {
    const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
    return sum + Number(plateLb) * safeCount;
  }, 0);
  return kgToPounds(barWeightKg) + 2 * plateSum;
}

export const PLAN_STATUS_LABELS: Record<PlanStatus, string> = {
  draft: "Borrador",
  active: "Activo",
  completed: "Completado",
};

export const CHALLENGE_STATUS_LABELS: Record<ChallengeStatus, string> = {
  draft: "Borrador",
  active: "Activo",
  completed: "Finalizado",
};

/** Fórmula de Epley. Con 1 repetición el valor es el mismo peso. */
export function estimateOneRm(weight: number, reps: number): number {
  return reps <= 1 ? weight : weight * (1 + reps / 30);
}

export function roundKg(value: number): number {
  return Math.round(value * 10) / 10;
}

export function shortDate(value: string): string {
  return new Date(value + "T12:00:00").toLocaleDateString("es-VE", { day: "2-digit", month: "short" });
}

export type WeightPoint = { date: string; weight: number };

export function dayDiff(a: string, b: string): number {
  return Math.round((new Date(a + "T12:00:00").getTime() - new Date(b + "T12:00:00").getTime()) / 86400000);
}

/** Cambio de peso de los últimos 7 días y alertas para el coach. */
export function weeklyWeightCheck(points: WeightPoint[], today: string) {
  if (points.length === 0) return { delta7: null as number | null, daysSince: null as number | null, alerts: ["Sin medidas"] };
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const last = sorted[sorted.length - 1];
  const base = [...sorted].reverse().find((p) => dayDiff(last.date, p.date) >= 7);
  const delta7 = base ? Math.round((last.weight - base.weight) * 10) / 10 : null;
  const daysSince = dayDiff(today, last.date);
  const alerts: string[] = [];
  if (daysSince >= 7) alerts.push("Sin medida hace " + daysSince + " días");
  if (delta7 !== null && Math.abs(delta7) >= 1) alerts.push((delta7 > 0 ? "Subió " : "Bajó ") + Math.abs(delta7) + " kg en 7 días");
  return { delta7, daysSince, alerts };
}
