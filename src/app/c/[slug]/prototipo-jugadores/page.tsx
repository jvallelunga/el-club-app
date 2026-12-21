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
import { participantesDelTorneo } from "@/datos/consultas/participantes-torneo";
import { partidosDelTorneo } from "@/datos/consultas/partidos-torneo";
import { torneoDelClub, torneosDelClub } from "@/datos/consultas/torneos";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { listarDeportes } from "@/datos/consultas/deportes";
import { divisionesDelDeporte } from "@/datos/consultas/divisiones";
import { supabaseServidor } from "@/datos/supabase-servidor";
import { sexoGuardado } from "@/datos/consultas/socios";
import {
  CONDICION_VACIA,
  condicionEfectiva,
  cumpleCondicion,
  cumpleCondicionEfectiva,
  type Condicion,
} from "@/dominio/condicion";
import { PERMISO_VER_TORNEOS } from "@/dominio/torneo";
import {
  PrototipoJugadores,
  type DatosPrototipoJugadores,
} from "@/ui/features/torneos/prototipo-jugadores";

export const dynamic = "force-dynamic";

const TORNEO_DE_PRUEBA = "6f032ad2-619c-4a07-9a45-5e169437c033";

function esProduccion(): boolean {
  if (process.env.VERCEL_ENV) return process.env.VERCEL_ENV === "production";
  return process.env.NODE_ENV === "production";
}

export default async function PaginaPrototipoJugadores({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (esProduccion()) notFound();
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/prototipo-jugadores`,
    permiso: { codigo: PERMISO_VER_TORNEOS, seccion: "Torneos" },
  });

  const datos = await cargarDatos(club.id);

  return (
    <ShellAdmin
      titulo="Jugadores"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}/torneos`, etiqueta: "Volver a torneos" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="torneos"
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
      <div className="flex w-full flex-col gap-4">
        <EncabezadoPanel etiqueta="Prototipo" titulo="Jugadores del partido" />
        {datos ? (
          <PrototipoJugadores datos={datos} />
        ) : (
          <p className="text-sm text-muted-foreground">
            No hay un torneo de este club con un equipo anotado para probar el
            prototipo.
          </p>
        )}
      </div>
    </ShellAdmin>
  );
}

async function cargarDatos(clubId: string): Promise<DatosPrototipoJugadores | null> {
  const anioEnCurso = new Date().getFullYear();
  const lista = await torneosDelClub(clubId);
  const elegido =
    lista.find((torneo) => torneo.id === TORNEO_DE_PRUEBA) ?? lista[0] ?? null;
  if (!elegido) return null;
  const torneo = await torneoDelClub(clubId, elegido.id, anioEnCurso);
  if (!torneo) return null;

  const esCreador = torneo.clubId === clubId;
  const [participantes, partidos] = await Promise.all([
    participantesDelTorneo({
      torneoId: torneo.id,
      clubId,
      esCreador,
      condicion: torneo.condicion,
      anio: torneo.anio,
    }),
    partidosDelTorneo({
      torneoId: torneo.id,
      clubId,
      esCreador,
      puntuacion: torneo.puntuacion,
      desempate: torneo.desempate,
    }),
  ]);

  const equiposReales = participantes.invitaciones
    .filter(
      (item) =>
        item.clubId === clubId &&
        item.estado === "aceptada" &&
        item.divisionAnioId,
    )
    .map((item) => ({
      id: item.id,
      nombre: item.nombreVisible,
      divisionAnioId: item.divisionAnioId as string,
      divisionNombre: item.divisionNombre ?? "División",
      dePrueba: false,
    }));
  if (equiposReales.length === 0) return null;

  const equipos = [...equiposReales];
  if (equiposReales.length === 1) {
    const base = equiposReales[0];
    equipos.push({
      id: `${base.id}-b`,
      nombre: `${base.nombre} B`,
      divisionAnioId: base.divisionAnioId,
      divisionNombre: base.divisionNombre,
      dePrueba: true,
    });
  }

  const nombres = new Map(partidos.participantes.map((item) => [item.id, item.nombre]));
  const partidosReales = partidos.partidos.map((partido) => ({
    id: partido.id,
    fecha: partido.fecha,
    hora: partido.hora,
    localId: partido.localId,
    visitanteId: partido.visitanteId,
    localNombre: nombres.get(partido.localId) ?? "Local",
    visitanteNombre: nombres.get(partido.visitanteId) ?? "Visitante",
    dePrueba: false,
  }));

  const partidosCargados = [...partidosReales];
  const equipoExtra = equipos.find((equipo) => equipo.dePrueba);
  const partidoBase = partidosReales.find(
    (partido) =>
      equiposReales.some((equipo) => equipo.id === partido.localId) ||
      equiposReales.some((equipo) => equipo.id === partido.visitanteId),
  );
  if (equipoExtra && partidoBase) {
    const rivalId = equiposReales.some((equipo) => equipo.id === partidoBase.localId)
      ? partidoBase.visitanteId
      : partidoBase.localId;
    partidosCargados.push({
      id: `${partidoBase.id}-b`,
      fecha: partidoBase.fecha,
      hora: "17:00",
      localId: equipoExtra.id,
      visitanteId: rivalId,
      localNombre: equipoExtra.nombre,
      visitanteNombre: nombres.get(rivalId) ?? partidoBase.visitanteNombre,
      dePrueba: true,
    });
  }

  const jugadores = await jugadoresDelDeporte({
    clubId,
    deporteId: torneo.deporteId,
    anio: torneo.anio,
    condicionTorneo: torneo.condicion,
  });

  return {
    torneoNombre: torneo.nombre,
    anio: torneo.anio,
    condicion: torneo.condicion,
    equipos,
    partidos: partidosCargados,
    jugadores,
    idsDelClub: equipos.map((equipo) => equipo.id),
  };
}

