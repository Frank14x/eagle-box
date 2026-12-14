"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AdminAuditRow } from "@/lib/admin-operations";

const ACTION_LABELS: Record<string, string> = {
  user_role_changed: "Cambio de rol",
  user_blocked: "Usuario bloqueado",
  user_unblocked: "Usuario desbloqueado",
  user_approved: "Acceso aprobado",
  user_unapproved: "Acceso retirado",
  user_profile_updated: "Perfil editado",
  user_invited: "Usuario invitado",
  user_deleted: "Usuario eliminado",
  user_password_changed: "Contraseña restablecida",
  payment_reported: "Pago reportado",
  manual_payment_registered: "Pago manual registrado",
  payment_approved: "Pago aprobado",
  payment_rejected: "Pago rechazado",
  membership_created: "Membresía creada",
  membership_updated: "Membresía ajustada",
  membership_expiry_notice_sent: "Aviso de vencimiento enviado",
};

function detailsText(details: Record<string, unknown>) {
  return Object.entries(details)
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([key, value]) => key.replaceAll("_", " ") + ": " + String(value))
    .join(" · ");
}

export function AuditTable({ rows }: { rows: AdminAuditRow[] }) {
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("all");
  const actions = Array.from(new Set(rows.map((row) => row.action))).sort();
  const filtered = useMemo(() => rows.filter((row) => {
    if (action !== "all" && row.action !== action) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [
      row.actor_name,
      row.target_name,
      row.target_user_id,
      row.entity_type,
      row.action,
      detailsText(row.details || {}),
    ].some((value) => (value || "").toLowerCase().includes(q));
  }), [rows, query, action]);

  return (
    <Card className="border-neutral-900 bg-neutral-950">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="font-display text-2xl tracking-wide">EVENTOS ({filtered.length})</CardTitle>
        <div className="flex w-full gap-2 sm:w-auto">
          <Input placeholder="Buscar acción, admin o usuario" value={query} onChange={(e) => setQuery(e.target.value)} className="h-9 bg-black sm:w-64" />
          <select value={action} onChange={(e) => setAction(e.target.value)} aria-label="Filtrar por acción" className="h-9 max-w-44 rounded-md border border-neutral-800 bg-black px-2 text-xs">
            <option value="all">Todas las acciones</option>
            {actions.map((item) => <option key={item} value={item}>{ACTION_LABELS[item] || item}</option>)}
          </select>
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500">No hay eventos que coincidan.</p>
        ) : (
          <div className="divide-y divide-neutral-900">
            {filtered.map((row) => (
              <article key={row.id} className="space-y-1 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{ACTION_LABELS[row.action] || row.action}</p>
                  <time className="text-[11px] text-neutral-500">
                    {new Date(row.created_at).toLocaleString("es-VE", { dateStyle: "medium", timeStyle: "short" })}
                  </time>
                </div>
                <p className="text-xs text-neutral-400">
                  Por <span className="text-neutral-200">{row.actor_name || "Sistema"}</span>
                  {row.target_name ? <> · A <span className="text-neutral-200">{row.target_name}</span></> : null}
                </p>
                {detailsText(row.details || {}) ? <p className="break-words text-[11px] text-neutral-600">{detailsText(row.details || {})}</p> : null}
              </article>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
