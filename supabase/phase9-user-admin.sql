-- Fase 9: bloqueo, borrado y cambio de clave de usuarios (ejecutar en Supabase SQL Editor)

alter table public.profiles add column if not exists blocked boolean not null default false;
alter table public.profiles add column if not exists blocked_at timestamptz;
alter table public.profiles add column if not exists blocked_by uuid references public.profiles(id) on delete set null;
create index if not exists profiles_blocked_idx on public.profiles(blocked) where blocked;

-- Acceso al box: aprobado y no bloqueado
create or replace function public.has_box_access()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select p.box_approved and not p.blocked
      from public.profiles p
     where p.id = auth.uid()
  ), false);
$$;

-- Reemplaza las políticas de acceso anteriores por la que también exige no estar bloqueado
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'disciplines', 'time_groups', 'group_members',
    'membership_plans', 'memberships', 'payments', 'attendance',
    'challenges', 'challenge_participants', 'measurements',
    'training_plans', 'plan_items', 'rms', 'badges', 'athlete_badges',
    'notifications', 'app_settings', 'payment_method_details', 'exercises',
    'workout_boards'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "box_approval_required" on public.%I', t);
      execute format('drop policy if exists "box_access_required" on public.%I', t);
      execute format(
        'create policy "box_access_required" on public.%I as restrictive for all to authenticated using (public.has_box_access()) with check (public.has_box_access())',
        t
      );
    end if;
  end loop;
end;
$$;

-- Un usuario no puede aprobarse ni desbloquearse a sí mismo
create or replace function public.guard_profile_approval()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  if new.box_approved is distinct from old.box_approved and not public.is_staff() then
    raise exception 'Solo un admin o coach puede aprobar el acceso al box';
  end if;
  if new.blocked is distinct from old.blocked and not public.is_admin() then
    raise exception 'Solo un admin puede bloquear o desbloquear usuarios';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_approval on public.profiles;
create trigger profiles_guard_approval
  before update on public.profiles
  for each row execute function public.guard_profile_approval();
