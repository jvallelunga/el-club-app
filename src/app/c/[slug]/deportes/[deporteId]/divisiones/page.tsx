import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { DivisionesDelDeporte } from "@/ui/features/deportes/divisiones-del-deporte";
import {
  borrarActividad,
  crearActividad,
  editarActividad,
} from "@/datos/comandos/actividades";
import {
  borrarDivision,
  crearDivision,
  editarDivision,
  reordenarDivision,
} from "@/datos/comandos/divisiones";
import { actividadesDelDeporte } from "@/datos/consultas/actividades";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { divisionesDelDeporte } from "@/datos/consultas/divisiones";
import { formatosDelDeporte } from "@/datos/consultas/formatos";
import { plantelPorClub } from "@/datos/consultas/historial";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { deportesDelClub } from "@/dominio/deportes";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaDivisionesDelDeporte({
  params,
}: {
  params: Promise<{ slug: string; deporteId: string }>;
}) {
  const { slug, deporteId } = await params;
  const ruta = `/c/${slug}/deportes/${deporteId}/divisiones`;
  const { club, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
    slug,
    siguiente: ruta,
    permiso: {
      codigos: ["deportes.ver", "divisiones_anio.ver"],
      enAlgunAlcance: true,
      seccion: "Actividades y divisiones",
    },
  });

  const [catalogo, elegidos, actividades, divisiones, formatos, plantel] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    actividadesDelDeporte(club.id, deporteId),
    divisionesDelDeporte(club.id, deporteId),
    formatosDelDeporte(deporteId),
    plantelPorClub(club.id),
  ]);

  const deporte = deportesDelClub(catalogo, elegidos).find(
    (item) => item.id === deporteId && item.enClub,
  );
  if (!deporte) notFound();

  return (
    <ShellAdmin
      titulo="Actividades y divisiones"
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}/deportes`, etiqueta: "Volver a Deportes" }}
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
      <DivisionesDelDeporte
        nombreDeporte={deporte.nombre}
        icono={deporte.icono}
        actividades={actividades}
        divisiones={divisiones}
        formatos={formatos}
        baseRuta={`/c/${club.slug}/deportes/${deporteId}/divisiones`}
        crearActividad={crearActividad.bind(null, club.id, deporteId)}
        editarActividad={editarActividad.bind(null, club.id, deporteId)}
        borrarActividad={borrarActividad.bind(null, club.id, deporteId)}
        crear={crearDivision.bind(null, club.id, deporteId)}
        editar={editarDivision.bind(null, club.id, deporteId)}
        borrar={borrarDivision.bind(null, club.id, deporteId)}
        reordenar={reordenarDivision.bind(null, club.id, deporteId)}
        idsConPlantel={plantel.divisionIds}
        idsActividadesConPlantel={plantel.actividadIds}
        deporteArchivado={deporte.archivado}
        anioPasado={new Date().getFullYear() - 1}
      />
    </ShellAdmin>
  );
}
