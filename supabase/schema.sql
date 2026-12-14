-- ============================================================================
-- EAGLE BOX — Esquema base de Supabase (FASE 1)
-- Ejecutar este archivo completo en: Supabase Dashboard > SQL Editor > New query
-- Incluye: tablas, relaciones, índices, RLS, storage y triggers de badges.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 0. ENUMS
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('admin', 'coach', 'atleta');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.plan_type as enum ('monthly', 'annual', 'class_pack');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.membership_status as enum ('active', 'expiring', 'expired', 'pending');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_method as enum ('transferencia', 'efectivo', 'tarjeta', 'mercadopago', 'otro');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.attendance_status as enum ('present', 'absent');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.checkin_source as enum ('coach', 'self');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.lift_type as enum ('snatch', 'clean_jerk', 'back_squat', 'deadlift', 'bench_press');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.challenge_status as enum ('draft', 'active', 'completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.plan_status as enum ('draft', 'active', 'completed');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 1. FUNCIONES AUXILIARES DE SEGURIDAD (SECURITY DEFINER evita recursión RLS)
-- ---------------------------------------------------------------------------
-- Nota: estas funciones se definen ANTES de las tablas, por eso usan plpgsql
-- (el cuerpo no se valida hasta la ejecución). Con "language sql" Postgres intenta
-- resolver public.profiles en el CREATE y falla con 42P01.
create or replace function public.current_role()
returns public.user_role
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_role public.user_role;
begin
  select role into v_role from public.profiles where id = auth.uid();
  return v_role;
end;
$$;

create or replace function public.is_admin()
returns boolean
language plpgsql stable security definer
set search_path = public
as $$
begin
  return coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
end;
$$;

create or replace function public.is_coach()
returns boolean
language plpgsql stable security definer
set search_path = public
as $$
begin
  return coalesce((select role = 'coach' from public.profiles where id = auth.uid()), false);
end;
$$;

create or replace function public.is_staff()
returns boolean
language plpgsql stable security definer
set search_path = public
as $$
begin
  return coalesce((select role in ('admin', 'coach') from public.profiles where id = auth.uid()), false);
end;
$$;

create or replace function public.is_coach_of_group(p_group uuid)
returns boolean
language plpgsql stable security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public.time_groups tg
    where tg.id = p_group and tg.coach_id = auth.uid()
  );
end;
$$;

create or replace function public.is_coach_of(p_athlete uuid)
returns boolean
language plpgsql stable security definer
set search_path = public
as $$
begin
  return exists (
    select 1
    from public.group_members gm
    join public.time_groups tg on tg.id = gm.group_id
    where gm.athlete_id = p_athlete and tg.coach_id = auth.uid()
  );
end;
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. TABLAS
-- ---------------------------------------------------------------------------

