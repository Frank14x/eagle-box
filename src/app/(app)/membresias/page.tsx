import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MembershipCard, type BadgeRow, type MembershipRow } from "@/components/membership/membership-card";
import { PaymentDialog, type PlanOption } from "@/components/membership/payment-dialog";
import { AdminPayments, type AdminPayment } from "@/components/membership/admin-payments";
import { AdminMembershipManager, type AdminMembershipRow } from "@/components/membership/admin-membership-manager";
import { AdminPlans, type PlanRow } from "@/components/membership/admin-plans";
import { BcvRateCard } from "@/components/membership/bcv-rate-card";
import { AdminPaymentMethods } from "@/components/membership/admin-payment-methods";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { getBcvRate } from "@/lib/settings";
import { todayInCaracas } from "@/lib/attendance";
import { PAYMENT_METHOD_DEFAULTS, PAYMENT_METHOD_IDS, type PaymentDetail, type PaymentMethodInfo } from "@/lib/payment-methods";
import { cn } from "@/lib/utils";
import {
  formatBs,
  formatDate,
  formatPaymentAmount,
  formatUsd,
  methodLabels,
  paymentStatusMeta,
  type MembershipStatus,
  type PaymentCurrency,
  type PaymentMethod,
  type PaymentStatus,
  type PlanType,
} from "@/lib/membership";

export const metadata = { title: "Membresías y pagos" };

type AdminPaymentRow = {
  id: string;
  athlete_id: string;
  amount: number;
  currency: PaymentCurrency;
  exchange_rate: number | null;
  amount_usd: number | null;
  method: PaymentMethod;
  status: PaymentStatus;
  created_at: string;
  receipt_url: string | null;
  challenge_id: string | null;
  profiles: { full_name: string; email: string } | null;
  membership_plans: { name: string } | null;
  challenges: { name: string } | null;
};

type PlanDbRow = {
  id: string;
  name: string;
  plan_type: PlanType;
  price: number;
  duration_days: number | null;
  classes_included: number | null;
  active: boolean;
};

type MembershipDbRow = {
  id: string;
  plan_id: string;
  status: MembershipStatus;
  start_date: string | null;
  end_date: string | null;
  classes_remaining: number | null;
  membership_plans: { name: string; plan_type: PlanType } | null;
};

type BadgeDbRow = {
  id: string;
  unlocked_at: string;
  badges: { code: string; name: string; icon: string; color: string } | null;
};

type AthletePaymentRow = {
  id: string;
  amount: number;
  currency: PaymentCurrency;
  exchange_rate: number | null;
  amount_usd: number | null;
  method: PaymentMethod;
  status: PaymentStatus;
  created_at: string;
  membership_plans: { name: string } | null;
};

type ChallengeRow = { id: string; name: string; end_date: string };

type PaymentMethodDbRow = {
  id: string;
  label: string;
  short_label: string;
  description: string;
  note: string | null;
  details: PaymentDetail[];
};

async function loadPaymentMethods(supabase: Awaited<ReturnType<typeof createClient>>): Promise<PaymentMethodInfo[]> {
  const { data } = await supabase
    .from("payment_method_details")
    .select("id, label, short_label, description, note, details");
  if (!data?.length) return PAYMENT_METHOD_DEFAULTS;
  const rows = data as unknown as PaymentMethodDbRow[];
  return PAYMENT_METHOD_IDS
    .map((id) => {
      const row = rows.find((r) => r.id === id);
      if (!row) return PAYMENT_METHOD_DEFAULTS.find((m) => m.id === id);
      return {
        id,
        label: row.label,
        shortLabel: row.short_label,
        description: row.description,
        note: row.note,
        details: row.details || [],
      };
    })
    .filter((m): m is PaymentMethodInfo => Boolean(m));
}

