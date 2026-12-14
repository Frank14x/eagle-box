import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { tryWriteAdminAudit } from "@/lib/admin-audit-server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BAN_DURATION = "876000h"; // 100 años: bloqueo hasta que un admin lo retire

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.nextUrl.host) {
    return NextResponse.json({ error: "Solicitud no permitida" }, { status: 403 });
  }

  const sessionClient = await createClient();
  const { data: { user } } = await sessionClient.auth.getUser();
  if (!user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

  const { data: admin, error: adminError } = await sessionClient
    .from("profiles")
    .select("role, box_approved, blocked, full_name")
    .eq("id", user.id)
    .maybeSingle();
  if (adminError || admin?.role !== "admin" || !admin.box_approved || admin.blocked) {
    return NextResponse.json({ error: "Solo un administrador activo puede bloquear usuarios" }, { status: 403 });
  }

  if (!UUID_PATTERN.test(params.id)) {
    return NextResponse.json({ error: "Usuario inválido" }, { status: 400 });
  }
  if (params.id === user.id) {
    return NextResponse.json({ error: "No puedes bloquear tu propia cuenta" }, { status: 400 });
  }

  let body: { blocked?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Datos de solicitud inválidos" }, { status: 400 });
  }
  if (typeof body.blocked !== "boolean") {
    return NextResponse.json({ error: "Indica si el usuario queda bloqueado" }, { status: 400 });
  }
  const blocked = body.blocked;

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return NextResponse.json({ error: "Falta configurar la clave de servicio en el servidor" }, { status: 500 });
  }
  const adminClient = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceRoleKey,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  const { data: target, error: targetError } = await adminClient
    .from("profiles")
    .select("id, full_name, role, blocked, blocked_at, blocked_by")
    .eq("id", params.id)
    .maybeSingle();
  if (targetError || !target) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }
  if (target.blocked === blocked) {
    return NextResponse.json({ success: true, blocked });
  }

  // No dejar el box sin administradores activos
  if (blocked && target.role === "admin") {
    const { count } = await adminClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("box_approved", true)
      .eq("blocked", false)
      .neq("id", target.id);
    if (!count) {
      return NextResponse.json({ error: "Debe quedar al menos un administrador activo" }, { status: 400 });
    }
  }

  // Primero se marca en el perfil (la app lo bloquea de inmediato) y luego en Auth.
  const { error: updateError } = await adminClient
    .from("profiles")
    .update({
      blocked,
      blocked_at: blocked ? new Date().toISOString() : null,
      blocked_by: blocked ? user.id : null,
    })
    .eq("id", target.id);
  if (updateError) {
    return NextResponse.json({ error: "No se pudo guardar el estado del usuario", detail: updateError.message }, { status: 500 });
  }

  const { error: authError } = await adminClient.auth.admin.updateUserById(target.id, {
    ban_duration: blocked ? BAN_DURATION : "none",
  });
  if (authError) {
    // Revierte el perfil para no dejar un estado inconsistente.
    await adminClient
      .from("profiles")
      .update({ blocked: target.blocked, blocked_at: target.blocked_at ?? null, blocked_by: target.blocked_by ?? null })
      .eq("id", target.id);
    return NextResponse.json({ error: authError.message }, { status: 400 });
  }

  const auditLogged = await tryWriteAdminAudit(adminClient, {
    actor_id: user.id,
    actor_name: admin.full_name,
    action: blocked ? "user_blocked" : "user_unblocked",
    entity_type: "profiles",
    entity_id: target.id,
    target_user_id: target.id,
    target_name: target.full_name,
    details: { role: target.role, blocked },
  });

  return NextResponse.json({
    success: true,
    blocked,
    auditWarning: auditLogged ? null : "No se pudo registrar la acción en auditoría; aplica phase12-admin-operations.sql.",
  });
}
