import { redirect } from "next/navigation";
import { UserTable, type ReassignOption, type UserRow } from "@/components/users/user-table";
import { AddUserDialog } from "@/components/users/add-user-dialog";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";

export const metadata = { title: "Usuarios" };

export default async function UsuariosPage() {
  const profile = await getCurrentProfile();
  if (profile.role !== "admin" && profile.role !== "coach") redirect("/dashboard");
  const supabase = await createClient();

  const [{ data }, { data: plansData }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("training_plans").select("coach_id"),
  ]);

  const users = ((data || []) as UserRow[]).map((user) => ({ ...user, blocked: Boolean(user.blocked) }));
  const planCountByCoach: Record<string, number> = {};
  for (const plan of (plansData || []) as { coach_id: string }[]) {
    planCountByCoach[plan.coach_id] = (planCountByCoach[plan.coach_id] || 0) + 1;
  }
  const reassignOptions: ReassignOption[] = users
    .filter((user) => (user.role === "coach" || user.role === "admin") && user.box_approved && !user.blocked)
    .map((user) => ({ id: user.id, full_name: user.full_name, role: user.role }));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Panel de administración</p>
        <h1 className="mt-1 font-display text-4xl tracking-wide">GESTIÓN DE <span className="text-red-500">USUARIOS</span></h1>
        <p className="mt-2 text-sm text-neutral-400">
          {profile.role === "admin"
            ? "Invita, aprueba, bloquea o elimina usuarios, cambia sus claves y administra sus roles."
            : "Revisa las solicitudes y aprueba a los atletas que formarán parte del box."}
        </p>
      </div>
      {profile.role === "admin" ? <div className="flex justify-end"><AddUserDialog /></div> : null}
      <UserTable
        users={users}
        currentUserId={profile.id}
        canManageUsers={profile.role === "admin"}
        planCountByCoach={planCountByCoach}
        reassignOptions={reassignOptions}
      />
    </div>
  );
}
