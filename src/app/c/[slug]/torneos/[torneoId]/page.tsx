import { notFound } from "next/navigation";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { borrarTorneoDelClub, editarTorneoDelClub } from "@/datos/comandos/torneos";
import {
  aceptarInvitacion,
  invitarClubAlTorneo,
  rechazarInvitacion,
  renombrarInvitacion,
  retirarInvitacion,
  sacarEquipoDelTorneo,
  sacarRivalDelTorneo,
  sumarRivalAlTorneo,
} from "@/datos/comandos/participantes-torneo";
import { crearClubNoAfiliadoEnTorneo } from "@/datos/comandos/rivales-externos";
import {
  borrarPartidoTorneo,
  borrarResultadoTorneo,
  cargarPartidoTorneo,
  confirmarResultadoTorneo,
  descartarPropuestasTorneo,
  editarPartidoTorneo,
  enviarResultadoTorneo,
  marcarNoPresentacionTorneo,
} from "@/datos/comandos/partidos-torneo";
import { participantesDelTorneo } from "@/datos/consultas/participantes-torneo";
import { partidosDelTorneo } from "@/datos/consultas/partidos-torneo";
import { jugadoresDePartidosDelTorneo } from "@/datos/consultas/jugadores-partido-torneo";
import {
  elegirJugadorPartido,
  sacarJugadorPartido,
} from "@/datos/comandos/jugadores-partido-torneo";
import { divisionesDondeEligeJugadores } from "@/dominio/jugador-partido-torneo";
import { deportesParaTorneoDelClub, torneoDelClub } from "@/datos/consultas/torneos";
import {
  deporteRecibeReglasDeRugby,
  PERMISO_GESTIONAR_TORNEOS,
  PERMISO_VER_TORNEOS,
} from "@/dominio/torneo";
import { permisoEsClubWide } from "@/dominio/permisos-efectivos";
import { FormularioTorneo } from "@/ui/features/torneos/formulario-torneo";
import { PartidosTorneo } from "@/ui/features/torneos/partidos-torneo";
import { TablaParticipantesTorneo } from "@/ui/features/torneos/tabla-participantes-torneo";

export const dynamic = "force-dynamic";

