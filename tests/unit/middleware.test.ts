import { afterEach, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { updateSession } from "@/lib/supabase/middleware";

vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));

function mockSession(user: { id: string } | null, approved: boolean | null, blocked = false) {
  (createServerClient as unknown as Mock).mockReturnValue({
    auth: { getUser: async () => ({ data: { user } }) },
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: approved === null ? null : { box_approved: approved, blocked } }) }),
      }),
    }),
  });
}

async function go(path: string) {
  const response = await updateSession(new NextRequest("http://localhost:3001" + path));
  return { status: response.status, location: response.headers.get("location") };
}

describe("control de acceso del middleware", () => {
  afterEach(() => vi.clearAllMocks());

  it("sin sesión, las rutas privadas van a /login", async () => {
    mockSession(null, null);
    const res = await go("/dashboard");
    expect(res.status).toBe(307);
    expect(res.location).toContain("/login");
  });

  it("sin sesión, las rutas públicas se quedan", async () => {
    mockSession(null, null);
    expect((await go("/login")).location).toBeNull();
    expect((await go("/registro")).location).toBeNull();
  });

  it("con sesión aprobada, /login va al dashboard", async () => {
    mockSession({ id: "u1" }, true);
    expect((await go("/login")).location).toContain("/dashboard");
  });

  it("con sesión aprobada, la portada va al dashboard", async () => {
    mockSession({ id: "u1" }, true);
    expect((await go("/")).location).toContain("/dashboard");
  });

  it("con sesión aprobada, la portada va al dashboard", async () => {
    mockSession({ id: "u1" }, true);
    expect((await go("/")).location).toContain("/dashboard");
  });

  it("con sesión pendiente, cualquier ruta privada va a /pending", async () => {
    mockSession({ id: "u1" }, false);
    expect((await go("/dashboard")).location).toContain("/pending");
    expect((await go("/asistencia")).location).toContain("/pending");
  });

  it("una cuenta sin perfil se trata como pendiente", async () => {
    mockSession({ id: "u1" }, null);
    expect((await go("/retos")).location).toContain("/pending");
  });

  it("la pantalla de espera no redirige en bucle", async () => {
    mockSession({ id: "u1" }, false);
    expect((await go("/pending")).location).toBeNull();
  });

  it("una cuenta aprobada no ve la pantalla de espera", async () => {
    mockSession({ id: "u1" }, true);
    expect((await go("/pending")).location).toContain("/dashboard");
  });

  it("una cuenta bloqueada solo puede ver la pantalla de bloqueo", async () => {
    mockSession({ id: "u1" }, true, true);
    expect((await go("/dashboard")).location).toContain("/blocked");
    expect((await go("/asistencia")).location).toContain("/blocked");
  });

  it("la pantalla de bloqueo no redirige en bucle", async () => {
    mockSession({ id: "u1" }, true, true);
    expect((await go("/blocked")).location).toBeNull();
  });

  it("una cuenta activa no ve la pantalla de bloqueo", async () => {
    mockSession({ id: "u1" }, true, false);
    expect((await go("/blocked")).location).toContain("/dashboard");
  });

  it("el callback de confirmación de correo debe ser accesible sin sesión", async () => {
    mockSession(null, null);
    expect((await go("/auth/callback?code=abc&next=/dashboard")).location).toBeNull();
  });
});
