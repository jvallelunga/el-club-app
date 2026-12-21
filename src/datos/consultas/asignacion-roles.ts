import "server-only";

import type {
  AsignacionParaFicha,
  DivisionAnioParaRol,
} from "@/dominio/asignacion-roles";
import { CLAVE_SUPER_ADMIN, type AlcanceRol, type Rol } from "@/dominio/roles";
import { supabaseServidor } from "../supabase-servidor";
import { listarRoles } from "./roles";

export async function listarRolesAsignables(clubId: string): Promise<Rol[]> {
  return (await listarRoles(clubId)).filter(
    (rol) =>
      !rol.fijo &&
      rol.clave !== CLAVE_SUPER_ADMIN &&
      (rol.alcance === "club" || rol.alcance === "division_anio"),
  );
}

export async function asignacionesDelClub(
  clubId: string,
): Promise<Record<string, AsignacionParaFicha[]>> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("asignacion_rol")
    .select("id, persona_id, rol_id, division_anio_id, alta, baja")
    .eq("club_id", clubId)
    .order("alta");
  if (error) throw error;
  const filas = data ?? [];
  if (filas.length === 0) return {};

  const rolIds = [...new Set(filas.map((f) => f.rol_id))];
  const daIds = [
    ...new Set(filas.map((f) => f.division_anio_id).filter((id): id is string => Boolean(id))),
  ];

  const [{ data: roles }, etiquetas] = await Promise.all([
    supabase.from("rol").select("id, nombre, alcance").in("id", rolIds),
    etiquetasDeAnios(daIds),
  ]);
  const rolPorId = new Map(
    (roles ?? []).map((r) => [
      r.id,
      { nombre: r.nombre, alcance: r.alcance as AlcanceRol },
    ]),
  );

  const porPersona: Record<string, AsignacionParaFicha[]> = {};
  for (const fila of filas) {
    const rol = rolPorId.get(fila.rol_id);
    const item: AsignacionParaFicha = {
      id: fila.id,
      rolId: fila.rol_id,
      divisionAnioId: fila.division_anio_id,
      alta: fila.alta,
      baja: fila.baja,
      nombreRol: rol?.nombre ?? "Rol",
      alcance: rol?.alcance ?? "club",
      etiquetaDivisionAnio: fila.division_anio_id
        ? (etiquetas.get(fila.division_anio_id) ?? null)
        : null,
    };
    const lista = porPersona[fila.persona_id] ?? [];
    lista.push(item);
    porPersona[fila.persona_id] = lista;
  }
  return porPersona;
}

export async function divisionesAnioParaAsignar(
  clubId: string,
): Promise<DivisionAnioParaRol[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division_anio")
    .select("id, anio, division_id, deporte_id")
    .eq("club_id", clubId)
    .order("anio", { ascending: false });
  if (error) throw error;
  const filas = data ?? [];
  if (filas.length === 0) return [];

  const divisionIds = [...new Set(filas.map((f) => f.division_id))];
  const deporteIds = [...new Set(filas.map((f) => f.deporte_id))];
  const [{ data: divisiones }, { data: deportes }] = await Promise.all([
    supabase.from("division").select("id, nombre").in("id", divisionIds),
    supabase.from("deporte").select("id, nombre").in("id", deporteIds),
  ]);
  const divPorId = new Map((divisiones ?? []).map((d) => [d.id, d.nombre]));
  const depPorId = new Map((deportes ?? []).map((d) => [d.id, d.nombre]));

  return filas.map((fila) => ({
    id: fila.id,
    anio: fila.anio,
    etiqueta: `${depPorId.get(fila.deporte_id) ?? "Deporte"} · ${divPorId.get(fila.division_id) ?? "División"} · ${fila.anio}`,
  }));
}

async function etiquetasDeAnios(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (ids.length === 0) return out;
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("division_anio")
    .select("id, anio, division_id, deporte_id")
    .in("id", ids);
  if (error) throw error;
  const filas = data ?? [];
  const divisionIds = [...new Set(filas.map((f) => f.division_id))];
  const deporteIds = [...new Set(filas.map((f) => f.deporte_id))];
  const [{ data: divisiones }, { data: deportes }] = await Promise.all([
    supabase.from("division").select("id, nombre").in("id", divisionIds),
    supabase.from("deporte").select("id, nombre").in("id", deporteIds),
  ]);
  const divPorId = new Map((divisiones ?? []).map((d) => [d.id, d.nombre]));
  const depPorId = new Map((deportes ?? []).map((d) => [d.id, d.nombre]));
  for (const fila of filas) {
    out.set(
      fila.id,
      `${depPorId.get(fila.deporte_id) ?? "Deporte"} · ${divPorId.get(fila.division_id) ?? "División"} · ${fila.anio}`,
    );
  }
  return out;
}
