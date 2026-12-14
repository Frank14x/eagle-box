import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { tryWriteAdminAudit } from "@/lib/admin-audit-server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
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
    return NextResponse.json({ error: "Solo un administrador activo puede eliminar usuarios" }, { status: 403 });
  }

  if (!UUID_PATTERN.test(params.id)) {
    return NextResponse.json({ error: "Usuario inválido" }, { status: 400 });
  }
  if (params.id === user.id) {
    return NextResponse.json({ error: "No puedes eliminar tu propia cuenta" }, { status: 400 });
  }

  let body: { reassign_coach_id?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const reassignId = typeof body.reassign_coach_id === "string" ? body.reassign_coach_id : null;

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
    .select("id, full_name, role")
    .eq("id", params.id)
    .maybeSingle();
  if (targetError || !target) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }

  if (target.role === "admin") {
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

  // Los planes del coach deben reasignarse antes de borrarlo
  const { count: planCount } = await adminClient
    .from("training_plans")
    .select("id", { count: "exact", head: true })
    .eq("coach_id", target.id);

  let reassigned = 0;
  if (planCount && planCount > 0) {
    if (!reassignId || !UUID_PATTERN.test(reassignId) || reassignId === target.id) {
      return NextResponse.json({ error: "Este usuario tiene planes a su cargo. Elige otro coach o admin para reasignarlos." }, { status: 400 });
    }
    const { data: replacement } = await adminClient
      .from("profiles")
      .select("id, role, box_approved, blocked")
      .eq("id", reassignId)
      .maybeSingle();
    if (!replacement || !["coach", "admin"].includes(replacement.role) || !replacement.box_approved || replacement.blocked) {
      return NextResponse.json({ error: "El reemplazo debe ser un coach o admin activo" }, { status: 400 });
    }
    const { error: reassignError } = await adminClient
      .from("training_plans")
      .update({ coach_id: reassignId })
      .eq("coach_id", target.id);
    if (reassignError) {
      return NextResponse.json({ error: "No se pudieron reasignar los planes", detail: reassignError.message }, { status: 500 });
    }
    reassigned = planCount;
  }

  // Borra fotos y comprobantes del usuario (mejor esfuerzo; no bloquea el borrado).
  for (const bucket of ["avatars", "progress-photos", "payment-receipts"]) {
    try {
      const storage = adminClient.storage?.from?.(bucket);
      if (!storage) continue;
      const { data: files } = await storage.list(target.id);
      if (files?.length) {
        await storage.remove(files.map((file) => target.id + "/" + file.name));
      }
    } catch {
      // Si el bucket no existe o falla, se continúa con el borrado de la cuenta.
    }
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(target.id);
  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 400 });
  }

  const auditLogged = await tryWriteAdminAudit(adminClient, {
    actor_id: user.id,
    actor_name: admin.full_name,
    action: "user_deleted",
    entity_type: "auth.users",
    entity_id: target.id,
    target_user_id: target.id,
    target_name: target.full_name,
    details: { role: target.role, reassigned_plans: reassigned },
  });

  return NextResponse.json({
    success: true,
    reassigned,
    auditWarning: auditLogged ? null : "No se pudo registrar la acción en auditoría; aplica phase12-admin-operations.sql.",
  });
}