-- Perfiles (espejo de auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  email text,
  avatar_url text,
  role public.user_role not null default 'atleta',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Disciplinas (CrossFit, Musculación, Yoga, etc.)
create table if not exists public.disciplines (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  color text default '#FF0000',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Grupos por horario
create table if not exists public.time_groups (
  id uuid primary key default gen_random_uuid(),
  discipline_id uuid not null references public.disciplines(id) on delete cascade,
  coach_id uuid references public.profiles(id) on delete set null,
  weekday smallint not null check (weekday between 0 and 6), -- 0=domingo
  start_time time not null,
  end_time time not null,
  capacity integer not null default 12 check (capacity > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint time_group_time_order check (end_time > start_time)
);

-- Inscripción de atletas a grupos
create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.time_groups(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  active boolean not null default true,
  unique (group_id, athlete_id)
);

-- Planes de membresía (catálogo)
create table if not exists public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique, -- corrección: requerido por ON CONFLICT (name)
  plan_type public.plan_type not null,
  price numeric(10, 2) not null check (price >= 0),
  duration_days integer,
  classes_included integer,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Membresía vigente del atleta
create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.membership_plans(id) on delete restrict,
  status public.membership_status not null default 'pending',
  start_date date,
  end_date date,
  classes_remaining integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists memberships_updated_at on public.memberships;
create trigger memberships_updated_at before update on public.memberships
  for each row execute function public.touch_updated_at();
create index if not exists memberships_athlete_idx on public.memberships(athlete_id, status);

-- Pagos reportados / revisados
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.membership_plans(id) on delete restrict,
  membership_id uuid references public.memberships(id) on delete set null,
  amount numeric(10, 2) not null check (amount > 0),
  method public.payment_method not null default 'transferencia',
  receipt_url text,
  status public.payment_status not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists payments_status_idx on public.payments(status, created_at desc);

-- Asistencia (un registro por atleta/grupo/día)
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.time_groups(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  date date not null default current_date,
  status public.attendance_status not null default 'present',
  source public.checkin_source not null default 'coach',
  checked_by uuid references public.profiles(id) on delete set null,
  checked_in_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (group_id, athlete_id, date)
);
create index if not exists attendance_athlete_idx on public.attendance(athlete_id, date desc);

-- Retos de medidas
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  start_date date not null,
  end_date date not null,
  status public.challenge_status not null default 'draft',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint challenge_date_order check (end_date >= start_date)
);

-- Medidas semanales + fotos de progreso
create table if not exists public.measurements (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  challenge_id uuid references public.challenges(id) on delete set null,
  recorded_on date not null default current_date,
  weight_kg numeric(6, 2),
  body_fat_pct numeric(5, 2),
  muscle_mass_kg numeric(6, 2),
  front_photo_url text,
  side_photo_url text,
  notes text,
  created_at timestamptz not null default now(),
  unique (athlete_id, challenge_id, recorded_on)
);
create index if not exists measurements_athlete_idx on public.measurements(athlete_id, recorded_on desc);

-- Planes de entrenamiento personalizados
create table if not exists public.training_plans (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  coach_id uuid not null references public.profiles(id) on delete set null,
  title text not null,
  description text,
  status public.plan_status not null default 'draft',
  start_date date,
  end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists training_plans_updated_at on public.training_plans;
create trigger training_plans_updated_at before update on public.training_plans
  for each row execute function public.touch_updated_at();

create table if not exists public.plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.training_plans(id) on delete cascade,
  day_index integer not null default 1,
  title text not null,
  description text,
  completed boolean not null default false,
  completed_at timestamptz,
  athlete_notes text,
  created_at timestamptz not null default now()
);

-- Récords personales (1RM)
create table if not exists public.rms (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  lift public.lift_type not null,
  weight_kg numeric(6, 2) not null check (weight_kg > 0),
  recorded_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists rms_athlete_lift_idx on public.rms(athlete_id, lift, recorded_on desc);

-- Catálogo de badges
create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null,
  icon text not null default '🏅',
  color text not null default '#FF0000',
  criteria_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Badges desbloqueados
create table if not exists public.athlete_badges (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  badge_id uuid not null references public.badges(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique (athlete_id, badge_id)
);

-- Notificaciones in-app (pagos, logros, planes...)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.disciplines enable row level security;
alter table public.time_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.membership_plans enable row level security;
alter table public.memberships enable row level security;
alter table public.payments enable row level security;
alter table public.attendance enable row level security;
alter table public.challenges enable row level security;
alter table public.measurements enable row level security;
alter table public.training_plans enable row level security;
alter table public.plan_items enable row level security;
alter table public.rms enable row level security;
alter table public.badges enable row level security;
alter table public.athlete_badges enable row level security;
alter table public.notifications enable row level security;

-- profiles
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select to authenticated
using (
  id = auth.uid()
  or public.is_admin()
  or public.is_coach()
);
drop policy if exists "profiles_insert" on public.profiles;
create policy "profiles_insert" on public.profiles for insert to authenticated
with check (id = auth.uid());
drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));
drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin" on public.profiles for update to authenticated
using (public.is_admin()) with check (public.is_admin());

-- disciplines
drop policy if exists "disciplines_select" on public.disciplines;
create policy "disciplines_select" on public.disciplines for select to authenticated using (true);
drop policy if exists "disciplines_write" on public.disciplines;
create policy "disciplines_write" on public.disciplines for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- time_groups
drop policy if exists "time_groups_select" on public.time_groups;
create policy "time_groups_select" on public.time_groups for select to authenticated using (true);
drop policy if exists "time_groups_write" on public.time_groups;
create policy "time_groups_write" on public.time_groups for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- group_members
drop policy if exists "group_members_select" on public.group_members;
create policy "group_members_select" on public.group_members for select to authenticated
using (
  athlete_id = auth.uid()
  or public.is_admin()
  or public.is_coach_of_group(group_id)
);
drop policy if exists "group_members_write_admin" on public.group_members;
create policy "group_members_write_admin" on public.group_members for all to authenticated
using (public.is_admin()) with check (public.is_admin());
drop policy if exists "group_members_write_coach" on public.group_members;
create policy "group_members_write_coach" on public.group_members for all to authenticated
using (public.is_coach_of_group(group_id)) with check (public.is_coach_of_group(group_id));

-- membership_plans
drop policy if exists "plans_select" on public.membership_plans;
create policy "plans_select" on public.membership_plans for select to authenticated using (active or public.is_admin());
drop policy if exists "plans_write" on public.membership_plans;
create policy "plans_write" on public.membership_plans for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- memberships
drop policy if exists "memberships_select" on public.memberships;
create policy "memberships_select" on public.memberships for select to authenticated
using (
  athlete_id = auth.uid()
  or public.is_admin()
  or (public.is_coach() and public.is_coach_of(athlete_id))
);
drop policy if exists "memberships_write" on public.memberships;
create policy "memberships_write" on public.memberships for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- payments
drop policy if exists "payments_select" on public.payments;
create policy "payments_select" on public.payments for select to authenticated
using (athlete_id = auth.uid() or public.is_admin());
drop policy if exists "payments_insert_own" on public.payments;
create policy "payments_insert_own" on public.payments for insert to authenticated
with check (
  athlete_id = auth.uid()
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
);
drop policy if exists "payments_update_admin" on public.payments;
create policy "payments_update_admin" on public.payments for update to authenticated
using (public.is_admin()) with check (public.is_admin());

-- attendance
drop policy if exists "attendance_select" on public.attendance;
create policy "attendance_select" on public.attendance for select to authenticated
using (
  athlete_id = auth.uid()
  or public.is_admin()
  or public.is_coach_of_group(group_id)
);
drop policy if exists "attendance_insert_coach" on public.attendance;
create policy "attendance_insert_coach" on public.attendance for insert to authenticated
with check (public.is_coach_of_group(group_id) and source = 'coach');
drop policy if exists "attendance_insert_self" on public.attendance;
create policy "attendance_insert_self" on public.attendance for insert to authenticated
with check (athlete_id = auth.uid() and source = 'self');
drop policy if exists "attendance_update_coach" on public.attendance;
create policy "attendance_update_coach" on public.attendance for update to authenticated
using (public.is_coach_of_group(group_id)) with check (public.is_coach_of_group(group_id));

-- challenges
drop policy if exists "challenges_select" on public.challenges;
create policy "challenges_select" on public.challenges for select to authenticated using (true);
drop policy if exists "challenges_write" on public.challenges;
create policy "challenges_write" on public.challenges for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- measurements
drop policy if exists "measurements_select" on public.measurements;
create policy "measurements_select" on public.measurements for select to authenticated
using (
  athlete_id = auth.uid()
  or public.is_admin()
  or (public.is_coach() and public.is_coach_of(athlete_id))
);
drop policy if exists "measurements_insert_own" on public.measurements;
create policy "measurements_insert_own" on public.measurements for insert to authenticated
with check (athlete_id = auth.uid());
drop policy if exists "measurements_update_own" on public.measurements;
create policy "measurements_update_own" on public.measurements for update to authenticated
using (athlete_id = auth.uid()) with check (athlete_id = auth.uid());
drop policy if exists "measurements_admin" on public.measurements;
create policy "measurements_admin" on public.measurements for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- training_plans
drop policy if exists "training_plans_select" on public.training_plans;
create policy "training_plans_select" on public.training_plans for select to authenticated
using (
  athlete_id = auth.uid()
  or coach_id = auth.uid()
  or public.is_admin()
);
drop policy if exists "training_plans_coach" on public.training_plans;
create policy "training_plans_coach" on public.training_plans for all to authenticated
using (coach_id = auth.uid() or public.is_admin())
with check (coach_id = auth.uid() or public.is_admin());

-- plan_items
drop policy if exists "plan_items_select" on public.plan_items;
create policy "plan_items_select" on public.plan_items for select to authenticated
using (
  exists (
    select 1 from public.training_plans tp
    where tp.id = plan_id
      and (tp.athlete_id = auth.uid() or tp.coach_id = auth.uid() or public.is_admin())
  )
);
drop policy if exists "plan_items_coach" on public.plan_items;
create policy "plan_items_coach" on public.plan_items for all to authenticated
using (
  exists (select 1 from public.training_plans tp where tp.id = plan_id and tp.coach_id = auth.uid())
  or public.is_admin()
)
with check (
  exists (select 1 from public.training_plans tp where tp.id = plan_id and tp.coach_id = auth.uid())
  or public.is_admin()
);
drop policy if exists "plan_items_athlete_complete" on public.plan_items;
create policy "plan_items_athlete_complete" on public.plan_items for update to authenticated
using (
  exists (select 1 from public.training_plans tp where tp.id = plan_id and tp.athlete_id = auth.uid())
)
with check (
  exists (select 1 from public.training_plans tp where tp.id = plan_id and tp.athlete_id = auth.uid())
);

-- rms
drop policy if exists "rms_select" on public.rms;
create policy "rms_select" on public.rms for select to authenticated
using (
  athlete_id = auth.uid()
  or public.is_admin()
  or (public.is_coach() and public.is_coach_of(athlete_id))
);
drop policy if exists "rms_insert_own" on public.rms;
create policy "rms_insert_own" on public.rms for insert to authenticated with check (athlete_id = auth.uid());
drop policy if exists "rms_update_own" on public.rms;
create policy "rms_update_own" on public.rms for update to authenticated
using (athlete_id = auth.uid()) with check (athlete_id = auth.uid());

-- badges (solo lectura para atletas; admin gestiona)
drop policy if exists "badges_select" on public.badges;
create policy "badges_select" on public.badges for select to authenticated using (true);
drop policy if exists "badges_write" on public.badges;
create policy "badges_write" on public.badges for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- athlete_badges (escritura solo por triggers SECURITY DEFINER)
drop policy if exists "athlete_badges_select" on public.athlete_badges;
create policy "athlete_badges_select" on public.athlete_badges for select to authenticated
using (
  athlete_id = auth.uid()
  or public.is_admin()
  or (public.is_coach() and public.is_coach_of(athlete_id))
);

-- notifications
drop policy if exists "notifications_select" on public.notifications;
create policy "notifications_select" on public.notifications for select to authenticated
using (user_id = auth.uid() or public.is_admin());
drop policy if exists "notifications_update" on public.notifications;
create policy "notifications_update" on public.notifications for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 4. TRIGGERS DE NEGOCIO
-- ---------------------------------------------------------------------------

-- 4.1 Crear perfil automáticamente al registrarse en Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, email, avatar_url, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'atleta'), '@', 1)),
    new.raw_user_meta_data ->> 'phone',
    new.email,
    new.raw_user_meta_data ->> 'avatar_url',
    'atleta'::public.user_role -- seguridad: el rol nunca se toma del signup público
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4.2 Check-in propio solo dentro del horario del grupo
create or replace function public.validate_self_checkin()
returns trigger
language plpgsql
as $$
declare
  v_start time;
  v_end time;
