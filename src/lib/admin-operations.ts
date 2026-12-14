export type AdminAuditRow = {
  id: number;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  target_user_id: string | null;
  target_name: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
};

/** Adds calendar days to an ISO date without local timezone/DST drift. */
export function addDaysToDateISO(dateISO: string, days: number): string {
  const [year, month, day] = dateISO.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function daysUntilDate(dateISO: string, todayISO: string): number {
  const date = new Date(dateISO + "T12:00:00Z");
  const today = new Date(todayISO + "T12:00:00Z");
  return Math.round((date.getTime() - today.getTime()) / 86400000);
}

export function isDueWithinDays(dateISO: string | null, todayISO: string, days: number): boolean {
  if (!dateISO) return false;
  const distance = daysUntilDate(dateISO, todayISO);
  return distance >= 0 && distance <= days;
}
