"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { formatDays, formatHour, weekdayOf, type GroupRow, type MemberRow } from "@/lib/attendance";
import { cn } from "@/lib/utils";

export function AttendanceSheet({ groups, members, today }: { groups: GroupRow[]; members: MemberRow[]; today: string }) {
  const activeGroups = groups.filter((g) => g.active);
  const defaultGroupId = activeGroups.find((g) => g.weekdays.includes(weekdayOf(today)))?.id || activeGroups[0]?.id || "";
  const [groupId, setGroupId] = useState(defaultGroupId);
  const [date, setDate] = useState(today);
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const groupMembers = members.filter((m) => m.group_id === groupId);
  const presentCount = groupMembers.filter((m) => marks[m.athlete_id] === true).length;
  const absentCount = groupMembers.filter((m) => marks[m.athlete_id] === false).length;

  useEffect(() => {
    if (!groupId) return;
    let cancelled = false;
    setLoading(true);
    createClient()
      .from("attendance")
      .select("athlete_id, status")
      .eq("group_id", groupId)
      .eq("date", date)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) toast.error("No se pudo cargar la asistencia", { description: error.message });
        const next: Record<string, boolean> = {};
        (data || []).forEach((row) => {
          next[row.athlete_id] = row.status === "present";
        });
        setMarks(next);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [groupId, date]);

  const mark = (athleteId: string, present: boolean) => setMarks((prev) => ({ ...prev, [athleteId]: present }));

  const markAll = () => {
    const next = { ...marks };
    groupMembers.forEach((m) => {
      next[m.athlete_id] = true;
    });
    setMarks(next);
  };

  const save = async () => {
    const rows = groupMembers
      .filter((m) => marks[m.athlete_id] !== undefined)
      .map((m) => ({
        group_id: groupId,
        athlete_id: m.athlete_id,
        date,
        status: marks[m.athlete_id] ? "present" : "absent",
        source: "coach",
      }));
    if (!rows.length) {
      toast.error("Marca al menos un atleta");
      return;
    }
    setSaving(true);
    const { error } = await createClient().from("attendance").upsert(rows, { onConflict: "group_id,athlete_id,date" });
    if (error) toast.error("No se pudo guardar la asistencia", { description: error.message });
    else toast.success("Asistencia guardada", { description: rows.length + " atletas actualizados." });
    setSaving(false);
  };

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader>
        <CardTitle className="font-display text-2xl tracking-wide">TOMAR ASISTENCIA</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {activeGroups.length === 0 ? (
          <p className="text-sm text-neutral-500">No tienes grupos activos asignados.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="att-group">Grupo</Label>
                <select
                  id="att-group"
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                  className="h-10 w-full rounded-md border border-neutral-800 bg-black px-3 text-sm"
                >
                  {activeGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {(g.disciplines?.name || "Grupo") + " · " + formatDays(g.weekdays) + " " + formatHour(g.start_time)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="att-date">Fecha</Label>
                <Input id="att-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="bg-black" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500">
              <span>
                {presentCount} presentes · {absentCount} ausentes · {groupMembers.length - presentCount - absentCount} sin marcar
              </span>
              <button type="button" onClick={markAll} className="text-red-400 hover:text-red-300">
                Marcar todos presentes
              </button>
            </div>

            {loading ? (
              <p className="text-sm text-neutral-500">Cargando…</p>
            ) : groupMembers.length === 0 ? (
              <p className="text-sm text-neutral-500">Este grupo no tiene atletas inscritos.</p>
            ) : (
              <div className="divide-y divide-neutral-900 rounded-lg border border-neutral-800">
                {groupMembers.map((m) => {
                  const value = marks[m.athlete_id];
                  return (
                    <div key={m.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                      <span className="text-sm">{m.full_name}</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => mark(m.athlete_id, true)}
                          className={cn(
                            "rounded-md border px-2.5 py-1 text-[11px] font-medium",
                            value === true ? "border-green-500 bg-green-500/15 text-green-400" : "border-neutral-800 text-neutral-400"
                          )}
                        >
                          Presente
                        </button>
                        <button
                          type="button"
                          onClick={() => mark(m.athlete_id, false)}
                          className={cn(
                            "rounded-md border px-2.5 py-1 text-[11px] font-medium",
                            value === false ? "border-red-500 bg-red-500/15 text-red-400" : "border-neutral-800 text-neutral-400"
                          )}
                        >
                          Ausente
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <Button onClick={save} disabled={saving || loading || groupMembers.length === 0} className="w-full bg-red-600 hover:bg-red-700">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar asistencia
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