begin
  if new.source = 'self' then
    if new.checked_by is distinct from new.athlete_id then
      new.checked_by := new.athlete_id;
    end if;

    select tg.start_time, tg.end_time
      into v_start, v_end
      from public.time_groups tg
      join public.group_members gm on gm.group_id = tg.id
     where tg.id = new.group_id
       and gm.athlete_id = new.athlete_id
       and gm.active = true;

    if not found then
      raise exception 'No estás inscrito activamente en este grupo horario';
    end if;

    if (current_time at time zone 'UTC')::time
       not between (v_start - interval '15 minutes')::time and (v_end + interval '15 minutes')::time then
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

-- 4.3 Aprobar pago -> activar/renovar membresía y notificar
create or replace function public.apply_approved_payment()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_plan public.membership_plans%rowtype;
  v_mem public.memberships%rowtype;
  v_membership_id uuid;
begin
  if new.status <> 'approved' or (tg_op = 'UPDATE' and old.status = 'approved') then
    return new;
  end if;

  select * into v_plan from public.membership_plans where id = new.plan_id;
  if not found then
    return new;
  end if;

  select * into v_mem
    from public.memberships
   where athlete_id = new.athlete_id
     and status in ('active', 'expiring', 'pending')
   order by end_date desc nulls last
   limit 1;

  if v_plan.plan_type = 'class_pack' then
    if v_mem.id is not null then
      update public.memberships
         set classes_remaining = coalesce(classes_remaining, 0) + coalesce(v_plan.classes_included, 0),
             status = 'active',
             end_date = greatest(coalesce(v_mem.end_date, current_date), current_date)
                        + coalesce(v_plan.duration_days, 90)
       where id = v_mem.id;
      v_membership_id := v_mem.id;
    else
      insert into public.memberships (athlete_id, plan_id, status, start_date, end_date, classes_remaining)
      values (new.athlete_id, new.plan_id, 'active', current_date,
              current_date + coalesce(v_plan.duration_days, 90), v_plan.classes_included)
      returning id into v_membership_id;
    end if;
  else
    if v_mem.id is not null then
      update public.memberships
         set plan_id = new.plan_id,
             status = 'active',
             start_date = current_date,
             end_date = greatest(coalesce(v_mem.end_date, current_date), current_date)
                        + coalesce(v_plan.duration_days, 30),
             classes_remaining = null
       where id = v_mem.id;
      v_membership_id := v_mem.id;
    else
      insert into public.memberships (athlete_id, plan_id, status, start_date, end_date, classes_remaining)
      values (new.athlete_id, new.plan_id, 'active', current_date,
              current_date + coalesce(v_plan.duration_days, 30), null)
      returning id into v_membership_id;
    end if;
  end if;

  update public.payments set membership_id = v_membership_id where id = new.id;

  insert into public.notifications (user_id, type, title, body, data)
  values (
    new.athlete_id,
    'payment_approved',
    '¡Pago aprobado!',
    'Tu membresía ' || v_plan.name || ' está activa. ¡Nos vemos en el box!',
    jsonb_build_object('payment_id', new.id, 'membership_id', v_membership_id)
  );
  return new;
