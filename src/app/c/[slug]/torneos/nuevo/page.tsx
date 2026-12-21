import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { crearTorneoDelClub } from "@/datos/comandos/torneos";
import { deportesParaTorneoDelClub } from "@/datos/consultas/torneos";
import { PERMISO_GESTIONAR_TORNEOS } from "@/dominio/torneo";
import { FormularioTorneo } from "@/ui/features/torneos/formulario-torneo";

export const dynamic = "force-dynamic";

export default async function PaginaNuevoTorneo({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/torneos/nuevo`,
    permiso: {
      codigo: PERMISO_GESTIONAR_TORNEOS,
      seccion: "Nuevo torneo",
    },
  });
  const deportes = await deportesParaTorneoDelClub(club.id);
  const anioEnCurso = new Date().getFullYear();

  return (
    <ShellAdmin
      titulo="Nuevo torneo"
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
        <EncabezadoPanel etiqueta="Torneos" titulo="Nuevo torneo" />
        {deportes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            El club necesita un deporte para armar un torneo.
          </p>
        ) : (
          <FormularioTorneo
            deportes={deportes}
            anioEnCurso={anioEnCurso}
            soloLectura={false}
            deporteYAnioFijos={false}
            puedeBorrar={false}
            volverHref={`/c/${club.slug}/torneos`}
            guardar={crearTorneoDelClub.bind(null, club.id)}
          />
        )}
      </div>
    </ShellAdmin>
  );
}
