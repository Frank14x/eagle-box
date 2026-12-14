import Link from "next/link";
import { ArrowUpRight, CalendarCheck, Award, TrendingUp, CreditCard, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AdminKpisPanel, type AdminKpis, type AttendancePoint, type PlanSlice, type RevenuePoint } from "@/components/dashboard/admin-kpis";
import { NotificationCard, type NotificationItem } from "@/components/notifications/notification-card";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { navForRole } from "@/lib/nav";
import { todayInCaracas } from "@/lib/attendance";
import { lastMonths, monthOf, monthlyRevenue, pctChange, rate, type ApprovedPayment } from "@/lib/kpis";

export const metadata = { title: "Inicio" };

function dayLabel(dateISO: string): string {
  return new Date(dateISO + "T12:00:00").toLocaleDateString("es-VE", { day: "2-digit", month: "short" });
}

function shiftDays(dateISO: string, delta: number): string {
  const date = new Date(dateISO + "T12:00:00");
  date.setDate(date.getDate() + delta);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Caracas" }).format(date);
}

async function loadAdminKpis() {
  const supabase = await createClient();
  const today = todayInCaracas();
  const currentMonth = monthOf(today);
  const prevMonth = lastMonths(today, 2)[0];
  const months = lastMonths(today, 6);
  const since = months[0] + "-01";
  const since30 = shiftDays(today, -29);
  const since14 = shiftDays(today, -13);
  const in7 = shiftDays(today, 7);

  const [
    { data: athletesData },
    { data: paymentsData },
    { data: attendanceData },
    { data: membershipsData },
    { data: groupsData },
    { count: pendingApprovals },
    { count: pendingPayments },
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("role", "atleta"),
    supabase
      .from("payments")
      .select("amount, currency, amount_usd, exchange_rate, created_at, status")
      .gte("created_at", since + "T00:00:00")
      .order("created_at", { ascending: false }),
    supabase.from("attendance").select("date, status").gte("date", since30),
    supabase.from("memberships").select("status, end_date, membership_plans(name)"),
    supabase.from("time_groups").select("id, capacity, active").eq("active", true),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "atleta").eq("box_approved", false).eq("blocked", false),
    supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);

  const athletes = (athletesData || []) as { id: string; created_at: string; box_approved: boolean; blocked: boolean }[];
  const payments = (paymentsData || []) as (ApprovedPayment & { status: string })[];
  const approved = payments.filter((payment) => payment.status === "approved");
  const attendance = (attendanceData || []) as { date: string; status: "present" | "absent" }[];
  const memberships = (membershipsData || []) as unknown as {
    status: string;
    end_date: string | null;
    membership_plans: { name: string } | null;
  }[];
  const groups = (groupsData || []) as { id: string; capacity: number }[];
  const groupIds = groups.map((group) => group.id);

  const { data: membersData } = groupIds.length
    ? await supabase.from("group_members").select("group_id").in("group_id", groupIds).eq("active", true)
    : { data: [] as { group_id: string }[] };
  const members = (membersData || []) as { group_id: string }[];

  const revenueSeries: RevenuePoint[] = monthlyRevenue(approved, months);
  const revenueMonth = revenueSeries[revenueSeries.length - 1]?.total || 0;
  const revenuePrev = monthlyRevenue(approved, [prevMonth])[0]?.total || 0;

  const newAthletes = athletes.filter((athlete) => monthOf(athlete.created_at) === currentMonth).length;
  const newAthletesPrev = athletes.filter((athlete) => monthOf(athlete.created_at) === prevMonth).length;

  const present30 = attendance.filter((row) => row.status === "present").length;
  const attendanceRate = rate(present30, attendance.length);

  const activeMemberships = memberships.filter((membership) => membership.status === "active" || membership.status === "expiring");
  const expiring7 = activeMemberships.filter((membership) => membership.end_date && membership.end_date >= today && membership.end_date <= in7).length;
  const expired = memberships.filter((membership) => membership.status === "expired").length;

  const capacity = groups.reduce((sum, group) => sum + Number(group.capacity), 0);
  const occupancy = rate(members.length, capacity);

  const planMap = new Map<string, number>();
  for (const membership of activeMemberships) {
    const name = membership.membership_plans?.name || "Sin plan";
    planMap.set(name, (planMap.get(name) || 0) + 1);
  }
  const planBreakdown: PlanSlice[] = Array.from(planMap.entries())
    .map(([name, count]) => ({ name, members: count }))
    .sort((a, b) => b.members - a.members);

  const approvedPaymentsMonth = approved.filter((payment) => monthOf(payment.created_at) === currentMonth).length;
  const totalPaymentsMonth = payments.filter((payment) => monthOf(payment.created_at) === currentMonth).length;

  const byDay = new Map<string, number>();
  for (const row of attendance) {
    if (row.date >= since14 && row.status === "present") byDay.set(row.date, (byDay.get(row.date) || 0) + 1);
  }
  const attendanceSeries: AttendancePoint[] = Array.from({ length: 14 }, (_, index) => {
    const date = shiftDays(today, index - 13);
    return { date, label: dayLabel(date), present: byDay.get(date) || 0 };
  });

  const kpis: AdminKpis = {
    revenueMonth,
    revenuePrev,
    revenueChange: pctChange(revenueMonth, revenuePrev),
    newAthletes,
    newAthletesPrev,
    newChange: pctChange(newAthletes, newAthletesPrev),
    activeMemberships: activeMemberships.length,
    expiring7,
    expired,
    activeAthletes: athletes.filter((athlete) => athlete.box_approved && !athlete.blocked).length,
    pendingApprovals: pendingApprovals || 0,
    attendanceRate,
    present30,
    total30: attendance.length,
    occupancy,
    membersEnrolled: members.length,
    capacity,
    pendingPayments: pendingPayments || 0,
    approvedPaymentsMonth,
    approvalRate: rate(approvedPaymentsMonth, totalPaymentsMonth),
  };

  return { kpis, revenueSeries, attendanceSeries, planBreakdown };
}

