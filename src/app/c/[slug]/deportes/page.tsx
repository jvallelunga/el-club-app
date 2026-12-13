import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { DeportesDelClub } from "@/ui/features/deportes/deportes-del-club";
import {
  guardarCondicionDelClub,
  quitarDeporteDelClub,
  sumarDeporteAlClub,
} from "@/datos/comandos/deportes-del-club";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { cantidadDivisionesPorDeporte } from "@/datos/consultas/divisiones";
import { plantelPorClub } from "@/datos/consultas/historial";
import { participacionesEnPlantelDelClub } from "@/datos/consultas/jugadores";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { deportesDelClub } from "@/dominio/deportes";
import { cantidadJugadoresPorDeporteEnElAnio } from "@/dominio/jugadores";

export const dynamic = "force-dynamic";

export default async function PaginaDeportesDelClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ruta = `/c/${slug}/deportes`;
  const { club, paneles, secciones, clubShell } = await cargarPanelClub({
    slug,
    siguiente: ruta,
    permiso: {
      codigos: ["deportes.ver", "divisiones_anio.ver", "entrenamientos.ver"],
      enAlgunAlcance: true,
      seccion: "Deportes",
    },
  });
  const anioEnCurso = new Date().getFullYear();
  const [catalogo, elegidos, participaciones, divisionesPorDeporte, plantel] =
    await Promise.all([
      listarDeportes(),
      deportesElegidosPorElClub(club.id),
      participacionesEnPlantelDelClub(club.id),
      cantidadDivisionesPorDeporte(club.id),
      plantelPorClub(club.id),
    ]);
  const jugadoresPorDeporte = cantidadJugadoresPorDeporteEnElAnio(
    participaciones,
    anioEnCurso,
  );

  return (
    <ShellAdmin
      titulo="Deportes"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="deportes-club"
      salirEnMobile={false}
    >
      <DeportesDelClub
        nombreClub={club.nombre}
        slugClub={club.slug}
        deportes={deportesDelClub(catalogo, elegidos)}
        jugadoresPorDeporte={jugadoresPorDeporte}
        divisionesPorDeporte={divisionesPorDeporte}
        vinculosJugador={participaciones}
        deportesConPlantel={plantel.deporteIds}
        sumar={sumarDeporteAlClub.bind(null, club.id)}
        quitar={quitarDeporteDelClub.bind(null, club.id)}
        guardarCondicion={guardarCondicionDelClub.bind(null, club.id)}
      />
    </ShellAdmin>
  );
}
