import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { PaseDeAsistencia } from "@/ui/features/deportes/pase-de-asistencia";
import { guardarAsistenciaDeLaSesion } from "@/datos/comandos/asistencia";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { divisionesDelDeporte } from "@/datos/consultas/divisiones";
import { actividadPorId } from "@/datos/consultas/actividades";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { insigniasDeLesionDelClub } from "@/datos/consultas/lesiones";
import { paseDeLaSesion } from "@/datos/consultas/asistencia";
import { sePuedeArmarElAnio } from "@/dominio/archivado";
import { anioPedido } from "@/dominio/division-anio";
import { deportesDelClub } from "@/dominio/deportes";
import { tienePermiso } from "@/dominio/permisos-efectivos";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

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
  const { club, efectivos, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
      slug,
      siguiente: `${rutaDivision}/sesiones/${sesionId}`,
      permiso: {
        codigo: "entrenamientos.ver",
        enAlgunAlcance: true,
        seccion: "Asistencia",
      },
    });

  const anioEnCurso = new Date().getFullYear();
  const anio = anioPedido(anioEnLaUrl, anioEnCurso);

  const [catalogo, elegidos, divisiones] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    divisionesDelDeporte(club.id, deporteId),
  ]);

  const deporte = deportesDelClub(catalogo, elegidos).find(
    (item) => item.id === deporteId && item.enClub,
  );
  const division = divisiones.find((item) => item.id === divisionId);
  if (!deporte || !division) notFound();

  const actividad = await actividadPorId(club.id, division.actividadId);
  const archivado =
    division.archivada === true || deporte.archivado || actividad?.archivada === true;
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
  const divisionAnioId = abierto.ok
    ? abierto.pase.sesion.divisionAnioId
    : null;
  const puedeTomar =
    !!divisionAnioId &&
    tienePermiso(efectivos, "entrenamientos.tomar_asistencia", divisionAnioId);
  const soloLectura =
    !sePuedeArmarElAnio({ anio, anioEnCurso, archivado }) || !puedeTomar;
  // Badge operativo en la fecha de la sesión, no hoy (#148). Informativo.
  const insignias =
    abierto.ok && divisionAnioId
      ? await insigniasDeLesionDelClub({
          clubId: club.id,
          personaIds: abierto.pase.filas.map((f) => f.personaId),
          fecha: abierto.pase.sesion.fecha,
          puedeVerDetalle: tienePermiso(efectivos, "lesiones.ver", divisionAnioId),
        })
      : {};

  return (
    <ShellAdmin
      titulo="Asistencia"
      subtitulo={subtitulo}
      atras={{ href: volver, etiqueta: `Sesiones · ${division.nombre} ${anio}` }}
      camino={[
        {
          etiqueta: "Actividades y divisiones",
          href: `/c/${club.slug}/deportes/${deporteId}/divisiones`,
        },
        { etiqueta: division.nombre, href: volver },
      ]}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="deportes-club"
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
          insignias={insignias}
          clubSlug={club.slug}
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
