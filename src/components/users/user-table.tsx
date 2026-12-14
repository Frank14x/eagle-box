"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, Lock, LockOpen, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/membership";
import type { user_role } from "@/lib/types";

export type UserRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: user_role;
  box_approved: boolean;
  blocked: boolean;
  created_at: string;
};

export type ReassignOption = { id: string; full_name: string; role: user_role };

const ROLE_LABELS: Record<user_role, string> = { admin: "Admin", coach: "Coach", atleta: "Atleta" };

export function UserTable({
  users,
  currentUserId,
  canManageUsers,
  planCountByCoach,
  reassignOptions,
}: {
  users: UserRow[];
  currentUserId: string;
  canManageUsers: boolean;
  planCountByCoach: Record<string, number>;
  reassignOptions: ReassignOption[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { full_name: string; phone: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const [passwordTarget, setPasswordTarget] = useState<UserRow | null>(null);
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [reassignId, setReassignId] = useState("");

  const filtered = users.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return u.full_name.toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q);
  });

  const draftOf = (u: UserRow) => drafts[u.id] || { full_name: u.full_name, phone: u.phone || "" };
  const setDraft = (u: UserRow, patch: Partial<{ full_name: string; phone: string }>) =>
    setDrafts((prev) => ({ ...prev, [u.id]: { ...draftOf(u), ...patch } }));

  const saveProfile = async (u: UserRow) => {
    const draft = draftOf(u);
    if (!draft.full_name.trim()) {
      toast.error("El nombre no puede estar vacío");
      return;
    }
    setSavingId(u.id);
    const { error } = await createClient()
      .from("profiles")
      .update({ full_name: draft.full_name.trim(), phone: draft.phone.trim() || null })
      .eq("id", u.id);
    if (error) toast.error("No se pudo guardar", { description: error.message });
    else {
      toast.success("Usuario actualizado");
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[u.id];
        return next;
      });
      router.refresh();
    }
    setSavingId(null);
  };

  const changeRole = async (u: UserRow, role: user_role) => {
    if (!canManageUsers) {
      toast.error("Solo un admin puede cambiar roles");
      return;
    }
    if (u.id === currentUserId) {
      toast.error("No puedes cambiar tu propio rol");
      return;
    }
    if (role === u.role) return;
    if (!window.confirm("¿Cambiar el rol de " + u.full_name + " a " + ROLE_LABELS[role] + "?")) return;
    setSavingId(u.id);
    const { error } = await createClient().from("profiles").update({ role }).eq("id", u.id);
    if (error) toast.error("No se pudo cambiar el rol", { description: error.message });
    else {
      toast.success("Rol actualizado");
      router.refresh();
    }
    setSavingId(null);
  };

  const approve = async (u: UserRow) => {
    setSavingId(u.id);
    const { error } = await createClient().rpc("approve_box_member", { p_user_id: u.id });
    if (error) toast.error("No se pudo aprobar el acceso", { description: error.message });
    else {
      toast.success("Acceso aprobado", { description: u.full_name + " ya puede entrar al box." });
      router.refresh();
    }
    setSavingId(null);
  };

  const toggleBlock = async (u: UserRow) => {
    const action = u.blocked ? "desbloquear" : "bloquear";
    if (!window.confirm("¿Seguro que quieres " + action + " a " + u.full_name + "?")) return;
    setSavingId(u.id);
    try {
      const response = await fetch("/api/admin/users/" + u.id + "/block", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ blocked: !u.blocked }),
      });
      const result = await response.json();
      if (!response.ok) toast.error("No se pudo " + action, { description: result.error || "Intenta de nuevo." });
      else {
        toast.success(u.blocked ? "Usuario desbloqueado" : "Usuario bloqueado", { description: result.auditWarning || undefined });
        router.refresh();
      }
    } catch {
      toast.error("No se pudo conectar con el servidor");
    }
    setSavingId(null);
  };

  const openPassword = (u: UserRow) => {
    setPasswordTarget(u);
    setPassword("");
    setPasswordConfirm("");
  };

  const submitPassword = async () => {
    if (!passwordTarget) return;
    if (password.length < 8) {
      toast.error("La contraseña debe tener al menos 8 caracteres");
      return;
    }
    if (password !== passwordConfirm) {
      toast.error("Las contraseñas no coinciden");
      return;
    }
    setSavingId(passwordTarget.id);
    try {
      const response = await fetch("/api/admin/users/" + passwordTarget.id + "/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) toast.error("No se pudo cambiar la contraseña", { description: result.error || "Intenta de nuevo." });
      else {
        toast.success("Contraseña actualizada", { description: result.auditWarning || "Comunícasela a " + passwordTarget.full_name + " por un canal privado." });
        setPasswordTarget(null);
        setPassword("");
        setPasswordConfirm("");
      }
    } catch {
      toast.error("No se pudo conectar con el servidor");
    }
    setSavingId(null);
  };

  const openDelete = (u: UserRow) => {
    setDeleteTarget(u);
    setDeleteConfirm("");
    setReassignId(reassignOptions.find((option) => option.id !== u.id)?.id || "");
  };

  const submitDelete = async () => {
    if (!deleteTarget) return;
    if (deleteConfirm.trim().toLowerCase() !== deleteTarget.full_name.trim().toLowerCase()) {
      toast.error("Escribe el nombre exacto del usuario para confirmar");
      return;
    }
    setSavingId(deleteTarget.id);
    try {
      const response = await fetch("/api/admin/users/" + deleteTarget.id, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reassign_coach_id: reassignId || null }),
      });
      const result = await response.json();
      if (!response.ok) toast.error("No se pudo eliminar el usuario", { description: result.error || "Intenta de nuevo." });
      else {
        toast.success("Usuario eliminado", {
          description: result.auditWarning || (result.reassigned ? result.reassigned + " planes reasignados." : undefined),
        });
        setDeleteTarget(null);
        router.refresh();
      }
    } catch {
      toast.error("No se pudo conectar con el servidor");
    }
    setSavingId(null);
  };

  const pendingPlans = deleteTarget ? planCountByCoach[deleteTarget.id] || 0 : 0;

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="font-display text-2xl tracking-wide">USUARIOS ({users.length})</CardTitle>
        <Input placeholder="Buscar por nombre o correo" value={query} onChange={(e) => setQuery(e.target.value)} className="h-9 w-full max-w-xs bg-black sm:w-64" />
      </CardHeader>
      <CardContent className="space-y-3">
        {filtered.length === 0 ? <p className="text-sm text-neutral-500">Sin resultados.</p> : null}
        {filtered.map((u) => {
          const draft = draftOf(u);
          const dirty = draft.full_name !== u.full_name || draft.phone !== (u.phone || "");
          const isSelf = u.id === currentUserId;
          return (
            <div key={u.id} className="grid gap-3 rounded-lg border border-neutral-800 bg-black/40 p-3 lg:grid-cols-[1.2fr_0.9fr_0.7fr_0.7fr] lg:items-start">
              <div className="space-y-2">
                <Input value={draft.full_name} disabled={!canManageUsers} onChange={(e) => setDraft(u, { full_name: e.target.value })} className="h-9 bg-black text-sm" aria-label="Nombre" />
                <p className="text-[11px] text-neutral-500">{u.email || "Sin correo"} · desde {formatDate(u.created_at.slice(0, 10))}</p>
              </div>
              <Input value={draft.phone} disabled={!canManageUsers} onChange={(e) => setDraft(u, { phone: e.target.value })} placeholder="Teléfono" className="h-9 bg-black text-sm" aria-label="Teléfono" />
              <div className="space-y-1.5">
                <select
                  value={u.role}
                  disabled={!canManageUsers || isSelf || savingId === u.id}
                  onChange={(e) => changeRole(u, e.target.value as user_role)}
                  className="h-9 w-full rounded-md border border-neutral-800 bg-black px-2 text-xs disabled:opacity-50"
                  aria-label="Rol"
                >
                  {(Object.keys(ROLE_LABELS) as user_role[]).map((r) => (
                    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                  ))}
                </select>
                <div className="flex flex-wrap items-center gap-1.5">
                  {u.blocked ? (
                    <span className="inline-flex rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] text-red-300">Bloqueado</span>
                  ) : u.box_approved ? (
                    <span className="inline-flex rounded-full border border-green-500/30 bg-green-500/10 px-2 py-0.5 text-[10px] text-green-300">Aprobado</span>
                  ) : (
                    <span className="inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">Pendiente</span>
                  )}
                  {isSelf ? <span className="text-[10px] text-neutral-600">Tu cuenta</span> : null}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 lg:justify-end">
                {canManageUsers && dirty ? (
                  <Button size="sm" disabled={savingId === u.id} onClick={() => saveProfile(u)} className="bg-red-600 hover:bg-red-700">
                    {savingId === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar"}
                  </Button>
                ) : null}
                {!u.box_approved && u.role === "atleta" ? (
                  <Button size="sm" disabled={savingId === u.id} onClick={() => approve(u)} className="bg-green-700 hover:bg-green-600">
                    {savingId === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aprobar"}
                  </Button>
                ) : null}
                {canManageUsers ? (
                  <Button size="sm" variant="outline" disabled={savingId === u.id} onClick={() => openPassword(u)} className="border-neutral-700">
                    <KeyRound className="mr-1 h-3.5 w-3.5" /> Clave
                  </Button>
                ) : null}
                {canManageUsers && !isSelf ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={savingId === u.id}
                      onClick={() => toggleBlock(u)}
                      className={u.blocked ? "border-green-800 text-green-400 hover:bg-green-950" : "border-amber-800 text-amber-400 hover:bg-amber-950"}
                    >
                      {savingId === u.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : u.blocked ? <><LockOpen className="mr-1 h-3.5 w-3.5" /> Desbloquear</> : <><Lock className="mr-1 h-3.5 w-3.5" /> Bloquear</>}
                    </Button>
                    <Button size="sm" variant="outline" disabled={savingId === u.id} onClick={() => openDelete(u)} className="border-red-900 text-red-400 hover:bg-red-950" aria-label={"Eliminar " + u.full_name}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
      </CardContent>

      <Dialog open={Boolean(passwordTarget)} onOpenChange={(open) => !open && setPasswordTarget(null)}>
        <DialogContent className="border-neutral-800 bg-neutral-950">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl tracking-wide">CAMBIAR CONTRASEÑA</DialogTitle>
            <DialogDescription>
              Escribe la nueva clave de {passwordTarget?.full_name}. Compártela por un canal privado.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">Nueva contraseña</Label>
              <Input id="new-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className="bg-black" />
              <p className="text-[11px] text-neutral-500">Mínimo 8 caracteres.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Repetir contraseña</Label>
              <Input id="confirm-password" type="password" value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} autoComplete="new-password" className="bg-black" />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={submitPassword} disabled={savingId === passwordTarget?.id} className="w-full bg-red-600 hover:bg-red-700">
              {savingId === passwordTarget?.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Guardar contraseña
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="border-neutral-800 bg-neutral-950">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl tracking-wide">ELIMINAR USUARIO</DialogTitle>
            <DialogDescription>
              Esta acción es permanente. Se borrarán su cuenta, pagos, asistencias, medidas y RMs.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <p className="rounded-lg border border-red-900/50 bg-red-950/20 px-3 py-2 text-xs text-red-200">
              Si solo quieres quitarle el acceso, usa <strong>Bloquear</strong>.
            </p>
            {pendingPlans > 0 ? (
              <div className="space-y-2">
                <Label>Reasignar sus {pendingPlans} planes a</Label>
                <select
                  value={reassignId}
                  onChange={(e) => setReassignId(e.target.value)}
                  className="h-10 w-full rounded-md border border-neutral-800 bg-black px-3 text-sm"
                >
                  <option value="">Selecciona un coach o admin…</option>
                  {reassignOptions.filter((option) => option.id !== deleteTarget?.id).map((option) => (
                    <option key={option.id} value={option.id}>{option.full_name} · {ROLE_LABELS[option.role]}</option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="delete-confirm">Escribe <span className="text-white">{deleteTarget?.full_name}</span> para confirmar</Label>
              <Input id="delete-confirm" value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} className="bg-black" />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={submitDelete} disabled={savingId === deleteTarget?.id} className="w-full bg-red-700 hover:bg-red-600">
              {savingId === deleteTarget?.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />} Eliminar definitivamente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
