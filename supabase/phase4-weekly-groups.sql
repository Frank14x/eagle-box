-- Fase 4.1: un grupo = una franja horaria que se repite en varios días (Lun a Vie)
-- Ejecutar UNA sola vez en Supabase SQL Editor, DESPUÉS de phase4-attendance.sql.

-- Seguridad: no borra nada si hay atletas o asistencias en grupos que no son de lunes
do $$
begin
  if exists (
    select 1 from public.time_groups tg
     where tg.weekday <> 1
       and (exists (select 1 from public.group_members gm where gm.group_id = tg.id)
         or exists (select 1 from public.attendance a where a.group_id = tg.id))
  ) then
    raise exception 'Hay atletas o asistencias en grupos que no son de lunes. Revísalos antes de continuar.';
  end if;
end $$;

-- Quita los grupos duplicados por día (quedan los de lunes, uno por franja)
delete from public.time_groups where weekday <> 1;

alter table public.time_groups add column if not exists weekdays smallint[];
update public.time_groups set weekdays = array[1, 2, 3, 4, 5]::smallint[] where weekdays is null;
alter table public.time_groups alter column weekdays set default array[1, 2, 3, 4, 5]::smallint[];
alter table public.time_groups alter column weekdays set not null;
alter table public.time_groups drop constraint if exists time_group_weekdays_valid;
alter table public.time_groups add constraint time_group_weekdays_valid
  check (cardinality(weekdays) > 0 and weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]);
alter table public.time_groups drop column if exists weekday;

-- El check-in valida que hoy (hora de Venezuela) sea un día de la franja
create or replace function public.validate_self_checkin()
returns trigger
language plpgsql
as $$
declare
  v_start time;
  v_end time;
  v_weekdays smallint[];
  v_now timestamp := now() at time zone 'America/Caracas';
begin
  if new.source = 'self' then
    new.checked_by := new.athlete_id;

    select tg.start_time, tg.end_time, tg.weekdays
      into v_start, v_end, v_weekdays
      from public.time_groups tg
      join public.group_members gm on gm.group_id = tg.id
     where tg.id = new.group_id
       and gm.athlete_id = new.athlete_id
       and gm.active = true;

    if not found then
      raise exception 'No estás inscrito activamente en este grupo horario';
    end if;

    if new.date <> v_now::date then
      raise exception 'El check-in solo se puede registrar para hoy';
    end if;

    if not (extract(dow from new.date)::smallint = any (v_weekdays)) then
      raise exception 'Este grupo no tiene clase hoy';
    end if;

    if v_now::time not between (v_start - interval '15 minutes')::time and (v_end + interval '15 minutes')::time then
      raise exception 'El check-in solo está permitido dentro del horario de tu clase';
    end if;
  elsif new.checked_by is null then
    new.checked_by := auth.uid();
  end if;

  return new;
end;
$$;
