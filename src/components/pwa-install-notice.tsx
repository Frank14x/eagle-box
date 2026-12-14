"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { isIosDevice, isStandaloneMode, shouldOfferPwaInstall } from "@/lib/pwa";

type InstallChoice = { outcome: "accepted" | "dismissed"; platform: string };
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
};

const NOTICE_KEY = "eaglebox-install-notice-shown";

export function PwaInstallNotice() {
  const pathname = usePathname();
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone = () =>
      isStandaloneMode(
        window.matchMedia("(display-mode: standalone)").matches,
        Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
      );
    setInstalled(standalone());

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredPrompt.current = event as BeforeInstallPromptEvent;
      setCanInstall(true);
    };
    const onInstalled = () => {
      deferredPrompt.current = null;
      setCanInstall(false);
      setInstalled(true);
      sessionStorage.removeItem(NOTICE_KEY);
      toast.success("Eagle Box quedó instalada");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    const supabase = createClient();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") sessionStorage.removeItem(NOTICE_KEY);
    });
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!shouldOfferPwaInstall(pathname || "/", installed)) return;
    if (sessionStorage.getItem(NOTICE_KEY)) return;

    if (canInstall && deferredPrompt.current) {
      sessionStorage.setItem(NOTICE_KEY, "1");
      toast("Instala Eagle Box", {
        description: "Añade la app a tu dispositivo para abrirla rápidamente desde tu pantalla de inicio.",
        duration: 15000,
        action: {
          label: "Instalar",
          onClick: async () => {
            const promptEvent = deferredPrompt.current;
            if (!promptEvent) return;
            await promptEvent.prompt();
            const choice = await promptEvent.userChoice;
            deferredPrompt.current = null;
            setCanInstall(false);
            if (choice.outcome === "accepted") toast.success("Eagle Box quedó instalada");
          },
        },
      });
      return;
    }

    if (isIosDevice(navigator.userAgent) && /safari/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent)) {
      sessionStorage.setItem(NOTICE_KEY, "1");
      toast.info("Instala Eagle Box", {
        description: "En Safari, toca Compartir y elige «Añadir a pantalla de inicio».",
        duration: 15000,
      });
    }
  }, [pathname, installed, canInstall]);

  return null;
}
