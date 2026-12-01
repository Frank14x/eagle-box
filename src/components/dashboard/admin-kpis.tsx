"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPct, formatUsdCompact } from "@/lib/kpis";
import { cn } from "@/lib/utils";

export type AdminKpis = {
  revenueMonth: number;
  revenuePrev: number;
  revenueChange: number | null;
  newAthletes: number;
  newAthletesPrev: number;
  newChange: number | null;
  activeMemberships: number;
  expiring7: number;
  expired: number;
  activeAthletes: number;
  pendingApprovals: number;
  attendanceRate: number | null;
  present30: number;
  total30: number;
  occupancy: number | null;
  membersEnrolled: number;
  capacity: number;
  pendingPayments: number;
  approvedPaymentsMonth: number;
  approvalRate: number | null;
};

export type RevenuePoint = { month: string; label: string; total: number };
export type AttendancePoint = { date: string; label: string; present: number };
export type PlanSlice = { name: string; members: number };

export function AdminKpisPanel({
  kpis,
  revenueSeries,
  attendanceSeries,
  planBreakdown,
}: {
  kpis: AdminKpis;
  revenueSeries: RevenuePoint[];
  attendanceSeries: AttendancePoint[];
  planBreakdown: PlanSlice[];
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-2xl tracking-wide">INDICADORES DEL BOX</h2>
        <p className="text-xs text-neutral-500">Datos del mes en curso y de los últimos 30 días.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Ingresos del mes"
          value={formatUsdCompact(kpis.revenueMonth)}
          detail={"Mes anterior: " + formatUsdCompact(kpis.revenuePrev)}
          change={kpis.revenueChange}
        />
        <KpiCard
          label="Atletas nuevos"
          value={String(kpis.newAthletes)}
          detail={"Mes anterior: " + kpis.newAthletesPrev}
          change={kpis.newChange}
        />
        <KpiCard
          label="Membresías activas"
          value={String(kpis.activeMemberships)}
          detail={kpis.expiring7 + " por vencer · " + kpis.expired + " vencidas"}
          tone={kpis.expiring7 > 0 ? "warn" : "default"}
        />
        <KpiCard
          label="Pagos pendientes"
          value={String(kpis.pendingPayments)}
          detail={kpis.approvalRate === null ? "Sin pagos este mes" : "Aprobación del mes: " + kpis.approvalRate.toFixed(1).replace(".", ",") + "%"}
          tone={kpis.pendingPayments > 0 ? "warn" : "default"}
        />
        <KpiCard
          label="Asistencia (30 días)"
          value={kpis.attendanceRate === null ? "—" : kpis.attendanceRate.toFixed(1).replace(".", ",") + "%"}
          detail={kpis.present30 + " de " + kpis.total30 + " registros"}
        />
        <KpiCard
          label="Ocupación de clases"
          value={kpis.occupancy === null ? "—" : kpis.occupancy.toFixed(1).replace(".", ",") + "%"}
          detail={kpis.membersEnrolled + " inscritos de " + kpis.capacity + " cupos"}
        />
        <KpiCard
          label="Atletas activos"
          value={String(kpis.activeAthletes)}
          detail={kpis.pendingApprovals + " esperando aprobación"}
          tone={kpis.pendingApprovals > 0 ? "warn" : "default"}
        />
        <KpiCard
          label="Pagos aprobados"
          value={String(kpis.approvedPaymentsMonth)}
          detail="En lo que va del mes"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-neutral-900 bg-neutral-950">
          <CardHeader>
            <CardTitle className="font-display text-xl tracking-wide">INGRESOS · ÚLTIMOS 6 MESES</CardTitle>
            <p className="text-[11px] text-neutral-500">Pagos aprobados convertidos a dólares.</p>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueSeries}>
                  <CartesianGrid stroke="#262626" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" stroke="#737373" fontSize={11} />
                  <YAxis stroke="#737373" fontSize={11} width={44} tickFormatter={(value) => "$" + value} />
                  <Tooltip
                    contentStyle={{ background: "#0a0a0a", border: "1px solid #262626", fontSize: 12 }}
                    formatter={(value) => [formatUsdCompact(Number(value)), "Ingresos"]}
                  />
                  <Bar dataKey="total" fill="#FF0000" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="border-neutral-900 bg-neutral-950">
          <CardHeader>
            <CardTitle className="font-display text-xl tracking-wide">ASISTENCIAS · ÚLTIMOS 14 DÍAS</CardTitle>
            <p className="text-[11px] text-neutral-500">Check-ins marcados como presente.</p>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={attendanceSeries}>
                  <CartesianGrid stroke="#262626" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" stroke="#737373" fontSize={11} />
                  <YAxis stroke="#737373" fontSize={11} width={32} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ background: "#0a0a0a", border: "1px solid #262626", fontSize: 12 }}
                    formatter={(value) => [Number(value), "Presentes"]}
                  />
                  <Line type="monotone" dataKey="present" stroke="#FF0000" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {planBreakdown.length > 0 ? (
        <Card className="border-neutral-900 bg-neutral-950">
          <CardHeader>
            <CardTitle className="font-display text-xl tracking-wide">MEMBRESÍAS ACTIVAS POR PLAN</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {planBreakdown.map((plan) => {
              const max = Math.max(...planBreakdown.map((item) => item.members), 1);
              return (
                <div key={plan.name} className="flex items-center gap-3">
                  <span className="w-40 shrink-0 truncate text-xs text-neutral-400">{plan.name}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-800">
                    <div className="h-full rounded-full bg-red-600" style={{ width: (plan.members / max) * 100 + "%" }} />
                  </div>
                  <span className="w-8 text-right text-xs font-semibold">{plan.members}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}

function KpiCard({
  label,
  value,
  detail,
  change,
  tone = "default",
}: {
  label: string;
  value: string;
  detail: string;
  change?: number | null;
  tone?: "default" | "warn";
}) {
  const TrendIcon = change === undefined || change === null || change === 0 ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <Card className={cn("border-neutral-900 bg-neutral-950", tone === "warn" && "border-amber-500/30")}>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium text-neutral-400">{label}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-3xl text-white">{value}</span>
          {change !== undefined ? (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 text-[11px]",
                change === null || change === 0 ? "text-neutral-500" : change > 0 ? "text-green-400" : "text-red-400"
              )}
            >
              <TrendIcon className="h-3 w-3" />
              {formatPct(change)}
            </span>
          ) : null}
        </div>
        <p className="text-[11px] text-neutral-500">{detail}</p>
      </CardContent>
    </Card>
  );
}
