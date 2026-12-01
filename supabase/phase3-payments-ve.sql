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
