-- Fase 8: RMs dinámicos por ejercicio del catálogo (ejecutar en Supabase SQL Editor, después de phase7-exercises.sql)

-- Cada ejercicio puede ligarse a uno de los levantamientos fijos que usan los logros
alter table public.exercises add column if not exists lift_code public.lift_type unique;

insert into public.exercises (name, lift_code) values
  ('Arrancada', 'snatch'),
  ('Cargada + jerk', 'clean_jerk'),
  ('Sentadilla trasera', 'back_squat'),
  ('Peso muerto', 'deadlift'),
  ('Press banca', 'bench_press')
on conflict (name) do update set lift_code = excluded.lift_code;

-- Los RM pasan a apuntar a un ejercicio del catálogo
alter table public.rms add column if not exists exercise_id uuid references public.exercises(id) on delete restrict;
update public.rms r set exercise_id = e.id
  from public.exercises e
 where e.lift_code = r.lift and r.exercise_id is null;
alter table public.rms alter column lift drop not null;
create index if not exists rms_athlete_exercise_idx on public.rms(athlete_id, exercise_id, recorded_on desc);

-- El tipo de levantamiento se toma del ejercicio (así los logros siguen funcionando)
create or replace function public.sync_rm_lift()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.exercise_id is null then
    raise exception 'Elige un ejercicio para el RM';
  end if;
  select e.lift_code into new.lift from public.exercises e where e.id = new.exercise_id;
  return new;
end;
$$;

drop trigger if exists rms_sync_lift on public.rms;
create trigger rms_sync_lift before insert or update of exercise_id on public.rms
  for each row execute function public.sync_rm_lift();

-- Récord superado: se compara dentro del mismo ejercicio
create or replace function public.check_rm_badges()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_previous_max numeric(6, 2);
begin
  select max(weight_kg) into v_previous_max
    from public.rms
   where athlete_id = new.athlete_id
     and exercise_id = new.exercise_id
     and id <> new.id;

  if new.weight_kg > coalesce(v_previous_max, 0) then
    perform public.unlock_badge(new.athlete_id, 'rompe_records');
  end if;

  if new.lift = 'back_squat' and new.weight_kg > 100 then
    perform public.unlock_badge(new.athlete_id, 'fuerza_elite');
  end if;

  return new;
end;
$$;
