import { notFound } from "next/navigation";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { FormularioInstalacion } from "@/ui/features/sedes/formulario-instalacion";
import { actualizarInstalacion } from "@/datos/comandos/sedes";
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
  const { club, paneles, secciones, clubShell, simulacion} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/sedes/${sedeId}/instalaciones/${instalacionId}`,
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

  return (
    <ShellAdmin
      titulo="Editar instalación"
      subtitulo={sede.nombre}
      atras={{
        href: `/c/${club.slug}/sedes/${sede.id}`,
        etiqueta: "Volver a la sede",
      }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="sedes"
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
      <div className="flex w-full flex-col gap-6">
        <EncabezadoPanel etiqueta={sede.nombre} titulo={instalacion.nombre} />
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Podés cambiar el tipo, el nombre y las notas.
        </p>
        <FormularioInstalacion
          destino={`/c/${club.slug}/sedes/${sede.id}`}
          inicial={{
            tipo: instalacion.tipo,
            nombre: instalacion.nombre,
            notas: instalacion.notas,
          }}
          guardar={guardar}
          etiquetaBoton="Guardar instalación"
        />
      </div>
    </ShellAdmin>
  );
}
