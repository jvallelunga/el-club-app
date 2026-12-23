import "server-only";

import { notFound } from "next/navigation";
import {
  accesoAlClubRequerido,
  permisoDelClubRequerido,
} from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import {
  estadoSimulacionDelPedido,
  personasConRolesActivosParaSimular,
  rolesParaSimular,
} from "@/datos/consultas/simulacion";
import { divisionesAnioParaAsignar } from "@/datos/consultas/asignacion-roles";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import type { PermisosEfectivos } from "@/dominio/permisos-efectivos";
import {
  administraRolesDelClub,
  seccionesNavDelClub,
  type SeccionDelMenu,
} from "@/dominio/secciones-del-club";
import { hayRolActivo, fechaHoyIso } from "@/dominio/asignacion-roles";
import type { ClubDelSelector, PanelesSesion, SesionApp } from "@/dominio/permisos";
import type { DatosBarraSimulacion } from "@/dominio/simulacion";
import { subtituloDelTopBar } from "@/dominio/top-bar";
import { supabaseServidor } from "../supabase-servidor";

export type { DatosBarraSimulacion };

export type PanelClubCargado = {
  club: NonNullable<Awaited<ReturnType<typeof clubPorSlug>>>;
  sesion: SesionApp;
  efectivos: PermisosEfectivos;
  paneles: PanelesSesion;
  secciones: SeccionDelMenu[];
  /** Crea y edita los roles del club; al simular, vale lo simulado. */
  administraRoles: boolean;
  clubShell: ClubDelSelector;
  simulacion: DatosBarraSimulacion | null;
  /** Rol bajo el nombre de la pantalla. */
  subtitulo: string;
};

type PermisoRequerido = {
  codigo?: string;
  codigos?: readonly string[];
  seccion: string;
  divisionAnioId?: string | null;
  enAlgunAlcance?: boolean;
};

/**
 * Carga el club del slug, exige permiso (o acceso al panel) y arma datos del shell.
 */
export async function cargarPanelClub(params: {
  slug: string;
  siguiente: string;
  permiso?: PermisoRequerido;
}): Promise<PanelClubCargado> {
  const club = await clubPorSlug(params.slug);
  if (!club) notFound();

  const { sesion, efectivos } = params.permiso
    ? await permisoDelClubRequerido({
        clubId: club.id,
        slug: club.slug,
        codigo: params.permiso.codigo,
        codigos: params.permiso.codigos,
        seccion: params.permiso.seccion,
        divisionAnioId: params.permiso.divisionAnioId,
        enAlgunAlcance: params.permiso.enAlgunAlcance,
        siguiente: params.siguiente,
      })
    : await accesoAlClubRequerido({
        clubId: club.id,
        slug: club.slug,
        siguiente: params.siguiente,
      });

  const [paneles, simulacion] = await Promise.all([
    panelesDeLaSesion(sesion),
    sesion.esSuperAdmin ? cargarDatosBarraSimulacion(club) : Promise.resolve(null),
  ]);
  const subtitulo = await subtituloParaClub({
    sesion,
    clubId: club.id,
    nombresSimulados: simulacion?.estado
      ? simulacion.estado.roles.map((rol) => rol.nombre)
      : null,
  });
  const administraRoles = administraRolesDelClub({
    sesion,
    clubId: club.id,
    efectivos,
    simulando: Boolean(simulacion?.estado),
  });
  return {
    club,
    sesion,
    efectivos,
    paneles,
    secciones: seccionesNavDelClub(club.slug, efectivos, administraRoles),
    administraRoles,
    clubShell: {
      slug: club.slug,
      nombre: club.nombre,
      escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
      colorPrincipal: club.color_principal,
      color2: club.color_2,
    },
    simulacion,
    subtitulo,
  };
}

export async function subtituloParaClub(params: {
  sesion: SesionApp;
  clubId: string;
  nombresSimulados: readonly string[] | null;
}): Promise<string> {
  const nombresAsignados = await nombresAsignadosEnElClub(
    params.sesion.usuarioId,
    params.clubId,
  );
  return subtituloDelTopBar({
    enPanelDelClub: true,
    esSuperAdmin: params.sesion.esSuperAdmin,
    esAdminMiembro: params.sesion.membresias.some(
      (membresia) => membresia.clubId === params.clubId && membresia.rol === "admin",
    ),
    nombresAsignados,
    nombresSimulados: params.nombresSimulados,
  });
}

async function nombresAsignadosEnElClub(
  usuarioId: string,
  clubId: string,
): Promise<string[]> {
  const supabase = await supabaseServidor();
  const hoy = fechaHoyIso();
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
    .select("alta, baja, rol:rol_id (nombre)")
    .eq("club_id", clubId)
    .eq("persona_id", persona.id);
  if (error) throw error;

  const nombres: string[] = [];
  for (const fila of data ?? []) {
    const vigente = hayRolActivo(
      [
        {
          id: "vigencia",
          rolId: "rol",
          divisionAnioId: null,
          deporteId: null,
          actividadId: null,
          alta: fila.alta,
          baja: fila.baja,
        },
      ],
      hoy,
    );
    if (!vigente) continue;
    const rol = fila.rol;
    const nombre = Array.isArray(rol) ? rol[0]?.nombre : rol?.nombre;
    if (nombre) nombres.push(nombre);
  }
  return nombres;
}

async function cargarDatosBarraSimulacion(club: {
  id: string;
  slug: string;
  nombre: string;
}): Promise<DatosBarraSimulacion> {
  const [estado, personas, roles, divisionesAnio] = await Promise.all([
    estadoSimulacionDelPedido(club.id),
    personasConRolesActivosParaSimular(club.id),
    rolesParaSimular(club.id),
    divisionesAnioParaAsignar(club.id),
  ]);
  return {
    clubId: club.id,
    slug: club.slug,
    nombreClub: club.nombre,
    estado,
    personas,
    roles,
    divisionesAnio,
  };
}
