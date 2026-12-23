import { notFound } from "next/navigation";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { FormularioInstalacion } from "@/ui/features/sedes/formulario-instalacion";
import { actualizarInstalacion, eliminarInstalacion } from "@/datos/comandos/sedes";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { instalacionPorId, sedePorId } from "@/datos/consultas/sedes";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaEditarInstalacion({
  params,
}: {
  params: Promise<{ slug: string; sedeId: string; instalacionId: string }>;
}) {
  const { slug, sedeId, instalacionId } = await params;
  const { club, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/club/sedes/${sedeId}/instalaciones/${instalacionId}`,
    permiso: { codigo: "club.editar", seccion: "Sedes e instalaciones" },
  });
  const sede = await sedePorId(club.id, sedeId);
  const instalacion = await instalacionPorId(club.id, sedeId, instalacionId);
  if (!sede || !instalacion) notFound();
  const clubId = club.id;

  async function guardar(formData: FormData) {
    "use server";
    return actualizarInstalacion(clubId, sedeId, instalacionId, formData);
  }

  async function eliminar() {
    "use server";
    return eliminarInstalacion(clubId, sedeId, instalacionId);
  }

  return (
    <ShellAdmin
      titulo="Editar instalación"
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
      <SeccionDePanel descripcion="Podés cambiar el tipo, el nombre y las notas.">
        <FormularioInstalacion
          destino={`/c/${club.slug}/club/sedes/${sede.id}`}
          inicial={{
            tipo: instalacion.tipo,
            nombre: instalacion.nombre,
            notas: instalacion.notas,
          }}
          guardar={guardar}
          etiquetaBoton="Guardar instalación"
          accionEliminar={
            <BotonEliminar
              etiqueta="Eliminar instalación"
              titulo={`¿Eliminar «${instalacion.nombre}»?`}
              eliminar={eliminar}
              volverHref={`/c/${club.slug}/club/sedes/${sede.id}`}
            >
              <p>Se quita de la sede. Esta acción no se puede deshacer.</p>
            </BotonEliminar>
          }
        />
      </SeccionDePanel>
    </ShellAdmin>
  );
}
