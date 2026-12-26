import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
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
import {
  PESTANAS_DEL_TORNEO,
  esDelFormularioDelTorneo,
  pestanaPedida,
  pestanasConLink,
} from "@/dominio/pestanas-de-detalle";
import { PestanasDeSeccion } from "@/ui/compartidos/pestanas-de-seccion";
import { FormularioTorneo } from "@/ui/features/torneos/formulario-torneo";
import { PartidosTorneo } from "@/ui/features/torneos/partidos-torneo";
import { TablaParticipantesTorneo } from "@/ui/features/torneos/tabla-participantes-torneo";

export const dynamic = "force-dynamic";

export default async function PaginaTorneo({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; torneoId: string }>;
  searchParams: Promise<{ pestana?: string | string[] }>;
}) {
  const { slug, torneoId } = await params;
  const pestana = pestanaPedida(PESTANAS_DEL_TORNEO, (await searchParams).pestana);
  const { club, paneles, secciones, clubShell, simulacion, efectivos, subtitulo} = await cargarPanelClub({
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
  const enFormulario = esDelFormularioDelTorneo(pestana);
  const deportes = esCreador && enFormulario
    ? await deportesParaTorneoDelClub(club.id, torneo.deporteId)
    : [];
  const participantes =
    pestana === "equipos"
      ? await participantesDelTorneo({
          torneoId: torneo.id,
          clubId: club.id,
          esCreador,
          condicion: torneo.condicion,
          anio: torneo.anio,
          deporteId: torneo.deporteId,
        })
      : null;
  const partidos =
    pestana === "equipos" || pestana === "partidos"
      ? await partidosDelTorneo({
          torneoId: torneo.id,
          clubId: club.id,
          esCreador,
          puntuacion: torneo.puntuacion,
          desempate: torneo.desempate,
        })
      : null;
  const jugadores =
    pestana === "partidos" && partidos
      ? await jugadoresDePartidosDelTorneo({
          torneoId: torneo.id,
          clubId: club.id,
          partidos: partidos.partidos,
        })
      : null;

  return (
    <ShellAdmin
      titulo={torneo.nombre}
      subtitulo={subtitulo}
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
      <SeccionDePanel
        pestanas={
          <PestanasDeSeccion
            etiqueta={torneo.nombre}
            pestanas={pestanasConLink(PESTANAS_DEL_TORNEO, `/c/${club.slug}/torneos/${torneo.id}`)}
            activa={pestana}
          />
        }
      >
        {!esCreador && pestana === "general" ? (
          <p className="text-sm text-muted-foreground">
            {torneo.deporteNombre} · {torneo.anio}
          </p>
        ) : null}
        {!esCreador && pestana === "puntuacion" ? (
          <FormularioTorneo
            pestana="puntuacion"
            deportes={[{ id: torneo.deporteId, nombre: torneo.deporteNombre }]}
            anioEnCurso={anioEnCurso}
            inicial={torneo}
            soloLectura
            deporteYAnioFijos
            puedeBorrar={false}
            volverHref={`/c/${club.slug}/torneos`}
          />
        ) : null}
        {esCreador && enFormulario ? (
          <FormularioTorneo
            pestana={pestana}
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
        ) : null}
        {participantes && partidos ? (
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
                ? crearClubNoAfiliadoEnTorneo.bind(null, club.id, torneo.id)
                : undefined
            }
            rutaClubNoAfiliado={`/c/${club.slug}/clubes-no-afiliados`}
          />
        ) : null}
        {partidos && jugadores ? (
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
        ) : null}
      </SeccionDePanel>
    </ShellAdmin>
  );
}
