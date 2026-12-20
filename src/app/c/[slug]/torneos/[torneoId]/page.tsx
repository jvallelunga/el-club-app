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
import { deportesParaTorneoDelClub, torneoDelClub } from "@/datos/consultas/torneos";
import { PERMISO_GESTIONAR_TORNEOS, PERMISO_VER_TORNEOS } from "@/dominio/torneo";
import { permisoEsClubWide } from "@/dominio/permisos-efectivos";
import { FormularioTorneo } from "@/ui/features/torneos/formulario-torneo";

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
        codigo: PERMISO_VER_TORNEOS,
        seccion: "Torneo",
      },
    });
  const anioEnCurso = new Date().getFullYear();
  const torneo = await torneoDelClub(club.id, torneoId, anioEnCurso);
  if (!torneo) notFound();
  const puedeGestionar = permisoEsClubWide(efectivos, PERMISO_GESTIONAR_TORNEOS);
  const deportes = await deportesParaTorneoDelClub(club.id, torneo.deporteId);

  return (
    <ShellAdmin
      titulo={torneo.nombre}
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
        <EncabezadoPanel etiqueta="Torneos" titulo={torneo.nombre} />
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
      </div>
    </ShellAdmin>
  );
}
