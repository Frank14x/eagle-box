import Link from "next/link";
import { ArrowUpRight, CalendarCheck, Award, TrendingUp, CreditCard, Users, Clock, Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { navForRole } from "@/lib/nav";

export const metadata = { title: "Inicio" };

export default async function DashboardPage() {
  const profile = await getCurrentProfile();
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const firstName = profile.full_name.split(" ")[0];

  const stats = await (async () => {
    if (profile.role === "admin") {
      const [athletes, pending, active, challenges] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "atleta"),
        supabase.from("payments").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("memberships").select("id", { count: "exact", head: true }).in("status", ["active", "expiring"]),
        supabase.from("challenges").select("id", { count: "exact", head: true }).eq("status", "active"),
      ]);
      return [
        { label: "Atletas registrados", value: athletes.count ?? 0, icon: Users },
        { label: "Pagos por revisar", value: pending.count ?? 0, icon: CreditCard },
        { label: "Membresías activas", value: active.count ?? 0, icon: Award },
        { label: "Retos activos", value: challenges.count ?? 0, icon: Trophy },
      ];
    }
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
