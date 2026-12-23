import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { BotonEliminar } from "@/ui/compartidos/boton-eliminar";
import { EditorElemento, type DatosElemento } from "@/ui/features/predio/editor-elemento";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  actualizarElementoPersonalizado,
  eliminarElementoPersonalizado,
} from "@/datos/comandos/elementos-personalizados";
import { elementoPersonalizadoPorId } from "@/datos/consultas/elementos-personalizados";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

/** Editar un elemento personalizado del club (#240): solo el Super Admin. */
export default async function PaginaEditarElemento({
  params,
}: {
  params: Promise<{ slug: string; elementoId: string }>;
}) {
  const { slug, elementoId } = await params;
  const { club, sesion, paneles, secciones, clubShell, simulacion, subtitulo } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/club/sedes/elementos/${elementoId}`,
    permiso: { codigo: "club.editar", seccion: "Sedes e instalaciones" },
  });
  if (!sesion.esSuperAdmin) notFound();
  const clubId = club.id;
  const elemento = await elementoPersonalizadoPorId(clubId, elementoId);
  if (!elemento) notFound();
  const sedes = `/c/${club.slug}/club/sedes`;

  async function guardar(datos: DatosElemento) {
    "use server";
    return actualizarElementoPersonalizado(clubId, elementoId, datos);
  }

  async function eliminar() {
    "use server";
    return eliminarElementoPersonalizado(clubId, elementoId);
  }

  return (
    <ShellAdmin
      titulo="Editar elemento"
      subtitulo={subtitulo}
      atras={{ href: sedes, etiqueta: "Volver a sedes" }}
      camino={[{ etiqueta: "Sedes", href: sedes }]}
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
      <EditorElemento
        inicial={{ nombre: elemento.nombre, piezas: elemento.piezas }}
        guardar={guardar}
        volverHref={sedes}
        accionEliminar={
          <BotonEliminar
            etiqueta="Eliminar elemento"
            titulo={`¿Eliminar «${elemento.nombre}»?`}
            eliminar={eliminar}
            volverHref={sedes}
          >
            <p>
              Se borra del club y sale de todos los predios donde está puesto. Esta acción no se
              puede deshacer.
            </p>
          </BotonEliminar>
        }
      />
    </ShellAdmin>
  );
}
