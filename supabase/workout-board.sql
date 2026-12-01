-- Pizarra diaria general del box (coach/admin publica una vez para todos).
create table if not exists public.workout_boards (
  id uuid primary key default gen_random_uuid(),
  workout_date date not null unique,
  title text not null,
  warmup text,
  strength text,
  wod_format text,
  time_cap_minutes integer check (time_cap_minutes is null or time_cap_minutes > 0),
  wod text,
  rx text,
  scaled text,
  accessories text,
  cooldown text,
  notes text,
  status public.plan_status not null default 'draft',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists workout_boards_updated_at on public.workout_boards;
create trigger workout_boards_updated_at before update on public.workout_boards
  for each row execute function public.touch_updated_at();
alter table public.workout_boards enable row level security;
drop policy if exists "workout_boards_select" on public.workout_boards;
create policy "workout_boards_select" on public.workout_boards for select to authenticated
using (status = 'active' or public.is_staff());
drop policy if exists "workout_boards_staff_insert" on public.workout_boards;
create policy "workout_boards_staff_insert" on public.workout_boards for insert to authenticated
with check (public.is_staff() and created_by = auth.uid());
drop policy if exists "workout_boards_staff_update" on public.workout_boards;
create policy "workout_boards_staff_update" on public.workout_boards for update to authenticated
using (public.is_staff()) with check (public.is_staff());
drop policy if exists "workout_boards_staff_delete" on public.workout_boards;
create policy "workout_boards_staff_delete" on public.workout_boards for delete to authenticated
using (public.is_staff());

-- Capa RLS adicional para cuentas pendientes de aprobación.
drop policy if exists "box_approval_required" on public.workout_boards;
create policy "box_approval_required" on public.workout_boards as restrictive for all to authenticated
using (public.is_box_approved()) with check (public.is_box_approved());
