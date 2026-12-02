import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { POST } from "@/app/api/admin/users/[id]/block/route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));

const updateUserById = vi.fn(async () => ({ data: {}, error: null }));
const profileUpdateEq = vi.fn(async () => ({ error: null }));

function sessionFor(user: { id: string } | null, profile: { role: string; box_approved: boolean; blocked?: boolean } | null) {
  return {
    auth: { getUser: async () => ({ data: { user } }) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile, error: null }) }) }),
    }),
  };
}

function serviceClient({ target, adminCount = 0 }: { target: unknown; adminCount?: number }) {
  let table = "";
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.neq = () => chain;
  chain.maybeSingle = async () => ({ data: target, error: null });
  chain.update = () => ({ eq: profileUpdateEq });
  chain.then = (resolve: (value: unknown) => unknown) => resolve({ count: adminCount, error: null });
  return {
    from: (name: string) => {
      table = name;
      void table;
      return chain;
    },
    auth: { admin: { updateUserById } },
  };
}

function request(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost:3001/api/admin/users/00000000-0000-4000-8000-000000000002/block", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const params = { params: { id: "00000000-0000-4000-8000-000000000002" } };

describe("POST /api/admin/users/[id]/block", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
  });

  afterEach(() => {
    vi.clearAllMocks();
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("rechaza sin sesión", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor(null, null));
    expect((await POST(request({ blocked: true }), params)).status).toBe(401);
  });

  it("solo permite admins activos", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "c" }, { role: "coach", box_approved: true }));
    expect((await POST(request({ blocked: true }), params)).status).toBe(403);
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it("no permite bloquear la propia cuenta", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: params.params.id }, { role: "admin", box_approved: true }));
    expect((await POST(request({ blocked: true }), params)).status).toBe(400);
  });

  it("bloquea al usuario en Auth y en el perfil", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "admin-id" }, { role: "admin", box_approved: true }));
    (createServiceClient as unknown as Mock).mockReturnValue(
      serviceClient({ target: { id: params.params.id, full_name: "Atleta", role: "atleta", blocked: false } })
    );
    const response = await POST(request({ blocked: true }), params);
    expect(response.status).toBe(200);
    expect(updateUserById).toHaveBeenCalledWith(params.params.id, { ban_duration: expect.any(String) });
    expect(profileUpdateEq).toHaveBeenCalledWith("id", params.params.id);
  });

  it("no deja el box sin administradores activos", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "admin-id" }, { role: "admin", box_approved: true }));
    (createServiceClient as unknown as Mock).mockReturnValue(
      serviceClient({ target: { id: params.params.id, full_name: "Otro admin", role: "admin", blocked: false }, adminCount: 0 })
    );
    const response = await POST(request({ blocked: true }), params);
    expect(response.status).toBe(400);
    expect(updateUserById).not.toHaveBeenCalled();
  });
});
