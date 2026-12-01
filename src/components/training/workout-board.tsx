"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/membership";

export type WorkoutBoard = {
  id: string;
  workout_date: string;
  title: string;
  warmup: string | null;
  strength: string | null;
  wod_format: string | null;
  time_cap_minutes: number | null;
  wod: string | null;
  rx: string | null;
  scaled: string | null;
  accessories: string | null;
  cooldown: string | null;
  notes: string | null;
  status: "draft" | "active" | "completed";
};

type Draft = Omit<WorkoutBoard, "id" | "status">;
const FORMATS = ["AMRAP", "EMOM", "For Time", "Chipper", "Tabata", "Otro"];
function emptyDraft(): Draft {
  return {
    workout_date: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Caracas" }).format(new Date()),
    title: "", warmup: "", strength: "", wod_format: "AMRAP", time_cap_minutes: null,
    wod: "", rx: "", scaled: "", accessories: "", cooldown: "", notes: "",
  };
}
function asDraft(board: WorkoutBoard): Draft {
  return {
    workout_date: board.workout_date, title: board.title, warmup: board.warmup || "",
    strength: board.strength || "", wod_format: board.wod_format || "Otro",
    time_cap_minutes: board.time_cap_minutes, wod: board.wod || "", rx: board.rx || "",
    scaled: board.scaled || "", accessories: board.accessories || "",
    cooldown: board.cooldown || "", notes: board.notes || "",
  };
}

export function WorkoutBoardManager({ boards, coachId }: { boards: WorkoutBoard[]; coachId: string }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<WorkoutBoard | null>(null);
  const startCreate = () => { setEditing(null); setOpen(true); };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div><h2 className="font-display text-2xl tracking-wide">PIZARRA DEL BOX</h2><p className="text-xs text-neutral-500">Una sesión para todos los atletas.</p></div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button onClick={startCreate} className="bg-red-600 hover:bg-red-700"><Plus className="mr-2 h-4 w-4" /> Nueva sesión</Button></DialogTrigger>
          <BoardForm key={editing?.id || "new"} board={editing} coachId={coachId} onClose={() => setOpen(false)} />
        </Dialog>
      </div>
      {boards.length === 0 ? <p className="rounded-xl border border-neutral-900 bg-neutral-950 p-6 text-center text-sm text-neutral-500">Aún no hay sesiones en la pizarra.</p> : null}
      <div className="grid gap-5 lg:grid-cols-2">{boards.map((board) => (
        <Card key={board.id} className="border-neutral-900 bg-neutral-950">
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div><p className="flex items-center gap-2 text-xs text-neutral-500"><CalendarDays className="h-3.5 w-3.5" />{formatDate(board.workout_date)}</p><CardTitle className="mt-1 font-display text-2xl tracking-wide">{board.title.toUpperCase()}</CardTitle></div>
              <div className="flex items-center gap-2">
                <StatusPicker board={board} />
                <button type="button" onClick={() => { setEditing(board); setOpen(true); }} aria-label="Editar pizarra" className="text-neutral-500 hover:text-white"><Pencil className="h-4 w-4" /></button>
                <DeleteBoard board={board} />
              </div>
            </div>
          </CardHeader>
          <CardContent><BoardContent board={board} /></CardContent>
        </Card>
      ))}</div>
    </div>
  );
}

