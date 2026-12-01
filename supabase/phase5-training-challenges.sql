-- Fase 5: entrenamientos, retos y RMs (ejecutar en Supabase SQL Editor)

-- El atleta solo puede marcar avance y notas de sus ejercicios; el coach/admin edita el contenido
create or replace function public.guard_athlete_plan_item_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_staff() then
    return new;
  end if;
  if new.plan_id is distinct from old.plan_id
     or new.day_index is distinct from old.day_index
     or new.title is distinct from old.title
     or new.description is distinct from old.description then
    raise exception 'El atleta solo puede marcar el avance y sus notas';
  end if;
  return new;
end;
$$;

drop trigger if exists plan_items_guard on public.plan_items;
create trigger plan_items_guard before update on public.plan_items
  for each row execute function public.guard_athlete_plan_item_update();

drop policy if exists "plan_items_athlete_update" on public.plan_items;
create policy "plan_items_athlete_update" on public.plan_items for update to authenticated
using (exists (select 1 from public.training_plans tp where tp.id = plan_id and tp.athlete_id = auth.uid()))
with check (exists (select 1 from public.training_plans tp where tp.id = plan_id and tp.athlete_id = auth.uid()));
