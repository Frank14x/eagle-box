"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Scale } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/membership";
import {
  RM_PERCENTAGES,
  barbellTotalPounds,
  estimateOneRm,
  kgToPounds,
  poundsToKg,
  roundKg,
  weightToKg,
  type WeightUnit,
} from "@/lib/training";

export type SavedRm = { weight: number; date: string };
export type RmExercise = { id: string; name: string };

const PLATES_LB = [45, 35, 25, 10, 15, 5, 2.5];

function shownKg(value: number): string {
  return roundKg(value).toFixed(1);
}
function shownLb(value: number): string {
  return Math.round(value * 10) / 10 + "";
}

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
  const [unit, setUnit] = useState<WeightUnit>("kg");
  const [reps, setReps] = useState("1");
  const [saving, setSaving] = useState(false);

  const [barChoice, setBarChoice] = useState("20");
  const [customBarWeight, setCustomBarWeight] = useState("20");
  const [customBarUnit, setCustomBarUnit] = useState<WeightUnit>("kg");
  const [platesPerSide, setPlatesPerSide] = useState<Record<number, string>>({});

  const selected = exercises.find((e) => e.id === exerciseId);
  const saved = savedByExercise[exerciseId];

  const applySaved = (id: string, selectedUnit = unit) => {
    const rm = savedByExercise[id];
    if (rm) {
      const shown = selectedUnit === "lb" ? kgToPounds(rm.weight) : rm.weight;
      setWeight(String(Math.round(shown * 100) / 100));
      setReps("1");
    }
  };

  const pickExercise = (id: string) => {
    setExerciseId(id);
    applySaved(id);
  };

  const changeUnit = (nextUnit: WeightUnit) => {
    if (nextUnit !== unit && weight.trim()) {
      const kg = weightToKg(Number(weight), unit);
      const converted = nextUnit === "lb" ? kgToPounds(kg) : kg;
      setWeight(String(Math.round(converted * 100) / 100));
    }
    setUnit(nextUnit);
  };

  const barWeightKg = barChoice === "custom"
    ? weightToKg(Number(customBarWeight) || 0, customBarUnit)
    : Number(barChoice);

  const countMap = Object.fromEntries(
    PLATES_LB.map((plate) => [plate, Math.max(0, Number(platesPerSide[plate]) || 0)])
  );
  const totalPounds = barbellTotalPounds(barWeightKg, countMap);
  const totalKg = poundsToKg(totalPounds);

  if (exercises.length === 0) {
    return <p className="text-sm text-neutral-500">Aún no hay ejercicios en el catálogo. El coach puede agregarlos.</p>;
  }

  const inputWeight = Number(weight);
  const repetitions = Number(reps);
  const valid = inputWeight > 0 && Number.isInteger(repetitions) && repetitions >= 1 && repetitions <= 12;
  const weightKg = valid ? weightToKg(inputWeight, unit) : null;
  const oneRmKg = weightKg !== null ? roundKg(estimateOneRm(weightKg, repetitions)) : null;
  const oneRmLb = oneRmKg !== null ? kgToPounds(oneRmKg) : null;

  const save = async () => {
    if (!athleteId || oneRmKg === null || !selected) return;
    setSaving(true);
    const { error } = await createClient().from("rms").insert({
      athlete_id: athleteId,
      exercise_id: selected.id,
      weight_kg: oneRmKg,
      recorded_on: today,
    });
    if (error) toast.error("No se pudo guardar el RM", { description: error.message });
    else {
      toast.success("RM guardado", { description: selected.name + ": " + shownKg(oneRmKg) + " kg" });
      router.refresh();
    }
    setSaving(false);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="col-span-2 space-y-2">
          <Label htmlFor="rm-exercise">Ejercicio</Label>
          <select
            id="rm-exercise"
            value={exerciseId}
            onChange={(e) => pickExercise(e.target.value)}
            className="h-10 w-full rounded-md border border-neutral-800 bg-black px-2 text-xs"
          >
            {exercises.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}{savedByExercise[e.id] ? " · " + shownKg(savedByExercise[e.id].weight) + " kg" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rm-weight">Peso ({unit})</Label>
          <Input id="rm-weight" type="number" min="0" step={unit === "kg" ? "0.5" : "1"} value={weight} onChange={(e) => setWeight(e.target.value)} className="bg-black" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rm-unit">Unidad</Label>
          <select id="rm-unit" value={unit} onChange={(e) => changeUnit(e.target.value as WeightUnit)} className="h-10 w-full rounded-md border border-neutral-800 bg-black px-3 text-sm">
            <option value="kg">Kilogramos (kg)</option>
            <option value="lb">Libras (lb)</option>
          </select>
        </div>
        <div className="col-span-2 space-y-2 sm:col-span-1">
          <Label htmlFor="rm-reps">Repeticiones</Label>
          <Input id="rm-reps" type="number" min={1} max={12} value={reps} onChange={(e) => setReps(e.target.value)} className="bg-black" />
        </div>
      </div>

      {saved ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-neutral-800 bg-black/40 px-3 py-2 text-xs">
          <span className="text-neutral-300">
            Tu RM guardado: <span className="font-semibold text-white">{shownKg(saved.weight)} kg</span>
            <span className="text-neutral-400"> · {shownLb(kgToPounds(saved.weight))} lb</span>
            <span className="text-neutral-500"> · {formatDate(saved.date)}</span>
          </span>
          <button type="button" onClick={() => applySaved(exerciseId)} className="text-red-400 hover:text-red-300">Usar mi RM</button>
        </div>
      ) : null}

      {oneRmKg !== null && oneRmLb !== null ? (
        <>
          <div className="rounded-xl border border-red-900/40 bg-red-950/20 p-3 text-center">
            <p className="text-[10px] uppercase tracking-widest text-red-300/70">1RM estimado · guardado en kg</p>
            <p className="font-display text-4xl text-white">{shownKg(oneRmKg)} kg</p>
            <p className="text-sm text-neutral-400">≈ {shownLb(oneRmLb)} lb</p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {RM_PERCENTAGES.map((percentage) => {
              const kg = roundKg((oneRmKg * percentage) / 100);
              return (
                <div key={percentage} className="rounded-md border border-neutral-800 bg-black/40 px-2 py-1.5 text-center">
                  <p className="text-[10px] text-neutral-500">{percentage}%</p>
                  <p className="text-xs font-semibold">{shownKg(kg)} kg</p>
                  <p className="text-[10px] text-neutral-500">{shownLb(kgToPounds(kg))} lb</p>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <p className="text-xs text-neutral-500">Ingresa el peso y las repeticiones (1 a 12) en kg o lb para estimar tu 1RM.</p>
      )}

      {athleteId ? (
        <Button onClick={save} disabled={saving || oneRmKg === null} className="w-full bg-red-600 hover:bg-red-700">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar RM en kg
        </Button>
      ) : null}

      <div className="space-y-3 rounded-xl border border-neutral-800 bg-black/40 p-4">
        <div>
          <h3 className="flex items-center gap-2 font-display text-xl tracking-wide"><Scale className="h-4 w-4 text-red-500" /> SUMADOR DE DISCOS</h3>
          <p className="text-[11px] text-neutral-500">Elige la barra y cuenta los discos en lb por lado.</p>
        </div>
        <div className="space-y-2">
          <Label>Tipo de barra</Label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { value: "20", label: "Masculina", weight: "20 kg" },
              { value: "15", label: "Femenina", weight: "15 kg" },
              { value: "custom", label: "Otra", weight: "Personalizada" },
            ].map((option) => {
              const active = barChoice === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setBarChoice(option.value)}
                  className={active
                    ? "rounded-lg border border-red-500 bg-red-600/15 px-2 py-2 text-left text-white"
                    : "rounded-lg border border-neutral-800 bg-black px-2 py-2 text-left text-neutral-400 hover:border-neutral-600"}
                >
                  <span className="block text-xs font-semibold">{option.label}</span>
                  <span className="block text-[10px] text-neutral-500">{option.weight}</span>
                </button>
              );
            })}
          </div>
        </div>
        {barChoice === "custom" ? (
            <div className="space-y-1.5">
              <Label htmlFor="rm-custom-bar">Peso de la barra</Label>
              <div className="grid grid-cols-[1fr_76px] gap-1">
                <Input id="rm-custom-bar" type="number" min="0" step="0.5" value={customBarWeight} onChange={(e) => setCustomBarWeight(e.target.value)} className="bg-black" />
                <select value={customBarUnit} onChange={(e) => setCustomBarUnit(e.target.value as WeightUnit)} className="h-10 rounded-md border border-neutral-800 bg-black px-2 text-sm">
                  <option value="kg">kg</option>
                  <option value="lb">lb</option>
                </select>
              </div>
            </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PLATES_LB.map((plate) => (
            <div key={plate} className="flex items-center justify-between gap-2 rounded-lg border border-neutral-800 px-3 py-2">
              <Label htmlFor={"plate-" + plate} className="text-sm">{plate} lb</Label>
              <Input
                id={"plate-" + plate}
                type="number"
                min={0}
                max={20}
                step={1}
                value={platesPerSide[plate] || ""}
                onChange={(e) => setPlatesPerSide((current) => ({ ...current, [plate]: e.target.value }))}
                placeholder="0"
                className="h-8 w-20 bg-black text-center"
                aria-label={plate + " lb por lado"}
              />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-900/40 bg-red-950/20 px-3 py-3">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-red-300/70">Barra + discos · ambos lados</p>
            <p className="font-display text-2xl">{shownLb(totalPounds)} lb <span className="text-base text-neutral-400">≈ {shownKg(totalKg)} kg</span></p>
          </div>
          <button
            type="button"
            onClick={() => {
              setUnit("lb");
              setWeight(String(Math.round(totalPounds * 100) / 100));
              setReps("1");
            }}
            className="rounded-md border border-neutral-700 px-3 py-2 text-xs text-red-300 hover:border-red-500"
          >
            Usar este peso en RM
          </button>
        </div>
      </div>
    </div>
  );
}
