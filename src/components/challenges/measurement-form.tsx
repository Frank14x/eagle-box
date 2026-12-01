"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

const EMPTY = { weight_kg: "", body_fat_pct: "", muscle_mass_kg: "", notes: "" };

export function MeasurementForm({ athleteId, challengeId, today }: { athleteId: string; challengeId: string | null; today: string }) {
  const router = useRouter();
  const [values, setValues] = useState(EMPTY);
  const [photo, setPhoto] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const weight = Number(values.weight_kg);
    if (!values.weight_kg || !(weight > 0)) {
      toast.error("Ingresa tu peso");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    let photoPath: string | null = null;

    if (photo) {
      const safeName = photo.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      photoPath = athleteId + "/" + Date.now() + "-front-" + safeName;
      const upload = await supabase.storage.from("progress-photos").upload(photoPath, photo, { contentType: photo.type });
      if (upload.error) {
        toast.error("No se pudo subir la foto", { description: upload.error.message });
        setSaving(false);
        return;
      }
    }

    const { error } = await supabase.from("measurements").insert({
      athlete_id: athleteId,
      challenge_id: challengeId,
      recorded_on: today,
      weight_kg: weight,
      body_fat_pct: values.body_fat_pct ? Number(values.body_fat_pct) : null,
      muscle_mass_kg: values.muscle_mass_kg ? Number(values.muscle_mass_kg) : null,
      front_photo_url: photoPath,
      notes: values.notes.trim() || null,
    });

    if (error) {
      const duplicate = error.code === "23505";
      toast.error(duplicate ? "Ya registraste tus medidas hoy" : "No se pudieron guardar las medidas", {
        description: duplicate ? "Solo puedes registrar una medida por día en cada reto." : error.message,
      });
    } else {
      toast.success("Medidas guardadas");
      setValues(EMPTY);
      setPhoto(null);
      router.refresh();
    }
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-2">
          <Label htmlFor="m-weight">Peso (kg)</Label>
          <Input id="m-weight" type="number" step="0.1" value={values.weight_kg} onChange={(e) => setValues({ ...values, weight_kg: e.target.value })} className="bg-black" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="m-fat">Grasa (%)</Label>
          <Input id="m-fat" type="number" step="0.1" value={values.body_fat_pct} onChange={(e) => setValues({ ...values, body_fat_pct: e.target.value })} className="bg-black" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="m-muscle">Músculo (kg)</Label>
          <Input id="m-muscle" type="number" step="0.1" value={values.muscle_mass_kg} onChange={(e) => setValues({ ...values, muscle_mass_kg: e.target.value })} className="bg-black" />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="m-photo">Foto de progreso (opcional)</Label>
        <label htmlFor="m-photo" className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-neutral-700 bg-black p-3 text-sm text-neutral-400 hover:border-red-600">
          <Upload className="h-4 w-4 text-red-500" />
          {photo ? photo.name : "Selecciona una imagen"}
        </label>
        <Input id="m-photo" type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="m-notes">Notas (opcional)</Label>
        <Input id="m-notes" value={values.notes} onChange={(e) => setValues({ ...values, notes: e.target.value })} className="bg-black" />
      </div>
      <Button onClick={save} disabled={saving} className="w-full bg-red-600 hover:bg-red-700">
        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar medidas
      </Button>
    </div>
  );
}
