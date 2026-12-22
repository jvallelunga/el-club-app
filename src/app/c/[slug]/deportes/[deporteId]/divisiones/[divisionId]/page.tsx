import { notFound, redirect } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { DivisionAnio } from "@/ui/features/deportes/division-anio";
import { EntrenamientosDeLaDivision } from "@/ui/features/deportes/entrenamientos-de-la-division";
import { ResumenDeAsistencia } from "@/ui/features/deportes/resumen-de-asistencia";
import { SesionesDeLaDivision } from "@/ui/features/deportes/sesiones-de-la-division";
import { seccionInicialDeLaDivision } from "@/dominio/seccion-division";
import { SeccionesDeLaDivision } from "@/ui/features/deportes/secciones-de-la-division";
import { StaffDeLaDivision } from "@/ui/features/deportes/staff-de-la-division";
import {
  abrirDivisionAnioDelClub,
  agregarAlPlantelDeLaDivision,
  quitarDelPlantelDeLaDivision,
  traerJugadoresDeDivisionAnio,
} from "@/datos/comandos/division-anio";
import {
  excluirDelPlantelDeLaDivision,
  reincorporarAlPlantelDeLaDivision,
} from "@/datos/comandos/exclusion";
import {
  asignarStaffADivisionAnio,
  quitarStaffDeDivisionAnio,
  traerStaffDeDivisionAnio,
} from "@/datos/comandos/staff-anio";
import {
  eliminarEsquemaDeLaDivision,
  guardarEsquemaDeLaDivision,
  guardarPeriodoDeActividadesDeLaDivision,
} from "@/datos/comandos/esquema-semanal";
import {
  agregarEntrenamientoExtraDeLaDivision,
  reactivarSesionDeLaDivision,
  reprogramarSesionDeLaDivision,
  suspenderSesionDeLaDivision,
} from "@/datos/comandos/sesiones";
import { editarFichaStaff } from "@/datos/comandos/staff";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { divisionesDelDeporte } from "@/datos/consultas/divisiones";
import { actividadPorId } from "@/datos/consultas/actividades";
import { insigniasDeLesionDelClub } from "@/datos/consultas/lesiones";
import { fechaHoyIso } from "@/dominio/asignacion-roles";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { entrenamientosDeLaDivision } from "@/datos/consultas/entrenamientos";
import { planesPorSesionDeLaDivision } from "@/datos/consultas/plan-del-dia";
import { resumenDeLaDivision } from "@/datos/consultas/asistencia";
import { listarRolesAsignables } from "@/datos/consultas/asignacion-roles";
import { staffDeDivisionAnio } from "@/datos/consultas/staff";
import { personasParaStaff } from "@/datos/consultas/staff-referencias";
import { MENSAJE_ARCHIVADO_SOLO_LECTURA, sePuedeArmarElAnio } from "@/dominio/archivado";
import { anioPedido, periodoEfectivoDeDivisionAnio } from "@/dominio/division-anio";
import { deportesDelClub } from "@/dominio/deportes";
import type { PosicionDeJuego } from "@/dominio/posiciones-de-juego";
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

const ERRORES_AUSENTE = new Set([
  "Esa división ya no está en el deporte.",
  "Ese deporte no está en el club.",
]);

