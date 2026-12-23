import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShieldOff } from "lucide-react";
import { Button } from "@/ui/nativos/button";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { subtituloParaClub } from "@/datos/consultas/panel-club";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { permisosDelClubDelPedido } from "@/datos/consultas/permisos-efectivos";
import {
  estadoSimulacionDelPedido,
  personasConRolesActivosParaSimular,
  rolesParaSimular,
} from "@/datos/consultas/simulacion";
import { divisionesAnioParaAsignar } from "@/datos/consultas/asignacion-roles";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { mensajeAccesoRestringido, tieneAccesoAlClub } from "@/dominio/permisos-efectivos";
import { administraRolesDelClub, seccionesNavDelClub } from "@/dominio/secciones-del-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaAccesoRestringido({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ seccion?: string }>;
}) {
  const { slug } = await params;
  const { seccion } = await searchParams;
  const sesion = await sesionRequerida(`/c/${slug}/acceso-restringido`);
  const club = await clubPorSlug(slug);
  if (!club) notFound();

  const efectivos = await permisosDelClubDelPedido(club.id);
  if (!tieneAccesoAlClub(efectivos)) {
    redirect("/sin-acceso");
  }

  const paneles = await panelesDeLaSesion(sesion);
  const nombreSeccion = seccion?.trim() || "esta sección";

  const clubShell = {
    slug: club.slug,
    nombre: club.nombre,
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
    colorPrincipal: club.color_principal,
    color2: club.color_2,
  };

  const simulacion = sesion.esSuperAdmin
    ? {
        clubId: club.id,
        slug: club.slug,
        nombreClub: club.nombre,
        estado: await estadoSimulacionDelPedido(club.id),
        personas: await personasConRolesActivosParaSimular(club.id),
        roles: await rolesParaSimular(club.id),
        divisionesAnio: await divisionesAnioParaAsignar(club.id),
      }
    : null;

  const secciones = seccionesNavDelClub(
    club.slug,
    efectivos,
    administraRolesDelClub({
      sesion,
      clubId: club.id,
      efectivos,
      simulando: Boolean(simulacion?.estado),
    }),
  );

  const subtitulo = await subtituloParaClub({
    sesion,
    clubId: club.id,
    nombresSimulados: simulacion?.estado
      ? simulacion.estado.roles.map((rol) => rol.nombre)
      : null,
  });

  return (
    <ShellAdmin
      titulo="Acceso restringido"
      subtitulo={subtitulo}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      barraSuperior={
        simulacion ? (
          <BarraSimulacion
            datos={simulacion}
            acciones={{
              simularPersona: simularPersonaDelClub,
              simularRoles: simularCombinacionDeRoles,
              salir: salirDeSimulacionDelClub,
            }}
          />
        ) : null
      }
    >
      <SeccionDePanel>
        <div className="flex size-14 items-center justify-center rounded-md border border-border bg-muted">
          <ShieldOff className="size-6 text-muted-foreground" aria-hidden />
        </div>
        <div className="flex flex-col gap-3">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {mensajeAccesoRestringido({
              seccion: nombreSeccion,
              nombreClub: club.nombre,
            })}
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Si lo necesitás, pedíselo a un administrador.
          </p>
        </div>
        <Button asChild className="h-12 w-full text-base tracking-wide uppercase sm:w-auto">
          <Link href={`/c/${club.slug}`}>Volver al inicio</Link>
        </Button>
      </SeccionDePanel>
    </ShellAdmin>
  );
}
