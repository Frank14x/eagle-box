import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { POST } from "@/app/api/admin/users/[id]/password/route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));

const updateUserById = vi.fn(async () => ({ data: { user: { id: "target-user" } }, error: null }));

function sessionFor(user: { id: string } | null, profile: { role: string; box_approved: boolean; blocked?: boolean } | null) {
  return {
    auth: { getUser: async () => ({ data: { user } }) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile, error: null }) }) }),
    }),
  };
}

function request(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost:3001/api/admin/users/00000000-0000-4000-8000-000000000001/password", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const params = { params: { id: "00000000-0000-4000-8000-000000000001" } };

describe("POST /api/admin/users/[id]/password", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
    (createServiceClient as unknown as Mock).mockReturnValue({
      auth: { admin: { updateUserById } },
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("rechaza usuarios sin sesión y no llama al servicio admin", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor(null, null));
    const response = await POST(request({ password: "NuevaClave1" }), params);
    expect(response.status).toBe(401);
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it("solo permite a administradores activos", async () => {
    (createClient as unknown as Mock).mockResolvedValue(
      sessionFor({ id: "coach-id" }, { role: "coach", box_approved: true })
    );
    expect((await POST(request({ password: "NuevaClave1" }), params)).status).toBe(403);
    (createClient as unknown as Mock).mockResolvedValue(
      sessionFor({ id: "admin-id" }, { role: "admin", box_approved: true, blocked: true })
    );
    expect((await POST(request({ password: "NuevaClave1" }), params)).status).toBe(403);
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it("exige una contraseña de al menos 8 caracteres", async () => {
    (createClient as unknown as Mock).mockResolvedValue(
      sessionFor({ id: "admin-id" }, { role: "admin", box_approved: true })
    );
    expect((await POST(request({ password: "corta" }), params)).status).toBe(400);
    expect((await POST(request({}), params)).status).toBe(400);
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it("establece la contraseña escrita por el admin", async () => {
    (createClient as unknown as Mock).mockResolvedValue(
      sessionFor({ id: "admin-id" }, { role: "admin", box_approved: true })
    );
    const response = await POST(request({ password: "ClaveSegura2026" }), params);
    expect(response.status).toBe(200);
    expect(updateUserById).toHaveBeenCalledWith(params.params.id, { password: "ClaveSegura2026" });
  });
});
