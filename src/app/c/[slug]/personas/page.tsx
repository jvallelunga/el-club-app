import type { PersonaEnFicha } from "@/dominio/personas";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { PersonasMasterDetail } from "@/ui/features/personas/personas-master-detail";
import {
  asignarRol,
  habilitarAcceso,
  revocarAcceso,
  revocarAsignacion,
} from "@/datos/comandos/asignacion-roles";
import { borrarPersona, cargarPersona, editarPersona } from "@/datos/comandos/personas";
import {
  actividadesParaAsignar,
  ambitosConGestionDelActor,
  asignacionesDelClub,
  deportesClubParaAsignar,
  divisionesAnioParaAsignar,
  jerarquiaAsignacionDelClub,
  listarRolesAsignables,
} from "@/datos/consultas/asignacion-roles";
import { puedeAdministrarClub } from "@/dominio/permisos";
import { cargarSesion } from "@/datos/consultas/sesion";
import {
  agregarEvolucionALesion,
  cargarFichaDeLesiones,
  cargarLesion,
} from "@/datos/comandos/lesiones";
import { tienePermisoEnAlgunAlcance } from "@/dominio/permisos-efectivos";
import { historialesDelClub } from "@/datos/consultas/historial";
import { hechosVinculosDelAnio } from "@/datos/consultas/lista-personas";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { personasDelClub } from "@/datos/consultas/personas";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { posicionesPorDeporte } from "@/datos/consultas/posiciones-de-juego";
import {
  deportesJugadosPorPersona,
  eventosDePosicionesDelClub,
  historialVisible,
  listasDePosicionesDelClub,
  plantelesActualesDelDeporte,
} from "@/datos/consultas/posiciones-de-juego-persona";
import {
  quitarPosicionDeLaPersonaEnFicha,
  sumarPosicionDeLaPersonaEnFicha,
} from "@/datos/comandos/posiciones-de-juego-persona";
import { deportesDelClub } from "@/dominio/deportes";
import { tienePermiso } from "@/dominio/permisos-efectivos";
import {
  mapaPuedeEditarListas,
  PERMISO_GESTIONAR_POSICIONES_DE_JUEGO,
} from "@/dominio/posiciones-de-juego-de-la-persona";
import type { DeporteConPosiciones } from "@/dominio/posiciones-de-juego-de-la-persona";
import { fechaHoyIso } from "@/dominio/asignacion-roles";
import { vinculosDelAnioEnCurso } from "@/dominio/lista-personas";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
export const dynamic = "force-dynamic";

