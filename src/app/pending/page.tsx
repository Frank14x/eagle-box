"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clock3, LogOut, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export default function PendingApprovalPage() {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  const signOut = async () => {
    setLeaving(true);
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-5 py-10 text-white">
      <section className="w-full max-w-lg rounded-2xl border border-neutral-800 bg-neutral-950 p-7 text-center shadow-2xl sm:p-10">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10">
          <Clock3 className="h-8 w-8 text-amber-400" />
        </div>
        <p className="font-display text-3xl tracking-wide">EAGLE <span className="text-red-500">BOX</span></p>
        <h1 className="mt-5 font-display text-4xl tracking-wide">CUENTA EN REVISIÓN</h1>
        <p className="mt-3 text-sm leading-6 text-neutral-400">
          Tu correo está confirmado. Un coach o administrador debe aprobar tu ingreso al box. Te daremos acceso a la app cuando validen tu solicitud.
        </p>
        <p className="mt-4 rounded-lg border border-neutral-800 bg-black/50 px-4 py-3 text-xs text-neutral-500">
          Mientras tanto, esta es la única pantalla disponible para tu cuenta.
        </p>
        <Button onClick={signOut} disabled={leaving} variant="outline" className="mt-6 border-neutral-700">
          {leaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
          Cerrar sesión
        </Button>
      </section>
    </main>
  );
}
