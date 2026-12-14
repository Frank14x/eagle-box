"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CalendarPlus, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { formatDate, type MembershipStatus, type PlanType } from "@/lib/membership";
import { addDaysToDateISO, daysUntilDate, isDueWithinDays } from "@/lib/admin-operations";

type AthleteOption = { id: string; full_name: string; email: string | null };
export type MembershipPlanOption = {
  id: string;
  name: string;
  plan_type: PlanType;
  duration_days: number | null;
  classes_included: number | null;
  price: number;
  active: boolean;
};
export type AdminMembershipRow = {
  id: string;
  athlete_id: string;
  plan_id: string;
  status: MembershipStatus;
  start_date: string | null;
  end_date: string | null;
  classes_remaining: number | null;
  profiles: { full_name: string; email: string | null } | null;
  membership_plans: { name: string; plan_type: PlanType } | null;
};

const STATUS_LABELS: Record<MembershipStatus, string> = {
  active: "Activa",
  expiring: "Por vencer",
  expired: "Vencida",
  pending: "Pendiente",
  paused: "Pausada",
  cancelled: "Cancelada",
};

type Draft = { plan_id: string; status: MembershipStatus; end_date: string; classes_remaining: string };

export function AdminMembershipManager({
  memberships,
  athletes,
  plans,
  today,
}: {
  memberships: AdminMembershipRow[];
  athletes: AthleteOption[];
  plans: MembershipPlanOption[];
  today: string;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const activePlans = plans.filter((plan) => plan.active);
  const [newAthleteId, setNewAthleteId] = useState("");
  const [newPlanId, setNewPlanId] = useState(activePlans[0]?.id || "");
  const [creating, setCreating] = useState(false);

  const draftOf = (row: AdminMembershipRow): Draft => drafts[row.id] || ({
    plan_id: row.plan_id,
    status: row.status,
    end_date: row.end_date || "",
    classes_remaining: row.classes_remaining === null ? "" : String(row.classes_remaining),
  });
  const patchDraft = (row: AdminMembershipRow, patch: Partial<Draft>) =>
    setDrafts((current) => ({ ...current, [row.id]: { ...draftOf(row), ...patch } }));

  const save = async (row: AdminMembershipRow) => {
    const draft = draftOf(row);
    const plan = plans.find((item) => item.id === draft.plan_id);
    const classes = draft.classes_remaining.trim() === "" ? null : Number(draft.classes_remaining);
    if (!plan) {
      toast.error("Selecciona un plan válido");
      return;
    }
    if (plan.plan_type === "class_pack" && classes !== null && (!Number.isInteger(classes) || classes < 0)) {
      toast.error("Las clases restantes deben ser un número entero igual o mayor que cero");
      return;
    }
    setBusyId(row.id);
    const { error } = await createClient().from("memberships").update({
      plan_id: draft.plan_id,
      status: draft.status,
      end_date: draft.end_date || null,
      classes_remaining: plan.plan_type === "class_pack" ? classes : null,
    }).eq("id", row.id);
    if (error) toast.error("No se pudo actualizar la membresía", { description: error.message });
    else {
      toast.success("Membresía actualizada");
      setDrafts((current) => {
        const next = { ...current };
        delete next[row.id];
        return next;
      });
      router.refresh();
    }
    setBusyId(null);
  };

  const extend = async (row: AdminMembershipRow) => {
    if (row.status === "cancelled") return;
    setBusyId(row.id);
    const base = row.end_date && row.end_date > today ? row.end_date : today;
    const newEndDate = addDaysToDateISO(base, 30);
    const { error } = await createClient().from("memberships").update({
      end_date: newEndDate,
      status: "active",
    }).eq("id", row.id);
    if (error) toast.error("No se pudo extender la membresía", { description: error.message });
    else {
      toast.success("Membresía extendida 30 días", { description: "Nuevo vencimiento: " + formatDate(newEndDate) });
      router.refresh();
    }
    setBusyId(null);
  };

  const sendReminder = async (row: AdminMembershipRow) => {
    setBusyId(row.id);
    const { data, error } = await createClient().rpc("admin_send_expiring_membership_notice", { p_membership: row.id });
    if (error) toast.error("No se pudo enviar el aviso", { description: error.message });
    else if (data === false) toast.info("Ya se había enviado un aviso para esta membresía");
    else {
      toast.success("Aviso enviado a " + (row.profiles?.full_name || "el atleta"));
      router.refresh();
    }
    setBusyId(null);
  };

  const createMembership = async () => {
    const athlete = athletes.find((item) => item.id === newAthleteId);
    const plan = activePlans.find((item) => item.id === newPlanId);
    if (!athlete || !plan) {
      toast.error("Selecciona atleta y plan");
      return;
    }
    if (memberships.some((m) => m.athlete_id === athlete.id && ["active", "expiring", "pending", "paused"].includes(m.status))) {
      toast.error("Este atleta ya tiene una membresía vigente o pausada", { description: "Edita la existente o cancélala antes de crear otra." });
      return;
    }
    setCreating(true);
    const { error } = await createClient().from("memberships").insert({
      athlete_id: athlete.id,
      plan_id: plan.id,
      status: "active",
      start_date: today,
      end_date: plan.duration_days ? addDaysToDateISO(today, plan.duration_days) : null,
      classes_remaining: plan.plan_type === "class_pack" ? plan.classes_included : null,
    });
    if (error) toast.error("No se pudo crear la membresía", { description: error.message });
    else {
      toast.success("Membresía manual creada", { description: "Esto no registra ningún pago." });
      setCreateOpen(false);
      setNewAthleteId("");
      router.refresh();
    }
    setCreating(false);
  };

  const expiring = memberships
    .filter((row) => (row.status === "active" || row.status === "expiring") && isDueWithinDays(row.end_date, today, 7))
    .sort((a, b) => (a.end_date || "").localeCompare(b.end_date || ""));

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle className="font-display text-2xl tracking-wide">MEMBRESÍAS Y VENCIMIENTOS</CardTitle>
          <p className="mt-1 text-xs text-neutral-500">Ajustes administrativos, extensiones y avisos para quienes vencen en 7 días.</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button className="bg-red-600 hover:bg-red-700"><CalendarPlus className="mr-2 h-4 w-4" /> Crear membresía manual</Button>
          </DialogTrigger>
          <DialogContent className="border-neutral-800 bg-neutral-950">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl tracking-wide">CREAR MEMBRESÍA MANUAL</DialogTitle>
              <DialogDescription>Úsalo para cortesías o ajustes. No registra ningún pago.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Atleta</Label>
                <Select value={newAthleteId} onValueChange={setNewAthleteId}>
                  <SelectTrigger className="bg-black"><SelectValue placeholder="Selecciona atleta" /></SelectTrigger>
                  <SelectContent className="border-neutral-800 bg-neutral-950">
                    {athletes.map((athlete) => <SelectItem key={athlete.id} value={athlete.id}>{athlete.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Plan</Label>
                <Select value={newPlanId} onValueChange={setNewPlanId}>
                  <SelectTrigger className="bg-black"><SelectValue placeholder="Selecciona plan" /></SelectTrigger>
                  <SelectContent className="border-neutral-800 bg-neutral-950">
                    {activePlans.map((plan) => <SelectItem key={plan.id} value={plan.id}>{plan.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={createMembership} disabled={creating || athletes.length === 0 || activePlans.length === 0} className="w-full bg-red-600 hover:bg-red-700">
                {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Crear y activar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="space-y-6">
        <section className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><Bell className="h-4 w-4 text-amber-400" /> Por vencer esta semana ({expiring.length})</h3>
          {expiring.length === 0 ? <p className="text-xs text-neutral-500">No hay membresías activas que venzan en los próximos 7 días.</p> : null}
          {expiring.map((row) => {
            const remaining = daysUntilDate(row.end_date!, today);
            return (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2">
                <div>
                  <p className="text-sm font-medium">{row.profiles?.full_name || "Atleta"} · {row.membership_plans?.name || "Plan"}</p>
                  <p className="text-[11px] text-neutral-500">Vence {formatDate(row.end_date)} · {remaining === 0 ? "hoy" : remaining + " días"}</p>
                </div>
                <Button size="sm" variant="outline" disabled={busyId === row.id} onClick={() => sendReminder(row)} className="border-amber-500/40 text-amber-300 hover:bg-amber-500/10">
                  {busyId === row.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Bell className="mr-1.5 h-3.5 w-3.5" /> Avisar</>}
                </Button>
              </div>
            );
          })}
        </section>

        <section className="space-y-3 border-t border-neutral-900 pt-5">
          <h3 className="text-sm font-semibold">Administrar membresías ({memberships.length})</h3>
          {memberships.length === 0 ? <p className="text-xs text-neutral-500">Todavía no hay membresías.</p> : null}
          <div className="space-y-3">
            {memberships.map((row) => {
              const draft = draftOf(row);
              const chosenPlan = plans.find((plan) => plan.id === draft.plan_id);
              return (
                <div key={row.id} className="space-y-3 rounded-lg border border-neutral-800 bg-black/40 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{row.profiles?.full_name || "Atleta"}</p>
                      <p className="text-[11px] text-neutral-500">{row.profiles?.email || ""}</p>
                    </div>
                    <span className="rounded-full border border-neutral-700 px-2 py-0.5 text-[10px] text-neutral-300">{STATUS_LABELS[row.status]}</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1">
                      <Label className="text-[10px] text-neutral-500">Plan</Label>
                      <select value={draft.plan_id} onChange={(e) => {
                        const plan = plans.find((item) => item.id === e.target.value);
                        patchDraft(row, { plan_id: e.target.value, classes_remaining: plan?.plan_type === "class_pack" ? String(plan.classes_included ?? "") : "" });
                      }} className="h-9 w-full rounded-md border border-neutral-800 bg-black px-2 text-xs">
                        {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] text-neutral-500">Estado</Label>
                      <select value={draft.status} onChange={(e) => patchDraft(row, { status: e.target.value as MembershipStatus })} className="h-9 w-full rounded-md border border-neutral-800 bg-black px-2 text-xs">
                        {(Object.keys(STATUS_LABELS) as MembershipStatus[]).map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] text-neutral-500">Vencimiento</Label>
                      <Input type="date" value={draft.end_date} onChange={(e) => patchDraft(row, { end_date: e.target.value })} className="h-9 bg-black text-xs" />
                    </div>
                    {chosenPlan?.plan_type === "class_pack" ? (
                      <div className="space-y-1">
                        <Label className="text-[10px] text-neutral-500">Clases restantes</Label>
                        <Input type="number" min="0" step="1" value={draft.classes_remaining} onChange={(e) => patchDraft(row, { classes_remaining: e.target.value })} className="h-9 bg-black text-xs" />
                      </div>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button size="sm" variant="outline" disabled={busyId === row.id || row.status === "cancelled"} onClick={() => extend(row)} className="border-neutral-700">
                      {busyId === row.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "+30 días"}
                    </Button>
                    <Button size="sm" disabled={busyId === row.id} onClick={() => save(row)} className="bg-red-600 hover:bg-red-700">
                      {busyId === row.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="mr-1.5 h-3.5 w-3.5" /> Guardar ajustes</>}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </CardContent>
    </Card>
  );
}