export default async function DashboardPage() {
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const today = todayInCaracas();
  const firstName = profile.full_name.split(" ")[0];

  const adminData = profile.role === "admin" ? await loadAdminKpis() : null;

  const stats = await (async () => {
    if (profile.role === "admin") return [];
    if (profile.role === "coach") {
      const [groups, plans, attendance, badges] = await Promise.all([
        supabase.from("time_groups").select("id", { count: "exact", head: true }).eq("coach_id", profile.id).eq("active", true),
        supabase.from("training_plans").select("id", { count: "exact", head: true }).eq("coach_id", profile.id).eq("status", "active"),
        supabase.from("attendance").select("id", { count: "exact", head: true }).eq("checked_by", profile.id).eq("date", today),
        supabase.from("athlete_badges").select("id", { count: "exact", head: true }),
      ]);
      return [
        { label: "Mis grupos", value: groups.count ?? 0, icon: Clock },
        { label: "Planes activos", value: plans.count ?? 0, icon: TrendingUp },
        { label: "Asistencias hoy", value: attendance.count ?? 0, icon: CalendarCheck },
        { label: "Logros en el box", value: badges.count ?? 0, icon: Award },
      ];
    }
    const [membership, attendance, badges, rms] = await Promise.all([
      supabase.from("memberships").select("id", { count: "exact", head: true }).eq("athlete_id", profile.id).in("status", ["active", "expiring"]),
      supabase.from("attendance").select("id", { count: "exact", head: true }).eq("athlete_id", profile.id),
      supabase.from("athlete_badges").select("id", { count: "exact", head: true }).eq("athlete_id", profile.id),
      supabase.from("rms").select("id", { count: "exact", head: true }).eq("athlete_id", profile.id),
    ]);
    return [
      { label: "Membresía activa", value: membership.count ?? 0, icon: CreditCard },
      { label: "Asistencias", value: attendance.count ?? 0, icon: CalendarCheck },
      { label: "Logros", value: badges.count ?? 0, icon: Award },
      { label: "Récords", value: rms.count ?? 0, icon: TrendingUp },
    ];
  })();

  const modules = navForRole(profile.role).filter((item) => item.href !== "/dashboard");
  const { data: notificationData } = profile.role === "atleta"
    ? await supabase.from("notifications").select("id, title, body, created_at").eq("user_id", profile.id).eq("read", false).order("created_at", { ascending: false }).limit(5)
    : { data: [] as NotificationItem[] };
  const notifications = (notificationData || []) as NotificationItem[];

  return (
    <div className="space-y-8">
      <div>
        <div className="mb-3 flex items-center gap-3">
          <span className="h-10 w-1 bg-red-500" />
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Eagle Box</p>
            <h1 className="font-display text-4xl tracking-wide sm:text-5xl">
              HOLA, <span className="text-red-500">{firstName.toUpperCase()}</span>
            </h1>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2 text-sm text-neutral-400">
          Rol actual: <Badge variant="outline" className="border-red-500/50 text-red-500">{profile.role}</Badge>
        </div>
      </div>

      {adminData ? (
        <AdminKpisPanel
          kpis={adminData.kpis}
          revenueSeries={adminData.revenueSeries}
          attendanceSeries={adminData.attendanceSeries}
          planBreakdown={adminData.planBreakdown}
        />
      ) : null}

      {profile.role === "atleta" && notifications.length > 0 ? (
        <NotificationCard notifications={notifications} userId={profile.id} />
      ) : null}

      {stats.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label} className="border-neutral-900 bg-neutral-950">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-xs font-medium text-neutral-400">{stat.label}</CardTitle>
                  <Icon className="h-4 w-4 text-red-500" />
                </CardHeader>
                <CardContent>
                  <span className="font-display text-4xl text-white">{stat.value}</span>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      <div>
        <h2 className="mb-4 font-display text-2xl tracking-wide">MÓDULOS DISPONIBLES</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {modules.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href}>
                <Card className="group h-full border-neutral-900 bg-neutral-950 transition-colors hover:border-red-600/60">
                  <CardHeader className="flex flex-row items-start justify-between space-y-0">
                    <div className="flex items-center gap-3">
                      <span className="rounded-lg bg-red-600/10 p-2 text-red-500">
                        <Icon className="h-5 w-5" />
                      </span>
                      <CardTitle className="text-base">{item.label}</CardTitle>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-neutral-600 group-hover:text-red-500" />
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-neutral-500">{item.description}</p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
