import { notFound } from "next/navigation";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { FormularioInstalacion } from "@/ui/features/sedes/formulario-instalacion";
import { crearInstalacion } from "@/datos/comandos/sedes";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { sedePorId } from "@/datos/consultas/sedes";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaNuevaInstalacion({
  params,
}: {
  params: Promise<{ slug: string; sedeId: string }>;
}) {
  const { slug, sedeId } = await params;
  const { club, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/club/sedes/${sedeId}/instalaciones/nueva`,
    permiso: { codigo: "club.editar", seccion: "Sedes e instalaciones" },
  });
  const sede = await sedePorId(club.id, sedeId);
  if (!sede) notFound();

  const clubId = club.id;

  async function guardar(formData: FormData) {
    "use server";
    return crearInstalacion(clubId, sedeId, formData);
  }

  return (
    <ShellAdmin
      titulo="Agregar instalación"
      subtitulo={subtitulo}
      atras={{
        href: `/c/${club.slug}/club/sedes/${sede.id}`,
        etiqueta: "Volver a la sede",
      }}
      camino={[
        { etiqueta: "Sedes", href: `/c/${club.slug}/club/sedes` },
        { etiqueta: sede.nombre, href: `/c/${club.slug}/club/sedes/${sede.id}` },
      ]}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="club"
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
        descripcion="Elegí un tipo de la lista. Si no está, elegí «Otra». El nombre distingue, por ejemplo, «Cancha 1»."
      >
        <FormularioInstalacion
          destino={`/c/${club.slug}/club/sedes/${sede.id}`}
          guardar={guardar}
        />
      </SeccionDePanel>
    </ShellAdmin>
  );
}
