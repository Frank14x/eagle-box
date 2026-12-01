import { CoachPlans, type CoachPlan } from "@/components/training/coach-plans";
import { PlanChecklist, type AthletePlan } from "@/components/training/plan-checklist";
import { AthleteWorkoutBoards, WorkoutBoardManager, type WorkoutBoard } from "@/components/training/workout-board";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";

export const metadata = { title: "Entrenamientos" };

const PLAN_SELECT =
  "id, athlete_id, title, description, status, start_date, end_date, plan_items(id, day_index, title, description, completed, completed_at, athlete_notes)";

export default async function EntrenamientosPage() {
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  if (profile.role === "atleta") {
    const [{ data: boardsData }, { data: plansData }] = await Promise.all([
      supabase.from("workout_boards").select("*").eq("status", "active").order("workout_date", { ascending: false }).limit(14),
      supabase.from("training_plans").select(PLAN_SELECT).eq("athlete_id", profile.id).neq("status", "draft").order("created_at", { ascending: false }),
    ]);
    const boards = (boardsData || []) as WorkoutBoard[];
    const plans = (plansData || []) as unknown as AthletePlan[];

    return (
      <div className="space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Entrenamiento del box</p>
          <h1 className="mt-1 font-display text-4xl tracking-wide">PIZARRA <span className="text-red-500">CROSSFIT</span></h1>
          <p className="mt-2 text-sm text-neutral-400">Sesiones publicadas por tu coach para toda la comunidad.</p>
        </div>
        <AthleteWorkoutBoards boards={boards} />
        {plans.length ? (
          <section className="space-y-4">
            <h2 className="font-display text-2xl tracking-wide">MIS PLANES INDIVIDUALES</h2>
            <PlanChecklist plans={plans} />
          </section>
        ) : null}
      </div>
    );
  }

  const [{ data: boardsData }, { data: plansData }, { data: athletesData }, { data: exercisesData }] = await Promise.all([
    supabase.from("workout_boards").select("*").order("workout_date", { ascending: false }).limit(30),
    supabase.from("training_plans").select(PLAN_SELECT + ", profiles!training_plans_athlete_id_fkey(full_name)").order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name").eq("role", "atleta").order("full_name"),
    supabase.from("exercises").select("id, name").order("name"),
  ]);

  type PlanDb = {
    id: string;
    athlete_id: string;
    title: string;
    description: string | null;
    status: CoachPlan["status"];
    plan_items: CoachPlan["plan_items"];
    profiles: { full_name: string } | null;
  };
  const plans: CoachPlan[] = ((plansData || []) as unknown as PlanDb[]).map((p) => ({
    id: p.id,
    athlete_id: p.athlete_id,
    title: p.title,
    description: p.description,
    status: p.status,
    athlete_name: p.profiles?.full_name || "Atleta",
    plan_items: p.plan_items || [],
  }));

  return (
    <div className="space-y-9">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">{profile.role === "admin" ? "Gestión del box" : "Panel de coach"}</p>
        <h1 className="mt-1 font-display text-4xl tracking-wide">PIZARRA <span className="text-red-500">CROSSFIT</span></h1>
        <p className="mt-2 text-sm text-neutral-400">Publica una sesión una vez; todos los atletas aprobados la verán.</p>
      </div>
      <WorkoutBoardManager boards={(boardsData || []) as WorkoutBoard[]} coachId={profile.id} />
      <section className="space-y-4 border-t border-neutral-900 pt-7">
        <div>
          <h2 className="font-display text-2xl tracking-wide">PLANES INDIVIDUALES</h2>
          <p className="text-xs text-neutral-500">Programación personalizada por atleta y catálogo de ejercicios.</p>
        </div>
        <CoachPlans
          plans={plans}
          athletes={(athletesData || []) as { id: string; full_name: string }[]}
          exercises={(exercisesData || []) as { id: string; name: string }[]}
          coachId={profile.id}
        />
      </section>
    </div>
  );
}
