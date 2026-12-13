import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { PersonasPrototypeHost } from "@/ui/features/personas/prototype/host";
import { PlanillaSocios } from "@/ui/features/socios/planilla-socios";
import { borrarSocio, cargarSocio, editarSocio } from "@/datos/comandos/socios";
import { adminDelClubRequerido, sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { participacionesEnPlantelDelClub } from "@/datos/consultas/jugadores";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { historialesDelClub } from "@/datos/consultas/historial";
import { sociosDelClub } from "@/datos/consultas/socios";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { nombresDeportesPorSocio } from "@/dominio/jugadores";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { inicialesDesdeNombre } from "@/dominio/slug";

export const dynamic = "force-dynamic";

export default async function PaginaSocios({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ variant?: string; prototype?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ruta = `/c/${slug}/socios`;
  const sesion = await sesionRequerida(ruta);
  const club = await clubPorSlug(slug);
  if (!club) notFound();
  await adminDelClubRequerido(club.id, ruta);
  const [socios, participaciones, catalogo, paneles, historialPorSocio] = await Promise.all([
    sociosDelClub(club.id),
    participacionesEnPlantelDelClub(club.id),
    listarDeportes(),
    panelesDeLaSesion(sesion),
    historialesDelClub(club.id),
  ]);
  const deportesPorSocio = nombresDeportesPorSocio(participaciones, catalogo);

  const clubShell = {
    slug: club.slug,
    nombre: club.nombre,
    iniciales: inicialesDesdeNombre(club.nombre),
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
  };

  // Prototipo #141: por defecto en esta rama. `?prototype=0` vuelve a la planilla actual.
  const prototipoActivo = sp.prototype !== "0";
  const variant = sp.variant ?? "B";

  return (
    <ShellAdmin
      titulo={prototipoActivo ? "Personas (prototipo)" : "Socios"}
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      activo="socios"
      salirEnMobile={false}
    >
      {prototipoActivo ? (
        <PersonasPrototypeHost socios={socios} variant={variant} />
      ) : (
        <PlanillaSocios
          socios={socios}
          deportesPorSocio={deportesPorSocio}
          cargar={cargarSocio.bind(null, club.id)}
          editar={editarSocio.bind(null, club.id)}
          borrar={borrarSocio.bind(null, club.id)}
          historialPorSocio={historialPorSocio}
        />
      )}
    </ShellAdmin>
  );
}