end;
$$;
drop trigger if exists payments_apply_approved on public.payments;
create trigger payments_apply_approved
  after insert or update of status on public.payments
  for each row execute function public.apply_approved_payment();

-- 4.4 Notificar al admin cuando llega un pago reportado
create or replace function public.notify_new_payment()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_athlete text;
  v_admin uuid;
begin
  select full_name into v_athlete from public.profiles where id = new.athlete_id;
  for v_admin in select id from public.profiles where role = 'admin' loop
    insert into public.notifications (user_id, type, title, body, data)
    values (
      v_admin,
      'payment_pending',
      'Nuevo pago por revisar',
      coalesce(v_athlete, 'Un atleta') || ' reportó un pago pendiente de aprobación.',
      jsonb_build_object('payment_id', new.id, 'athlete_id', new.athlete_id)
    );
  end loop;
  return new;
end;
$$;
drop trigger if exists payments_notify_admin on public.payments;
create trigger payments_notify_admin
  after insert on public.payments
  for each row execute function public.notify_new_payment();

-- 4.5 Sincronizar estados de membresías (ejecutar vía pg_cron diariamente)
create or replace function public.sync_membership_statuses()
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  update public.memberships
     set status = 'expired'
   where status in ('active', 'expiring', 'pending')
     and end_date is not null
     and end_date < current_date;

  update public.memberships
     set status = 'expiring'
   where status = 'active'
     and end_date is not null
     and end_date between current_date and current_date + 7;

  update public.memberships
     set status = 'expired'
   where status in ('active', 'expiring', 'pending')
     and plan_id in (select id from public.membership_plans where plan_type = 'class_pack')
     and coalesce(classes_remaining, 0) <= 0
     and (end_date is null or end_date <= current_date);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. GAMIFICACIÓN — BADGES Y SUS TRIGGERS
-- ---------------------------------------------------------------------------

-- Desbloquear badge de forma idempotente + notificación
create or replace function public.unlock_badge(p_athlete uuid, p_code text)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_badge_id uuid;
  v_name text;
begin
  select id, name into v_badge_id, v_name from public.badges where code = p_code;
  if v_badge_id is null then
    return;
  end if;

  insert into public.athlete_badges (athlete_id, badge_id)
  values (p_athlete, v_badge_id)
  on conflict (athlete_id, badge_id) do nothing;

  if found then
    insert into public.notifications (user_id, type, title, body, data)
    values (
      p_athlete,
      'badge_unlocked',
      '🏅 ¡Logro desbloqueado!',
      'Conseguiste el badge "' || v_name || '". ¡Sigue así!',
      jsonb_build_object('badge_code', p_code, 'badge_id', v_badge_id)
    );
  end if;
