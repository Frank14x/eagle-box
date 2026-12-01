"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function CopyButton({
  text,
  label,
  withLabel = false,
  className,
}: {
  text: string;
  label: string;
  withLabel?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("No se pudo copiar", { description: "Copia el dato manualmente." });
    }
  };

  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={"Copiar " + label}
      title={"Copiar " + label}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-md border border-neutral-800 px-1.5 py-1 text-[10px] text-neutral-400 hover:border-red-600 hover:text-white",
        copied && "border-green-600 text-green-400",
        className
      )}
    >
      <Icon className="h-3 w-3" />
      {withLabel ? (copied ? "Copiado" : label) : null}
    </button>
  );
}
