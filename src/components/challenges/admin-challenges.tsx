"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/membership";
import { CHALLENGE_STATUS_LABELS, type ChallengeStatus } from "@/lib/training";

export type ChallengeAdminRow = {
  id: string;
  name: string;
  description: string | null;
  start_date: string;
  end_date: string;
  status: ChallengeStatus;
  participants: { id: string; athlete_id: string; full_name: string }[];
};

const EMPTY = { name: "", description: "", start_date: "", end_date: "" };

export function AdminChallenges({ challenges, athletes }: { challenges: ChallengeAdminRow[]; athletes: { id: string; full_name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);

  const create = async () => {
    if (!form.name.trim() || !form.start_date || !form.end_date) {
      toast.error("Nombre y fechas son obligatorios");
      return;
    }
    if (form.end_date < form.start_date) {
      toast.error("La fecha final debe ser posterior a la inicial");
      return;
    }
    setSaving(true);
    const { error } = await createClient().from("challenges").insert({
      name: form.name.trim(),
      description: form.description.trim() || null,
      start_date: form.start_date,
      end_date: form.end_date,
      status: "draft",
    });
    if (error) toast.error("No se pudo crear el reto", { description: error.message });
    else {
      toast.success("Reto creado");
      setOpen(false);
      setForm(EMPTY);
      router.refresh();
    }
    setSaving(false);
  };

  const setStatus = async (id: string, status: ChallengeStatus) => {
    setBusyId(id);
    const { error } = await createClient().from("challenges").update({ status }).eq("id", id);
    if (error) toast.error("No se pudo cambiar el estado", { description: error.message });
    else router.refresh();
    setBusyId(null);
  };

  const remove = async (challenge: ChallengeAdminRow) => {
    if (!window.confirm("¿Eliminar el reto \"" + challenge.name + "\"? Se perderán sus inscripciones.")) return;
    setBusyId(challenge.id);
    const { error } = await createClient().from("challenges").delete().eq("id", challenge.id);
    if (error) toast.error("No se pudo eliminar el reto", { description: error.message });
    else router.refresh();
    setBusyId(null);
  };

  const addParticipant = async (challengeId: string, athleteId: string) => {
    const { error } = await createClient().from("challenge_participants").insert({ challenge_id: challengeId, athlete_id: athleteId });
    if (error) toast.error("No se pudo inscribir al atleta", { description: error.code === "23505" ? "Ya está inscrito en este reto." : error.message });
    else {
      toast.success("Atleta inscrito");
      router.refresh();
    }
  };

  const removeParticipant = async (id: string) => {
    const { error } = await createClient().from("challenge_participants").delete().eq("id", id);
    if (error) toast.error("No se pudo quitar al atleta", { description: error.message });
    else router.refresh();
  };

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="font-display text-2xl tracking-wide">RETOS DE MEDIDAS</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="bg-red-600 hover:bg-red-700"><Plus className="mr-2 h-4 w-4" /> Nuevo reto</Button>
          </DialogTrigger>
          <DialogContent className="border-neutral-800 bg-neutral-950">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl tracking-wide">NUEVO RETO</DialogTitle>
              <DialogDescription>Los atletas registran medidas durante el reto.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="ch-name">Nombre</Label>
                <Input id="ch-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="bg-black" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ch-desc">Descripción (opcional)</Label>
                <Textarea id="ch-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="bg-black" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="ch-start">Inicio</Label>
                  <Input id="ch-start" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="bg-black" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="ch-end">Fin</Label>
                  <Input id="ch-end" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="bg-black" />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={create} disabled={saving} className="w-full bg-red-600 hover:bg-red-700">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Crear reto
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="space-y-4">
        {challenges.length === 0 ? <p className="text-sm text-neutral-500">Aún no hay retos. Crea el primero.</p> : null}
        {challenges.map((challenge) => {
          const available = athletes.filter((a) => !challenge.participants.some((p) => p.athlete_id === a.id));
          return (
            <div key={challenge.id} className="space-y-3 rounded-lg border border-neutral-800 bg-black/40 p-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{challenge.name}</p>
                  <p className="text-[11px] text-neutral-500">{formatDate(challenge.start_date)} – {formatDate(challenge.end_date)} · {challenge.participants.length} inscritos</p>
                  {challenge.description ? <p className="mt-1 text-[11px] text-neutral-400">{challenge.description}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={challenge.status}
                    disabled={busyId === challenge.id}
                    onChange={(e) => setStatus(challenge.id, e.target.value as ChallengeStatus)}
                    className="h-8 rounded-md border border-neutral-800 bg-black px-2 text-xs"
                  >
                    {(Object.keys(CHALLENGE_STATUS_LABELS) as ChallengeStatus[]).map((s) => (
                      <option key={s} value={s}>{CHALLENGE_STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                  <button type="button" onClick={() => remove(challenge)} disabled={busyId === challenge.id} className="text-neutral-500 hover:text-red-400" aria-label="Eliminar reto">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="space-y-2 border-t border-neutral-800 pt-3">
                {challenge.participants.map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-xs">
                    <span>{p.full_name}</span>
                    <button type="button" onClick={() => removeParticipant(p.id)} className="text-neutral-500 hover:text-red-400" aria-label="Quitar del reto">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {available.length ? (
                  <select
                    className="h-9 w-full rounded-md border border-neutral-800 bg-black px-2 text-xs"
                    value=""
                    onChange={(e) => e.target.value && addParticipant(challenge.id, e.target.value)}
                  >
                    <option value="">+ Inscribir atleta…</option>
                    {available.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
                  </select>
                ) : null}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