end;
$$;

-- Constancia: asistencias presentes consecutivas (sin ausencias de por medio)
create or replace function public.consecutive_present_count(p_athlete uuid)
returns integer
language sql stable security definer
set search_path = public
as $$
  select count(distinct date)::integer
    from public.attendance
   where athlete_id = p_athlete
     and status = 'present'
     and date > coalesce(
       (select max(date) from public.attendance where athlete_id = p_athlete and status = 'absent'),
       date '1900-01-01'
     );
$$;

create or replace function public.check_attendance_badges()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.status = 'present' then
    perform public.unlock_badge(new.athlete_id, 'primer_paso');
    if public.consecutive_present_count(new.athlete_id) >= 10 then
      perform public.unlock_badge(new.athlete_id, 'constancia');
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists attendance_badges on public.attendance;
create trigger attendance_badges
  after insert or update of status on public.attendance
  for each row execute function public.check_attendance_badges();

-- Récords: nuevo máximo por levantamiento + fuerza élite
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
     and lift = new.lift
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
drop trigger if exists rms_badges on public.rms;
create trigger rms_badges
  after insert on public.rms
  for each row execute function public.check_rm_badges();

-- Reto cumplido: >= 4 semanas distintas de medidas dentro del reto ya finalizado
create or replace function public.award_challenge_badge(p_challenge uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_athlete uuid;
begin
  for v_athlete in
    select distinct m.athlete_id
      from public.measurements m
      join public.challenges c on c.id = m.challenge_id
     where m.challenge_id = p_challenge
       and c.end_date <= current_date
     group by m.athlete_id
    having count(distinct date_trunc('week', m.recorded_on)) >= 4
  loop
    perform public.unlock_badge(v_athlete, 'reto_cumplido');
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
    perform public.award_challenge_badge(new.challenge_id);
  elsif tg_op = 'UPDATE' and new.status = 'completed' and old.status <> 'completed' then
    perform public.award_challenge_badge(new.id);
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

-- ---------------------------------------------------------------------------
-- 6. CATÁLOGO INICIAL
-- ---------------------------------------------------------------------------
insert into public.badges (code, name, description, icon, color, criteria_config)
values
  ('primer_paso', 'Primer Paso', 'Completa tu primer check-in en el box.', '👣', '#FF0000',
   '{"type": "attendance", "min_count": 1}'::jsonb),
  ('constancia', 'Constancia', '10 asistencias consecutivas sin faltar.', '🔥', '#FF6B00',
   '{"type": "attendance_streak", "min_count": 10}'::jsonb),
  ('fuerza_elite', 'Fuerza Élite', 'Back squat por encima de 100 kg.', '💪', '#FF0000',
   '{"type": "rm", "lift": "back_squat", "threshold_kg": 100}'::jsonb),
  ('rompe_records', 'Rompe Récords', 'Sube un nuevo récord personal en cualquier levantamiento.', '📈', '#FF0000',
   '{"type": "rm", "scope": "new_max"}'::jsonb),
  ('reto_cumplido', 'Reto Cumplido', 'Registra 4 semanas de medidas en un reto finalizado.', '🏆', '#FFD700',
   '{"type": "challenge", "min_weeks": 4}'::jsonb)
on conflict (code) do update set
  name = excluded.name,
  description = excluded.description,
  icon = excluded.icon,
  color = excluded.color,
  criteria_config = excluded.criteria_config;

insert into public.disciplines (name, description, color)
values
  ('CrossFit', 'Entrenamiento funcional de alta intensidad.', '#FF0000'),
  ('Musculación', 'Hipertrofia y fuerza en sala de pesas.', '#FFFFFF'),
  ('Yoga', 'Movilidad, respiración y equilibrio.', '#A855F7'),
  ('Funcional', 'Acondicionamiento físico general.', '#FACC15')
on conflict (name) do nothing;

insert into public.membership_plans (name, plan_type, price, duration_days, classes_included)
values
  ('Mensual', 'monthly', 45, 30, null),
  ('Anual', 'annual', 480, 365, null),
  ('Paquete 10 clases', 'class_pack', 18, 90, 10)
on conflict (name) do nothing;

-- Nota: los precios base están en USD. El equivalente en Bs se calcula con la tasa BCV.

-- ---------------------------------------------------------------------------
-- 6.5 STORAGE (fotos de perfil, progreso y comprobantes)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('progress-photos', 'progress-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-receipts', 'payment-receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- La carpeta raíz de cada archivo debe ser el id UUID del usuario:
-- avatars/<uid>/foto.jpg | progress-photos/<uid>/semana1.jpg | payment-receipts/<uid>/comprobante.png

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects for select
using (bucket_id = 'avatars');

drop policy if exists "avatars_own_insert" on storage.objects;
create policy "avatars_own_insert" on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_own_update" on storage.objects;
create policy "avatars_own_update" on storage.objects for update to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_own_delete" on storage.objects;
create policy "avatars_own_delete" on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "progress_select" on storage.objects;
create policy "progress_select" on storage.objects for select to authenticated
using (
  bucket_id = 'progress-photos'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_admin()
    or public.is_coach()
  )
);

drop policy if exists "progress_insert" on storage.objects;
create policy "progress_insert" on storage.objects for insert to authenticated
with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "progress_update" on storage.objects;
create policy "progress_update" on storage.objects for update to authenticated
using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "progress_delete" on storage.objects;
create policy "progress_delete" on storage.objects for delete to authenticated
using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "receipts_select" on storage.objects;
create policy "receipts_select" on storage.objects for select to authenticated
using (
  bucket_id = 'payment-receipts'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
);

drop policy if exists "receipts_insert" on storage.objects;
create policy "receipts_insert" on storage.objects for insert to authenticated
with check (bucket_id = 'payment-receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "receipts_delete" on storage.objects;
create policy "receipts_delete" on storage.objects for delete to authenticated
using (
  bucket_id = 'payment-receipts'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
);

-- Opcional: renovación automática diaria de estados (requiere extensión pg_cron)
-- select cron.schedule('sync-memberships', '0 0 * * *', $$select public.sync_membership_statuses()$$);

-- ---------------------------------------------------------------------------
-- 7. ASIGNACIÓN DE ROLES SOLO POR ADMIN (usado por el panel de la Fase 6)
-- ---------------------------------------------------------------------------
create or replace function public.set_user_role(p_user uuid, p_role public.user_role)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede cambiar roles';
  end if;

  if p_user = auth.uid() and p_role <> 'admin' then
    raise exception 'No puedes quitarte el rol de administrador a ti mismo';
  end if;

  update public.profiles set role = p_role where id = p_user;
  if not found then
    raise exception 'Usuario no encontrado';
  end if;
end;
$$;

revoke all on function public.set_user_role(uuid, public.user_role) from public;
grant execute on function public.set_user_role(uuid, public.user_role) to authenticated;

-- ---------------------------------------------------------------------------
-- FIN DEL ESQUEMA — FASE 1
-- ---------------------------------------------------------------------------

-- ============================================================================
-- EAGLE BOX — FASE 3.1: PAGOS VENEZUELA, TASA Bs/$ Y RETOS
-- ============================================================================
-- Ejecutar UNA sola vez en Supabase SQL Editor.
-- Es idempotente: se puede volver a ejecutar sin romper nada.
-- ============================================================================

-- 1) Métodos de pago venezolanos
alter type public.payment_method add value if not exists 'binance';
alter type public.payment_method add value if not exists 'pago_movil';

-- 2) Moneda del pago
do $$
begin
  create type public.payment_currency as enum ('USD', 'VES');
