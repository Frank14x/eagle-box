import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { DELETE } from "@/app/api/admin/users/[id]/route";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: vi.fn() }));

const deleteUser = vi.fn(async () => ({ data: {}, error: null }));
const plansUpdateEq = vi.fn(async () => ({ error: null }));

function sessionFor(user: { id: string } | null, profile: { role: string; box_approved: boolean; blocked?: boolean } | null) {
  return {
    auth: { getUser: async () => ({ data: { user } }) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile, error: null }) }) }),
    }),
  };
}

function serviceClient({ targets, counts }: { targets: unknown[]; counts: number[] }) {
  const maybeQueue = [...targets];
  const countQueue = [...counts];
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.neq = () => chain;
  chain.maybeSingle = async () => ({ data: maybeQueue.shift() ?? null, error: null });
  chain.update = () => ({ eq: plansUpdateEq });
  chain.then = (resolve: (value: unknown) => unknown) => resolve({ count: countQueue.shift() ?? 0, error: null });
  return {
    from: () => chain,
    auth: { admin: { deleteUser } },
  };
}

function request(body: unknown = {}, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost:3001/api/admin/users/00000000-0000-4000-8000-000000000003", {
    method: "DELETE",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const params = { params: { id: "00000000-0000-4000-8000-000000000003" } };

describe("DELETE /api/admin/users/[id]", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
  });

  afterEach(() => {
    vi.clearAllMocks();
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it("rechaza a quien no es admin", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "c" }, { role: "coach", box_approved: true }));
    expect((await DELETE(request(), params)).status).toBe(403);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("no permite borrar la propia cuenta", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: params.params.id }, { role: "admin", box_approved: true }));
    expect((await DELETE(request(), params)).status).toBe(400);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("exige reasignar los planes de un coach antes de borrarlo", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "admin-id" }, { role: "admin", box_approved: true }));
    (createServiceClient as unknown as Mock).mockReturnValue(
      serviceClient({ targets: [{ id: params.params.id, full_name: "Coach", role: "coach" }], counts: [3] })
    );
    const response = await DELETE(request({}), params);
    expect(response.status).toBe(400);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("borra a un atleta", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "admin-id" }, { role: "admin", box_approved: true }));
    (createServiceClient as unknown as Mock).mockReturnValue(
      serviceClient({ targets: [{ id: params.params.id, full_name: "Atleta", role: "atleta" }], counts: [0] })
    );
    const response = await DELETE(request(), params);
    expect(response.status).toBe(200);
    expect(deleteUser).toHaveBeenCalledWith(params.params.id);
  });

  it("reasigna los planes y luego borra al coach", async () => {
    (createClient as unknown as Mock).mockResolvedValue(sessionFor({ id: "admin-id" }, { role: "admin", box_approved: true }));
    (createServiceClient as unknown as Mock).mockReturnValue(
      serviceClient({
        targets: [
          { id: params.params.id, full_name: "Coach", role: "coach" },
          { id: "00000000-0000-4000-8000-000000000004", role: "coach", box_approved: true, blocked: false },
        ],
        counts: [2],
      })
    );
    const response = await DELETE(request({ reassign_coach_id: "00000000-0000-4000-8000-000000000004" }), params);
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.reassigned).toBe(2);
    expect(plansUpdateEq).toHaveBeenCalledWith("coach_id", params.params.id);
    expect(deleteUser).toHaveBeenCalledWith(params.params.id);
  });
});