async function jugadoresDelDeporte(params: {
  clubId: string;
  deporteId: string;
  anio: number;
  condicionTorneo: Condicion;
}) {
  const supabase = await supabaseServidor();
  const [{ data: anios, error: errorAnios }, deportes, elegidos, divisiones] =
    await Promise.all([
      supabase
        .from("division_anio")
        .select("id, division_id")
        .eq("club_id", params.clubId)
        .eq("deporte_id", params.deporteId)
        .eq("anio", params.anio),
      listarDeportes(),
      deportesElegidosPorElClub(params.clubId),
      divisionesDelDeporte(params.clubId, params.deporteId),
    ]);
  if (errorAnios) throw errorAnios;
  if (!anios?.length) return [];

  const { data: plantel, error: errorPlantel } = await supabase
    .from("plantel_jugador")
    .select("division_anio_id, persona_id")
    .eq("club_id", params.clubId)
    .in(
      "division_anio_id",
      anios.map((fila) => fila.id),
    );
  if (errorPlantel) throw errorPlantel;
  if (!plantel?.length) return [];

  const personaIds = [...new Set(plantel.map((fila) => fila.persona_id))];
  const { data: personas, error: errorPersonas } = await supabase
    .from("persona")
    .select("id, nombre, apellido, nacimiento, sexo")
    .in("id", personaIds);
  if (errorPersonas) throw errorPersonas;

  const deporte = deportes.find((item) => item.id === params.deporteId);
  const clubDeporte = elegidos.find((item) => item.deporteId === params.deporteId);
  const condicionDeporte = deporte?.condicion ?? CONDICION_VACIA;
  const condicionClub = clubDeporte?.condicion ?? CONDICION_VACIA;
  const divisionPorId = new Map(divisiones.map((item) => [item.id, item]));
  const anioPorId = new Map(anios.map((fila) => [fila.id, fila]));
  const personaPorId = new Map((personas ?? []).map((fila) => [fila.id, fila]));

  const porPersona = new Map<
    string,
    {
      personaId: string;
      nombre: string;
      apellido: string;
      nacimiento: string;
      sexo: "M" | "F";
      divisionAnioIds: string[];
      divisionNombres: string[];
      conflictoPorDivision: Record<string, boolean>;
    }
  >();

  for (const fila of plantel) {
    const persona = personaPorId.get(fila.persona_id);
    const anio = anioPorId.get(fila.division_anio_id);
    const division = anio ? divisionPorId.get(anio.division_id) : undefined;
    if (!persona || !division) continue;
    const sexo = sexoGuardado(persona.sexo);
    const efectiva = condicionEfectiva(
      condicionDeporte,
      condicionClub,
      division.condicion,
    );
    const enConflicto = !cumpleCondicionEfectiva(
      efectiva,
      { sexo, fechaNacimiento: persona.nacimiento },
      params.anio,
    );
    const actual = porPersona.get(persona.id);
    if (actual) {
      actual.divisionAnioIds.push(fila.division_anio_id);
      actual.divisionNombres.push(division.nombre);
      actual.conflictoPorDivision[fila.division_anio_id] = enConflicto;
      continue;
    }
    porPersona.set(persona.id, {
      personaId: persona.id,
      nombre: persona.nombre,
      apellido: persona.apellido,
      nacimiento: persona.nacimiento,
      sexo,
      divisionAnioIds: [fila.division_anio_id],
      divisionNombres: [division.nombre],
      conflictoPorDivision: { [fila.division_anio_id]: enConflicto },
    });
  }

  return [...porPersona.values()]
    .map((jugador) => ({
      ...jugador,
      cumpleTorneo: cumpleCondicion(
        params.condicionTorneo,
        { sexo: jugador.sexo, fechaNacimiento: jugador.nacimiento },
        params.anio,
      ),
    }))
    .sort(
      (a, b) =>
        a.apellido.localeCompare(b.apellido, "es") ||
        a.nombre.localeCompare(b.nombre, "es"),
    );
}
