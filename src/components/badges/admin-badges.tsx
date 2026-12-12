"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { badgeCodeFromName, buildBadgeCriteria } from "@/lib/badges";

type Exercise = { id: string; name: string };
type Criterion = "attendance" | "attendance_streak" | "rm_threshold" | "rm_record" | "challenge";

export function AdminBadges({ exercises }: { exercises: Exercise[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("🏅");
  const [color, setColor] = useState("#FF0000");
  const [criterion, setCriterion] = useState<Criterion>("attendance");
  const [target, setTarget] = useState("10");
  const [exerciseId, setExerciseId] = useState(exercises[0]?.id || "");

  const create = async () => {
    if (name.trim().length < 2 || !description.trim()) {
      toast.error("Nombre y descripción son obligatorios");
      return;
    }

    let criteria_config: ReturnType<typeof buildBadgeCriteria>;
    if (criterion === "attendance") {
      criteria_config = buildBadgeCriteria({ kind: "attendance", target: Number(target) || 1 });
    } else if (criterion === "attendance_streak") {
      criteria_config = buildBadgeCriteria({ kind: "attendance_streak", target: Number(target) || 1 });
    } else if (criterion === "rm_threshold") {
      const exercise = exercises.find((item) => item.id === exerciseId);
      if (!exercise || !(Number(target) > 0)) {
        toast.error("Selecciona ejercicio y un objetivo de RM válido");
        return;
      }
      criteria_config = buildBadgeCriteria({ kind: "rm_threshold", exerciseId: exercise.id, exerciseName: exercise.name, target: Number(target) });
    } else if (criterion === "rm_record") {
      criteria_config = buildBadgeCriteria({ kind: "rm_record" });
    } else {
      criteria_config = buildBadgeCriteria({ kind: "challenge", target: Number(target) || 1 });
    }

    const code = badgeCodeFromName(name);
    if (!code) {
      toast.error("Usa un nombre con letras o números");
      return;
    }

    setSaving(true);
    const { error } = await createClient().from("badges").insert({
      code,
      name: name.trim(),
      description: description.trim(),
      icon: icon.trim() || "🏅",
      color,
      criteria_config,
    });
    if (error) {
      toast.error("No se pudo crear el logro", {
        description: error.code === "23505" ? "Ya existe un logro con un nombre parecido." : error.message,
      });
    } else {
      toast.success("Logro creado", { description: "Se evaluará cuando los atletas registren nueva actividad." });
      setOpen(false);
      setName("");
      setDescription("");
      setIcon("🏅");
      setCriterion("attendance");
      setTarget("10");
      router.refresh();
    }
    setSaving(false);
  };

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="font-display text-2xl tracking-wide">LOGROS DEL BOX</CardTitle>
          <p className="mt-1 text-xs text-neutral-500">Crea logros automáticos por asistencia, RM o participación en retos.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="shrink-0 bg-red-600 hover:bg-red-700"><Plus className="mr-2 h-4 w-4" /> Nuevo logro</Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto border-neutral-800 bg-neutral-950">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl tracking-wide">CREAR LOGRO</DialogTitle>
              <DialogDescription>El criterio se comprobará automáticamente al registrar actividad nueva.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-[90px_1fr] gap-3">
                <div className="space-y-2">
                  <Label htmlFor="badge-icon">Ícono</Label>
                  <Input id="badge-icon" value={icon} maxLength={8} onChange={(e) => setIcon(e.target.value)} className="bg-black text-center text-xl" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="badge-name">Nombre</Label>
                  <Input id="badge-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Guerrero constante" className="bg-black" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="badge-description">Descripción</Label>
                <Textarea id="badge-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="¿Qué debe lograr el atleta?" className="bg-black" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Criterio</Label>
                  <Select value={criterion} onValueChange={(v) => setCriterion(v as Criterion)}>
                    <SelectTrigger className="bg-black"><SelectValue /></SelectTrigger>
                    <SelectContent className="border-neutral-800 bg-neutral-950">
                      <SelectItem value="attendance">Asistencias acumuladas</SelectItem>
                      <SelectItem value="attendance_streak">Asistencias consecutivas</SelectItem>
                      <SelectItem value="rm_threshold">RM de un ejercicio</SelectItem>
                      <SelectItem value="rm_record">Nuevo récord personal</SelectItem>
                      <SelectItem value="challenge">Semanas con medidas en reto</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="badge-color">Color</Label>
                  <Input id="badge-color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 bg-black p-1" />
                </div>
              </div>
              {criterion === "rm_threshold" ? (
                <>
                  <div className="space-y-2">
                    <Label>Ejercicio del catálogo</Label>
                    <Select value={exerciseId} onValueChange={setExerciseId}>
                      <SelectTrigger className="bg-black"><SelectValue placeholder="Elige ejercicio" /></SelectTrigger>
                      <SelectContent className="border-neutral-800 bg-neutral-950">
                        {exercises.map((exercise) => <SelectItem key={exercise.id} value={exercise.id}>{exercise.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="badge-target-rm">RM objetivo (kg)</Label>
                    <Input id="badge-target-rm" type="number" min="1" step="0.5" value={target} onChange={(e) => setTarget(e.target.value)} className="bg-black" />
                  </div>
                </>
              ) : null}
              {criterion === "attendance" || criterion === "attendance_streak" || criterion === "challenge" ? (
                <div className="space-y-2">
                  <Label htmlFor="badge-target-count">
                    {criterion === "challenge" ? "Semanas requeridas" : "Cantidad requerida"}
                  </Label>
                  <Input id="badge-target-count" type="number" min="1" step="1" value={target} onChange={(e) => setTarget(e.target.value)} className="bg-black" />
                </div>
              ) : null}
            </div>
            <DialogFooter>
              <Button onClick={create} disabled={saving} className="w-full bg-red-600 hover:bg-red-700">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />} Crear logro
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        <p className="text-[11px] text-neutral-500">Los atletas verán su progreso en Mis logros. Los nuevos criterios se evalúan en sus próximos registros.</p>
      </CardContent>
    </Card>
  );
}