function BoardForm({ board, coachId, onClose }: { board: WorkoutBoard | null; coachId: string; onClose: () => void }) {
  const router = useRouter();
  const [form, setForm] = useState<Draft>(() => board ? asDraft(board) : emptyDraft());
  const [status, setStatus] = useState<WorkoutBoard["status"]>(board?.status || "draft");
  const [saving, setSaving] = useState(false);
  const patch = (p: Partial<Draft>) => setForm((v) => ({ ...v, ...p }));

  const submit = async () => {
    if (!form.workout_date || !form.title.trim() || !form.wod?.trim()) { toast.error("Fecha, título y contenido del WOD son obligatorios"); return; }
    setSaving(true);
    const values = {
      ...form, title: form.title.trim(), warmup: form.warmup?.trim() || null,
      strength: form.strength?.trim() || null, wod: form.wod.trim(),
      rx: form.rx?.trim() || null, scaled: form.scaled?.trim() || null,
      accessories: form.accessories?.trim() || null, cooldown: form.cooldown?.trim() || null,
      notes: form.notes?.trim() || null, status,
    };
    const db = createClient();
    const result = board
      ? await db.from("workout_boards").update(values).eq("id", board.id)
      : await db.from("workout_boards").insert({ ...values, created_by: coachId });
    if (result.error) toast.error("No se pudo guardar la pizarra", { description: result.error.code === "23505" ? "Ya existe una sesión para esa fecha. Edita la existente." : result.error.message });
    else { toast.success(status === "active" ? "Pizarra publicada" : "Borrador guardado"); onClose(); router.refresh(); }
    setSaving(false);
  };

  return (
    <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto border-neutral-800 bg-neutral-950">
      <DialogHeader><DialogTitle className="font-display text-2xl tracking-wide">{board ? "EDITAR PIZARRA" : "NUEVA SESIÓN"}</DialogTitle><DialogDescription>Organiza la clase para que todos la sigan desde la pizarra.</DialogDescription></DialogHeader>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha"><Input type="date" value={form.workout_date} onChange={(e) => patch({ workout_date: e.target.value })} className="bg-black" /></Field>
          <Field label="Título"><Input value={form.title} onChange={(e) => patch({ title: e.target.value })} placeholder="WOD del día" className="bg-black" /></Field>
        </div>
        <BoardField label="Calentamiento" value={form.warmup || ""} onChange={(v) => patch({ warmup: v })} placeholder="Movilidad, activación y duración…" />
        <BoardField label="Fuerza / Técnica" value={form.strength || ""} onChange={(v) => patch({ strength: v })} placeholder="Series, repeticiones y porcentajes…" />
        <section className="space-y-3 rounded-xl border border-red-900/40 bg-red-950/10 p-4">
          <h3 className="font-display text-xl tracking-wide text-red-400">WOD</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Formato"><select value={form.wod_format || "AMRAP"} onChange={(e) => patch({ wod_format: e.target.value })} className="h-10 w-full rounded-md border border-neutral-800 bg-black px-3 text-sm">{FORMATS.map((v) => <option key={v}>{v}</option>)}</select></Field>
            <Field label="Time cap (min)"><Input type="number" min={1} value={form.time_cap_minutes ?? ""} onChange={(e) => patch({ time_cap_minutes: e.target.value ? Number(e.target.value) : null })} placeholder="Opcional" className="bg-black" /></Field>
          </div>
          <BoardField label="Movimientos / estructura" value={form.wod || ""} onChange={(v) => patch({ wod: v })} placeholder={"Ej. 5 rondas:\n10 thrusters\n12 pull-ups"} />
          <div className="grid gap-3 sm:grid-cols-2">
            <BoardField label="RX" value={form.rx || ""} onChange={(v) => patch({ rx: v })} placeholder="Cargas y estándar RX…" />
            <BoardField label="Escalado" value={form.scaled || ""} onChange={(v) => patch({ scaled: v })} placeholder="Alternativas y cargas…" />
          </div>
        </section>
        <BoardField label="Accesorios" value={form.accessories || ""} onChange={(v) => patch({ accessories: v })} />
        <BoardField label="Enfriamiento / movilidad" value={form.cooldown || ""} onChange={(v) => patch({ cooldown: v })} />
        <BoardField label="Notas para la clase" value={form.notes || ""} onChange={(v) => patch({ notes: v })} />
        <Field label="Visibilidad"><select value={status} onChange={(e) => setStatus(e.target.value as WorkoutBoard["status"])} className="h-10 w-full rounded-md border border-neutral-800 bg-black px-3 text-sm"><option value="draft">Borrador — solo staff</option><option value="active">Publicada — visible a atletas</option><option value="completed">Finalizada</option></select></Field>
      </div>
      <DialogFooter><Button onClick={submit} disabled={saving} className="w-full bg-red-600 hover:bg-red-700">{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}{status === "active" ? "Guardar y publicar" : "Guardar"}</Button></DialogFooter>
    </DialogContent>
  );
}

