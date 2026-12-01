# Eagle Box

PWA de gestión integral para un box de CrossFit: membresías, pagos, asistencia,
retos de medidas, planes de entrenamiento, calculadora de RMs y gamificación.

## Stack

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS + Shadcn/UI
- Supabase (Postgres + Auth + Storage)
- Recharts + next-pwa

## Fase 1 — Configuración base (completada)

1. Copia el archivo .env.example a .env.local y rellena las claves de Supabase.
2. Ejecuta supabase/schema.sql en el SQL Editor de Supabase.
3. npm install / npm run dev → http://localhost:3000
4. npm run build genera el service worker (public/sw.js) y el PWA queda instalable.

### Estructura

- supabase/schema.sql — esquema completo, RLS, storage y triggers de badges.
- supabase/phase9-rm-exercises.sql — migración de permisos del catálogo para que admin y coach agreguen ejercicios de RM.
- src/app/ — App Router (layout con metadata PWA).
- src/components/ui/ — componentes Shadcn/UI.
- public/manifest.json y public/icons/ — instalación en Android/iOS.

## Fases siguientes

2. Autenticación y layout por roles.
3. Membresías y pagos.
4. Asistencia y grupos horarios.
5. Retos, medidas y RMs.
6. Gamificación y pulido final.
