import "server-only";

import { notFound } from "next/navigation";
import {
  accesoAlClubRequerido,
  permisoDelClubRequerido,
} from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import {
  seccionesNavDelClub,
  type PermisosEfectivos,
  type SeccionNavClub,
} from "@/dominio/permisos-efectivos";
import type { PanelesSesion, SesionApp } from "@/dominio/permisos";
import { inicialesDesdeNombre } from "@/dominio/slug";

export type ClubShell = {
  slug: string;
  nombre: string;
  iniciales: string;
  escudo: string | null;
};

export type PanelClubCargado = {
  club: NonNullable<Awaited<ReturnType<typeof clubPorSlug>>>;
  sesion: SesionApp;
  efectivos: PermisosEfectivos;
  paneles: PanelesSesion;
  secciones: SeccionNavClub[];
  clubShell: ClubShell;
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

  const paneles = await panelesDeLaSesion(sesion);
  return {
    club,
    sesion,
    efectivos,
    paneles,
    secciones: seccionesNavDelClub(efectivos),
    clubShell: {
      slug: club.slug,
      nombre: club.nombre,
      iniciales: inicialesDesdeNombre(club.nombre),
      escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
    },
  };
}
