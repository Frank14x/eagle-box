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
