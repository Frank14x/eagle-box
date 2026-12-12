-- Criterios dinámicos para logros creados por admins.
-- Ejecutar después de phase8-dynamic-rms.sql.

-- Asistencias acumuladas y rachas
create or replace function public.check_attendance_badges()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_badge record;
  v_progress integer;
  v_target integer;
begin
  if new.status <> 'present' then
    return new;
  end if;

  for v_badge in
    select code, criteria_config
      from public.badges
     where criteria_config ->> 'type' in ('attendance', 'attendance_streak')
  loop
    v_target := greatest(coalesce((v_badge.criteria_config ->> 'min_count')::integer, 1), 1);
    if v_badge.criteria_config ->> 'type' = 'attendance' then
      select count(*)::integer into v_progress
        from public.attendance
       where athlete_id = new.athlete_id and status = 'present';
    else
      v_progress := public.consecutive_present_count(new.athlete_id);
    end if;

    if v_progress >= v_target then
      perform public.unlock_badge(new.athlete_id, v_badge.code);
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists attendance_badges on public.attendance;
drop trigger if exists attendance_badges_update on public.attendance;
create trigger attendance_badges
  after insert on public.attendance
  for each row execute function public.check_attendance_badges();
create trigger attendance_badges_update
  after update of status on public.attendance
  for each row execute function public.check_attendance_badges();

-- RM objetivo por ejercicio, levantamiento heredado o nuevo récord personal
create or replace function public.check_rm_badges()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_badge record;
  v_exercise_id uuid;
  v_lift public.lift_type;
  v_previous_max numeric(6, 2);
  v_threshold numeric(6, 2);
  v_matches boolean;
begin
  for v_badge in
    select code, criteria_config
      from public.badges
     where criteria_config ->> 'type' = 'rm'
  loop
    v_exercise_id := nullif(v_badge.criteria_config ->> 'exercise_id', '')::uuid;
    v_lift := nullif(v_badge.criteria_config ->> 'lift', '')::public.lift_type;
    v_threshold := nullif(v_badge.criteria_config ->> 'threshold_kg', '')::numeric;
    v_matches := (v_exercise_id is null or new.exercise_id = v_exercise_id)
      and (v_lift is null or new.lift = v_lift);

    if v_badge.criteria_config ->> 'scope' = 'new_max' and v_matches then
      select max(weight_kg) into v_previous_max
        from public.rms
       where athlete_id = new.athlete_id
         and id <> new.id
         and (
           (v_exercise_id is not null and exercise_id = v_exercise_id)
           or (v_exercise_id is null and v_lift is not null and lift = v_lift)
           or (v_exercise_id is null and v_lift is null and new.exercise_id is not null and exercise_id = new.exercise_id)
           or (v_exercise_id is null and v_lift is null and new.exercise_id is null and lift = new.lift)
         );
      if new.weight_kg > coalesce(v_previous_max, 0) then
        perform public.unlock_badge(new.athlete_id, v_badge.code);
      end if;
    elsif v_threshold is not null and v_matches and new.weight_kg >= v_threshold then
      perform public.unlock_badge(new.athlete_id, v_badge.code);
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists rms_badges on public.rms;
create trigger rms_badges
  after insert on public.rms
  for each row execute function public.check_rm_badges();

-- Semanas distintas con medidas en un reto finalizado
create or replace function public.award_challenge_badges(p_challenge uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_athlete uuid;
  v_badge record;
  v_weeks integer;
  v_target integer;
begin
  for v_athlete in
    select distinct athlete_id
      from public.measurements
     where challenge_id = p_challenge
  loop
    for v_badge in
      select code, criteria_config
        from public.badges
       where criteria_config ->> 'type' = 'challenge'
    loop
      v_target := greatest(coalesce((v_badge.criteria_config ->> 'min_weeks')::integer, 4), 1);
      select count(distinct floor((m.recorded_on - c.start_date)::numeric / 7))::integer
        into v_weeks
        from public.measurements m
        join public.challenges c on c.id = m.challenge_id
       where m.athlete_id = v_athlete
         and m.challenge_id = p_challenge
         and c.status = 'completed';

      if coalesce(v_weeks, 0) >= v_target then
        perform public.unlock_badge(v_athlete, v_badge.code);
      end if;
    end loop;
  end loop;
end;
$$;

create or replace function public.check_challenge_badges()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.challenge_id is not null then
    perform public.award_challenge_badges(new.challenge_id);
  elsif tg_op = 'UPDATE' and new.status = 'completed' and old.status <> 'completed' then
    perform public.award_challenge_badges(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists measurements_challenge_badges on public.measurements;
create trigger measurements_challenge_badges
  after insert on public.measurements
  for each row execute function public.check_challenge_badges();
drop trigger if exists challenges_badges on public.challenges;
create trigger challenges_badges
  after update of status on public.challenges
  for each row execute function public.check_challenge_badges();