export default async function PaginaDivisionAnio({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; deporteId: string; divisionId: string }>;
  searchParams: Promise<{ anio?: string; seccion?: string }>;
}) {
  const { slug, deporteId, divisionId } = await params;
  const { anio: anioEnLaUrl, seccion } = await searchParams;
  const ruta = `/c/${slug}/deportes/${deporteId}/divisiones/${divisionId}`;
  const { club, efectivos, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
      slug,
      siguiente: ruta,
      permiso: {
        codigos: [
          "divisiones_anio.ver",
          "entrenamientos.ver",
          "deportes.ver",
        ],
        enAlgunAlcance: true,
        seccion: "División-año",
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

  const [abierta, personas, entrenamientos, rolesCatalogo] = await Promise.all([
    abrirDivisionAnioDelClub(club.id, deporteId, divisionId, anio),
    personasParaStaff(club.id),
    entrenamientosDeLaDivision({ clubId: club.id, divisionId, anio }),
    listarRolesAsignables(club.id),
  ]);
  if (!abierta.ok && ERRORES_AUSENTE.has(abierta.error)) notFound();
  const [staff, resumen] = await Promise.all([
    abierta.ok && abierta.divisionAnio.id
      ? staffDeDivisionAnio(club.id, abierta.divisionAnio.id, division.id)
      : Promise.resolve([]),
    abierta.ok ? resumenDeLaDivision(abierta.divisionAnio.id) : Promise.resolve(null),
  ]);
  const planesPorSesion = await planesPorSesionDeLaDivision({
    clubId: club.id,
    sesionIds: entrenamientos.sesiones.sesiones.map((sesion) => sesion.id),
  });

  const actividad = await actividadPorId(club.id, division.actividadId);
  const archivado =
    division.archivada === true || deporte.archivado || actividad?.archivada === true;
  const divisionAnioId = abierta.ok ? abierta.divisionAnio.id : null;
  // Badge operativo de hoy (#148): solo en el año en curso; el detalle, solo con lesiones.ver.
  const insignias =
    abierta.ok && divisionAnioId && abierta.vista.anio === anioEnCurso
      ? await insigniasDeLesionDelClub({
          clubId: club.id,
          personaIds: abierta.vista.plantel.map((j) => j.personaId),
          fecha: fechaHoyIso(),
          puedeVerDetalle: tienePermiso(efectivos, "lesiones.ver", divisionAnioId),
        })
      : {};
  const puedeVerDivision =
    !divisionAnioId ||
    tienePermiso(efectivos, "divisiones_anio.ver", divisionAnioId) ||
    tienePermiso(efectivos, "entrenamientos.ver", divisionAnioId) ||
    tienePermiso(efectivos, "deportes.ver", divisionAnioId);
  if (divisionAnioId && !puedeVerDivision) {
    const q = new URLSearchParams({ seccion: "esta división" });
    redirect(`/c/${club.slug}/acceso-restringido?${q.toString()}`);
  }
  const sinPermisoEdicion =
    !!divisionAnioId &&
    !tienePermiso(
      efectivos,
      "divisiones_anio.gestionar_jugadores",
      divisionAnioId,
    ) &&
    !tienePermiso(
      efectivos,
      "entrenamientos.gestionar_cronograma",
      divisionAnioId,
    ) &&
    !tienePermiso(
      efectivos,
      "divisiones_anio.gestionar_staff",
      divisionAnioId,
    );
  const soloLecturaPorAnio = !sePuedeArmarElAnio({
    anio,
    anioEnCurso,
    archivado,
  });
  const soloLectura = soloLecturaPorAnio || sinPermisoEdicion;
  const deporteEditablePosiciones = !archivado && deporte.borradoEn === null;
  const [catalogoPosiciones, plantelesActuales] = abierta.ok
    ? await Promise.all([
        posicionesPorDeporte(),
        plantelesActualesDelDeporte({ clubId: club.id, deporteId, anio: anioEnCurso }),
      ])
    : [{} as Record<string, PosicionDeJuego[]>, []];
  const listasPosiciones = !abierta.ok
    ? []
    : anio < anioEnCurso
      ? await listasDePosicionesAlCierre({
          clubId: club.id,
          deporteId,
          anio,
          catalogo: catalogoPosiciones[deporteId] ?? [],
        })
      : await listasDePosicionesDelClub(club.id, deporteId);
  const posicionesPorPersona = mapaDeListas(
    listasPosiciones.filter((lista) => lista.deporteId === deporteId),
  );
  const puedeEditarPosiciones = abierta.ok
    ? mapaPuedeEditarListas({
        personaIds: abierta.vista.plantel.map((jugador) => jugador.personaId),
        deporteEditable: deporteEditablePosiciones,
        pantallaEditable: pantallaPermiteEditarLista({ anio, anioEnCurso }),
        permisoClub: tienePermiso(efectivos, PERMISO_GESTIONAR_POSICIONES_DE_JUEGO),
        plantelesDelAnioEnCurso: plantelesActuales,
        tienePermisoEnDivision: (divisionAnioId) =>
          tienePermiso(efectivos, PERMISO_GESTIONAR_POSICIONES_DE_JUEGO, divisionAnioId),
      })
    : {};
  const avisoSoloLectura = archivado
    ? MENSAJE_ARCHIVADO_SOLO_LECTURA
    : soloLecturaPorAnio
      ? "Año pasado: solo lectura."
      : "Solo lectura: no tenés permiso para editar esta división.";
  const periodo = periodoEfectivoDeDivisionAnio({
    anio,
    inicio: abierta.ok ? abierta.divisionAnio.inicioActividades : null,
    fin: abierta.ok ? abierta.divisionAnio.finActividades : null,
  });

  return (
    <ShellAdmin
      titulo={division.nombre}
      subtitulo={subtitulo}
      atras={{
        href: `/c/${club.slug}/deportes/${deporteId}/divisiones`,
        etiqueta: "Volver a divisiones",
      }}
      camino={[
        {
          etiqueta: "Actividades",
          href: `/c/${club.slug}/deportes/${deporteId}/divisiones`,
        },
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
      {abierta.ok ? (
        <SeccionDePanel>
        <SeccionesDeLaDivision
          anio={abierta.vista.anio}
          anios={abierta.vista.anios}
          baseRuta={ruta}
          soloLectura={soloLectura}
          avisoSoloLectura={avisoSoloLectura}
          periodo={periodo}
          guardarPeriodo={guardarPeriodoDeActividadesDeLaDivision.bind(
            null,
            club.id,
            deporteId,
            divisionId,
            abierta.vista.anio,
          )}
          seccionInicial={seccionInicialDeLaDivision(seccion)}
          plantel={
            <DivisionAnio
              insignias={insignias}
              clubSlug={club.slug}
              anio={abierta.vista.anio}
              soloLectura={soloLectura}
              plantel={abierta.vista.plantel}
              excluidos={abierta.vista.excluidos}
              candidatos={abierta.vista.candidatos}
              cumplen={abierta.vista.cumplen}
              paraAgregar={abierta.vista.paraAgregar}
              agregar={agregarAlPlantelDeLaDivision.bind(
                null,
                club.id,
                deporteId,
                divisionId,
                anio,
              )}
              quitar={quitarDelPlantelDeLaDivision.bind(
                null,
                club.id,
                deporteId,
                divisionId,
                anio,
              )}
              excluir={excluirDelPlantelDeLaDivision.bind(
                null,
                club.id,
                deporteId,
                divisionId,
                anio,
              )}
              reincorporar={reincorporarAlPlantelDeLaDivision.bind(
                null,
                club.id,
                deporteId,
                divisionId,
                anio,
              )}
              traer={traerJugadoresDeDivisionAnio.bind(
                null,
                club.id,
                deporteId,
                divisionId,
                anio,
              )}
              posicionesPorPersona={posicionesPorPersona}
              catalogoPosiciones={catalogoPosiciones[deporteId] ?? []}
              puedeEditarPosiciones={puedeEditarPosiciones}
              sumarPosicion={sumarPosicionDeLaPersona.bind(null, club.id, deporteId)}
              quitarPosicion={quitarPosicionDeLaPersona.bind(null, club.id, deporteId)}
            />
          }
          staff={
            <section className="rounded-xl border border-border bg-card px-4 pb-4">
              <StaffDeLaDivision
                nombreDivision={division.nombre}
                anio={abierta.vista.anio}
                anioEnCurso={anioEnCurso}
                archivado={archivado}
                integrantes={staff}
                personas={personas}
                documentosPersonas={personas.map((p) => p.documento)}
                rolesDivisionAnio={rolesCatalogo.filter((r) => r.alcance === "division_anio")}
                asignar={asignarStaffADivisionAnio.bind(
                  null,
                  club.id,
                  deporteId,
                  divisionId,
                  abierta.vista.anio,
                )}
                quitar={quitarStaffDeDivisionAnio.bind(
                  null,
                  club.id,
                  deporteId,
                  divisionId,
                  abierta.vista.anio,
                )}
                editarFicha={editarFichaStaff.bind(null, club.id, deporteId)}
                traerStaff={traerStaffDeDivisionAnio.bind(
                  null,
                  club.id,
                  deporteId,
                  divisionId,
                  abierta.vista.anio,
                )}
              />
            </section>
          }
          entrenamientos={
            <SeccionDePanel>
              <EntrenamientosDeLaDivision
                nombreDivision={division.nombre}
                anio={abierta.vista.anio}
                divisionAnioId={abierta.divisionAnio.id}
                soloLectura={soloLectura}
                periodo={periodo}
                esquemas={entrenamientos.esquemas}
                otros={entrenamientos.otros}
                sedes={entrenamientos.sedes}
                guardar={guardarEsquemaDeLaDivision.bind(
                  null,
                  club.id,
                  deporteId,
                  divisionId,
                  abierta.vista.anio,
                )}
                eliminar={eliminarEsquemaDeLaDivision.bind(
                  null,
                  club.id,
                  deporteId,
                  divisionId,
                  abierta.vista.anio,
                )}
              />
              <SesionesDeLaDivision
                key={abierta.vista.anio}
                anio={abierta.vista.anio}
                hoy={entrenamientos.hoy}
                divisionAnioId={abierta.divisionAnio.id}
                soloLectura={soloLectura}
                sesiones={entrenamientos.sesiones.sesiones}
                conteos={entrenamientos.conteos}
                rutaAsistencia={`${ruta}/sesiones`}
                otras={entrenamientos.sesiones.otras}
                sedes={entrenamientos.sedes}
                reprogramar={reprogramarSesionDeLaDivision.bind(
                  null,
                  club.id,
                  deporteId,
                  divisionId,
                  abierta.vista.anio,
                )}
                suspender={suspenderSesionDeLaDivision.bind(
                  null,
                  club.id,
                  deporteId,
                  divisionId,
                  abierta.vista.anio,
                )}
                reactivar={reactivarSesionDeLaDivision.bind(
                  null,
                  club.id,
                  deporteId,
                  divisionId,
                  abierta.vista.anio,
                )}
                agregarExtra={agregarEntrenamientoExtraDeLaDivision.bind(
                  null,
                  club.id,
                  deporteId,
                  divisionId,
                  abierta.vista.anio,
                )}
                planesPorSesion={planesPorSesion}
                slugClub={club.slug}
              />
            </SeccionDePanel>
          }
          asistencia={
            <ResumenDeAsistencia
              key={abierta.vista.anio}
              anio={abierta.vista.anio}
              plantel={resumen?.plantel ?? []}
              sesiones={resumen?.sesiones ?? []}
              marcas={resumen?.marcas ?? []}
            />
          }
        />
        </SeccionDePanel>
      ) : (
        <p className="text-sm text-destructive" role="alert">
          {abierta.error}
        </p>
      )}
    </ShellAdmin>
  );
}
