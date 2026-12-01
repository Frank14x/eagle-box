import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Iniciar sesión" };

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  return (
    <main className="flex min-h-screen bg-black">
      <section className="hidden w-1/2 flex-col justify-between bg-gradient-to-br from-red-700 via-red-900 to-black p-12 lg:flex">
        <Link href="/" className="font-display text-5xl tracking-wide">
          EAGLE <span className="text-white">BOX</span>
        </Link>
        <div>
          <p className="font-display text-7xl leading-none text-white">SIN</p>
          <p className="font-display text-7xl leading-none text-white">LÍMITES.</p>
          <div className="mt-6 h-1 w-24 bg-white" />
          <p className="mt-6 max-w-sm text-sm text-red-100">
            Tu membresía, tus asistencias, tus récords y tus logros en un solo lugar.
          </p>
        </div>
        <p className="text-xs uppercase tracking-[0.3em] text-red-200">Eagle Box · CrossFit</p>
      </section>
      <section className="flex w-full items-center justify-center px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <h1 className="font-display text-5xl tracking-wide">
            <span className="text-red-500">INICIA</span> SESIÓN
          </h1>
          <p className="mb-8 mt-2 text-sm text-neutral-400">
            Entra para ver tu tarjeta y tu progreso.
          </p>
          <LoginForm next={searchParams.next} />
        </div>
      </section>
    </main>
  );
}
