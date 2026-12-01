import { NextResponse, type NextRequest } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const INITIAL_PASSWORD = "Eagle-box1";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
    .select("role, box_approved")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || profile?.role !== "admin" || !profile.box_approved) {
    return NextResponse.json({ error: "Solo un administrador aprobado puede restablecer contraseñas" }, { status: 403 });
  }

  if (!UUID_PATTERN.test(params.id)) {
    return NextResponse.json({ error: "Usuario inválido" }, { status: 400 });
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
  const { error } = await adminClient.auth.admin.updateUserById(params.id, { password: INITIAL_PASSWORD });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}
