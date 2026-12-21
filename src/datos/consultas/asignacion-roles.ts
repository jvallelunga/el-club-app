import "server-only";

import type {
  ActividadParaRol,
  AmbitoAsignacion,
  AsignacionParaFicha,
  DeporteClubParaRol,
  DivisionAnioParaRol,
  JerarquiaAsignacion,
} from "@/dominio/asignacion-roles";
import {
  CLAVE_SUPER_ADMIN,
  permisosEfectivosDelRol,
  type AlcanceRol,
  type Rol,
} from "@/dominio/roles";
import { supabaseServidor } from "../supabase-servidor";
import { listarRoles } from "./roles";

export async function listarRolesAsignables(clubId: string): Promise<Rol[]> {
  return (await listarRoles(clubId)).filter(
    (rol) => !rol.fijo && rol.clave !== CLAVE_SUPER_ADMIN,
  );
}

export async function asignacionesDelClub(
  clubId: string,
): Promise<Record<string, AsignacionParaFicha[]>> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("asignacion_rol")
    .select("id, persona_id, rol_id, division_anio_id, deporte_id, actividad_id, alta, baja")
    .eq("club_id", clubId)
    .order("alta");
  if (error) throw error;
  const filas = data ?? [];
  if (filas.length === 0) return {};

  const rolIds = [...new Set(filas.map((f) => f.rol_id))];
  const daIds = [
    ...new Set(filas.map((f) => f.division_anio_id).filter((id): id is string => Boolean(id))),
  ];
  const deporteIds = [
    ...new Set(filas.map((f) => f.deporte_id).filter((id): id is string => Boolean(id))),
  ];
  const actividadIds = [
    ...new Set(filas.map((f) => f.actividad_id).filter((id): id is string => Boolean(id))),
  ];

  const [{ data: roles }, etiquetas, etiquetasDeporte, etiquetasActividad] = await Promise.all([
    supabase.from("rol").select("id, nombre, alcance").in("id", rolIds),
    etiquetasDeAnios(daIds),
    etiquetasDeDeportes(deporteIds),
    etiquetasDeActividades(clubId, actividadIds),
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
      deporteId: fila.deporte_id,
      actividadId: fila.actividad_id,
      alta: fila.alta,
      baja: fila.baja,
      nombreRol: rol?.nombre ?? "Rol",
      alcance: rol?.alcance ?? "club",
      etiquetaDivisionAnio: fila.division_anio_id
        ? (etiquetas.get(fila.division_anio_id) ?? null)
        : fila.actividad_id
          ? (etiquetasActividad.get(fila.actividad_id) ?? null)
          : fila.deporte_id
            ? (etiquetasDeporte.get(fila.deporte_id) ?? null)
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
    supabase.from("division").select("id, nombre, actividad_id").in("id", divisionIds),
    supabase.from("deporte").select("id, nombre").in("id", deporteIds),
  ]);
  const divPorId = new Map((divisiones ?? []).map((d) => [d.id, d]));
  const depPorId = new Map((deportes ?? []).map((d) => [d.id, d.nombre]));

  return filas.map((fila) => {
    const division = divPorId.get(fila.division_id);
    return {
      id: fila.id,
      anio: fila.anio,
      deporteId: fila.deporte_id,
      actividadId: division?.actividad_id ?? "",
      etiqueta: `${depPorId.get(fila.deporte_id) ?? "Deporte"} · ${division?.nombre ?? "División"} · ${fila.anio}`,
    };
  });
}

export async function deportesClubParaAsignar(
  clubId: string,
): Promise<DeporteClubParaRol[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("club_deporte")
    .select("deporte_id")
    .eq("club_id", clubId)
    .is("archivado_en", null);
  if (error) throw error;
  const ids = (data ?? []).map((f) => f.deporte_id);
  if (ids.length === 0) return [];
  const { data: deportes, error: errorDeportes } = await supabase
    .from("deporte")
    .select("id, nombre")
    .in("id", ids)
    .order("nombre");
  if (errorDeportes) throw errorDeportes;
  return (deportes ?? []).map((d) => ({ id: d.id, etiqueta: d.nombre }));
}