/** Extrae yyyy-mm-dd de un texto de historial «dd/mm/yyyy · …» (es-AR). */
function hoyDesdeTexto(texto: string): string {
  const m = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (!m) return new Date().toISOString().slice(0, 10);
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export default async function PaginaPersonas({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ruta = `/c/${slug}/personas`;
  const { club, paneles, secciones, clubShell, simulacion, efectivos, subtitulo} = await cargarPanelClub({
    slug,
    siguiente: ruta,
    permiso: {
      codigos: ["personas.ver", "personas.crear_editar", "roles.asignar_revocar"],
      seccion: "Personas",
    },
  });

  const anioEnCurso = new Date().getFullYear();
  const hoy = fechaHoyIso();
  const [
    personas,
    historialPorPersona,
    asignaciones,
    roles,
    divisionesAnio,
    deportesClub,
    actividades,
    jerarquia,
    hechos,
    catalogoDeportes,
    elegidos,
    listasPosiciones,
    catalogoPosiciones,
    deportesJugados,
    eventosPosiciones,
  ] = await Promise.all([
      personasDelClub(club.id),
      historialesDelClub(club.id),
      asignacionesDelClub(club.id),
      listarRolesAsignables(club.id),
      divisionesAnioParaAsignar(club.id),
      deportesClubParaAsignar(club.id),
      actividadesParaAsignar(club.id),
      jerarquiaAsignacionDelClub(club.id),
      hechosVinculosDelAnio(club.id, anioEnCurso),
      listarDeportes(),
      deportesElegidosPorElClub(club.id),
      listasDePosicionesDelClub(club.id),
      posicionesPorDeporte(),
      deportesJugadosPorPersona(club.id),
      eventosDePosicionesDelClub(club.id),
    ]);

  const sesion = await cargarSesion();
  const administraElClub = sesion ? puedeAdministrarClub(sesion, club.id) : false;
  const ambitosConGestion = sesion
    ? await ambitosConGestionDelActor(club.id, sesion.usuarioId)
    : [];

  const deportesEnClub = deportesDelClub(catalogoDeportes, elegidos).filter((deporte) => deporte.enClub);
  const plantelesPorDeporte = Object.fromEntries(
    await Promise.all(
      deportesEnClub.map(async (deporte) => [
        deporte.id,
        await plantelesActualesDelDeporte({
          clubId: club.id,
          deporteId: deporte.id,
          anio: anioEnCurso,
        }),
      ]),
    ),
  ) as Record<string, { personaId: string; divisionAnioId: string }[]>;

  const posicionesPorPersona: Record<string, DeporteConPosiciones[]> = {};
  for (const persona of personas) {
    const deporteIds = deportesJugados[persona.id] ?? [];
    posicionesPorPersona[persona.id] = deporteIds
      .map((deporteId) => {
        const deporte = deportesEnClub.find((item) => item.id === deporteId);
        if (!deporte) return null;
        const lista =
          listasPosiciones.find(
            (item) => item.personaId === persona.id && item.deporteId === deporteId,
          )?.posiciones ?? [];
        const puede = mapaPuedeEditarListas({
          personaIds: [persona.id],
          deporteEditable: !deporte.archivado && deporte.borradoEn === null,
          pantallaEditable: true,
          permisoClub: tienePermiso(efectivos, PERMISO_GESTIONAR_POSICIONES_DE_JUEGO),
          plantelesDelAnioEnCurso: plantelesPorDeporte[deporteId] ?? [],
          tienePermisoEnDivision: (divisionAnioId) =>
            tienePermiso(efectivos, PERMISO_GESTIONAR_POSICIONES_DE_JUEGO, divisionAnioId),
        });
        return {
          deporteId,
          nombre: deporte.nombre,
          posiciones: lista,
          catalogo: catalogoPosiciones[deporteId] ?? [],
          puedeEditar: puede[persona.id] === true,
          historial: historialVisible(
            eventosPosiciones.filter(
              (evento) => evento.personaId === persona.id && evento.deporteId === deporteId,
            ),
            deporte.nombre,
          ),
        };
      })
      .filter((item): item is DeporteConPosiciones => item !== null)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }

  const personasEnFicha: PersonaEnFicha[] = personas.map((p) => {
    const bloque = historialPorPersona[p.id];
    const comoJugador =
      bloque?.gruposJugador.map((grupo) => ({
        id: `${grupo.divisionAnioId}-jugador`,
        etiqueta: grupo.titulo,
        desde: `${grupo.titulo.slice(0, 4)}-01-01`,
        hasta: null as string | null,
      })) ?? [];
    const comoStaff =
      bloque?.ficha.staff.map((linea) => ({
        id: linea.id,
        etiqueta: linea.texto,
        desde: hoyDesdeTexto(linea.texto),
        hasta: null as string | null,
      })) ?? [];
    return {
      ...p,
      comoJugador,
      comoStaff,
      vinculoExterno: comoStaff[0]?.etiqueta ?? null,
      asignaciones: asignaciones[p.id] ?? [],
      vinculos: vinculosDelAnioEnCurso({
        personaId: p.id,
        anio: anioEnCurso,
        hoy,
        planteles: hechos.planteles,
        asignaciones: hechos.asignaciones,
      }),
      nombresDeportes: [
        ...new Set(
          (bloque?.gruposJugador ?? [])
            .map((grupo) => grupo.deporte)
            .filter((nombre): nombre is string => Boolean(nombre)),
        ),
      ].sort((a, b) => a.localeCompare(b, "es")),
    };
  });

  return (
    <ShellAdmin
      titulo="Personas"
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="personas"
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
      <PersonasMasterDetail
        personas={personasEnFicha}
        clubSlug={club.slug}
        roles={roles}
        divisionesAnio={divisionesAnio}
        deportesClub={deportesClub}
        actividades={actividades}
        administraElClub={administraElClub}
        ambitosConGestion={ambitosConGestion}
        jerarquia={jerarquia}
        anioEnCurso={anioEnCurso}
        cargar={cargarPersona.bind(null, club.id)}
        editar={editarPersona.bind(null, club.id)}
        borrar={borrarPersona.bind(null, club.id)}
        asignarRol={asignarRol.bind(null, club.id)}
        revocarAsignacion={revocarAsignacion.bind(null, club.id)}
        habilitarAcceso={habilitarAcceso.bind(null, club.id)}
        revocarAcceso={revocarAcceso.bind(null, club.id)}
        posicionesPorPersona={posicionesPorPersona}
        sumarPosicion={sumarPosicionDeLaPersonaEnFicha.bind(null, club.id)}
        quitarPosicion={quitarPosicionDeLaPersonaEnFicha.bind(null, club.id)}
        lesiones={
          tienePermisoEnAlgunAlcance(efectivos, "lesiones.ver")
            ? {
                cargarFicha: cargarFichaDeLesiones.bind(null, club.id),
                cargar: cargarLesion.bind(null, club.id),
                evolucionar: agregarEvolucionALesion.bind(null, club.id),
              }
            : undefined
        }
      />
    </ShellAdmin>
  );
}
