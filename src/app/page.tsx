import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center">
      <div className="mb-4 h-1 w-16 bg-eagle-red" />
      <h1 className="font-display text-7xl tracking-wide text-white sm:text-9xl">
        EAGLE <span className="text-eagle-red">BOX</span>
      </h1>
      <p className="mt-4 max-w-md text-sm text-neutral-400 sm:text-base">
        Entrena con propósito. Registra tu progreso y mantente conectado con tu comunidad.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/login" className="rounded-lg border border-neutral-700 px-5 py-2.5 text-sm font-semibold text-white hover:border-red-500">Iniciar sesión</Link>
        <Link href="/registro" className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Crear cuenta</Link>
      </div>
    </main>
  );
}
