import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { tryWriteAdminAudit } from "@/lib/admin-audit-server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MIN_LENGTH = 8;

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.nextUrl.host) {
    return NextResponse.json({ error: "Solicitud no permitida" }, { status: 403 });
  }

  const sessionClient = await createClient();
  const { data: { user } } = await sessionClient.auth.getUser();
  if (!user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

  const { data: profile, error: profileError } = await sessionClient
    .from("profiles")
    .select("role, box_approved, blocked, full_name")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || profile?.role !== "admin" || !profile.box_approved || profile.blocked) {
    return NextResponse.json({ error: "Solo un administrador activo puede cambiar contraseñas" }, { status: 403 });
  }

  if (!UUID_PATTERN.test(params.id)) {
    return NextResponse.json({ error: "Usuario inválido" }, { status: 400 });
  }

  let body: { password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Datos de solicitud inválidos" }, { status: 400 });
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < MIN_LENGTH || password.length > 72) {
    return NextResponse.json({ error: "La contraseña debe tener entre " + MIN_LENGTH + " y 72 caracteres" }, { status: 400 });
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return NextResponse.json({ error: "Falta configurar la clave de servicio en el servidor" }, { status: 500 });
  }

  const adminClient = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceRoleKey,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
  const { error } = await adminClient.auth.admin.updateUserById(params.id, { password });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const auditLogged = await tryWriteAdminAudit(adminClient, {
    actor_id: user.id,
    actor_name: profile.full_name,
    action: "user_password_changed",
    entity_type: "auth.users",
    entity_id: params.id,
    target_user_id: params.id,
    target_name: null,
    details: {},
  });

  return NextResponse.json({
    success: true,
    auditWarning: auditLogged ? null : "No se pudo registrar la acción en auditoría; aplica phase12-admin-operations.sql.",
  });
}