exception when duplicate_object then null;
end $$;

alter table public.payments
  add column if not exists currency public.payment_currency not null default 'USD',
  add column if not exists exchange_rate numeric(12, 4),
  add column if not exists amount_usd numeric(12, 2),
  add column if not exists challenge_id uuid references public.challenges(id) on delete set null;

create index if not exists payments_challenge_idx on public.payments(challenge_id);

-- 3) Caché de la tasa BCV (la app la consulta automáticamente desde DolarAPI)
create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

drop trigger if exists app_settings_updated_at on public.app_settings;
create trigger app_settings_updated_at before update on public.app_settings
  for each row execute function public.touch_updated_at();

insert into public.app_settings (key, value)
values ('exchange_rate', '0')
on conflict (key) do nothing;

alter table public.app_settings enable row level security;

drop policy if exists "app_settings_select" on public.app_settings;
create policy "app_settings_select" on public.app_settings for select to authenticated using (true);

-- Solo lectura: la tasa la actualiza la app desde la API del BCV.
drop policy if exists "app_settings_write" on public.app_settings;

-- 4) Participantes de retos
create table if not exists public.challenge_participants (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  athlete_id uuid not null references public.profiles(id) on delete cascade,
  payment_id uuid references public.payments(id) on delete set null,
  joined_at timestamptz not null default now(),
  unique (challenge_id, athlete_id)
);
create index if not exists challenge_participants_athlete_idx
  on public.challenge_participants(athlete_id, joined_at desc);

alter table public.challenge_participants enable row level security;

drop policy if exists "challenge_participants_select" on public.challenge_participants;
create policy "challenge_participants_select" on public.challenge_participants for select to authenticated
using (
  athlete_id = auth.uid()
  or public.is_admin()
  or (public.is_coach() and public.is_coach_of(athlete_id))
);

drop policy if exists "challenge_participants_write_admin" on public.challenge_participants;
create policy "challenge_participants_write_admin" on public.challenge_participants for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- 5) Al aprobar un pago con reto, inscribir al atleta automáticamente
create or replace function public.enroll_challenge_from_payment()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.status = 'approved'
     and new.challenge_id is not null
     and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    insert into public.challenge_participants (challenge_id, athlete_id, payment_id)
    values (new.challenge_id, new.athlete_id, new.id)
    on conflict (challenge_id, athlete_id) do nothing;

    if found then
      insert into public.notifications (user_id, type, title, body, data)
      values (
        new.athlete_id,
        'challenge_joined',
        '¡Estás dentro del reto!',
        'Tu pago fue aprobado y quedaste inscrito en el reto.',
        jsonb_build_object('challenge_id', new.challenge_id, 'payment_id', new.id)
      );
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists payments_enroll_challenge on public.payments;
create trigger payments_enroll_challenge
  after insert or update of status on public.payments
  for each row execute function public.enroll_challenge_from_payment();

