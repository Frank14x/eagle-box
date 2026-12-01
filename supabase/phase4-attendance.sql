-- Fase 4: asistencia y grupos (ejecutar en Supabase SQL Editor)

-- Admin puede registrar y corregir asistencia de cualquier grupo
drop policy if exists "attendance_insert_admin" on public.attendance;
create policy "attendance_insert_admin" on public.attendance for insert to authenticated
with check (public.is_admin() and source = 'coach');
drop policy if exists "attendance_update_admin" on public.attendance;
create policy "attendance_update_admin" on public.attendance for update to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Check-in del atleta: hora de Venezuela (UTC-4), solo hoy y solo el día de la clase
create or replace function public.validate_self_checkin()
returns trigger
language plpgsql
as $$
declare
  v_start time;
  v_end time;
  v_weekday smallint;
  v_now timestamp := now() at time zone 'America/Caracas';
begin
  if new.source = 'self' then
    new.checked_by := new.athlete_id;

    select tg.start_time, tg.end_time, tg.weekday
      into v_start, v_end, v_weekday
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

    if extract(dow from new.date)::smallint <> v_weekday then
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
drop trigger if exists attendance_self_checkin_guard on public.attendance;
create trigger attendance_self_checkin_guard
  before insert on public.attendance
  for each row execute function public.validate_self_checkin();
