import { Card, CardContent } from "@/components/ui/card";
import { AdminBadges } from "@/components/badges/admin-badges";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { badgeProgress, type AthleteStats, type BadgeRow } from "@/lib/badges";
import { formatDate } from "@/lib/membership";
import { dayDiff } from "@/lib/training";
import { LIFT_LABELS, type LiftType } from "@/lib/training";

export const metadata = { title: "Mis logros" };

type Unlocked = { badge_id: string; unlocked_at: string };

async function athleteStats(supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>, athleteId: string): Promise<AthleteStats> {
  const [{ count: presentCount }, { data: streakData }, { data: rmsData }, { data: measData }] = await Promise.all([
    supabase.from("attendance").select("id", { count: "exact", head: true }).eq("athlete_id", athleteId).eq("status", "present"),
    supabase.rpc("consecutive_present_count", { p_athlete: athleteId }),
    supabase.from("rms").select("lift, exercise_id, weight_kg, recorded_on").eq("athlete_id", athleteId).order("recorded_on", { ascending: true }),
    supabase
      .from("measurements")
      .select("recorded_on, challenge_id, challenges(start_date, status)")
      .eq("athlete_id", athleteId)
      .not("challenge_id", "is", null),
  ]);

  const bestByLift: Record<string, number> = {};
  const bestByExercise: Record<string, number> = {};
  const bestByRecordKey: Record<string, number> = {};
  let records = 0;
  for (const rm of (rmsData || []) as { lift: LiftType | null; exercise_id: string | null; weight_kg: number; recorded_on: string }[]) {
    const weight = Number(rm.weight_kg);
    const key = rm.exercise_id ? "exercise:" + rm.exercise_id : "lift:" + (rm.lift || "unknown");
    const previous = bestByRecordKey[key];
    if (previous !== undefined && weight > previous) records += 1;
    if (previous === undefined || weight > previous) {
      bestByRecordKey[key] = weight;
      if (rm.lift) bestByLift[rm.lift] = weight;
      if (rm.exercise_id) bestByExercise[rm.exercise_id] = weight;
    }
  }

  const weeksByChallenge = new Map<string, Set<number>>();
  for (const m of (measData || []) as unknown as { recorded_on: string; challenge_id: string; challenges: { start_date: string; status: string } | null }[]) {
    if (!m.challenges || m.challenges.status !== "completed") continue;
    const set = weeksByChallenge.get(m.challenge_id) || new Set<number>();
    set.add(Math.floor(dayDiff(m.recorded_on, m.challenges.start_date) / 7));
    weeksByChallenge.set(m.challenge_id, set);
  }
  const maxChallengeWeeks = Math.max(0, ...Array.from(weeksByChallenge.values()).map((s) => s.size));

  return {
    presentCount: presentCount || 0,
    streak: Number(streakData) || 0,
    bestByLift,
    bestByExercise,
    records,
    maxChallengeWeeks,
  };
}

export default async function LogrosPage() {
  const profile = await getCurrentProfile();
  const supabase = await createClient();

  const { data: badgesData } = await supabase.from("badges").select("id, code, name, description, icon, color, criteria_config").order("created_at", { ascending: true });
  const badges = (badgesData || []) as BadgeRow[];

  if (profile.role === "atleta") {
    const [{ data: unlockedData }, stats] = await Promise.all([
      supabase.from("athlete_badges").select("badge_id, unlocked_at").eq("athlete_id", profile.id),
      athleteStats(supabase, profile.id),
    ]);
    const unlocked = new Map(((unlockedData || []) as Unlocked[]).map((u) => [u.badge_id, u.unlocked_at]));
    const earned = badges.filter((b) => unlocked.has(b.id)).length;

    return (
      <div className="space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Tu progreso</p>
          <h1 className="mt-1 font-display text-4xl tracking-wide">MIS <span className="text-red-500">LOGROS</span></h1>
          <p className="mt-2 text-sm text-neutral-400">{earned} de {badges.length} desbloqueados</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((badge) => {
            const unlockedAt = unlocked.get(badge.id);
            const progress = badgeProgress(badge, stats);
            const pct = progress ? Math.min(100, Math.round((progress.value / progress.target) * 100)) : 0;
            const rmBest = badge.criteria_config.exercise_id
              ? stats.bestByExercise[badge.criteria_config.exercise_id]
              : badge.criteria_config.lift
                ? stats.bestByLift[badge.criteria_config.lift]
                : undefined;
            const rmName = badge.criteria_config.exercise_name ||
              (badge.criteria_config.lift ? LIFT_LABELS[badge.criteria_config.lift as LiftType] : null);
            return (
              <Card key={badge.id} className={unlockedAt ? "border-red-600/40 bg-neutral-950" : "border-neutral-900 bg-neutral-950 opacity-90"}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center gap-3">
                    <span className={unlockedAt ? "flex h-12 w-12 items-center justify-center rounded-xl text-2xl" : "flex h-12 w-12 items-center justify-center rounded-xl text-2xl grayscale"} style={{ backgroundColor: badge.color + "22" }}>
                      {badge.icon}
                    </span>
                    <div>
                      <p className="font-semibold">{badge.name}</p>
                      <p className="text-[11px] text-neutral-500">{unlockedAt ? "Desbloqueado · " + formatDate(unlockedAt.slice(0, 10)) : "Bloqueado"}</p>
                    </div>
                  </div>
                  <p className="text-xs text-neutral-400">{badge.description}</p>
                  {!unlockedAt && progress ? (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
                        <div className="h-full rounded-full bg-red-600" style={{ width: pct + "%" }} />
                      </div>
                      <p className="text-[11px] text-neutral-500">{Math.min(progress.value, progress.target)} / {progress.target} {progress.unit}</p>
                    </div>
                  ) : null}
                  {badge.criteria_config.type === "rm" && rmName && !unlockedAt ? (
                    <p className="text-[11px] text-neutral-600">Mejor marca: {Math.round((rmBest ?? 0) * 10) / 10} kg · {rmName}</p>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  const { data: unlockedAll } = await supabase.from("athlete_badges").select("badge_id");
  const { data: exerciseData } = profile.role === "admin"
    ? await supabase.from("exercises").select("id, name").order("name")
    : { data: [] as { id: string; name: string }[] };
  const counts = new Map<string, number>();
  for (const row of (unlockedAll || []) as { badge_id: string }[]) {
    counts.set(row.badge_id, (counts.get(row.badge_id) || 0) + 1);
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">
          {profile.role === "admin" ? "Panel de administración" : "Tu panel de coach"}
        </p>
        <h1 className="mt-1 font-display text-4xl tracking-wide">LOGROS <span className="text-red-500">DEL BOX</span></h1>
        <p className="mt-2 text-sm text-neutral-400">Cuántos atletas han desbloqueado cada logro.</p>
      </div>
      {profile.role === "admin" ? <AdminBadges exercises={(exerciseData || []) as { id: string; name: string }[]} /> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {badges.map((badge) => (
          <Card key={badge.id} className="border-neutral-900 bg-neutral-950">
            <CardContent className="flex items-center justify-between gap-3 p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl" style={{ backgroundColor: badge.color + "22" }}>{badge.icon}</span>
                <div>
                  <p className="font-semibold">{badge.name}</p>
                  <p className="text-[11px] text-neutral-500">{badge.description}</p>
                </div>
              </div>
              <p className="font-display text-3xl text-red-500">{counts.get(badge.id) || 0}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
