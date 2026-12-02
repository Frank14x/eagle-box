import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata = { title: "Crear cuenta" };

export default function RegistroPage() {
  return (
    <main className="flex min-h-screen flex-col bg-black">
      <header className="border-b border-neutral-900 px-6 py-5">
        <Link href="/" className="font-display text-3xl tracking-wide">
          EAGLE <span className="text-red-500">BOX</span>
        </Link>
      </header>
      <section className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">
          <h1 className="font-display text-5xl tracking-wide">
            ÚNETE AL <span className="text-red-500">BOX</span>
          </h1>
          <p className="mb-8 mt-2 text-sm text-neutral-400">
            Crea tu cuenta de atleta. Después, un admin o coach aprobará tu acceso al box.
          </p>
          <RegisterForm />
        </div>
      </section>
    </main>
  );
}
