import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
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
import { adminDelClubRequerido, sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { divisionesDelDeporte } from "@/datos/consultas/divisiones";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { entrenamientosDeLaDivision } from "@/datos/consultas/entrenamientos";
import { resumenDeLaDivision } from "@/datos/consultas/asistencia";
import { listarRolesAsignables } from "@/datos/consultas/asignacion-roles";
import { staffDeDivisionAnio } from "@/datos/consultas/staff";
import { personasParaStaff } from "@/datos/consultas/staff-referencias";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { MENSAJE_ARCHIVADO_SOLO_LECTURA, sePuedeArmarElAnio } from "@/dominio/archivado";
import { anioPedido, periodoEfectivoDeDivisionAnio } from "@/dominio/division-anio";
import { deportesDelClub } from "@/dominio/deportes";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { inicialesDesdeNombre } from "@/dominio/slug";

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
  const sesion = await sesionRequerida(ruta);
  const club = await clubPorSlug(slug);
  if (!club) notFound();
  await adminDelClubRequerido(club.id, ruta);

  const anioEnCurso = new Date().getFullYear();
  const anio = anioPedido(anioEnLaUrl, anioEnCurso);

  const [catalogo, elegidos, divisiones, paneles] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    divisionesDelDeporte(club.id, deporteId),
    panelesDeLaSesion(sesion),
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
    listarRolesAsignables(),
  ]);
  if (!abierta.ok && ERRORES_AUSENTE.has(abierta.error)) notFound();
  const [staff, resumen] = await Promise.all([
    abierta.ok && abierta.divisionAnio.id
      ? staffDeDivisionAnio(club.id, abierta.divisionAnio.id, division.id)
      : Promise.resolve([]),
    abierta.ok ? resumenDeLaDivision(abierta.divisionAnio.id) : Promise.resolve(null),
  ]);

  const archivado = division.archivada === true || deporte.archivado;
  const soloLectura = !sePuedeArmarElAnio({
    anio,
    anioEnCurso,
    archivado,
  });
  const avisoSoloLectura = archivado
    ? MENSAJE_ARCHIVADO_SOLO_LECTURA
    : "Año pasado: solo lectura.";
  const periodo = periodoEfectivoDeDivisionAnio({
    anio,
    inicio: abierta.ok ? abierta.divisionAnio.inicioActividades : null,
    fin: abierta.ok ? abierta.divisionAnio.finActividades : null,
  });
  const clubShell = {
    slug: club.slug,
    nombre: club.nombre,
    iniciales: inicialesDesdeNombre(club.nombre),
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
  };

  return (
    <ShellAdmin
      titulo={division.nombre}
      subtitulo={deporte.nombre}
      atras={{
        href: `/c/${club.slug}/deportes/${deporteId}/divisiones`,
        etiqueta: "Volver a divisiones",
      }}
      club={clubShell}
      paneles={paneles}
      activo="deportes-club"
      salirEnMobile={false}
    >
      {abierta.ok ? (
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
                socios={personas}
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
            <>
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
              />
            </>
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
      ) : (
        <p className="text-sm text-destructive" role="alert">
          {abierta.error}
        </p>
      )}
    </ShellAdmin>
  );
}
