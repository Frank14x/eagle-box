"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

const schema = z.object({
  full_name: z.string().min(2, "Escribe tu nombre completo"),
  phone: z.string().optional(),
  email: z.string().email("Introduce un email válido"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
});
type Values = z.infer<typeof schema>;

export function RegisterForm() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: Values) => {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { full_name: values.full_name, phone: values.phone || null },
        emailRedirectTo: window.location.origin + "/auth/callback",
      },
    });
    if (error) {
      toast.error("No se pudo completar el registro", { description: error.message });
      return;
    }
    if (data.session) {
      toast.success("Cuenta creada", {
        description: "Tu acceso al box queda pendiente de aprobación por un admin o coach.",
      });
      router.push("/dashboard");
      router.refresh();
    } else {
      toast.error("Supabase todavía exige confirmar el correo", {
        description: "Desactiva Confirm email en Authentication → Sign In / Providers → Email para habilitar el registro directo.",
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="full_name">Nombre completo</Label>
        <Input id="full_name" placeholder="Ana García" {...register("full_name")} className="bg-neutral-950" />
        {errors.full_name && <p className="text-xs text-red-500">{errors.full_name.message}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Teléfono (opcional)</Label>
        <Input id="phone" type="tel" placeholder="+52 55 1234 5678" {...register("phone")} className="bg-neutral-950" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" placeholder="atleta@eaglebox.com" {...register("email")} className="bg-neutral-950" />
        {errors.email && <p className="text-xs text-red-500">{errors.email.message}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input id="password" type="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres" {...register("password")} className="bg-neutral-950" />
        {errors.password && <p className="text-xs text-red-500">{errors.password.message}</p>}
      </div>
      <Button type="submit" className="w-full bg-red-600 hover:bg-red-700" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        Crear cuenta de atleta
      </Button>
      <p className="text-center text-sm text-neutral-400">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-semibold text-red-500 hover:underline">
          Inicia sesión
        </Link>
      </p>
    </form>
  );
}
