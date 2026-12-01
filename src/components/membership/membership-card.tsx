import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatDate, planTypeLabels, statusMeta, type MembershipStatus, type PlanType } from "@/lib/membership";

export type BadgeRow = {
  code: string;
  name: string;
  icon: string;
  color: string;
  unlocked_at: string;
};

export type MembershipRow = {
  id: string;
  status: MembershipStatus;
  start_date: string | null;
  end_date: string | null;
  classes_remaining: number | null;
  membership_plans: { name: string; plan_type: PlanType } | null;
};

export function MembershipCard({
  fullName,
  membership,
  badges,
  challenge,
}: {
  fullName: string;
  membership: MembershipRow | null;
  badges: BadgeRow[];
  challenge?: { name: string; end_date: string } | null;
}) {
  const status = membership?.status ?? "pending";
  const meta = statusMeta[status];
  const plan = membership?.membership_plans;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-red-900/50 bg-gradient-to-br from-red-700 via-red-950 to-black p-5 shadow-[0_16px_45px_-24px_rgba(255,0,0,0.55)]">
      <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-red-500/20 blur-3xl" />
      <div className="relative space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-xl tracking-[0.18em] text-white">EAGLE <span className="text-red-300">BOX</span></p>
            <p className="text-[9px] uppercase tracking-[0.3em] text-red-200/60">Tarjeta digital</p>
          </div>
          <Badge variant="outline" className={cn("border bg-black/30 text-[10px] backdrop-blur", meta.className)}>
            {meta.label}
          </Badge>
        </div>

        <div>
          <p className="text-[9px] uppercase tracking-[0.28em] text-red-200/70">Plan actual</p>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h2 className="font-display text-2xl leading-tight tracking-wide text-white sm:text-3xl">
              {plan ? plan.name.toUpperCase() : "SIN PLAN"}
            </h2>
            {plan ? <span className="text-[11px] text-red-100/70">{planTypeLabels[plan.plan_type]}</span> : null}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-white/10 bg-black/20 p-3 text-sm">
          <div>
            <p className="text-[9px] uppercase tracking-widest text-red-200/60">Titular</p>
            <p className="truncate text-[13px] font-semibold">{fullName}</p>
          </div>
          <div>
            <p className="text-[9px] uppercase tracking-widest text-red-200/60">Vence</p>
            <p className="text-[13px] font-semibold">{formatDate(membership?.end_date ?? null)}</p>
          </div>
          <div>
            <p className="text-[9px] uppercase tracking-widest text-red-200/60">Desde</p>
            <p className="text-[13px] font-semibold">{formatDate(membership?.start_date ?? null)}</p>
          </div>
          <div>
            <p className="text-[9px] uppercase tracking-widest text-red-200/60">Clases restantes</p>
            <p className="font-display text-xl leading-none text-white">{membership?.classes_remaining ?? "∞"}</p>
          </div>
        </div>

        {challenge ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2">
            <div className="min-w-0">
              <p className="text-[9px] uppercase tracking-widest text-amber-300/80">Reto activo</p>
              <p className="truncate text-xs font-semibold text-amber-100">{challenge.name}</p>
            </div>
            <span className="shrink-0 text-[10px] text-amber-200/70">hasta {formatDate(challenge.end_date)}</span>
          </div>
        ) : null}

        <div>
          <p className="mb-1.5 text-[9px] uppercase tracking-widest text-red-200/60">Logros</p>
          {badges.length ? (
            <div className="flex flex-wrap gap-1.5">
              {badges.slice(0, 3).map((badge) => (
                <span key={badge.code} className="flex items-center gap-1 rounded-full border border-white/15 bg-black/25 px-2 py-0.5 text-[10px] text-white">
                  <span>{badge.icon}</span> {badge.name}
                </span>
              ))}
              {badges.length > 3 ? (
                <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-red-100/70">+{badges.length - 3}</span>
              ) : null}
            </div>
          ) : (
            <p className="text-[11px] text-red-100/60">Aún no hay logros. ¡Tu primer check-in te espera!</p>
          )}
        </div>
      </div>
    </div>
  );
}
