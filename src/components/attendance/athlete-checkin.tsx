"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { CHECKIN_WINDOW_MIN, formatDays, formatHour, nowMinutesInCaracas, toMinutes, weekdayOf } from "@/lib/attendance";
import { formatDate } from "@/lib/membership";

export type AthleteGroup = {
  id: string;
  weekdays: number[];
  start_time: string;
  end_time: string;
  disciplines: { name: string; color: string } | null;
  profiles: { full_name: string } | null;
};

export type AthleteHistoryRow = {
  id: string;
  date: string;
  status: "present" | "absent";
  source: "coach" | "self";
  time_groups: { disciplines: { name: string; color: string } | null } | null;
};

export function AthleteCheckin({
  athleteId,
  groups,
  todayAttendance,
  history,
  today,
}: {
  athleteId: string;
  groups: AthleteGroup[];
  todayAttendance: { group_id: string; status: "present" | "absent" }[];
  history: AthleteHistoryRow[];
  today: string;
}) {
  const router = useRouter();
  const [nowMin, setNowMin] = useState(nowMinutesInCaracas);
  const [checked, setChecked] = useState<string[]>(todayAttendance.filter((r) => r.status === "present").map((r) => r.group_id));
  const absentIds = todayAttendance.filter((r) => r.status === "absent").map((r) => r.group_id);
  const [sendingId, setSendingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMin(nowMinutesInCaracas()), 30000);
    return () => clearInterval(timer);
  }, []);

  const sorted = [...groups].sort((a, b) => a.start_time.localeCompare(b.start_time));
  const todayGroups = sorted.filter((g) => g.weekdays.includes(weekdayOf(today)));

  const stateOf = (group: AthleteGroup) => {
    if (checked.includes(group.id)) return "done";
    if (absentIds.includes(group.id)) return "absent";
    if (nowMin < toMinutes(group.start_time) - CHECKIN_WINDOW_MIN) return "upcoming";
    if (nowMin > toMinutes(group.end_time) + CHECKIN_WINDOW_MIN) return "closed";
    return "open";
  };

  const checkIn = async (group: AthleteGroup) => {
    setSendingId(group.id);
    const { error } = await createClient().from("attendance").insert({
      group_id: group.id,
      athlete_id: athleteId,
      date: today,
      status: "present",
      source: "self",
    });
    if (error) {
      toast.error("No se pudo registrar el check-in", { description: error.message });
    } else {
      toast.success("¡Check-in registrado!");
      setChecked((prev) => [...prev, group.id]);
      router.refresh();
    }
    setSendingId(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="border-neutral-900 bg-neutral-950">
        <CardHeader>
          <CardTitle className="font-display text-2xl tracking-wide">CHECK-IN DE HOY</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {todayGroups.length === 0 ? (
            <p className="text-sm text-neutral-500">Hoy no tienes clases programadas.</p>
          ) : (
            todayGroups.map((group) => {
              const state = stateOf(group);
              return (
                <div key={group.id} className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-black/40 p-3">
                  <div>
                    <p className="text-sm font-semibold">
                      <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: group.disciplines?.color || "#FF0000" }} />
                      {group.disciplines?.name || "Clase"}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {formatHour(group.start_time)} – {formatHour(group.end_time)}{group.profiles?.full_name ? " · Coach: " + group.profiles.full_name : ""}
                    </p>
                  </div>
                  {state === "done" ? (
                    <span className="inline-flex items-center gap-1 text-xs text-green-400"><Check className="h-4 w-4" /> Registrado</span>
                  ) : state === "open" ? (
                    <Button size="sm" onClick={() => checkIn(group)} disabled={sendingId === group.id} className="bg-red-600 hover:bg-red-700">
                      {sendingId === group.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Hacer check-in
                    </Button>
                  ) : state === "absent" ? (
                    <span className="text-xs text-red-400">Marcado ausente hoy</span>
                  ) : state === "upcoming" ? (
                    <span className="text-[11px] text-neutral-500">Disponible desde 15 min antes de las {formatHour(group.start_time)}</span>
                  ) : (
                    <span className="text-[11px] text-neutral-500">Horario terminado</span>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <div className="space-y-6">
        <Card className="border-neutral-900 bg-neutral-950">
          <CardHeader>
            <CardTitle className="font-display text-2xl tracking-wide">MIS HORARIOS</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {sorted.length === 0 ? (
              <p className="text-sm text-neutral-500">Aún no estás inscrito en ningún grupo. Pide al admin que te asigne uno.</p>
            ) : (
              sorted.map((group) => (
                <div key={group.id} className="flex items-center justify-between text-sm">
                  <span>{group.disciplines?.name || "Clase"}</span>
                  <span className="text-xs text-neutral-400">
                    {formatDays(group.weekdays)} · {formatHour(group.start_time)} – {formatHour(group.end_time)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-neutral-900 bg-neutral-950">
          <CardHeader>
            <CardTitle className="font-display text-2xl tracking-wide">HISTORIAL</CardTitle>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <p className="py-4 text-center text-sm text-neutral-500">Aún no tienes asistencias registradas.</p>
            ) : (
              <div className="divide-y divide-neutral-900">
                {history.map((row) => (
                  <div key={row.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p>{row.time_groups?.disciplines?.name || "Clase"}</p>
                      <p className="text-[11px] text-neutral-500">{formatDate(row.date)}</p>
                    </div>
                    <span className={row.status === "present" ? "text-xs text-green-400" : "text-xs text-red-400"}>
                      {row.status === "present" ? "Asistió" : "Ausente"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
