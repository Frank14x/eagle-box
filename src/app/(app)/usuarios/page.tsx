import { redirect } from "next/navigation";
import { UserTable, type UserRow } from "@/components/users/user-table";
import { AddUserDialog } from "@/components/users/add-user-dialog";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";

export const metadata = { title: "Usuarios" };

export default async function UsuariosPage() {
  const profile = await getCurrentProfile();
  if (profile.role !== "admin" && profile.role !== "coach") redirect("/dashboard");
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone, role, box_approved, created_at")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Panel de administración</p>
        <h1 className="mt-1 font-display text-4xl tracking-wide">GESTIÓN DE <span className="text-red-500">USUARIOS</span></h1>
        <p className="mt-2 text-sm text-neutral-400">
          {profile.role === "admin"
            ? "Invita nuevos usuarios, aprueba miembros, actualiza sus datos y administra sus roles."
            : "Revisa las solicitudes y aprueba a los atletas que formarán parte del box."}
        </p>
      </div>
      {profile.role === "admin" ? <div className="flex justify-end"><AddUserDialog /></div> : null}
      <UserTable users={(data || []) as UserRow[]} currentUserId={profile.id} canManageUsers={profile.role === "admin"} />
    </div>
  );
}
