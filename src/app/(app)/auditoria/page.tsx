import { redirect } from "next/navigation";
import { AuditTable } from "@/components/audit/audit-table";
import type { AdminAuditRow } from "@/lib/admin-operations";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Auditoría" };

export default async function AuditoriaPage() {
  const profile = await getCurrentProfile();
  if (profile.role !== "admin") redirect("/dashboard");

  const supabase = await createClient();
  const { data } = await supabase
    .from("admin_audit_log")
    .select("id, actor_name, action, entity_type, entity_id, target_user_id, target_name, details, created_at")
    .order("created_at", { ascending: false })
    .limit(500);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Panel de administración</p>
        <h1 className="mt-1 font-display text-4xl tracking-wide">AUDITORÍA <span className="text-red-500">DEL BOX</span></h1>
        <p className="mt-2 text-sm text-neutral-400">Registro de cambios administrativos, pagos y membresías.</p>
      </div>
      <AuditTable rows={(data || []) as AdminAuditRow[]} />
    </div>
  );
}
