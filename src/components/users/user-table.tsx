"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  created_at: string;
};

const ROLE_LABELS: Record<user_role, string> = { admin: "Admin", coach: "Coach", atleta: "Atleta" };

export function UserTable({ users, currentUserId, canManageUsers }: { users: UserRow[]; currentUserId: string; canManageUsers: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { full_name: string; phone: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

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

  const resetPassword = async (u: UserRow) => {
    if (!canManageUsers) return;
    if (!window.confirm(`¿Restablecer la contraseña de ${u.full_name}? La clave temporal será Eagle-box1.`)) return;
    setSavingId(u.id);
    try {
      const response = await fetch(`/api/admin/users/${u.id}/password`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) {
        toast.error("No se pudo restablecer la contraseña", { description: result.error || "Intenta de nuevo." });
      } else {
        toast.success("Contraseña restablecida", {
          description: `${u.full_name} puede ingresar con Eagle-box1. Debe cambiarla después de iniciar sesión.`,
        });
      }
    } catch {
      toast.error("No se pudo conectar con el servidor");
    }
    setSavingId(null);
  };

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
            <div key={u.id} className="grid gap-3 rounded-lg border border-neutral-800 bg-black/40 p-3 lg:grid-cols-[1.3fr_1fr_0.8fr_0.8fr_auto] lg:items-end">
              <div className="space-y-2">
                <Input value={draft.full_name} disabled={!canManageUsers} onChange={(e) => setDraft(u, { full_name: e.target.value })} className="h-9 bg-black text-sm" aria-label="Nombre" />
                <p className="text-[11px] text-neutral-500">{u.email || "Sin correo"} · desde {formatDate(u.created_at.slice(0, 10))}</p>
              </div>
              <Input value={draft.phone} disabled={!canManageUsers} onChange={(e) => setDraft(u, { phone: e.target.value })} placeholder="Teléfono" className="h-9 bg-black text-sm" aria-label="Teléfono" />
              <div>
                <span className={u.box_approved ? "inline-flex rounded-full border border-green-500/30 bg-green-500/10 px-2.5 py-1 text-xs text-green-300" : "inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300"}>
                  {u.box_approved ? "Aprobado" : "Pendiente"}
                </span>
              </div>
              <div>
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
                {isSelf ? <p className="mt-1 text-[10px] text-neutral-600">Tu cuenta</p> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {canManageUsers && dirty ? (
                  <Button size="sm" disabled={savingId === u.id} onClick={() => saveProfile(u)} className="bg-red-600 hover:bg-red-700">
                    {savingId === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar"}
                  </Button>
                ) : null}
                {canManageUsers ? (
                  <Button size="sm" variant="outline" disabled={savingId === u.id} onClick={() => resetPassword(u)} className="border-neutral-700">
                    {savingId === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <><KeyRound className="mr-1 h-3.5 w-3.5" />Restablecer clave</>}
                  </Button>
                ) : null}
                {!u.box_approved && u.role === "atleta" ? (
                  <Button size="sm" disabled={savingId === u.id} onClick={() => approve(u)} className="bg-green-700 hover:bg-green-600">
                    {savingId === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aprobar acceso"}
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
