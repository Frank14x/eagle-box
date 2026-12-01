import { AdminGroups } from "@/components/attendance/admin-groups";
import { AttendanceSheet } from "@/components/attendance/attendance-sheet";
import { AthleteCheckin, type AthleteGroup, type AthleteHistoryRow } from "@/components/attendance/athlete-checkin";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { todayInCaracas, type GroupRow, type MemberRow } from "@/lib/attendance";

export const metadata = { title: "Asistencia y grupos" };

const GROUP_SELECT =
  "id, discipline_id, coach_id, weekdays, start_time, end_time, capacity, active, disciplines(name, color), profiles!time_groups_coach_id_fkey(full_name)";

export default async function AsistenciaPage() {
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const today = todayInCaracas();

  if (profile.role === "atleta") {
    const [{ data: enrollments }, { data: todayRows }, { data: history }] = await Promise.all([
      supabase
        .from("group_members")
        .select("group_id, time_groups(id, weekdays, start_time, end_time, disciplines(name, color), profiles!time_groups_coach_id_fkey(full_name))")
        .eq("athlete_id", profile.id)
        .eq("active", true),
      supabase.from("attendance").select("group_id, status").eq("athlete_id", profile.id).eq("date", today),
      supabase
        .from("attendance")
        .select("id, date, status, source, time_groups(disciplines(name, color))")
        .eq("athlete_id", profile.id)
        .order("date", { ascending: false })
        .limit(10),
    ]);

    const groups = ((enrollments || []) as unknown as { time_groups: AthleteGroup | null }[])
      .map((e) => e.time_groups)
      .filter((g): g is AthleteGroup => g !== null && g.id !== undefined);

    return (
      <div className="space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Tus clases</p>
          <h1 className="mt-1 font-display text-4xl tracking-wide">ASISTENCIA Y <span className="text-red-500">GRUPOS</span></h1>
        </div>
        <AthleteCheckin
          athleteId={profile.id}
          groups={groups}
          todayAttendance={(todayRows || []) as { group_id: string; status: "present" | "absent" }[]}
          history={(history || []) as unknown as AthleteHistoryRow[]}
          today={today}
        />
      </div>
    );
  }

  const isAdmin = profile.role === "admin";
  let groupsQuery = supabase.from("time_groups").select(GROUP_SELECT).order("start_time");
  if (!isAdmin) groupsQuery = groupsQuery.eq("coach_id", profile.id);

  const [{ data: groupsData }, { data: membersData }, { data: disciplines }, { data: coaches }, { data: athletes }] = await Promise.all([
    groupsQuery,
    supabase
      .from("group_members")
      .select("id, group_id, athlete_id, profiles!group_members_athlete_id_fkey(full_name)")
      .eq("active", true),
    supabase.from("disciplines").select("id, name, color").order("name"),
    supabase.from("profiles").select("id, full_name, role").in("role", ["coach", "admin"]).order("full_name"),
    supabase.from("profiles").select("id, full_name").eq("role", "atleta").order("full_name"),
  ]);

  const groups = (groupsData || []) as unknown as GroupRow[];
  const members: MemberRow[] = ((membersData || []) as unknown as Array<{
    id: string;
    group_id: string;
    athlete_id: string;
    profiles: { full_name: string } | null;
  }>).map((m) => ({
    id: m.id,
    group_id: m.group_id,
    athlete_id: m.athlete_id,
    full_name: m.profiles?.full_name || "Atleta",
  }));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">
          {isAdmin ? "Panel de administración" : "Tu panel de coach"}
        </p>
        <h1 className="mt-1 font-display text-4xl tracking-wide">ASISTENCIA Y <span className="text-red-500">GRUPOS</span></h1>
      </div>
      {isAdmin ? (
        <AdminGroups
          groups={groups}
          members={members}
          disciplines={disciplines || []}
          coaches={(coaches || []) as { id: string; full_name: string }[]}
          athletes={(athletes || []) as { id: string; full_name: string }[]}
        />
      ) : null}
      <AttendanceSheet groups={groups} members={members} today={today} />
    </div>
  );
}
