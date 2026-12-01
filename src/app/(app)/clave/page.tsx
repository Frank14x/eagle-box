import { ChangePasswordForm } from "@/components/auth/change-password-form";

export const metadata = { title: "Cambiar contraseña" };

export default function ChangePasswordPage() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">Seguridad de la cuenta</p>
        <h1 className="mt-1 font-display text-4xl tracking-wide">CAMBIAR <span className="text-red-500">CONTRASEÑA</span></h1>
        <p className="mt-2 text-sm text-neutral-400">Actualiza la contraseña de tu cuenta. Usa al menos 8 caracteres.</p>
      </div>
      <ChangePasswordForm />
    </div>
  );
}
