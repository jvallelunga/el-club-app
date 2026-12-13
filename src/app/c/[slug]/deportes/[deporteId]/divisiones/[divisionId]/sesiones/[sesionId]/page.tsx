import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { PaseDeAsistencia } from "@/ui/features/deportes/pase-de-asistencia";
import { guardarAsistenciaDeLaSesion } from "@/datos/comandos/asistencia";
import { adminDelClubRequerido, sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { divisionesDelDeporte } from "@/datos/consultas/divisiones";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { paseDeLaSesion } from "@/datos/consultas/asistencia";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { sePuedeArmarElAnio } from "@/dominio/archivado";
import { anioPedido } from "@/dominio/division-anio";
import { deportesDelClub } from "@/dominio/deportes";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { inicialesDesdeNombre } from "@/dominio/slug";

export const dynamic = "force-dynamic";

export default async function PaginaPaseDeAsistencia({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; deporteId: string; divisionId: string; sesionId: string }>;
  searchParams: Promise<{ anio?: string }>;
}) {
  const { slug, deporteId, divisionId, sesionId } = await params;
  const { anio: anioEnLaUrl } = await searchParams;
  const rutaDivision = `/c/${slug}/deportes/${deporteId}/divisiones/${divisionId}`;
  const sesion = await sesionRequerida(`${rutaDivision}/sesiones/${sesionId}`);
  const club = await clubPorSlug(slug);
  if (!club) notFound();
  await adminDelClubRequerido(club.id, `${rutaDivision}/sesiones/${sesionId}`);

  const anioEnCurso = new Date().getFullYear();
  const anio = anioPedido(anioEnLaUrl, anioEnCurso);

  const [catalogo, elegidos, divisiones, paneles] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    divisionesDelDeporte(club.id, deporteId),
    panelesDeLaSesion(sesion),
  ]);

  const deporte = deportesDelClub(catalogo, elegidos).find(
    (item) => item.id === deporteId && item.enClub,
  );
  const division = divisiones.find((item) => item.id === divisionId);
  if (!deporte || !division) notFound();

  const archivado = division.archivada === true || deporte.archivado;
  const abierto = await paseDeLaSesion({
    clubId: club.id,
    divisionId,
    anio,
    anioEnCurso,
    archivado,
    sesionId,
  });
  if (!abierto) notFound();

  const volver = `${rutaDivision}?anio=${anio}&seccion=entrenamientos`;
  const soloLectura = !sePuedeArmarElAnio({ anio, anioEnCurso, archivado });

  return (
    <ShellAdmin
      titulo="Asistencia"
      subtitulo={`${division.nombre} ${anio}`}
      atras={{ href: volver, etiqueta: `Sesiones · ${division.nombre} ${anio}` }}
      club={{
        slug: club.slug,
        nombre: club.nombre,
        iniciales: inicialesDesdeNombre(club.nombre),
        escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
      }}
      paneles={paneles}
      activo="deportes-club"
      salirEnMobile={false}
    >
      {abierto.ok ? (
        <PaseDeAsistencia
          volverHref={volver}
          divisionNombre={abierto.pase.sesion.divisionNombre}
          anio={anio}
          fecha={abierto.pase.sesion.fecha}
          horaInicio={abierto.pase.sesion.horaInicio}
          horaFin={abierto.pase.sesion.horaFin}
          lugarTexto={abierto.pase.sesion.lugarTexto}
          filas={abierto.pase.filas}
          soloLectura={soloLectura || abierto.pase.soloLectura}
          suspendida={abierto.pase.sesion.suspendida}
          motivoSuspension={abierto.pase.sesion.motivoSuspension}
          guardar={guardarAsistenciaDeLaSesion.bind(
            null,
            club.id,
            deporteId,
            divisionId,
            anio,
            sesionId,
          )}
        />
      ) : (
        <p className="text-sm text-destructive" role="alert">
          {abierto.error}
        </p>
      )}
    </ShellAdmin>
  );
}
