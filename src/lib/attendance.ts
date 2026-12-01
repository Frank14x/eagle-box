export const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const WEEKDAYS_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
export const WORKING_WEEKDAYS = [1, 2, 3, 4, 5];

export const TIMEZONE = "America/Caracas";
export const CHECKIN_WINDOW_MIN = 15;

export type GroupRow = {
  id: string;
  discipline_id: string;
  coach_id: string | null;
  weekdays: number[];
  start_time: string;
  end_time: string;
  capacity: number;
  active: boolean;
  disciplines: { name: string; color: string } | null;
  profiles: { full_name: string } | null;
};

export type MemberRow = { id: string; group_id: string; athlete_id: string; full_name: string };

export function todayInCaracas(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function weekdayOf(date: string): number {
  return new Date(date + "T12:00:00").getDay();
}

export function nowMinutesInCaracas(): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

export function toMinutes(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function formatDays(weekdays: number[]): string {
  const days = [...weekdays].sort((a, b) => a - b);
  if (days.length === WORKING_WEEKDAYS.length && WORKING_WEEKDAYS.every((d, i) => days[i] === d)) return "Lun a Vie";
  return days.map((d) => WEEKDAYS_SHORT[d]).join(", ");
}

export function formatHour(time: string): string {
  return time.slice(0, 5);
}
