import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { JugadoresDelDeporte } from "@/ui/features/deportes/jugadores-del-deporte";
import { adminDelClubRequerido, sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { participacionesEnPlantelDelClub } from "@/datos/consultas/jugadores";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { anioPedido, aniosDelSelector } from "@/dominio/division-anio";
import { deportesDelClub } from "@/dominio/deportes";
import { jugadoresDelDeporteEnElAnio } from "@/dominio/jugadores";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { inicialesDesdeNombre } from "@/dominio/slug";

export const dynamic = "force-dynamic";

export default async function PaginaJugadoresDelDeporte({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; deporteId: string }>;
  searchParams: Promise<{ anio?: string }>;
}) {
  const { slug, deporteId } = await params;
  const { anio: anioEnLaUrl } = await searchParams;
  const ruta = `/c/${slug}/deportes/${deporteId}/jugadores`;
  const sesion = await sesionRequerida(ruta);
  const club = await clubPorSlug(slug);
  if (!club) notFound();
  await adminDelClubRequerido(club.id, ruta);

  const anioEnCurso = new Date().getFullYear();
  const anio = anioPedido(anioEnLaUrl, anioEnCurso);
  const [catalogo, elegidos, participaciones, paneles] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    participacionesEnPlantelDelClub(club.id, { deporteId, anio }),
    panelesDeLaSesion(sesion),
  ]);

  const deporte = deportesDelClub(catalogo, elegidos).find(
    (item) => item.id === deporteId && item.enClub,
  );
  if (!deporte) notFound();

  const clubShell = {
    slug: club.slug,
    nombre: club.nombre,
    iniciales: inicialesDesdeNombre(club.nombre),
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
  };

  return (
    <ShellAdmin
      titulo={deporte.nombre}
      subtitulo="Jugadores del deporte"
      atras={{ href: `/c/${club.slug}/deportes`, etiqueta: "Volver a Deportes" }}
      club={clubShell}
      paneles={paneles}
      activo="deportes-club"
      salirEnMobile={false}
    >
      <JugadoresDelDeporte
        nombreDeporte={deporte.nombre}
        icono={deporte.icono}
        anio={anio}
        anios={aniosDelSelector(anioEnCurso, anio)}
        rutaConAnio={(elegido) => `${ruta}?anio=${elegido}`}
        jugadores={jugadoresDelDeporteEnElAnio(participaciones, deporteId, anio)}
      />
    </ShellAdmin>
  );
}
