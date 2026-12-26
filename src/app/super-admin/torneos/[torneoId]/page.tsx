import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { borrarTorneoExterno, editarTorneoExterno } from "@/datos/comandos/torneos";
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
import {
  borrarPartidoTorneo,
  borrarResultadoTorneo,
  cargarPartidoTorneo,
  confirmarResultadoTorneo,
  descartarPropuestasTorneo,
  editarPartidoTorneo,
  marcarNoPresentacionTorneo,
} from "@/datos/comandos/partidos-torneo";
import { participantesDelTorneo } from "@/datos/consultas/participantes-torneo";
import { partidosDelTorneo } from "@/datos/consultas/partidos-torneo";
import { deportesParaTorneoExterno, torneoExterno } from "@/datos/consultas/torneos";
import { deporteRecibeReglasDeRugby } from "@/dominio/torneo";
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

export default async function PaginaTorneoExterno({
  params,
  searchParams,
}: {
  params: Promise<{ torneoId: string }>;
  searchParams: Promise<{ pestana?: string | string[] }>;
}) {
  const { torneoId } = await params;
  const pestana = pestanaPedida(PESTANAS_DEL_TORNEO, (await searchParams).pestana);
  const sesion = await superAdminRequerido(`/super-admin/torneos/${torneoId}`);
  const paneles = await panelesDeLaSesion(sesion);
  const anioEnCurso = new Date().getFullYear();
  const torneo = await torneoExterno(torneoId, anioEnCurso);
  if (!torneo) notFound();
  const enFormulario = esDelFormularioDelTorneo(pestana);
  const deportes = enFormulario ? await deportesParaTorneoExterno() : [];
  const participantes =
    pestana === "equipos"
      ? await participantesDelTorneo({
          torneoId: torneo.id,
          clubId: null,
          esCreador: true,
          condicion: torneo.condicion,
          anio: torneo.anio,
          deporteId: torneo.deporteId,
        })
      : null;
  const partidos =
    pestana === "equipos" || pestana === "partidos"
      ? await partidosDelTorneo({
          torneoId: torneo.id,
          clubId: null,
          esCreador: true,
          puntuacion: torneo.puntuacion,
          desempate: torneo.desempate,
        })
      : null;

  return (
    <ShellAdmin
      titulo={torneo.nombre}
      subtitulo="Super Admin"
      tituloMobile={torneo.nombre}
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="torneos"
      atras={{ href: "/super-admin/torneos", etiqueta: "Volver a torneos" }}
    >
      <SeccionDePanel
        pestanas={
          <PestanasDeSeccion
            etiqueta={torneo.nombre}
            pestanas={pestanasConLink(PESTANAS_DEL_TORNEO, `/super-admin/torneos/${torneo.id}`)}
            activa={pestana}
          />
        }
      >
        {enFormulario ? (
          <FormularioTorneo
            pestana={pestana}
            deportes={deportes}
            anioEnCurso={anioEnCurso}
            inicial={torneo}
            soloLectura={torneo.soloLectura}
            deporteYAnioFijos={torneo.deporteYAnioFijos}
            puedeBorrar={torneo.puedeBorrar}
            volverHref="/super-admin/torneos"
            guardar={editarTorneoExterno.bind(null, torneo.id)}
            borrar={borrarTorneoExterno.bind(null, torneo.id)}
          />
        ) : null}
        {participantes && partidos ? (
          <TablaParticipantesTorneo
            esCreador
            clubId={null}
            puedeGestionar
            soloLectura={torneo.soloLectura}
            invitaciones={participantes.invitaciones}
            rivales={participantes.rivales}
            clubes={participantes.clubes}
            divisionesPorClub={participantes.divisionesPorClub}
            rivalesDisponibles={participantes.rivalesDisponibles}
            planteles={participantes.planteles}
            idsConPartido={partidos.idsConPartido}
            invitar={invitarClubAlTorneo.bind(null, null, torneo.id)}
            retirar={retirarInvitacion.bind(null, null, torneo.id)}
            aceptar={aceptarInvitacion.bind(null, "", torneo.id)}
            rechazar={rechazarInvitacion.bind(null, "", torneo.id)}
            renombrar={renombrarInvitacion.bind(null, null, torneo.id, true)}
            sacarEquipo={sacarEquipoDelTorneo.bind(null, null, torneo.id, true)}
            sumarRival={sumarRivalAlTorneo.bind(null, null, torneo.id)}
            sacarRival={sacarRivalDelTorneo.bind(null, null, torneo.id)}
          />
        ) : null}
        {pestana === "partidos" && partidos ? (
          <PartidosTorneo
            esCreador
            clubId={null}
            puedeGestionar
            soloLectura={torneo.soloLectura}
            rugby={deporteRecibeReglasDeRugby(torneo.deporteNombre)}
            participantes={partidos.participantes}
            lugares={partidos.lugares}
            partidos={partidos.partidos}
            tabla={partidos.tabla}
            cargar={cargarPartidoTorneo.bind(null, null, torneo.id)}
            editar={editarPartidoTorneo.bind(null, null, torneo.id)}
            borrar={borrarPartidoTorneo.bind(null, null, torneo.id)}
            confirmar={confirmarResultadoTorneo.bind(null, null, torneo.id)}
            borrarResultado={borrarResultadoTorneo.bind(null, null, torneo.id)}
            descartar={descartarPropuestasTorneo.bind(null, null, torneo.id)}
            marcarNoPresentacion={marcarNoPresentacionTorneo.bind(null, null, torneo.id)}
          />
        ) : null}
      </SeccionDePanel>
    </ShellAdmin>
  );
}
