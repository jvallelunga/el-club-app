import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { DeportesDelClub } from "@/ui/features/deportes/deportes-del-club";
import {
  quitarDeporteDelClub,
  sumarDeporteAlClub,
} from "@/datos/comandos/deportes-del-club";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { cantidadActividadesPorDeporte } from "@/datos/consultas/actividades";
import { cantidadDivisionesPorDeporte } from "@/datos/consultas/divisiones";
import { plantelPorClub } from "@/datos/consultas/historial";
import { participacionesEnPlantelDelClub } from "@/datos/consultas/jugadores";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { deportesDelClub, deportesParaHabilitar } from "@/dominio/deportes";
import { cantidadJugadoresPorDeporteEnElAnio } from "@/dominio/jugadores";
import { veTodasLasPersonas } from "@/dominio/secciones-del-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaDeportesDelClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ruta = `/c/${slug}/deportes`;
  const { club, paneles, secciones, clubShell, simulacion, sesion, efectivos, subtitulo } = await cargarPanelClub({
    slug,
    siguiente: ruta,
    permiso: {
      codigos: ["deportes.ver", "divisiones_anio.ver", "entrenamientos.ver"],
      enAlgunAlcance: true,
      seccion: "Deportes",
    },
  });
  const anioEnCurso = new Date().getFullYear();
  const puedeHabilitar = sesion.esSuperAdmin;
  const [catalogo, elegidos, participaciones, divisionesPorDeporte, actividadesPorDeporte, plantel] =
    await Promise.all([
      listarDeportes(),
      deportesElegidosPorElClub(club.id),
      participacionesEnPlantelDelClub(club.id),
      cantidadDivisionesPorDeporte(club.id),
      cantidadActividadesPorDeporte(club.id),
      plantelPorClub(club.id),
    ]);
  const jugadoresPorDeporte = cantidadJugadoresPorDeporteEnElAnio(
    participaciones,
    anioEnCurso,
  );
  const deportes = puedeHabilitar
    ? deportesParaHabilitar(catalogo, elegidos)
    : deportesDelClub(catalogo, elegidos);

  return (
    <ShellAdmin
      titulo="Deportes"
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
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
      <DeportesDelClub
        nombreClub={club.nombre}
        slugClub={club.slug}
        deportes={deportes}
        jugadoresPorDeporte={jugadoresPorDeporte}
        divisionesPorDeporte={divisionesPorDeporte}
        actividadesPorDeporte={actividadesPorDeporte}
        vinculosJugador={participaciones}
        deportesConPlantel={plantel.deporteIds}
        puedeHabilitar={puedeHabilitar}
        veTodasLasPersonas={veTodasLasPersonas(efectivos)}
        sumar={sumarDeporteAlClub.bind(null, club.id)}
        quitar={quitarDeporteDelClub.bind(null, club.id)}
      />
    </ShellAdmin>
  );
}