-- 6) Verificación rápida
select key, value from public.app_settings where key = 'exchange_rate';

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


-- Fase 10: registrar pagos recibidos fuera de la app (ejecutar en Supabase SQL Editor)

-- Solo admin activo puede insertar pagos manuales ya aprobados, y debe quedar como revisor.
drop policy if exists "payments_insert_admin_manual" on public.payments;
create policy "payments_insert_admin_manual" on public.payments
  for insert to authenticated
  with check (
    public.is_admin()
    and status = 'approved'
    and reviewed_by = auth.uid()
    and reviewed_at is not null
  );

-- Los pagos manuales aprobados no deben disparar una notificación falsa de "pago por revisar".
create or replace function public.notify_new_payment()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_athlete text;
  v_admin uuid;
begin
  if new.status <> 'pending' then
    return new;
  end if;

  select full_name into v_athlete from public.profiles where id = new.athlete_id;
  for v_admin in select id from public.profiles where role = 'admin' loop
    insert into public.notifications (user_id, type, title, body, data)
    values (
      v_admin,
      'payment_pending',
      'Nuevo pago por revisar',
      coalesce(v_athlete, 'Un atleta') || ' reportó un pago pendiente de aprobación.',
      jsonb_build_object('payment_id', new.id, 'athlete_id', new.athlete_id)
    );
  end loop;
  return new;
end;
$$;



-- Fase 11: criterios dinámicos para logros creados por admins.
-- Requiere phase8-dynamic-rms.sql para rms.exercise_id.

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
create trigger attendance_badges
  after insert or update of status on public.attendance
  for each row execute function public.check_attendance_badges();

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
           (new.exercise_id is not null and exercise_id = new.exercise_id)
           or (new.exercise_id is null and lift = new.lift)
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
create trigger attendance_badges
  after insert or update of status on public.attendance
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



-- Fase 12: auditoría, gestión manual de membresías y avisos de vencimiento.
-- Ejecutar después de phase9-user-admin.sql y phase10-manual-payments.sql.

alter type public.membership_status add value if not exists 'paused';
alter type public.membership_status add value if not exists 'cancelled';

create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text,
  action text not null,
  entity_type text not null,
  entity_id text,
  target_user_id text,
  target_name text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
grant select on public.admin_audit_log to authenticated;
grant select, insert, update, delete on public.admin_audit_log to service_role;
grant usage, select on sequence public.admin_audit_log_id_seq to service_role;
create index if not exists admin_audit_created_idx on public.admin_audit_log(created_at desc);
create index if not exists admin_audit_action_idx on public.admin_audit_log(action, created_at desc);

alter table public.admin_audit_log enable row level security;
drop policy if exists "admin_audit_select_admin" on public.admin_audit_log;
create policy "admin_audit_select_admin" on public.admin_audit_log
  for select to authenticated using (public.is_admin() and public.has_box_access());

-- Eventos hechos directamente con sesión autenticada: perfiles, pagos y membresías.
create or replace function public.audit_admin_business_change()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_name text;
  v_target_id text;
  v_target_name text;
  v_action text;
  v_details jsonb := '{}'::jsonb;
  v_old jsonb;
  v_new jsonb;
begin
  -- Las operaciones de service_role se registran desde sus rutas API con el admin que las solicitó.
  if v_actor is null then return new; end if;
  select full_name into v_actor_name from public.profiles where id = v_actor;
  if tg_op = 'UPDATE' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;

  if tg_table_name = 'profiles' then
    v_target_id := coalesce(v_new ->> 'id', v_old ->> 'id');
    v_target_name := coalesce(v_new ->> 'full_name', v_old ->> 'full_name');
    if tg_op <> 'UPDATE' then return new; end if;
    if v_old ->> 'role' is distinct from v_new ->> 'role' then
      v_action := 'user_role_changed';
    elsif v_old ->> 'blocked' is distinct from v_new ->> 'blocked' then
      v_action := case when v_new ->> 'blocked' = 'true' then 'user_blocked' else 'user_unblocked' end;
    elsif v_old ->> 'box_approved' is distinct from v_new ->> 'box_approved' then
      v_action := case when v_new ->> 'box_approved' = 'true' then 'user_approved' else 'user_unapproved' end;
    else
      v_action := 'user_profile_updated';
    end if;
    v_details := jsonb_build_object(
      'name_from', v_old ->> 'full_name', 'name_to', v_new ->> 'full_name',
      'role_from', v_old ->> 'role', 'role_to', v_new ->> 'role',
      'blocked_from', v_old ->> 'blocked', 'blocked_to', v_new ->> 'blocked',
      'approved_from', v_old ->> 'box_approved', 'approved_to', v_new ->> 'box_approved'
    );
  elsif tg_table_name = 'payments' then
    v_target_id := coalesce(v_new ->> 'athlete_id', v_old ->> 'athlete_id');
    select full_name into v_target_name from public.profiles where id::text = v_target_id;
    if tg_op = 'INSERT' then
      v_action := case when v_new ->> 'status' = 'approved' then 'manual_payment_registered' else 'payment_reported' end;
      v_details := jsonb_build_object('plan_id', v_new ->> 'plan_id', 'amount', v_new ->> 'amount', 'currency', v_new ->> 'currency', 'method', v_new ->> 'method', 'status', v_new ->> 'status');
    elsif v_old ->> 'status' is distinct from v_new ->> 'status' then
      v_action := case when v_new ->> 'status' = 'approved' then 'payment_approved' else 'payment_rejected' end;
      v_details := jsonb_build_object('plan_id', v_new ->> 'plan_id', 'amount', v_new ->> 'amount', 'currency', v_new ->> 'currency', 'from', v_old ->> 'status', 'to', v_new ->> 'status');
    else
      return new;
    end if;
  elsif tg_table_name = 'memberships' then
    v_target_id := coalesce(v_new ->> 'athlete_id', v_old ->> 'athlete_id');
    select full_name into v_target_name from public.profiles where id::text = v_target_id;
    v_action := case when tg_op = 'INSERT' then 'membership_created' else 'membership_updated' end;
    v_details := jsonb_build_object(
      'plan_id', v_new ->> 'plan_id', 'status', v_new ->> 'status',
      'start_date', v_new ->> 'start_date', 'end_date', v_new ->> 'end_date',
      'classes_remaining', v_new ->> 'classes_remaining'
    );
  else
    return new;
  end if;

  insert into public.admin_audit_log(actor_id, actor_name, action, entity_type, entity_id, target_user_id, target_name, details)
  values (v_actor, v_actor_name, v_action, tg_table_name, coalesce(v_new ->> 'id', v_old ->> 'id'), v_target_id, v_target_name, v_details);
  return new;
