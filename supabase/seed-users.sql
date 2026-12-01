-- ============================================================================
-- EAGLE BOX — Bootstrap de usuarios y roles (FASE 2)
-- ============================================================================
-- PASO 1: En Supabase Dashboard > Authentication > Users > "Add user", crea
--         estos tres usuarios con los emails indicados y sus contraseñas.
--         El trigger handle_new_user() creará sus perfiles con rol 'atleta'.
-- PASO 2: Ejecuta este SQL para asignar nombres y roles reales.
-- ============================================================================

update public.profiles p
set full_name = v.full_name,
    email = v.email,
    role = v.role::public.user_role
from (values
  ('Valeria Beltran',    'ValeriaBeltran@eaglebox.com', 'admin'),
  ('Mauricio Garcia',    'MauricioGarcia@eaglebox.com', 'coach'),
  ('Franklin Gutierrez', 'fguti14x@gmail.com',          'atleta')
) as v(full_name, email, role)
where lower(p.email) = lower(v.email);

-- Verificación: deben aparecer los 3 con sus roles
select full_name, email, role, created_at
from public.profiles
order by case role when 'admin' then 1 when 'coach' then 2 else 3 end, full_name;

-- Nota: para invitar a nuevos coaches/admins más adelante, el panel de la
-- Fase 6 usará public.set_user_role(uuid, role), que valida que quien lo
-- llama sea admin (definida en supabase/schema.sql).
