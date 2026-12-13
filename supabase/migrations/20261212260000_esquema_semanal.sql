-- Esquema semanal de una división-año (#130).
--
-- Cuelga del año, no de la división a secas. El año se materializa al guardar
-- el primer esquema. Cada bloque tiene inicio y fin dentro de ese año, días,
-- horario, y un lugar: instalación del club (nota opcional) o texto externo,
-- nunca los dos. Varias división-año pueden coincidir en la misma instalación;
-- el aviso lo arma la app, esta tabla no bloquea.
--
-- Las sesiones del calendario (#131) todavía no existen. Cuando existan, no
-- deben borrarse en cascada con el esquema: las pasadas y las que tengan
-- asistencia se conservan. El día sí se va con el esquema.
--
-- Idempotente. Se aplica solo en el proyecto de desarrollo. No tocar producción.

create table if not exists public.esquema_semanal (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null,
  division_anio_id uuid not null,
  inicio date not null,
  fin date not null,
  hora_inicio time not null,
  hora_fin time not null,
  instalacion_id uuid,
  nota text,
  lugar_externo text,
  creado_en timestamptz not null default now(),
  constraint esquema_semanal_id_club_key unique (id, club_id),
  constraint esquema_semanal_anio_club_fkey
    foreign key (division_anio_id, club_id)
    references public.division_anio (id, club_id)
    on delete cascade,
  constraint esquema_semanal_instalacion_fkey
    foreign key (instalacion_id)
    references public.instalacion (id)
    on delete restrict,
  constraint esquema_semanal_fechas_check check (inicio <= fin),
  constraint esquema_semanal_horario_check check (hora_inicio < hora_fin),
  constraint esquema_semanal_lugar_xor check (
    (
      instalacion_id is not null
      and lugar_externo is null
    )
    or (
      instalacion_id is null
      and lugar_externo is not null
      and length(btrim(lugar_externo)) > 0
    )
  ),
  constraint esquema_semanal_nota_check check (
    nota is null or (instalacion_id is not null and char_length(nota) <= 120)
  ),
  constraint esquema_semanal_externo_largo_check check (
    lugar_externo is null or char_length(lugar_externo) <= 200
  )
);

create index if not exists esquema_semanal_division_anio_id_idx
  on public.esquema_semanal (division_anio_id);

create index if not exists esquema_semanal_club_id_idx
  on public.esquema_semanal (club_id);

create index if not exists esquema_semanal_instalacion_id_idx
  on public.esquema_semanal (instalacion_id)
  where instalacion_id is not null;

comment on table public.esquema_semanal is
  'Bloque recurrente de una división-año: período, horario y lugar. No genera ni borra sesiones.';
comment on column public.esquema_semanal.nota is
  'Aclaración opcional de la instalación, por ejemplo «media cancha norte». No va con lugar externo.';
comment on column public.esquema_semanal.lugar_externo is
  'Texto libre si no entrenan en una instalación del club. Excluyente con instalacion_id.';

create table if not exists public.esquema_semanal_dia (
  esquema_id uuid not null,
  club_id uuid not null,
  dia smallint not null,
  primary key (esquema_id, dia),
  constraint esquema_semanal_dia_esquema_fkey
    foreign key (esquema_id, club_id)
    references public.esquema_semanal (id, club_id)
    on delete cascade,
  constraint esquema_semanal_dia_check check (dia between 1 and 7)
);

comment on table public.esquema_semanal_dia is
  'Día en que se repite el esquema. 1 es lunes y 7 es domingo.';
comment on column public.esquema_semanal_dia.dia is
  '1 lunes … 7 domingo.';

-- El año de las fechas es el de la división-año. La instalación, si hay, es
-- de una sede de ese club. La app ya lo valida; esto frena un insert directo.
create or replace function interno.esquema_semanal_valido()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_anio integer;
begin
  select anio into v_anio
  from public.division_anio
  where id = new.division_anio_id
    and club_id = new.club_id;
  if v_anio is null then
    raise exception 'El esquema tiene que colgar de una división-año'
      using errcode = 'P0001';
  end if;
  if extract(year from new.inicio)::integer <> v_anio
     or extract(year from new.fin)::integer <> v_anio then
    raise exception 'Las fechas tienen que estar dentro del año de la división'
      using errcode = 'P0001';
  end if;
  if new.instalacion_id is not null and not exists (
    select 1
    from public.instalacion i
    join public.sede s on s.id = i.sede_id
    where i.id = new.instalacion_id
      and s.club_id = new.club_id
  ) then
    raise exception 'La instalación no es del club'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

comment on function interno.esquema_semanal_valido() is
  'Exige fechas dentro del año de la división-año y, si hay instalación, que sea de una sede de ese club.';

revoke all on function interno.esquema_semanal_valido()
  from public, anon, authenticated;

drop trigger if exists esquema_semanal_valido on public.esquema_semanal;
create trigger esquema_semanal_valido
  before insert or update of division_anio_id, club_id, inicio, fin, instalacion_id
  on public.esquema_semanal
  for each row
  execute function interno.esquema_semanal_valido();

-- ---------------------------------------------------------------------------
-- Grants y RLS. Lee y escribe el Admin del club o el Super Admin.
-- ---------------------------------------------------------------------------

revoke all on table public.esquema_semanal from public, anon, authenticated;
grant select, insert, update, delete on table public.esquema_semanal to authenticated;
grant select, insert, update, delete on table public.esquema_semanal to service_role;

alter table public.esquema_semanal enable row level security;
alter table public.esquema_semanal force row level security;

drop policy if exists esquema_semanal_select on public.esquema_semanal;
create policy esquema_semanal_select on public.esquema_semanal
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists esquema_semanal_insert on public.esquema_semanal;
create policy esquema_semanal_insert on public.esquema_semanal
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists esquema_semanal_update on public.esquema_semanal;
create policy esquema_semanal_update on public.esquema_semanal
  for update
  to authenticated
  using (interno.es_admin_club(club_id))
  with check (interno.es_admin_club(club_id));

drop policy if exists esquema_semanal_delete on public.esquema_semanal;
create policy esquema_semanal_delete on public.esquema_semanal
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));

revoke all on table public.esquema_semanal_dia from public, anon, authenticated;
grant select, insert, delete on table public.esquema_semanal_dia to authenticated;
grant select, insert, update, delete on table public.esquema_semanal_dia to service_role;

alter table public.esquema_semanal_dia enable row level security;
alter table public.esquema_semanal_dia force row level security;

drop policy if exists esquema_semanal_dia_select on public.esquema_semanal_dia;
create policy esquema_semanal_dia_select on public.esquema_semanal_dia
  for select
  to authenticated
  using (interno.es_admin_club(club_id));

drop policy if exists esquema_semanal_dia_insert on public.esquema_semanal_dia;
create policy esquema_semanal_dia_insert on public.esquema_semanal_dia
  for insert
  to authenticated
  with check (interno.es_admin_club(club_id));

drop policy if exists esquema_semanal_dia_delete on public.esquema_semanal_dia;
create policy esquema_semanal_dia_delete on public.esquema_semanal_dia
  for delete
  to authenticated
  using (interno.es_admin_club(club_id));
