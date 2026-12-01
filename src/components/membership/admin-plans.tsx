"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { formatBs, planTypeLabels, type PlanType } from "@/lib/membership";

export type PlanRow = {
  id: string;
  name: string;
  plan_type: PlanType;
  price: number;
  duration_days: number | null;
  classes_included: number | null;
  active: boolean;
};

export function AdminPlans({ initialPlans, exchangeRate }: { initialPlans: PlanRow[]; exchangeRate: number }) {
  const router = useRouter();
  const [plans, setPlans] = useState<PlanRow[]>(initialPlans);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newPlan, setNewPlan] = useState({ name: "", plan_type: "monthly" as PlanType, price: "", duration_days: "30", classes_included: "" });

  const change = (id: string, patch: Partial<PlanRow>) => {
    setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const save = async (plan: PlanRow) => {
    if (!plan.name.trim()) {
      toast.error("El nombre del plan es obligatorio");
      return;
    }
    setSavingId(plan.id);
    const supabase = createClient();
    const { error } = await supabase.from("membership_plans").update({
      name: plan.name.trim(),
      plan_type: plan.plan_type,
      price: Number(plan.price),
      duration_days: plan.duration_days === null ? null : Number(plan.duration_days),
      classes_included: plan.classes_included === null ? null : Number(plan.classes_included),
      active: plan.active,
    }).eq("id", plan.id);
    if (error) toast.error("No se pudo guardar el plan", { description: error.message });
    else { toast.success("Plan actualizado"); router.refresh(); }
    setSavingId(null);
  };

  const remove = async (plan: PlanRow) => {
    if (!window.confirm("¿Eliminar el plan \"" + plan.name + "\"? Esta acción no se puede deshacer.")) return;
    setSavingId(plan.id);
    const { error } = await createClient().from("membership_plans").delete().eq("id", plan.id);
    if (error) {
      toast.error("No se pudo eliminar el plan", {
        description: error.code === "23503"
          ? "Este plan ya tiene pagos o membresías. Desactívalo para ocultarlo a los atletas."
          : error.message,
      });
    } else {
      toast.success("Plan eliminado");
      router.refresh();
    }
    setSavingId(null);
  };

  const create = async () => {
    if (!newPlan.name.trim() || !newPlan.price) { toast.error("Nombre y precio son obligatorios"); return; }
    setCreating(true);
    const supabase = createClient();
    const { error } = await supabase.from("membership_plans").insert({
      name: newPlan.name.trim(),
      plan_type: newPlan.plan_type,
      price: Number(newPlan.price),
      duration_days: Number(newPlan.duration_days) || null,
      classes_included: Number(newPlan.classes_included) || null,
      active: true,
    });
    if (error) toast.error("No se pudo crear el plan", { description: error.message });
    else {
      toast.success("Plan creado");
      setOpen(false);
      setNewPlan({ name: "", plan_type: "monthly", price: "", duration_days: "30", classes_included: "" });
      router.refresh();
    }
    setCreating(false);
  };

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="font-display text-2xl tracking-wide">PLANES DE MEMBRESÍA</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="bg-red-600 hover:bg-red-700"><Plus className="mr-2 h-4 w-4" /> Nuevo plan</Button>
          </DialogTrigger>
          <DialogContent className="border-neutral-800 bg-neutral-950">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl tracking-wide">NUEVO PLAN</DialogTitle>
              <DialogDescription>Define el tipo, precio y duración.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-name">Nombre</Label>
                <Input id="new-name" value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} placeholder="Semanal" className="bg-black" />
              </div>
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select value={newPlan.plan_type} onValueChange={(v) => setNewPlan({ ...newPlan, plan_type: v as PlanType })}>
                  <SelectTrigger className="bg-black"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(planTypeLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="new-price">Precio ($)</Label>
                  <Input id="new-price" type="number" value={newPlan.price} onChange={(e) => setNewPlan({ ...newPlan, price: e.target.value })} className="bg-black" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-days">Días</Label>
                  <Input id="new-days" type="number" value={newPlan.duration_days} onChange={(e) => setNewPlan({ ...newPlan, duration_days: e.target.value })} className="bg-black" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-classes">Clases</Label>
                  <Input id="new-classes" type="number" value={newPlan.classes_included} onChange={(e) => setNewPlan({ ...newPlan, classes_included: e.target.value })} className="bg-black" />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={create} disabled={creating} className="w-full bg-red-600 hover:bg-red-700">
                {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Crear plan
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-neutral-500">
          Los precios base están en dólares. El equivalente en Bs se calcula automáticamente con la tasa BCV.
        </p>
        {plans.map((plan) => (
          <div key={plan.id} className="space-y-3 rounded-lg border border-neutral-800 bg-black/40 p-3">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="col-span-2 space-y-1">
                <Label className="text-[10px] text-neutral-500">Nombre</Label>
                <Input value={plan.name} onChange={(e) => change(plan.id, { name: e.target.value })} className="h-9 bg-black" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-neutral-500">Tipo</Label>
                <Select value={plan.plan_type} onValueChange={(v) => change(plan.id, { plan_type: v as PlanType })}>
                  <SelectTrigger className="h-9 bg-black"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(planTypeLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-neutral-500">Precio ($)</Label>
                <Input type="number" value={plan.price} onChange={(e) => change(plan.id, { price: Number(e.target.value) })} className="h-9 bg-black" />
                {exchangeRate > 0 ? (
                  <p className="text-[11px] text-neutral-500">≈ {formatBs(Number(plan.price) * exchangeRate)}</p>
                ) : null}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:items-end">
              <div className="space-y-1">
                <Label className="text-[10px] text-neutral-500">Días</Label>
                <Input type="number" value={plan.duration_days ?? ""} onChange={(e) => change(plan.id, { duration_days: e.target.value === "" ? null : Number(e.target.value) })} className="h-9 bg-black" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-neutral-500">Clases</Label>
                <Input type="number" value={plan.classes_included ?? ""} onChange={(e) => change(plan.id, { classes_included: e.target.value === "" ? null : Number(e.target.value) })} className="h-9 bg-black" />
              </div>
              <label className="flex h-9 items-center gap-1.5 text-[11px] text-neutral-400">
                <input type="checkbox" checked={plan.active} onChange={(e) => change(plan.id, { active: e.target.checked })} className="accent-red-600" />
                Activo para atletas
              </label>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" className="border-red-900 text-red-400 hover:bg-red-950 hover:text-red-300" disabled={savingId === plan.id} onClick={() => remove(plan)}>
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Eliminar
                </Button>
                <Button size="sm" className="bg-red-600 hover:bg-red-700" disabled={savingId === plan.id} onClick={() => save(plan)}>
                  {savingId === plan.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar"}
                </Button>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
