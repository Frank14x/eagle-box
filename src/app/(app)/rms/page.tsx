import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RmCalculator } from "@/components/training/rm-calculator";
import { ExerciseCatalog } from "@/components/exercises/exercise-catalog";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { todayInCaracas } from "@/lib/attendance";
import { formatDate } from "@/lib/membership";

export const metadata = { title: "Calculadora de RMs" };

type RmRow = { id: string; exercise_id: string; weight_kg: number; recorded_on: string; exercises: { name: string } | null };

export default async function RmsPage() {
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const today = todayInCaracas();
  const isAthlete = profile.role === "atleta";
  const canManageExercises = profile.role === "admin" || profile.role === "coach";

  const { data: exercisesData } = await supabase.from("exercises").select("id, name").order("name");
  const exercises = (exercisesData || []) as { id: string; name: string }[];

  let rows: RmRow[] = [];
  if (isAthlete) {
    const { data } = await supabase
      .from("rms")
      .select("id, exercise_id, weight_kg, recorded_on, exercises(name)")
      .eq("athlete_id", profile.id)
      .order("recorded_on", { ascending: false })
      .limit(100);
    rows = (data || []) as unknown as RmRow[];
  }

  const savedByExercise: Record<string, { weight: number; date: string }> = {};
  for (const row of rows) {
    if (!savedByExercise[row.exercise_id]) {
      savedByExercise[row.exercise_id] = { weight: Number(row.weight_kg), date: row.recorded_on };
    }
  }
  const nameById = new Map(exercises.map((e) => [e.id, e.name]));
  const latestCards = exercises.filter((e) => savedByExercise[e.id]);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Fuerza</p>
        <h1 className="mt-1 font-display text-4xl tracking-wide">CALCULADORA DE <span className="text-red-500">RMS</span></h1>
      </div>

      {isAthlete && latestCards.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {latestCards.map((exercise) => (
            <div key={exercise.id} className="rounded-xl border border-neutral-900 bg-neutral-950 p-4">
              <p className="truncate text-[10px] uppercase tracking-widest text-neutral-500">{exercise.name}</p>
              <p className="mt-1 font-display text-3xl">{savedByExercise[exercise.id].weight} kg</p>
              <p className="text-[11px] text-neutral-500">{formatDate(savedByExercise[exercise.id].date)}</p>
            </div>
          ))}
        </div>
      ) : null}

      {canManageExercises ? <ExerciseCatalog exercises={exercises} coachId={profile.id} description="Agrega ejercicios para que los atletas puedan calcular y guardar su RM." /> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-neutral-900 bg-neutral-950">
          <CardHeader>
            <CardTitle className="font-display text-2xl tracking-wide">CALCULADORA</CardTitle>
          </CardHeader>
          <CardContent>
            <RmCalculator athleteId={isAthlete ? profile.id : null} today={today} exercises={exercises} savedByExercise={isAthlete ? savedByExercise : {}} />
            {!isAthlete ? (
              <p className="mt-3 text-[11px] text-neutral-500">Como {profile.role === "admin" ? "admin" : "coach"} puedes usar la calculadora. Los RM se guardan desde la cuenta del atleta.</p>
            ) : null}
          </CardContent>
        </Card>

        {isAthlete ? (
          <Card className="border-neutral-900 bg-neutral-950">
            <CardHeader>
              <CardTitle className="font-display text-2xl tracking-wide">HISTORIAL</CardTitle>
            </CardHeader>
            <CardContent>
              {rows.length === 0 ? (
                <p className="py-4 text-center text-sm text-neutral-500">Aún no tienes RMs guardados.</p>
              ) : (
                <div className="divide-y divide-neutral-900">
                  {rows.map((r) => (
                    <div key={r.id} className="flex items-center justify-between py-2.5 text-sm">
                      <span>{r.exercises?.name || nameById.get(r.exercise_id) || "Ejercicio"}</span>
                      <span className="text-right">
                        <span className="font-semibold">{Number(r.weight_kg)} kg</span>
                        <span className="block text-[11px] text-neutral-500">{formatDate(r.recorded_on)}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
