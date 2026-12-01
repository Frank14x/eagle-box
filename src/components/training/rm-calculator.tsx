"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/membership";
import { RM_PERCENTAGES, estimateOneRm, roundKg } from "@/lib/training";

export type SavedRm = { weight: number; date: string };
export type RmExercise = { id: string; name: string };

export function RmCalculator({
  athleteId,
  today,
  exercises,
  savedByExercise = {},
}: {
  athleteId: string | null;
  today: string;
  exercises: RmExercise[];
  savedByExercise?: Record<string, SavedRm>;
}) {
  const router = useRouter();
  const [exerciseId, setExerciseId] = useState(exercises[0]?.id || "");
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("1");
  const [saving, setSaving] = useState(false);

  const selected = exercises.find((e) => e.id === exerciseId);
  const saved = savedByExercise[exerciseId];

  const applySaved = (id: string) => {
    const rm = savedByExercise[id];
    if (rm) {
      setWeight(String(rm.weight));
      setReps("1");
    }
  };

  const pickExercise = (id: string) => {
    setExerciseId(id);
    applySaved(id);
  };

  if (exercises.length === 0) {
    return <p className="text-sm text-neutral-500">Aún no hay ejercicios en el catálogo. El coach puede agregarlos.</p>;
  }

  const w = Number(weight);
  const r = Number(reps);
  const valid = w > 0 && Number.isInteger(r) && r >= 1 && r <= 12;
  const oneRm = valid ? roundKg(estimateOneRm(w, r)) : null;

  const save = async () => {
    if (!athleteId || oneRm === null || !selected) return;
    setSaving(true);
    const { error } = await createClient().from("rms").insert({
      athlete_id: athleteId,
      exercise_id: selected.id,
      weight_kg: oneRm,
      recorded_on: today,
    });
    if (error) toast.error("No se pudo guardar el RM", { description: error.message });
    else {
      toast.success("RM guardado", { description: selected.name + ": " + oneRm + " kg" });
      router.refresh();
    }
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-2">
          <Label htmlFor="rm-exercise">Ejercicio</Label>
          <select
            id="rm-exercise"
            value={exerciseId}
            onChange={(e) => pickExercise(e.target.value)}
            className="h-10 w-full rounded-md border border-neutral-800 bg-black px-2 text-xs"
          >
            {exercises.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}{savedByExercise[e.id] ? " · " + savedByExercise[e.id].weight + " kg" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rm-weight">Peso (kg)</Label>
          <Input id="rm-weight" type="number" step="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} className="bg-black" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rm-reps">Repeticiones</Label>
          <Input id="rm-reps" type="number" min={1} max={12} value={reps} onChange={(e) => setReps(e.target.value)} className="bg-black" />
        </div>
      </div>

      {saved ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-800 bg-black/40 px-3 py-2 text-xs">
          <span className="text-neutral-300">
            Tu RM guardado: <span className="font-semibold text-white">{saved.weight} kg</span>
            <span className="text-neutral-500"> · {formatDate(saved.date)}</span>
          </span>
          <button type="button" onClick={() => applySaved(exerciseId)} className="text-red-400 hover:text-red-300">Usar mi RM</button>
        </div>
      ) : null}

      {oneRm !== null ? (
        <>
          <div className="rounded-xl border border-red-900/40 bg-red-950/20 p-3 text-center">
            <p className="text-[10px] uppercase tracking-widest text-red-300/70">1RM estimado</p>
            <p className="font-display text-4xl text-white">{oneRm} kg</p>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {RM_PERCENTAGES.map((p) => (
              <div key={p} className="rounded-md border border-neutral-800 bg-black/40 px-2 py-1.5 text-center">
                <p className="text-[10px] text-neutral-500">{p}%</p>
                <p className="text-xs font-semibold">{roundKg((oneRm * p) / 100)} kg</p>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="text-xs text-neutral-500">Ingresa el peso y las repeticiones (1 a 12) para estimar tu 1RM.</p>
      )}

      {athleteId ? (
        <Button onClick={save} disabled={saving || oneRm === null} className="w-full bg-red-600 hover:bg-red-700">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar como RM
        </Button>
      ) : null}
    </div>
  );
}
