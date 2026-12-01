"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { WEEKDAYS, WORKING_WEEKDAYS, formatDays, formatHour, toMinutes, type GroupRow, type MemberRow } from "@/lib/attendance";

type Option = { id: string; full_name: string; role?: string };
type DisciplineOption = { id: string; name: string; color: string };

type GroupForm = {
  discipline_id: string;
  coach_id: string;
  weekdays: number[];
  start_time: string;
  end_time: string;
  capacity: string;
};

export function AdminGroups({
  groups,
  members,
  disciplines,
  coaches,
  athletes,
}: {
  groups: GroupRow[];
  members: MemberRow[];
  disciplines: DisciplineOption[];
  coaches: Option[];
  athletes: Option[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [form, setForm] = useState<GroupForm>(emptyForm(disciplines));

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm(disciplines));
    setOpen(true);
  };

  const openEdit = (group: GroupRow) => {
    setEditingId(group.id);
    setForm({
      discipline_id: group.discipline_id,
      coach_id: group.coach_id || "none",
      weekdays: group.weekdays,
      start_time: formatHour(group.start_time),
      end_time: formatHour(group.end_time),
      capacity: String(group.capacity),
    });
    setOpen(true);
  };

  const saveGroup = async () => {
    if (!form.discipline_id) {
      toast.error("Selecciona una disciplina");
      return;
    }
    if (form.weekdays.length === 0) {
      toast.error("Selecciona al menos un día");
      return;
    }
    if (toMinutes(form.end_time) <= toMinutes(form.start_time)) {
      toast.error("La hora de fin debe ser posterior a la de inicio");
      return;
    }
    const values = {
      discipline_id: form.discipline_id,
      coach_id: form.coach_id === "none" ? null : form.coach_id,
      weekdays: [...form.weekdays].sort((a, b) => a - b),
      start_time: form.start_time,
      end_time: form.end_time,
      capacity: Number(form.capacity),
    };
    setSaving(true);
    const supabase = createClient();
    const { error } = editingId
      ? await supabase.from("time_groups").update(values).eq("id", editingId)
      : await supabase.from("time_groups").insert({ ...values, active: true });
    if (error) toast.error("No se pudo guardar el grupo", { description: error.message });
    else {
      toast.success(editingId ? "Grupo actualizado" : "Grupo creado");
      setOpen(false);
      router.refresh();
    }
    setSaving(false);
  };

  const deleteGroup = async (group: GroupRow) => {
    if (!window.confirm("¿Eliminar el grupo de " + (group.disciplines?.name || "clase") + " (" + formatDays(group.weekdays) + " " + formatHour(group.start_time) + ")? Se borrarán sus inscripciones y asistencias.")) return;
    setBusyId(group.id);
    const { error } = await createClient().from("time_groups").delete().eq("id", group.id);
    if (error) toast.error("No se pudo eliminar el grupo", { description: error.message });
    else {
      toast.success("Grupo eliminado");
      router.refresh();
    }
    setBusyId(null);
  };

  const toggleActive = async (group: GroupRow) => {
    setBusyId(group.id);
    const { error } = await createClient().from("time_groups").update({ active: !group.active }).eq("id", group.id);
    if (error) toast.error("No se pudo actualizar el grupo", { description: error.message });
    else router.refresh();
    setBusyId(null);
  };

  const addMember = async (group: GroupRow, athleteId: string) => {
    const count = members.filter((m) => m.group_id === group.id).length;
    if (count >= group.capacity) {
      toast.error("El grupo está lleno");
      return;
    }
    const { error } = await createClient().from("group_members").insert({ group_id: group.id, athlete_id: athleteId });
    if (error) toast.error("No se pudo inscribir al atleta", { description: error.message });
    else {
      toast.success("Atleta inscrito");
      router.refresh();
    }
  };

  const removeMember = async (member: MemberRow) => {
    const { error } = await createClient().from("group_members").delete().eq("id", member.id);
    if (error) toast.error("No se pudo quitar al atleta", { description: error.message });
    else router.refresh();
  };

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="font-display text-2xl tracking-wide">GRUPOS POR HORARIO</CardTitle>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" onClick={openNew} className="bg-red-600 hover:bg-red-700"><Plus className="mr-2 h-4 w-4" /> Nuevo grupo</Button>
          </DialogTrigger>
          <DialogContent className="border-neutral-800 bg-neutral-950">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl tracking-wide">{editingId ? "EDITAR GRUPO" : "NUEVO GRUPO"}</DialogTitle>
              <DialogDescription>Define disciplina, día, horario y cupo.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Disciplina</Label>
                <Select value={form.discipline_id} onValueChange={(v) => setForm({ ...form, discipline_id: v })}>
                  <SelectTrigger className="bg-black"><SelectValue placeholder="Selecciona" /></SelectTrigger>
                  <SelectContent>
                    {disciplines.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Coach</Label>
                <Select value={form.coach_id} onValueChange={(v) => setForm({ ...form, coach_id: v })}>
                  <SelectTrigger className="bg-black"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin coach</SelectItem>
                    {coaches.map((c) => <SelectItem key={c.id} value={c.id}>{c.full_name}{c.role === "admin" ? " · admin" : ""}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Días</Label>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAYS.map((label, index) => {
                    const selected = form.weekdays.includes(index);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            weekdays: selected ? form.weekdays.filter((d) => d !== index) : [...form.weekdays, index],
                          })
                        }
                        className={selected ? "rounded-md border border-red-500 bg-red-600/15 py-2 text-[11px] font-semibold text-white" : "rounded-md border border-neutral-800 bg-black py-2 text-[11px] text-neutral-500"}
                      >
                        {label.slice(0, 3)}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-neutral-500">Por defecto Lun a Vie. Un atleta inscrito asiste a esta hora cualquier día marcado.</p>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="group-start">Inicio</Label>
                  <Input id="group-start" type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} className="bg-black" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="group-end">Fin</Label>
                  <Input id="group-end" type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} className="bg-black" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="group-capacity">Cupo</Label>
                  <Input id="group-capacity" type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} className="bg-black" />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button onClick={saveGroup} disabled={saving} className="w-full bg-red-600 hover:bg-red-700">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} {editingId ? "Guardar cambios" : "Crear grupo"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="space-y-3">
        {groups.length === 0 ? <p className="text-sm text-neutral-500">Aún no hay grupos. Crea el primero.</p> : null}
        {groups.map((group) => {
          const groupMembers = members.filter((m) => m.group_id === group.id);
          const available = athletes.filter((a) => !groupMembers.some((m) => m.athlete_id === a.id));
          return (
            <div key={group.id} className="rounded-lg border border-neutral-800 bg-black/40 p-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: group.disciplines?.color || "#FF0000" }} />
                    {group.disciplines?.name || "Disciplina"}
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    {formatDays(group.weekdays)} · {formatHour(group.start_time)} – {formatHour(group.end_time)} · Coach: {group.profiles?.full_name || "Sin asignar"}
                  </p>
                  <p className="text-[11px] text-neutral-500">{groupMembers.length}/{group.capacity} atletas</p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                    <input type="checkbox" checked={group.active} disabled={busyId === group.id} onChange={() => toggleActive(group)} className="accent-red-600" />
                    Activo
                  </label>
                  <button type="button" onClick={() => openEdit(group)} className="text-neutral-500 hover:text-white" aria-label="Editar grupo">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => deleteGroup(group)} disabled={busyId === group.id} className="text-neutral-500 hover:text-red-400" aria-label="Eliminar grupo">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="mt-3 space-y-2 border-t border-neutral-800 pt-3">
                {groupMembers.map((member) => (
                  <div key={member.id} className="flex items-center justify-between text-xs">
                    <span>{member.full_name}</span>
                    <button type="button" onClick={() => removeMember(member)} className="text-neutral-500 hover:text-red-400" aria-label="Quitar atleta">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {available.length ? (
                  <select
                    className="h-9 w-full rounded-md border border-neutral-800 bg-black px-2 text-xs"
                    value=""
                    onChange={(e) => e.target.value && addMember(group, e.target.value)}
                  >
                    <option value="">+ Agregar atleta…</option>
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

function emptyForm(disciplines: DisciplineOption[]): GroupForm {
  return {
    discipline_id: disciplines[0]?.id || "",
    coach_id: "none",
    weekdays: WORKING_WEEKDAYS,
    start_time: "06:00",
    end_time: "07:00",
    capacity: "12",
  };
}
