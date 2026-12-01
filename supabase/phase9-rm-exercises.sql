-- Fase 9: permisos explícitos para el catálogo usado por planes y la calculadora de RM.
-- Ejecutar en Supabase SQL Editor después de schema.sql.

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.exercises enable row level security;
revoke all on table public.exercises from anon, authenticated;
grant select, insert, update, delete on table public.exercises to authenticated;

drop policy if exists "exercises_select" on public.exercises;
drop policy if exists "exercises_write_staff" on public.exercises;
drop policy if exists "exercises_insert_staff" on public.exercises;
drop policy if exists "exercises_update_staff" on public.exercises;
drop policy if exists "exercises_delete_staff" on public.exercises;

create policy "exercises_select" on public.exercises
  for select to authenticated using (true);
create policy "exercises_insert_staff" on public.exercises
  for insert to authenticated
  with check (public.is_staff() and (created_by is null or created_by = auth.uid()));
create policy "exercises_update_staff" on public.exercises
  for update to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "exercises_delete_staff" on public.exercises
  for delete to authenticated using (public.is_staff());

insert into public.exercises (name) values
  ('Arrancada'), ('Cargada + jerk'), ('Sentadilla trasera'), ('Peso muerto'), ('Press banca'),
  ('Sentadilla frontal'), ('Press militar'), ('Dominadas'), ('Burpees'), ('Thruster'),
  ('Wall ball'), ('Box jump'), ('Remo con barra')
on conflict (name) do nothing;