end;
$$;

drop trigger if exists profiles_admin_audit on public.profiles;
create trigger profiles_admin_audit after update on public.profiles
  for each row execute function public.audit_admin_business_change();
drop trigger if exists payments_admin_audit on public.payments;
drop trigger if exists payments_admin_audit_update on public.payments;
create trigger payments_admin_audit
  after insert on public.payments
  for each row execute function public.audit_admin_business_change();
create trigger payments_admin_audit_update after update of status on public.payments
  for each row execute function public.audit_admin_business_change();
drop trigger if exists memberships_admin_audit on public.memberships;
create trigger memberships_admin_audit after insert or update on public.memberships
  for each row execute function public.audit_admin_business_change();

-- Rutas que usan service_role registran al admin que inició la operación.
create or replace function public.write_admin_audit(
  p_actor uuid, p_action text, p_entity_type text, p_entity_id text,
  p_target_user_id text, p_target_name text, p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_actor_name text;
begin
  if auth.role() <> 'service_role' and (auth.uid() is distinct from p_actor or not public.is_admin()) then
    raise exception 'Solo un administrador puede escribir eventos de auditoría';
  end if;
  select full_name into v_actor_name from public.profiles where id = p_actor;
  insert into public.admin_audit_log(actor_id, actor_name, action, entity_type, entity_id, target_user_id, target_name, details)
  values (p_actor, v_actor_name, p_action, p_entity_type, p_entity_id, p_target_user_id, p_target_name, coalesce(p_details, '{}'::jsonb));
end;
$$;
revoke all on function public.write_admin_audit(uuid, text, text, text, text, text, jsonb) from public;
grant execute on function public.write_admin_audit(uuid, text, text, text, text, text, jsonb) to authenticated, service_role;

-- Aviso interno, manual y como máximo una vez por membresía.
create or replace function public.admin_send_expiring_membership_notice(p_membership uuid)
returns boolean
language plpgsql security definer
set search_path = public
as $$
declare
  v_athlete uuid;
  v_athlete_name text;
  v_end_date date;
  v_status public.membership_status;
  v_plan_name text;
begin
  if not public.is_admin() or not public.has_box_access() then
    raise exception 'Solo un administrador activo puede enviar avisos';
  end if;

  select m.athlete_id, p.full_name, m.end_date, m.status, mp.name
    into v_athlete, v_athlete_name, v_end_date, v_status, v_plan_name
    from public.memberships m
    join public.profiles p on p.id = m.athlete_id
    join public.membership_plans mp on mp.id = m.plan_id
   where m.id = p_membership;
  if not found then raise exception 'Membresía no encontrada'; end if;
  if v_status not in ('active', 'expiring') or v_end_date is null or v_end_date < current_date or v_end_date > current_date + 7 then
    raise exception 'Esta membresía no vence dentro de los próximos 7 días';
  end if;
  if exists (
    select 1 from public.notifications n
     where n.user_id = v_athlete and n.type = 'membership_expiring'
       and n.data ->> 'membership_id' = p_membership::text
       and n.data ->> 'end_date' = v_end_date::text
  ) then
    return false;
  end if;

  insert into public.notifications(user_id, type, title, body, data)
  values (
    v_athlete, 'membership_expiring', 'Tu membresía está por vencer',
    'Tu plan ' || v_plan_name || ' vence el ' || to_char(v_end_date, 'DD/MM/YYYY') || '. Contacta al box para renovarlo.',
    jsonb_build_object('membership_id', p_membership, 'end_date', v_end_date, 'sent_by', auth.uid())
  );
  insert into public.admin_audit_log(actor_id, actor_name, action, entity_type, entity_id, target_user_id, target_name, details)
  select auth.uid(), full_name, 'membership_expiry_notice_sent', 'memberships', p_membership::text, v_athlete::text, v_athlete_name,
         jsonb_build_object('end_date', v_end_date);
  return true;
end;
$$;
revoke all on function public.admin_send_expiring_membership_notice(uuid) from public;
grant execute on function public.admin_send_expiring_membership_notice(uuid) to authenticated;

