import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { getBcvRate } from "@/lib/settings";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

function cacheClient(value: string | null) {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: value === null ? null : { value, updated_at: "2026-11-30T00:00:00Z" } }),
        }),
      }),
    }),
  };
}

describe("getBcvRate", () => {
  beforeEach(() => {
    (createClient as unknown as Mock).mockResolvedValue(cacheClient("900"));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("usa la tasa oficial de la API", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ promedio: "928.5454", fechaActualizacion: "2026-11-30" }), { status: 200 })));
    const rate = await getBcvRate();
    expect(rate).toEqual({ rate: 928.5454, updatedAt: "2026-11-30", source: "bcv" });
  });

  it("si la API falla usa el último valor guardado", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("sin red"); }));
    const rate = await getBcvRate();
    expect(rate.source).toBe("cache");
    expect(rate.rate).toBe(900);
  });

  it("si la API responde un valor inválido usa el guardado", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ promedio: 0 }), { status: 200 })));
    const rate = await getBcvRate();
    expect(rate.source).toBe("cache");
  });

  it("sin API y sin caché no inventa tasa", async () => {
    (createClient as unknown as Mock).mockResolvedValue(cacheClient(null));
    vi.stubGlobal("fetch", vi.fn(async () => new Response("error", { status: 500 })));
    const rate = await getBcvRate();
    expect(rate).toEqual({ rate: 0, updatedAt: null, source: "none" });
  });
});
