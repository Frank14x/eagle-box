import { createClient } from "@/lib/supabase/server";

/**
 * Tasa oficial del BCV.
 * Fuente gratuita: https://ve.dolarapi.com (DolarAPI Venezuela).
 * Se revalida cada 15 minutos para no golpear la API en cada visita.
 */
export const BCV_API_URL = "https://ve.dolarapi.com/v1/dolares/oficial";
export const EXCHANGE_RATE_KEY = "exchange_rate";

export type BcvRate = {
  rate: number;
  updatedAt: string | null;
  source: "bcv" | "cache" | "none";
};

type DolarApiResponse = {
  promedio?: number | string;
  fechaActualizacion?: string;
};

export async function getBcvRate(): Promise<BcvRate> {
  try {
    const response = await fetch(BCV_API_URL, {
      headers: { accept: "application/json" },
      next: { revalidate: 900 },
    });

    if (response.ok) {
      const data = (await response.json()) as DolarApiResponse;
      const rate = Number(data.promedio);
      if (Number.isFinite(rate) && rate > 0) {
        return {
          rate,
          updatedAt: data.fechaActualizacion || null,
          source: "bcv",
        };
      }
    }
  } catch {
    // Si la API falla, usamos el último valor guardado.
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("app_settings")
      .select("value, updated_at")
      .eq("key", EXCHANGE_RATE_KEY)
      .maybeSingle();

    const rate = Number(data?.value);
    if (Number.isFinite(rate) && rate > 0) {
      return {
        rate,
        updatedAt: data?.updated_at || null,
        source: "cache",
      };
    }
  } catch {
    // Sin caché disponible.
  }

  return { rate: 0, updatedAt: null, source: "none" };
}
