import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { tryWriteAdminAudit } from "@/lib/admin-audit-server";

const ALLOWED_ROLES = ["atleta", "coach", "admin"] as const;

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.nextUrl.host) {
    return NextResponse.json({ error: "Solicitud no permitida" }, { status: 403 });
  }

  const sessionClient = await createClient();
  const { data: { user } } = await sessionClient.auth.getUser();
  if (!user) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

  const { data: profile, error: profileError } = await sessionClient
    .from("profiles")
    .select("role, box_approved, full_name")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || profile?.role !== "admin" || !profile.box_approved) {
    return NextResponse.json({ error: "Solo un administrador aprobado puede invitar usuarios" }, { status: 403 });
  }

  let body: { full_name?: unknown; email?: unknown; phone?: unknown; role?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Datos de solicitud inválidos" }, { status: 400 });
  }

  const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const role = body.role;
  if (!fullName || fullName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !ALLOWED_ROLES.includes(role as typeof ALLOWED_ROLES[number])) {
    return NextResponse.json({ error: "Revisa nombre, correo y rol" }, { status: 400 });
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
  const redirectTo = new URL("/auth/callback?next=/dashboard", request.nextUrl.origin).toString();
  const { data: invitation, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, phone: phone || null },
    redirectTo,
  });

  if (inviteError || !invitation.user) {
    return NextResponse.json({ error: inviteError?.message || "No se pudo enviar la invitación" }, { status: 400 });
  }

  const { error: updateError } = await adminClient
    .from("profiles")
    .update({ full_name: fullName, phone: phone || null, role, box_approved: true })
    .eq("id", invitation.user.id);

  if (updateError) {
    return NextResponse.json({
      error: "Se envió la invitación, pero no se pudo terminar de configurar el perfil. Revisa la migración de aprobación.",
      detail: updateError.message,
    }, { status: 500 });
  }

  const auditLogged = await tryWriteAdminAudit(adminClient, {
    actor_id: user.id,
    actor_name: profile.full_name,
    action: "user_invited",
    entity_type: "profiles",
    entity_id: invitation.user.id,
    target_user_id: invitation.user.id,
    target_name: fullName,
    details: { email, role },
  });

  return NextResponse.json({
    success: true,
    email,
    role,
    auditWarning: auditLogged ? null : "No se pudo guardar este evento en auditoría; aplica phase12-admin-operations.sql.",
  });
}
