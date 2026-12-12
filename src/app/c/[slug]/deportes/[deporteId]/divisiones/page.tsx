import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { DivisionesDelDeporte } from "@/ui/features/deportes/divisiones-del-deporte";
import {
  borrarDivision,
  crearDivision,
  editarDivision,
  reordenarDivision,
} from "@/datos/comandos/divisiones";
import { aplicarSalidaAutomatica } from "@/datos/comandos/jugadores";
import { adminDelClubRequerido, sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { divisionesDelDeporte } from "@/datos/consultas/divisiones";
import { plantelPorClub } from "@/datos/consultas/historial";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { deportesDelClub } from "@/dominio/deportes";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { inicialesDesdeNombre } from "@/dominio/slug";

export const dynamic = "force-dynamic";

export default async function PaginaDivisionesDelDeporte({
  params,
}: {
  params: Promise<{ slug: string; deporteId: string }>;
}) {
  const { slug, deporteId } = await params;
  const ruta = `/c/${slug}/deportes/${deporteId}/divisiones`;
  const sesion = await sesionRequerida(ruta);
  const club = await clubPorSlug(slug);
  if (!club) notFound();
  await adminDelClubRequerido(club.id, ruta);

  // Quienes ya no cumplen la efectiva salen del deporte (#110).
  await aplicarSalidaAutomatica(club.id, deporteId);

  const [catalogo, elegidos, divisiones, paneles, plantel] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    divisionesDelDeporte(club.id, deporteId),
    panelesDeLaSesion(sesion),
    plantelPorClub(club.id),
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
      subtitulo="Divisiones"
      atras={{ href: `/c/${club.slug}/deportes`, etiqueta: "Volver a Deportes" }}
      club={clubShell}
      paneles={paneles}
      activo="deportes-club"
      salirEnMobile={false}
    >
      <DivisionesDelDeporte
        nombreDeporte={deporte.nombre}
        icono={deporte.icono}
        divisiones={divisiones}
        rutaDivision={(id) => `/c/${club.slug}/deportes/${deporteId}/divisiones/${id}`}
        crear={crearDivision.bind(null, club.id, deporteId)}
        editar={editarDivision.bind(null, club.id, deporteId)}
        borrar={borrarDivision.bind(null, club.id, deporteId)}
        reordenar={reordenarDivision.bind(null, club.id, deporteId)}
        idsConPlantel={plantel.divisionIds}
        deporteArchivado={deporte.archivado}
        anioPasado={new Date().getFullYear() - 1}
      />
    </ShellAdmin>
  );
}
