import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { EditorElemento, type DatosElemento } from "@/ui/features/predio/editor-elemento";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import { crearElementoPersonalizado } from "@/datos/comandos/elementos-personalizados";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

/** Armar un elemento personalizado del club (#240): solo el Super Admin. */
export default async function PaginaNuevoElemento({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { club, sesion, paneles, secciones, clubShell, simulacion, subtitulo } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/club/sedes/elementos/nuevo`,
    permiso: { codigo: "club.editar", seccion: "Sedes e instalaciones" },
  });
  if (!sesion.esSuperAdmin) notFound();
  const clubId = club.id;
  const sedes = `/c/${club.slug}/club/sedes`;

  async function guardar(datos: DatosElemento) {
    "use server";
    return crearElementoPersonalizado(clubId, datos);
  }

  return (
    <ShellAdmin
      titulo="Nuevo elemento"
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
      <EditorElemento guardar={guardar} volverHref={sedes} />
    </ShellAdmin>
  );
}
