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
  asignacionesDelClub,
  divisionesAnioParaAsignar,
  listarRolesAsignables,
} from "@/datos/consultas/asignacion-roles";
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
  const { club, paneles, secciones, clubShell, simulacion, efectivos } = await cargarPanelClub({
    slug,
    siguiente: ruta,
    permiso: { codigo: "personas.ver", seccion: "Personas" },
  });

  const anioEnCurso = new Date().getFullYear();
  const hoy = fechaHoyIso();
  const [personas, historialPorPersona, asignaciones, roles, divisionesAnio, hechos] =
    await Promise.all([
      personasDelClub(club.id),
      historialesDelClub(club.id),
      asignacionesDelClub(club.id),
      listarRolesAsignables(),
      divisionesAnioParaAsignar(club.id),
      hechosVinculosDelAnio(club.id, anioEnCurso),
    ]);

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
            .map((grupo) => grupo.titulo.split(" · ")[1])
            .filter((nombre): nombre is string => Boolean(nombre)),
        ),
      ].sort((a, b) => a.localeCompare(b, "es")),
    };
  });

  return (
    <ShellAdmin
      titulo="Personas"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="personas"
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
      <PersonasMasterDetail
        personas={personasEnFicha}
        clubSlug={club.slug}
        roles={roles}
        divisionesAnio={divisionesAnio}
        anioEnCurso={anioEnCurso}
        cargar={cargarPersona.bind(null, club.id)}
        editar={editarPersona.bind(null, club.id)}
        borrar={borrarPersona.bind(null, club.id)}
        asignarRol={asignarRol.bind(null, club.id)}
        revocarAsignacion={revocarAsignacion.bind(null, club.id)}
        habilitarAcceso={habilitarAcceso.bind(null, club.id)}
        revocarAcceso={revocarAcceso.bind(null, club.id)}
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
