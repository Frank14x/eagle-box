"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ExerciseCatalog, type ExerciseOption } from "@/components/exercises/exercise-catalog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { PLAN_STATUS_LABELS, type PlanStatus } from "@/lib/training";

export type CoachPlan = {
  id: string;
  athlete_id: string;
  title: string;
  description: string | null;
  status: PlanStatus;
  athlete_name: string;
  plan_items: { id: string; day_index: number; title: string; description: string | null; completed: boolean }[];
};

type Option = { id: string; full_name: string };

export function CoachPlans({
  plans,
  athletes,
  exercises,
  coachId,
}: {
  plans: CoachPlan[];
  athletes: Option[];
  exercises: ExerciseOption[];
  coachId: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ athlete_id: "", title: "", description: "", start_date: "", end_date: "" });

  const create = async () => {
    if (!form.athlete_id || !form.title.trim()) {
      toast.error("Elige un atleta y escribe un título");
      return;
    }
    setSaving(true);
    const { error } = await createClient().from("training_plans").insert({
      athlete_id: form.athlete_id,
      coach_id: coachId,
      title: form.title.trim(),
      description: form.description.trim() || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      status: "draft",
    });
    if (error) toast.error("No se pudo crear el plan", { description: error.message });
    else {
      toast.success("Plan creado");
      setOpen(false);
      setForm({ athlete_id: "", title: "", description: "", start_date: "", end_date: "" });
      router.refresh();
    }
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <ExerciseCatalog exercises={exercises} coachId={coachId} />

      <div className="flex items-center justify-between">
        <p className="text-sm text-neutral-400">{plans.length} planes creados</p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="bg-red-600 hover:bg-red-700"><Plus className="mr-2 h-4 w-4" /> Nuevo plan</Button>
          </DialogTrigger>
          <DialogContent className="border-neutral-800 bg-neutral-950">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl tracking-wide">NUEVO PLAN</DialogTitle>
              <DialogDescription>Crea el plan y luego agrega los ejercicios por día.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Atleta</Label>
                <select value={form.athlete_id} onChange={(e) => setForm({ ...form, athlete_id: e.target.value })} className="h-10 w-full rounded-md border border-neutral-800 bg-black px-3 text-sm">
                  <option value="">Selecciona un atleta…</option>
                  {athletes.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="plan-title">Título</Label>
                <Input id="plan-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Bloque de fuerza · Semana 1" className="bg-black" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="plan-desc">Descripción (opcional)</Label>
                <Textarea id="plan-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="bg-black" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="plan-start">Inicio</Label>
                  <Input id="plan-start" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="bg-black" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="plan-end">Fin</Label>
                  <Input id="plan-end" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="bg-black" />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={create} disabled={saving} className="w-full bg-red-600 hover:bg-red-700">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Crear plan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {plans.length === 0 ? <p className="text-sm text-neutral-500">Aún no has creado planes.</p> : null}
      <div className="grid gap-6 lg:grid-cols-2">
        {plans.map((plan) => (
          <PlanEditor key={plan.id} plan={plan} exercises={exercises} coachId={coachId} />
        ))}
      </div>
    </div>
  );
}

function PlanEditor({ plan, exercises, coachId }: { plan: CoachPlan; exercises: ExerciseOption[]; coachId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [item, setItem] = useState({ day: "1", title: "", description: "" });
  const days = Array.from(new Set(plan.plan_items.map((i) => i.day_index))).sort((a, b) => a - b);

  const setStatus = async (status: PlanStatus) => {
    const { error } = await createClient().from("training_plans").update({ status }).eq("id", plan.id);
    if (error) toast.error("No se pudo cambiar el estado", { description: error.message });
    else router.refresh();
  };

  const addItem = async () => {
    const name = item.title.trim();
    if (!name) {
      toast.error("Escribe o elige el ejercicio");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    let exerciseId = exercises.find((e) => e.name.toLowerCase() === name.toLowerCase())?.id || null;
    if (!exerciseId) {
      const { data, error } = await supabase.from("exercises").insert({ name, created_by: coachId }).select("id").single();
      if (error) {
        toast.error("No se pudo guardar el ejercicio", { description: error.message });
        setBusy(false);
        return;
      }
      exerciseId = data.id;
    }
    const { error } = await supabase.from("plan_items").insert({
      plan_id: plan.id,
      exercise_id: exerciseId,
      day_index: Math.max(1, Number(item.day) || 1),
      title: name,
      description: item.description.trim() || null,
    });
    if (error) toast.error("No se pudo agregar el ejercicio", { description: error.message });
    else {
      setItem({ ...item, title: "", description: "" });
      router.refresh();
    }
    setBusy(false);
  };

  const removeItem = async (id: string) => {
    const { error } = await createClient().from("plan_items").delete().eq("id", id);
    if (error) toast.error("No se pudo quitar el ejercicio", { description: error.message });
    else router.refresh();
  };

  const removePlan = async () => {
    if (!window.confirm("¿Eliminar el plan \"" + plan.title + "\"?")) return;
    const { error } = await createClient().from("training_plans").delete().eq("id", plan.id);
    if (error) toast.error("No se pudo eliminar el plan", { description: error.message });
    else router.refresh();
  };

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="font-display text-2xl tracking-wide">{plan.title.toUpperCase()}</CardTitle>
            <p className="mt-1 text-[11px] text-neutral-500">Atleta: {plan.athlete_name}</p>
          </div>
          <div className="flex items-center gap-2">
            <select value={plan.status} onChange={(e) => setStatus(e.target.value as PlanStatus)} className="h-8 rounded-md border border-neutral-800 bg-black px-2 text-xs">
              {(Object.keys(PLAN_STATUS_LABELS) as PlanStatus[]).map((s) => (
                <option key={s} value={s}>{PLAN_STATUS_LABELS[s]}</option>
              ))}
            </select>
            <button type="button" onClick={removePlan} className="text-neutral-500 hover:text-red-400" aria-label="Eliminar plan">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {days.map((day) => (
          <div key={day} className="space-y-1.5">
            <p className="text-[10px] uppercase tracking-widest text-red-400">Día {day}</p>
            {plan.plan_items.filter((i) => i.day_index === day).map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-2 rounded-md border border-neutral-800 bg-black/40 px-3 py-2 text-xs">
                <span>
                  {i.title}
                  {i.completed ? <span className="ml-2 text-green-400">✓</span> : null}
                </span>
                <button type="button" onClick={() => removeItem(i.id)} className="text-neutral-500 hover:text-red-400" aria-label="Quitar ejercicio">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ))}
        <div className="grid grid-cols-[70px_1fr] gap-2 border-t border-neutral-800 pt-3">
          <Input type="number" min={1} value={item.day} onChange={(e) => setItem({ ...item, day: e.target.value })} className="h-9 bg-black" aria-label="Día" />
          <Input
            list={"exercises-" + plan.id}
            value={item.title}
            onChange={(e) => setItem({ ...item, title: e.target.value })}
            placeholder="Elige o escribe un ejercicio"
            className="h-9 bg-black"
          />
          <datalist id={"exercises-" + plan.id}>
            {exercises.map((e) => <option key={e.id} value={e.name} />)}
          </datalist>
          <Input value={item.description} onChange={(e) => setItem({ ...item, description: e.target.value })} placeholder="Indicaciones (ej. 5×5 @ 80%)" className="col-span-2 h-9 bg-black" />
          <Button size="sm" onClick={addItem} disabled={busy} className="col-span-2 bg-red-600 hover:bg-red-700">
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Agregar ejercicio
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