export default async function PaginaTorneo({
  params,
}: {
  params: Promise<{ slug: string; torneoId: string }>;
}) {
  const { slug, torneoId } = await params;
  const { club, paneles, secciones, clubShell, simulacion, efectivos } =
    await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/torneos/${torneoId}`,
      permiso: {
        codigos: [PERMISO_VER_TORNEOS, "torneos.elegir_jugadores"],
        enAlgunAlcance: true,
        seccion: "Torneo",
      },
    });
  const anioEnCurso = new Date().getFullYear();
  const torneo = await torneoDelClub(club.id, torneoId, anioEnCurso);
  if (!torneo) notFound();
  const puedeGestionar = permisoEsClubWide(efectivos, PERMISO_GESTIONAR_TORNEOS);
  const esCreador = torneo.clubId === club.id;
  const deportes = esCreador
    ? await deportesParaTorneoDelClub(club.id, torneo.deporteId)
    : [];
  const participantes = await participantesDelTorneo({
    torneoId: torneo.id,
    clubId: club.id,
    esCreador,
    condicion: torneo.condicion,
    anio: torneo.anio,
    deporteId: torneo.deporteId,
  });
  const partidos = await partidosDelTorneo({
    torneoId: torneo.id,
    clubId: club.id,
    esCreador,
    puntuacion: torneo.puntuacion,
    desempate: torneo.desempate,
  });
  const jugadores = await jugadoresDePartidosDelTorneo({
    torneoId: torneo.id,
    clubId: club.id,
    partidos: partidos.partidos,
  });

  return (
    <ShellAdmin
      titulo={torneo.nombre}
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}/torneos`, etiqueta: "Volver a torneos" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="torneos"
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
      <div className="flex w-full flex-col gap-4">
        <EncabezadoPanel etiqueta="Torneos" titulo={torneo.nombre} />
        {esCreador ? (
          <FormularioTorneo
            deportes={deportes}
            anioEnCurso={anioEnCurso}
            inicial={torneo}
            soloLectura={torneo.soloLectura || !puedeGestionar}
            deporteYAnioFijos={torneo.deporteYAnioFijos}
            puedeBorrar={puedeGestionar && torneo.puedeBorrar}
            volverHref={`/c/${club.slug}/torneos`}
            guardar={editarTorneoDelClub.bind(null, club.id, torneo.id)}
            borrar={borrarTorneoDelClub.bind(null, club.id, torneo.id)}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {torneo.deporteNombre} · {torneo.anio}
          </p>
        )}
        <TablaParticipantesTorneo
          esCreador={esCreador}
          clubId={club.id}
          puedeGestionar={puedeGestionar}
          soloLectura={torneo.soloLectura}
          invitaciones={participantes.invitaciones}
          rivales={participantes.rivales}
          clubes={participantes.clubes}
          divisionesPorClub={participantes.divisionesPorClub}
          rivalesDisponibles={participantes.rivalesDisponibles}
          planteles={participantes.planteles}
          idsConPartido={partidos.idsConPartido}
          invitar={invitarClubAlTorneo.bind(null, club.id, torneo.id)}
          retirar={retirarInvitacion.bind(null, club.id, torneo.id)}
          aceptar={aceptarInvitacion.bind(null, club.id, torneo.id)}
          rechazar={rechazarInvitacion.bind(null, club.id, torneo.id)}
          renombrar={renombrarInvitacion.bind(null, club.id, torneo.id, esCreador)}
          sacarEquipo={sacarEquipoDelTorneo.bind(null, club.id, torneo.id, esCreador)}
          sumarRival={sumarRivalAlTorneo.bind(null, club.id, torneo.id)}
          sacarRival={sacarRivalDelTorneo.bind(null, club.id, torneo.id)}
          crearClubNoAfiliado={
            esCreador
              ? crearClubNoAfiliadoEnTorneo.bind(
                  null,
                  club.id,
                  torneo.id,
                  torneo.deporteId,
                )
              : undefined
          }
          hrefClubNoAfiliado={(rivalId) =>
            `/c/${club.slug}/clubes-no-afiliados/${rivalId}`
          }
        />
        <PartidosTorneo
          esCreador={esCreador}
          clubId={club.id}
          puedeGestionar={puedeGestionar}
          soloLectura={torneo.soloLectura}
          rugby={deporteRecibeReglasDeRugby(torneo.deporteNombre)}
          participantes={partidos.participantes}
          lugares={partidos.lugares}
          partidos={partidos.partidos}
          tabla={partidos.tabla}
          cargar={cargarPartidoTorneo.bind(null, club.id, torneo.id)}
          editar={editarPartidoTorneo.bind(null, club.id, torneo.id)}
          borrar={borrarPartidoTorneo.bind(null, club.id, torneo.id)}
          enviar={enviarResultadoTorneo.bind(null, club.id, torneo.id)}
          confirmar={confirmarResultadoTorneo.bind(null, club.id, torneo.id)}
          borrarResultado={borrarResultadoTorneo.bind(null, club.id, torneo.id)}
          descartar={descartarPropuestasTorneo.bind(null, club.id, torneo.id)}
          marcarNoPresentacion={marcarNoPresentacionTorneo.bind(null, club.id, torneo.id)}
          jugadores={jugadores}
          divisionesDondeElige={divisionesDondeEligeJugadores(efectivos)}
          condicion={torneo.condicion}
          anio={torneo.anio}
          elegirJugador={elegirJugadorPartido.bind(null, club.id, torneo.id)}
          sacarJugador={sacarJugadorPartido.bind(null, club.id, torneo.id)}
        />
      </div>
    </ShellAdmin>
  );
}
