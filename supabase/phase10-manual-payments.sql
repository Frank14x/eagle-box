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