function StatusPicker({ board }: { board: WorkoutBoard }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const change = async (status: WorkoutBoard["status"]) => {
    setBusy(true);
    const { error } = await createClient().from("workout_boards").update({ status }).eq("id", board.id);
    if (error) toast.error("No se pudo actualizar", { description: error.message });
    else router.refresh();
    setBusy(false);
  };
  return <select disabled={busy} value={board.status} onChange={(e) => change(e.target.value as WorkoutBoard["status"])} aria-label="Estado" className="h-8 rounded-md border border-neutral-800 bg-black px-2 text-[10px]">
    <option value="draft">Borrador</option><option value="active">Publicada</option><option value="completed">Finalizada</option>
  </select>;
}
function DeleteBoard({ board }: { board: WorkoutBoard }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    if (!window.confirm("¿Eliminar la pizarra del " + formatDate(board.workout_date) + "?")) return;
    setBusy(true);
    const { error } = await createClient().from("workout_boards").delete().eq("id", board.id);
    if (error) toast.error("No se pudo eliminar", { description: error.message });
    else { toast.success("Pizarra eliminada"); router.refresh(); }
    setBusy(false);
  };
  return <button type="button" onClick={remove} disabled={busy} aria-label="Eliminar pizarra" className="text-neutral-500 hover:text-red-400">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}</button>;
}

export function AthleteWorkoutBoards({ boards }: { boards: WorkoutBoard[] }) {
  return boards.length ? <div className="grid gap-5 lg:grid-cols-2">{boards.map((board) => (
    <Card key={board.id} className="border-neutral-900 bg-neutral-950"><CardHeader><p className="text-xs text-neutral-500">{formatDate(board.workout_date)}</p><CardTitle className="font-display text-2xl tracking-wide">{board.title.toUpperCase()}</CardTitle></CardHeader><CardContent><BoardContent board={board} /></CardContent></Card>
  ))}</div> : <p className="rounded-xl border border-neutral-900 bg-neutral-950 p-6 text-center text-sm text-neutral-500">El coach todavía no ha publicado sesiones.</p>;
}
function BoardContent({ board }: { board: WorkoutBoard }) {
  return <div className="space-y-4">
    <BoardSection title="Calentamiento" text={board.warmup} />
    <BoardSection title="Fuerza / Técnica" text={board.strength} />
    {(board.wod || board.rx || board.scaled) ? <section className="rounded-xl border border-red-900/30 bg-red-950/10 p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-display text-xl tracking-wide text-red-400">WOD</h3><span className="rounded-full border border-red-900/50 px-2.5 py-1 text-[10px] uppercase tracking-wider text-red-300">{[board.wod_format, board.time_cap_minutes ? board.time_cap_minutes + " min cap" : null].filter(Boolean).join(" · ") || "Entrenamiento"}</span></div>
      <BoardText text={board.wod} />
      <div className="mt-3 grid gap-2 sm:grid-cols-2">{board.rx ? <Prescription title="RX" text={board.rx} /> : null}{board.scaled ? <Prescription title="Escalado" text={board.scaled} /> : null}</div>
    </section> : null}
    <BoardSection title="Accesorios" text={board.accessories} />
    <BoardSection title="Enfriamiento / movilidad" text={board.cooldown} />
    <BoardSection title="Notas" text={board.notes} />
  </div>;
}
function BoardSection({ title, text }: { title: string; text: string | null }) {
  return text?.trim() ? <section><h3 className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-neutral-500">{title}</h3><BoardText text={text} /></section> : null;
}
function BoardText({ text }: { text: string | null }) { return text ? <p className="whitespace-pre-wrap text-sm leading-6 text-neutral-200">{text}</p> : null; }
function Prescription({ title, text }: { title: string; text: string }) { return <div className="rounded-lg border border-neutral-800 bg-black/50 p-3"><p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-neutral-500">{title}</p><BoardText text={text} /></div>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>; }
function BoardField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) { return <Field label={label}><Textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={3} className="resize-y bg-black" /></Field>; }
