-- Fase 7: catálogo de ejercicios (ejecutar en Supabase SQL Editor)

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.exercises enable row level security;

drop policy if exists "exercises_select" on public.exercises;
create policy "exercises_select" on public.exercises for select to authenticated using (true);

drop policy if exists "exercises_write_staff" on public.exercises;
drop policy if exists "exercises_insert_staff" on public.exercises;
drop policy if exists "exercises_update_staff" on public.exercises;
drop policy if exists "exercises_delete_staff" on public.exercises;
create policy "exercises_insert_staff" on public.exercises for insert to authenticated
with check (public.is_staff() and (created_by is null or created_by = auth.uid()));
create policy "exercises_update_staff" on public.exercises for update to authenticated
using (public.is_staff()) with check (public.is_staff());
create policy "exercises_delete_staff" on public.exercises for delete to authenticated
using (public.is_staff());

insert into public.exercises (name) values
  ('Arrancada'), ('Cargada + jerk'), ('Sentadilla trasera'), ('Peso muerto'), ('Press banca'),
  ('Sentadilla frontal'), ('Press militar'), ('Dominadas'), ('Burpees'), ('Thruster'),
  ('Wall ball'), ('Box jump'), ('Remo con barra')
on conflict (name) do nothing;

alter table public.plan_items add column if not exists exercise_id uuid references public.exercises(id) on delete set null;

-- El atleta tampoco puede cambiar el ejercicio vinculado
create or replace function public.guard_athlete_plan_item_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_staff() then
    return new;
  end if;
  if new.plan_id is distinct from old.plan_id
     or new.day_index is distinct from old.day_index
     or new.title is distinct from old.title
     or new.description is distinct from old.description
     or new.exercise_id is distinct from old.exercise_id then
    raise exception 'El atleta solo puede marcar el avance y sus notas';
  end if;
  return new;
end;
$$;
