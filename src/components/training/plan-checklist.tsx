"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { PLAN_STATUS_LABELS, type PlanStatus } from "@/lib/training";
import { formatDate } from "@/lib/membership";

export type PlanItem = {
  id: string;
  day_index: number;
  title: string;
  description: string | null;
  completed: boolean;
  completed_at: string | null;
  athlete_notes: string | null;
};

export type AthletePlan = {
  id: string;
  title: string;
  description: string | null;
  status: PlanStatus;
  start_date: string | null;
  end_date: string | null;
  plan_items: PlanItem[];
};

export function PlanChecklist({ plans }: { plans: AthletePlan[] }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {plans.map((plan) => (
        <PlanCard key={plan.id} plan={plan} />
      ))}
    </div>
  );
}

function PlanCard({ plan }: { plan: AthletePlan }) {
  const [items, setItems] = useState<PlanItem[]>(plan.plan_items);
  const days = Array.from(new Set(items.map((i) => i.day_index))).sort((a, b) => a - b);
  const done = items.filter((i) => i.completed).length;

  const toggle = async (item: PlanItem) => {
    const completed = !item.completed;
    const completed_at = completed ? new Date().toISOString() : null;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, completed, completed_at } : i)));
    const { error } = await createClient().from("plan_items").update({ completed, completed_at }).eq("id", item.id);
    if (error) {
      toast.error("No se pudo guardar", { description: error.message });
      setItems((prev) => prev.map((i) => (i.id === item.id ? item : i)));
    }
  };

  const saveNote = async (item: PlanItem, note: string) => {
    const value = note.trim() || null;
    if (value === item.athlete_notes) return;
    const { error } = await createClient().from("plan_items").update({ athlete_notes: value }).eq("id", item.id);
    if (error) toast.error("No se pudo guardar la nota", { description: error.message });
    else setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, athlete_notes: value } : i)));
  };

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="font-display text-2xl tracking-wide">{plan.title.toUpperCase()}</CardTitle>
            <p className="mt-1 text-[11px] text-neutral-500">
              {plan.start_date ? formatDate(plan.start_date) : "Sin inicio"}
              {plan.end_date ? " – " + formatDate(plan.end_date) : ""}
            </p>
            {plan.description ? <p className="mt-1 text-xs text-neutral-400">{plan.description}</p> : null}
          </div>
          <span className="shrink-0 rounded-full bg-red-600/15 px-2 py-0.5 text-[10px] text-red-400">
            {done}/{items.length} listos
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-[11px] text-neutral-500">{PLAN_STATUS_LABELS[plan.status]}</p>
        {days.length === 0 ? <p className="text-sm text-neutral-500">Este plan aún no tiene ejercicios.</p> : null}
        {days.map((day) => (
          <div key={day} className="space-y-2">
            <p className="text-[10px] uppercase tracking-widest text-red-400">Día {day}</p>
            {items.filter((i) => i.day_index === day).map((item) => (
              <div key={item.id} className="rounded-lg border border-neutral-800 bg-black/40 p-3">
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={item.completed} onChange={() => toggle(item)} className="mt-1 accent-red-600" />
                  <span>
                    <span className={item.completed ? "text-sm text-neutral-500 line-through" : "text-sm font-medium"}>{item.title}</span>
                    {item.description ? <span className="block text-[11px] text-neutral-500">{item.description}</span> : null}
                  </span>
                </label>
                <Input
                  defaultValue={item.athlete_notes ?? ""}
                  placeholder="Tus notas (peso usado, sensaciones…)"
                  onBlur={(e) => saveNote(item, e.target.value)}
                  className="mt-2 h-8 bg-black text-xs"
                />
              </div>
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
