-- Plan del día (#184): poder borrar un plan todavía sin vínculos.
-- Si el alta falla a mitad de camino, el comando borra el plan incompleto.
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

drop policy if exists plan_del_dia_delete on public.plan_del_dia;
create policy plan_del_dia_delete on public.plan_del_dia
  for delete
  to authenticated
  using (
    interno.puede_acceder_plan(id, 'entrenamientos.gestionar_plan')
    or (
      not exists (
        select 1 from public.plan_del_dia_sesion v where v.plan_id = plan_del_dia.id
      )
      and interno.tiene_permiso_en_algun_alcance(club_id, 'entrenamientos.gestionar_plan')
    )
  );
