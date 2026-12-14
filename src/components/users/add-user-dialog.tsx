"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { user_role } from "@/lib/types";

export function AddUserDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", role: "atleta" as user_role });

  const submit = async () => {
    if (!form.full_name.trim() || !form.email.trim()) {
      toast.error("Nombre y correo son obligatorios");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) {
        toast.error("No se pudo invitar al usuario", { description: result.error || "Intenta de nuevo." });
      } else {
        toast.success("Invitación enviada", { description: result.auditWarning || "Se envió un correo a " + result.email });
        setForm({ full_name: "", email: "", phone: "", role: "atleta" });
        setOpen(false);
        router.refresh();
      }
    } catch {
      toast.error("No se pudo conectar con el servidor");
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button className="bg-red-600 hover:bg-red-700"><UserPlus className="mr-2 h-4 w-4" /> Agregar usuario</Button></DialogTrigger>
      <DialogContent className="border-neutral-800 bg-neutral-950">
        <DialogHeader><DialogTitle className="font-display text-2xl tracking-wide">INVITAR USUARIO</DialogTitle><DialogDescription>Le llegará un correo para activar su cuenta. El usuario agregado por admin queda aprobado para entrar al box.</DialogDescription></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2"><Label htmlFor="invite-name">Nombre</Label><Input id="invite-name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="bg-black" /></div>
          <div className="space-y-2"><Label htmlFor="invite-email">Correo</Label><Input id="invite-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="bg-black" /></div>
          <div className="space-y-2"><Label htmlFor="invite-phone">Teléfono (opcional)</Label><Input id="invite-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="bg-black" /></div>
          <div className="space-y-2"><Label htmlFor="invite-role">Rol</Label><select id="invite-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as user_role })} className="h-10 w-full rounded-md border border-neutral-800 bg-black px-3 text-sm"><option value="atleta">Atleta</option><option value="coach">Coach</option><option value="admin">Admin</option></select></div>
        </div>
        <DialogFooter><Button onClick={submit} disabled={saving} className="w-full bg-red-600 hover:bg-red-700">{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}Enviar invitación</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
