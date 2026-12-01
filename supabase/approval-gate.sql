-- Acceso al box sujeto a aprobación de admin o coach.
-- Ejecutar en Supabase SQL Editor.

alter table public.profiles
  add column if not exists box_approved boolean not null default true;

-- Las cuentas existentes quedan aprobadas; los registros nuevos esperan aprobación.
update public.profiles set box_approved = true where box_approved is distinct from true;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, email, avatar_url, role, box_approved)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'atleta'), '@', 1)),
    new.raw_user_meta_data ->> 'phone',
    new.email,
    new.raw_user_meta_data ->> 'avatar_url',
    'atleta'::public.user_role,
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Capa RLS: bloquear consultas directas de cuentas no aprobadas, no solo el acceso por la web.
create or replace function public.is_box_approved()
returns boolean
language sql
stable
security definer
set search_path = public
as $
  select coalesce((select p.box_approved from public.profiles p where p.id = auth.uid()), false);
$;

do $
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'disciplines', 'time_groups', 'group_members',
    'membership_plans', 'memberships', 'payments', 'attendance',
    'challenges', 'challenge_participants', 'measurements',
    'training_plans', 'plan_items', 'rms', 'badges', 'athlete_badges',
    'notifications', 'app_settings', 'payment_method_details', 'exercises'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "box_approval_required" on public.%I', t);
      execute format(
        'create policy "box_approval_required" on public.%I as restrictive for all to authenticated using (public.is_box_approved()) with check (public.is_box_approved())',
        t
      );
    end if;
  end loop;
end;
$;

-- Impide que un usuario se apruebe editando su propio perfil.
create or replace function public.guard_profile_approval()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and not public.is_staff()
     and new.box_approved is distinct from old.box_approved then
    raise exception 'Solo un admin o coach puede aprobar el acceso al box';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_approval on public.profiles;
create trigger profiles_guard_approval
  before update on public.profiles
  for each row execute function public.guard_profile_approval();

-- Coach y admin pueden aprobar atletas; el RPC solo cambia box_approved.
create or replace function public.approve_box_member(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'No tienes permiso para aprobar miembros';
  end if;

  update public.profiles
     set box_approved = true
   where id = p_user_id
     and role = 'atleta'
     and box_approved = false;

  if not found then
    raise exception 'No se encontró un atleta pendiente de aprobación';
  end if;
end;
$$;

revoke all on function public.approve_box_member(uuid) from public;
grant execute on function public.approve_box_member(uuid) to authenticated;
