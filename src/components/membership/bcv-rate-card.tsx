import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatBs } from "@/lib/membership";
import { cn } from "@/lib/utils";
import type { BcvRate } from "@/lib/settings";

export function BcvRateCard({ rate, updatedAt, source }: BcvRate) {
  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleString("es-VE", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  const sourceMeta = {
    bcv: { label: "Tasa oficial BCV", className: "border-green-500/40 text-green-400" },
    cache: { label: "Último valor guardado", className: "border-amber-500/40 text-amber-400" },
    none: { label: "Sin conexión con BCV", className: "border-red-500/40 text-red-400" },
  }[source];

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.25em] text-neutral-500">Tasa oficial del BCV</p>
          <p className="mt-1 font-display text-3xl tracking-wide text-white">
            {rate > 0 ? formatBs(rate) : "—"}
            <span className="ml-2 text-sm font-sans tracking-normal text-neutral-500">por $1</span>
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {source === "bcv"
              ? updatedLabel
                ? "Actualizada por el BCV el " + updatedLabel
                : "Actualizada automáticamente desde el BCV."
              : source === "cache"
                ? updatedLabel
                  ? "Sin conexión con BCV. Último valor del " + updatedLabel + "."
                  : "Sin conexión con BCV. Usando el último valor guardado."
                : "No se pudo consultar la tasa. Los pagos en Bs están deshabilitados."}
          </p>
        </div>
        <Badge variant="outline" className={cn("border", sourceMeta.className)}>
          {sourceMeta.label}
        </Badge>
      </CardContent>
    </Card>
  );
}
