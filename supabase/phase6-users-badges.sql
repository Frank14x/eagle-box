-- Fase 6: logros y usuarios (ejecutar en Supabase SQL Editor)

-- Seguridad: el registro público siempre crea un atleta (el rol nunca viene del formulario)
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
    'atleta'::public.user_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- El staff ve qué atletas tienen cada logro (para estadísticas)
drop policy if exists "athlete_badges_select_staff" on public.athlete_badges;
create policy "athlete_badges_select_staff" on public.athlete_badges for select to authenticated
using (public.is_staff());
