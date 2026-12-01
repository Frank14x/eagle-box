"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

export type ExerciseOption = { id: string; name: string };

export function ExerciseCatalog({ exercises, coachId, description }: { exercises: ExerciseOption[]; coachId: string; description?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const add = async () => {
    const value = name.trim();
    if (!value) return;
    setBusy(true);
    const { error } = await createClient().from("exercises").insert({ name: value, created_by: coachId });
    if (error) toast.error("No se pudo agregar el ejercicio", { description: error.code === "23505" ? "Ya existe en el catálogo." : error.message });
    else {
      setName("");
      toast.success("Ejercicio agregado");
      router.refresh();
    }
    setBusy(false);
  };

  const remove = async (exercise: ExerciseOption) => {
    if (!window.confirm("¿Quitar \"" + exercise.name + "\" del catálogo?")) return;
    const { error } = await createClient().from("exercises").delete().eq("id", exercise.id);
    if (error) {
      toast.error("No se pudo quitar", {
        description: error.code === "23503" ? "Tiene RMs registrados por atletas. Conserva el ejercicio." : error.message,
      });
    } else router.refresh();
  };

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader>
        <CardTitle className="font-display text-2xl tracking-wide">CATÁLOGO DE EJERCICIOS</CardTitle>
        <p className="text-xs text-neutral-500">{description || "Agrega los ejercicios que usa el box. Aparecen al armar planes y en la calculadora de RM."}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Nuevo ejercicio (ej. Push press)" className="bg-black" />
          <Button onClick={add} disabled={busy || !name.trim()} className="shrink-0 bg-red-600 hover:bg-red-700">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {exercises.map((e) => (
            <span key={e.id} className="inline-flex items-center gap-2 rounded-full border border-neutral-800 bg-black/40 px-3 py-1 text-xs">
              {e.name}
              <button type="button" onClick={() => remove(e)} className="text-neutral-500 hover:text-red-400" aria-label={"Quitar " + e.name}>
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
