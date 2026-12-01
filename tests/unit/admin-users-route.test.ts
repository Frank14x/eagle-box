import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { POST } from "@/app/api/admin/users/route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));

const updateEq = vi.fn(async () => ({ error: null }));
const invite = vi.fn(async () => ({ data: { user: { id: "new-user" } }, error: null }));

function sessionFor(user: { id: string } | null, profile: { role: string; box_approved: boolean } | null) {
  return {
    auth: { getUser: async () => ({ data: { user } }) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile, error: null }) }) }),
    }),
  };
}

function request(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost:3001/api/admin/users", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const validBody = { full_name: "Ana Pérez", email: "Ana@Example.com", phone: "0414", role: "coach" };

describe("POST /api/admin/users", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
    (createServiceClient as unknown as Mock).mockReturnValue({
      auth: { admin: { inviteUserByEmail: invite } },
      from: () => ({ update: () => ({ eq: updateEq }) }),
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("rechaza usuarios sin sesión", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor(null, null));
    const res = await POST(request(validBody));
    expect(res.status).toBe(401);
    expect(invite).not.toHaveBeenCalled();
  });

  it("rechaza a quien no es admin", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "c1" }, { role: "coach", box_approved: true }));
    const res = await POST(request(validBody));
    expect(res.status).toBe(403);
    expect(invite).not.toHaveBeenCalled();
  });

  it("rechaza a un admin que aún no está aprobado", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "a1" }, { role: "admin", box_approved: false }));
    const res = await POST(request(validBody));
    expect(res.status).toBe(403);
  });

  it("bloquea solicitudes de otro origen", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "a1" }, { role: "admin", box_approved: true }));
    const res = await POST(request(validBody, { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
  });

  it("valida correo, nombre y rol", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "a1" }, { role: "admin", box_approved: true }));
    expect((await POST(request({ ...validBody, email: "no-es-correo" }))).status).toBe(400);
    expect((await POST(request({ ...validBody, full_name: "" }))).status).toBe(400);
    expect((await POST(request({ ...validBody, role: "superadmin" }))).status).toBe(400);
  });

  it("falla de forma segura si falta la clave de servicio", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "a1" }, { role: "admin", box_approved: true }));
    const res = await POST(request(validBody));
    expect(res.status).toBe(500);
    expect(invite).not.toHaveBeenCalled();
  });

  it("un admin invita: correo en minúsculas, perfil con rol y aprobado", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "a1" }, { role: "admin", box_approved: true }));
    const res = await POST(request(validBody));
    expect(res.status).toBe(200);
    expect(invite).toHaveBeenCalledWith(
      "ana@example.com",
      expect.objectContaining({ data: { full_name: "Ana Pérez", phone: "0414" }, redirectTo: expect.stringContaining("/auth/callback") })
    );
    expect(updateEq).toHaveBeenCalledWith("id", "new-user");
  });
});
