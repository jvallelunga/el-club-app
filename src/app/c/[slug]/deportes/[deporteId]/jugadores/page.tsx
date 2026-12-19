import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { JugadoresDelDeporte } from "@/ui/features/deportes/jugadores-del-deporte";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { participacionesEnPlantelDelClub } from "@/datos/consultas/jugadores";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { anioPedido, aniosDelSelector } from "@/dominio/division-anio";
import { deportesDelClub } from "@/dominio/deportes";
import { jugadoresDelDeporteEnElAnio } from "@/dominio/jugadores";
import { tienePermiso } from "@/dominio/permisos-efectivos";
import {
  mapaPuedeEditarListas,
  pantallaPermiteEditarLista,
  PERMISO_GESTIONAR_POSICIONES_DE_JUEGO,
} from "@/dominio/posiciones-de-juego-de-la-persona";
import { posicionesPorDeporte } from "@/datos/consultas/posiciones-de-juego";
import {
  listasDePosicionesAlCierre,
  listasDePosicionesDelClub,
  mapaDeListas,
  plantelesActualesDelDeporte,
} from "@/datos/consultas/posiciones-de-juego-persona";
import {
  quitarPosicionDeLaPersona,
  sumarPosicionDeLaPersona,
} from "@/datos/comandos/posiciones-de-juego-persona";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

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
  const { club, efectivos, paneles, secciones, clubShell, simulacion} = await cargarPanelClub({
    slug,
    siguiente: ruta,
    permiso: {
      codigos: ["deportes.ver", "divisiones_anio.ver", "personas.ver"],
      enAlgunAlcance: true,
      seccion: "Jugadores",
    },
  });

  const anioEnCurso = new Date().getFullYear();
  const anio = anioPedido(anioEnLaUrl, anioEnCurso);
  const [catalogo, elegidos, participaciones] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    participacionesEnPlantelDelClub(club.id, { deporteId, anio }),
  ]);

  const deporte = deportesDelClub(catalogo, elegidos).find(
    (item) => item.id === deporteId && item.enClub,
  );
  if (!deporte) notFound();

  const jugadores = jugadoresDelDeporteEnElAnio(participaciones, deporteId, anio);
  const [catalogoPosiciones, plantelesActuales] = await Promise.all([
    posicionesPorDeporte(),
    plantelesActualesDelDeporte({ clubId: club.id, deporteId, anio: anioEnCurso }),
  ]);
  const catalogoDelDeporte = catalogoPosiciones[deporteId] ?? [];
  const listas =
    anio < anioEnCurso
      ? await listasDePosicionesAlCierre({
          clubId: club.id,
          deporteId,
          anio,
          catalogo: catalogoDelDeporte,
        })
      : await listasDePosicionesDelClub(club.id, deporteId);
  const deporteEditable = !deporte.archivado && deporte.borradoEn === null;
  const puedeEditarPosiciones = mapaPuedeEditarListas({
    personaIds: jugadores.map((jugador) => jugador.personaId),
    deporteEditable,
    pantallaEditable: pantallaPermiteEditarLista({ anio, anioEnCurso }),
    permisoClub: tienePermiso(efectivos, PERMISO_GESTIONAR_POSICIONES_DE_JUEGO),
    plantelesDelAnioEnCurso: plantelesActuales,
    tienePermisoEnDivision: (divisionAnioId) =>
      tienePermiso(efectivos, PERMISO_GESTIONAR_POSICIONES_DE_JUEGO, divisionAnioId),
  });

  return (
    <ShellAdmin
      titulo={deporte.nombre}
      subtitulo="Jugadores del deporte"
      atras={{ href: `/c/${club.slug}/deportes`, etiqueta: "Volver a Deportes" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="deportes-club"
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
      <JugadoresDelDeporte
        nombreDeporte={deporte.nombre}
        icono={deporte.icono}
        anio={anio}
        anios={aniosDelSelector(anioEnCurso, anio)}
        baseRuta={ruta}
        jugadores={jugadores}
        posicionesPorPersona={mapaDeListas(listas)}
        catalogoPosiciones={catalogoPosiciones[deporteId] ?? []}
        puedeEditarPosiciones={puedeEditarPosiciones}
        sumarPosicion={sumarPosicionDeLaPersona.bind(null, club.id, deporteId)}
        quitarPosicion={quitarPosicionDeLaPersona.bind(null, club.id, deporteId)}
      />
    </ShellAdmin>
  );
}