export default async function MembresiasPage() {
  const profile = await getCurrentProfile();
  if (profile.role === "coach") redirect("/dashboard");
  const supabase = await createClient();
  const bcv = await getBcvRate();
  const exchangeRate = bcv.rate;
  const today = todayInCaracas();
  const paymentMethods = await loadPaymentMethods(supabase);

  if (profile.role === "admin") {
    const { data } = await supabase
      .from("payments")
      .select("id, athlete_id, amount, currency, exchange_rate, amount_usd, method, status, created_at, receipt_url, challenge_id, profiles!payments_athlete_id_fkey(full_name,email), membership_plans(name), challenges(name)")
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    const rawPayments = (data || []) as unknown as AdminPaymentRow[];
    const payments: AdminPayment[] = rawPayments.map((p) => ({
      id: p.id,
      athlete_id: p.athlete_id,
      amount: Number(p.amount),
      currency: p.currency,
      exchange_rate: p.exchange_rate === null ? null : Number(p.exchange_rate),
      amount_usd: p.amount_usd === null ? null : Number(p.amount_usd),
      method: p.method,
      status: p.status,
      created_at: p.created_at,
      receipt_url: p.receipt_url,
      receiptSignedUrl: null,
      challenge_id: p.challenge_id,
      challenge_name: p.challenges?.name || null,
      profiles: p.profiles,
      membership_plans: p.membership_plans,
    }));

    for (const payment of payments) {
      if (!payment.receipt_url) continue;
      const { data: signed } = await supabase.storage
        .from("payment-receipts")
        .createSignedUrl(payment.receipt_url, 3600);
      payment.receiptSignedUrl = signed?.signedUrl || null;
    }

    const { data: plansData } = await supabase
      .from("membership_plans")
      .select("id, name, plan_type, price, duration_days, classes_included, active")
      .order("name");
    const plans: PlanRow[] = ((plansData || []) as unknown as PlanDbRow[]).map((p) => ({
      id: p.id,
      name: p.name,
      plan_type: p.plan_type,
      price: Number(p.price),
      duration_days: p.duration_days,
      classes_included: p.classes_included,
      active: p.active,
    }));
    const { data: athletesData } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("role", "atleta")
      .order("full_name");
    const athletes = (athletesData || []) as { id: string; full_name: string; email: string | null }[];
    const { data: membershipRowsData } = await supabase
      .from("memberships")
      .select("id, athlete_id, plan_id, status, start_date, end_date, classes_remaining, profiles!memberships_athlete_id_fkey(full_name,email), membership_plans(name,plan_type)")
      .order("created_at", { ascending: false })
      .limit(150);
    const membershipRows = (membershipRowsData || []) as unknown as AdminMembershipRow[];

    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Panel de administración</p>
          <h1 className="mt-1 font-display text-4xl tracking-wide">MEMBRESÍAS Y <span className="text-red-500">PAGOS</span></h1>
        </div>
        <BcvRateCard rate={bcv.rate} updatedAt={bcv.updatedAt} source={bcv.source} />
        <AdminPayments
          payments={payments}
          adminId={profile.id}
          exchangeRate={exchangeRate}
          athletes={athletes}
          plans={plans}
        />
        <AdminMembershipManager memberships={membershipRows} athletes={athletes} plans={plans} today={today} />
        <AdminPlans initialPlans={plans} exchangeRate={exchangeRate} />
        <AdminPaymentMethods methods={paymentMethods} />
      </div>
    );
  }

  const { data: membershipData } = await supabase
    .from("memberships")
    .select("id, plan_id, status, start_date, end_date, classes_remaining, membership_plans(name, plan_type)")
    .eq("athlete_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const membership: MembershipRow | null = membershipData
    ? { ...(membershipData as unknown as MembershipDbRow) }
    : null;

  const { data: badgesData } = await supabase
    .from("athlete_badges")
    .select("id, unlocked_at, badges(code, name, icon, color)")
    .eq("athlete_id", profile.id)
    .order("unlocked_at", { ascending: false });

  const badges: BadgeRow[] = ((badgesData || []) as unknown as BadgeDbRow[]).map((b) => ({
    code: b.badges?.code || b.id,
    unlocked_at: b.unlocked_at,
    name: b.badges?.name || "Logro",
    icon: b.badges?.icon || "🏅",
    color: b.badges?.color || "#FF0000",
  }));

  const { data: paymentsData } = await supabase
    .from("payments")
    .select("id, amount, currency, exchange_rate, amount_usd, method, status, created_at, membership_plans(name)")
    .eq("athlete_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(10);
  const athletePayments = (paymentsData || []) as unknown as AthletePaymentRow[];

  const { data: plansData } = await supabase
    .from("membership_plans")
    .select("id, name, price, plan_type")
    .eq("active", true)
    .order("name");
  const plans: PlanOption[] = ((plansData || []) as unknown as Array<Pick<PlanDbRow, "id" | "name" | "price" | "plan_type">>).map((p) => ({
    id: p.id,
    name: p.name,
    price: Number(p.price),
    plan_type: p.plan_type,
  }));

  // Reto activo del box + si el atleta ya está inscrito
  const { data: challengeData } = await supabase
    .from("challenges")
    .select("id, name, end_date")
    .eq("status", "active")
    .order("end_date", { ascending: true })
    .limit(1)
    .maybeSingle();
  const activeChallenge = (challengeData || null) as ChallengeRow | null;

  let enrolledChallenge: ChallengeRow | null = null;
  if (activeChallenge) {
    const { data: participation } = await supabase
      .from("challenge_participants")
      .select("id")
      .eq("challenge_id", activeChallenge.id)
      .eq("athlete_id", profile.id)
      .maybeSingle();
    if (participation) enrolledChallenge = activeChallenge;
  }

  const currentPlanId = membershipData && plans.some((plan) => plan.id === membershipData.plan_id)
    ? membershipData.plan_id
    : null;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Tu tarjeta digital</p>
        <h1 className="mt-1 font-display text-4xl tracking-wide">MI <span className="text-red-500">MEMBRESÍA</span></h1>
        <p className="mt-2 text-xs text-neutral-500">
          {exchangeRate > 0
            ? "Tasa oficial BCV: 1 $ = " + formatBs(exchangeRate)
            : "No se pudo consultar la tasa BCV en este momento."}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <MembershipCard
          fullName={profile.full_name}
          membership={membership}
          badges={badges}
          challenge={enrolledChallenge}
        />
        <div className="space-y-4">
          <Card className="border-neutral-900 bg-neutral-950">
            <CardHeader>
              <CardTitle className="font-display text-2xl tracking-wide">RENOVAR MEMBRESÍA</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-neutral-400">
                Elige tu plan y método de pago. El monto se calcula automáticamente y el admin revisará tu comprobante.
              </p>
              <p className="text-[11px] text-neutral-500">
                Los planes están en dólares; el monto en Bs usa la tasa oficial del BCV del día.
              </p>
              {enrolledChallenge ? (
                <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-100">
                  Ya estás inscrito en el reto <span className="font-semibold">{enrolledChallenge.name}</span> hasta el {formatDate(enrolledChallenge.end_date)}.
                </div>
              ) : null}
              <div className="space-y-2">
                {plans.map((plan) => (
                  <div key={plan.id} className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-black/40 px-3 py-2">
                    <div>
                      <span className="text-sm font-medium">{plan.name}</span>
                      {plan.id === currentPlanId ? (
                        <span className="ml-2 rounded-full bg-green-500/10 px-2 py-0.5 text-[10px] text-green-400">Actual</span>
                      ) : null}
                    </div>
                    <div className="text-right">
                      <span className="font-display text-xl text-red-500">{formatUsd(plan.price)}</span>
                      {exchangeRate > 0 ? (
                        <span className="block text-[11px] text-neutral-500">≈ {formatBs(plan.price * exchangeRate)}</span>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
              <PaymentDialog
                athleteId={profile.id}
                plans={plans}
                currentPlanId={currentPlanId}
                exchangeRate={exchangeRate}
                activeChallenge={enrolledChallenge ? null : activeChallenge}
                methods={paymentMethods}
              />
              {!enrolledChallenge && activeChallenge ? (
                <p className="text-center text-[11px] text-neutral-500">
                  Reto activo: <span className="text-amber-200">{activeChallenge.name}</span> · puedes inscribirte al reportar tu pago.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card className="border-neutral-900 bg-neutral-950">
        <CardHeader>
          <CardTitle className="font-display text-2xl tracking-wide">HISTORIAL DE PAGOS</CardTitle>
        </CardHeader>
        <CardContent>
          {athletePayments.length ? (
            <div className="divide-y divide-neutral-900">
              {athletePayments.map((payment) => {
                const meta = paymentStatusMeta[payment.status];
                const amount = Number(payment.amount);
                const usd = payment.amount_usd === null ? null : Number(payment.amount_usd);
                return (
                  <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="text-sm font-medium">{payment.membership_plans?.name || "Plan"}</p>
                      <p className="text-xs text-neutral-500">
                        {formatDate(payment.created_at.slice(0, 10))} · {methodLabels[payment.method]}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="font-display text-xl">{formatPaymentAmount(amount, payment.currency)}</span>
                        {payment.currency === "VES" && usd !== null ? (
                          <span className="block text-[11px] text-neutral-500">≈ {formatUsd(usd)}</span>
                        ) : null}
                      </div>
                      <Badge variant="outline" className={cn("border", meta.className)}>{meta.label}</Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-neutral-500">Aún no has reportado pagos.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