export async function actividadesParaAsignar(
  clubId: string,
): Promise<ActividadParaRol[]> {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("actividad")
    .select("id, deporte_id, nombre")
    .eq("club_id", clubId)
    .is("archivado_en", null)
    .order("nombre");
  if (error) throw error;
  const filas = data ?? [];
  if (filas.length === 0) return [];
  const deporteIds = [...new Set(filas.map((f) => f.deporte_id))];
  const { data: deportes, error: errorDeportes } = await supabase
    .from("deporte")
    .select("id, nombre")
    .in("id", deporteIds);
  if (errorDeportes) throw errorDeportes;
  const depPorId = new Map((deportes ?? []).map((d) => [d.id, d.nombre]));
  return filas.map((fila) => ({
    id: fila.id,
    deporteId: fila.deporte_id,
    etiqueta: `${depPorId.get(fila.deporte_id) ?? "Deporte"} · ${fila.nombre}`,
  }));
}

export async function jerarquiaAsignacionDelClub(
  clubId: string,
): Promise<JerarquiaAsignacion> {
  const supabase = await supabaseServidor();
  const [{ data: actividades, error: errorAct }, { data: anios, error: errorAnios }] =
    await Promise.all([
      supabase.from("actividad").select("id, deporte_id").eq("club_id", clubId),
      supabase
        .from("division_anio")
        .select("id, division_id, deporte_id")
        .eq("club_id", clubId),
    ]);
  if (errorAct) throw errorAct;
  if (errorAnios) throw errorAnios;
  const divisionIds = [...new Set((anios ?? []).map((f) => f.division_id))];
  const { data: divisiones, error: errorDiv } =
    divisionIds.length === 0
      ? { data: [] as { id: string; actividad_id: string }[], error: null }
      : await supabase.from("division").select("id, actividad_id").in("id", divisionIds);
  if (errorDiv) throw errorDiv;
  const actividadPorDivision = new Map(
    (divisiones ?? []).map((d) => [d.id, d.actividad_id]),
  );
  return {
    actividades: (actividades ?? []).map((a) => ({
      id: a.id,
      deporteId: a.deporte_id,
    })),
    divisionesAnio: (anios ?? []).map((da) => ({
      id: da.id,
      actividadId: actividadPorDivision.get(da.division_id) ?? "",
      deporteId: da.deporte_id,
    })),
  };
}

export async function ambitosConGestionDelActor(
  clubId: string,
  usuarioId: string,
): Promise<AmbitoAsignacion[]> {
  const supabase = await supabaseServidor();
  const { data: persona, error: errorPersona } = await supabase
    .from("persona")
    .select("id")
    .eq("club_id", clubId)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (errorPersona) throw errorPersona;
  if (!persona) return [];

  const { data, error } = await supabase
    .from("asignacion_rol")
    .select(
      "deporte_id, actividad_id, division_anio_id, alta, baja, rol:rol_id (alcance, permisos, fijo, clave)",
    )
    .eq("club_id", clubId)
    .eq("persona_id", persona.id);
  if (error) throw error;

  const hoy = new Date();
  const dia = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  const out: AmbitoAsignacion[] = [];
  for (const fila of data ?? []) {
    if (fila.alta > dia) continue;
    if (fila.baja !== null && fila.baja < dia) continue;
    const rol = fila.rol;
    if (!rol || Array.isArray(rol)) continue;
    const permisos = permisosEfectivosDelRol({
      fijo: rol.fijo,
      clave: rol.clave,
      permisos: rol.permisos ?? [],
    });
    if (!permisos.includes("roles.asignar_revocar")) continue;
    out.push({
      alcance: rol.alcance as AlcanceRol,
      deporteId: fila.deporte_id,
      actividadId: fila.actividad_id,
      divisionAnioId: fila.division_anio_id,
    });
  }
  return out;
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

async function etiquetasDeDeportes(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (ids.length === 0) return out;
  const supabase = await supabaseServidor();
  const { data, error } = await supabase.from("deporte").select("id, nombre").in("id", ids);
  if (error) throw error;
  for (const fila of data ?? []) out.set(fila.id, fila.nombre);
  return out;
}

async function etiquetasDeActividades(
  clubId: string,
  ids: string[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (ids.length === 0) return out;
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("actividad")
    .select("id, nombre, deporte_id")
    .eq("club_id", clubId)
    .in("id", ids);
  if (error) throw error;
  const filas = data ?? [];
  const deporteIds = [...new Set(filas.map((f) => f.deporte_id))];
  const nombres = await etiquetasDeDeportes(deporteIds);
  for (const fila of filas) {
    out.set(fila.id, `${nombres.get(fila.deporte_id) ?? "Deporte"} · ${fila.nombre}`);
  }
  return out;
}
