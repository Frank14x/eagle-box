"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

export type NotificationItem = {
  id: string;
  title: string;
  body: string | null;
  created_at: string;
};

export function NotificationCard({ notifications, userId }: { notifications: NotificationItem[]; userId: string }) {
  const router = useRouter();
  const [items, setItems] = useState(notifications);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (items.length === 0) return null;

  const markRead = async (item: NotificationItem) => {
    setBusyId(item.id);
    const { error } = await createClient()
      .from("notifications")
      .update({ read: true })
      .eq("id", item.id)
      .eq("user_id", userId);
    if (error) {
      toast.error("No se pudo marcar el aviso como leído", { description: error.message });
    } else {
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      router.refresh();
    }
    setBusyId(null);
  };

  return (
    <Card className="border-amber-500/25 bg-neutral-950">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-display text-xl tracking-wide">
          <Bell className="h-4 w-4 text-amber-400" /> AVISOS DEL BOX
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-3 rounded-lg border border-neutral-800 bg-black/40 p-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-neutral-100">{item.title}</p>
              {item.body ? <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-neutral-400">{item.body}</p> : null}
              <p className="mt-1 text-[10px] text-neutral-600">{new Date(item.created_at).toLocaleDateString("es-VE")}</p>
            </div>
            <Button size="sm" variant="outline" aria-label="Marcar como leído" disabled={busyId === item.id} onClick={() => markRead(item)} className="shrink-0 border-neutral-700">
              {busyId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
