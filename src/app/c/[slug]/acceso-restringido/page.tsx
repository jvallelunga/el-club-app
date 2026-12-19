import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ShieldOff } from "lucide-react";
import { Button } from "@/ui/nativos/button";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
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
import {
  mensajeAccesoRestringido,
  seccionesNavDelClub,
  tieneAccesoAlClub,
} from "@/dominio/permisos-efectivos";
import { inicialesDesdeNombre } from "@/dominio/slug";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import { Etiqueta, Titular } from "@/ui/compartidos/estetica";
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
  const secciones = seccionesNavDelClub(efectivos);
  const nombreSeccion = seccion?.trim() || "esta sección";

  const clubShell = {
    slug: club.slug,
    nombre: club.nombre,
    iniciales: inicialesDesdeNombre(club.nombre),
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
  };

  const simulacion = sesion.esSuperAdmin
    ? {
        clubId: club.id,
        slug: club.slug,
        nombreClub: club.nombre,
        estado: await estadoSimulacionDelPedido(club.id),
        personas: await personasConRolesActivosParaSimular(club.id),
        roles: await rolesParaSimular(),
        divisionesAnio: await divisionesAnioParaAsignar(club.id),
      }
    : null;

  return (
    <ShellAdmin
      titulo="Acceso restringido"
      subtitulo={club.nombre}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      salirEnMobile={false}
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
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6 py-4">
        <div className="flex size-14 items-center justify-center border border-border bg-muted">
          <ShieldOff className="size-6 text-muted-foreground" aria-hidden />
        </div>
        <div className="flex flex-col gap-3">
          <Etiqueta>Permisos</Etiqueta>
          <Titular className="text-4xl">Acceso restringido</Titular>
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
      </div>
    </ShellAdmin>
  );
}
