-- ============================================================================
-- EAGLE BOX — DATOS DE PAGO EDITABLES (Binance, Pago Móvil, transferencia, efectivo)
-- ============================================================================
-- Ejecutar UNA sola vez en Supabase SQL Editor. Es idempotente.

create table if not exists public.payment_method_details (
  id text primary key check (id in ('binance', 'pago_movil', 'transferencia', 'efectivo')),
  label text not null,
  short_label text not null,
  description text not null default '',
  note text,
  details jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists payment_method_details_updated_at on public.payment_method_details;
create trigger payment_method_details_updated_at before update on public.payment_method_details
  for each row execute function public.touch_updated_at();

alter table public.payment_method_details enable row level security;

drop policy if exists "payment_method_details_select" on public.payment_method_details;
create policy "payment_method_details_select" on public.payment_method_details for select to authenticated using (true);

drop policy if exists "payment_method_details_write" on public.payment_method_details;
create policy "payment_method_details_write" on public.payment_method_details for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- Datos de ejemplo: el admin los reemplaza desde la app.
insert into public.payment_method_details (id, label, short_label, description, note, details) values
  ('binance', 'Binance', 'Binance', 'Binance Pay / USDT', 'Envía el comprobante de Binance para validar el pago.',
   '[{"label":"Correo Binance","value":"pagos@eaglebox.com"},{"label":"Red USDT","value":"TRC20"}]'),
  ('pago_movil', 'Pago Móvil', 'Pago Móvil', 'Transferencia inmediata en bolívares', 'El monto en Bs se calcula con la tasa oficial del BCV.',
   '[{"label":"Teléfono","value":"0414-000-0000"},{"label":"Cédula / RIF","value":"V-00.000.000"},{"label":"Banco","value":"0102 · Banco de Venezuela"}]'),
  ('transferencia', 'Transferencia', 'Transfer.', 'Transferencia bancaria en bolívares', null,
   '[{"label":"Banco","value":"0102 · Banco de Venezuela"},{"label":"Cuenta","value":"0102-0000-00-0000000000"},{"label":"Titular","value":"Eagle Box C.A."},{"label":"RIF","value":"J-00000000-0"}]'),
  ('efectivo', 'Efectivo', 'Efectivo', 'Pago directo en recepción', 'Puedes reportar el pago sin comprobante; el admin lo confirmará al recibirlo.',
   '[{"label":"Dónde pagar","value":"Recepción del box"},{"label":"Moneda","value":"USD o Bs según la tasa del día"}]')
on conflict (id) do nothing;
