import { notFound } from "next/navigation";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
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
  const { club, paneles, secciones, clubShell, simulacion} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/sedes/${sedeId}/instalaciones/nueva`,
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
        <EncabezadoPanel etiqueta={sede.nombre} titulo="Agregar instalación" />
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Elegí un tipo de la lista. Si no está, elegí «Otra». El nombre
          distingue, por ejemplo, «Cancha 1».
        </p>
        <FormularioInstalacion
          destino={`/c/${club.slug}/sedes/${sede.id}`}
          guardar={guardar}
        />
      </div>
    </ShellAdmin>
  );
}
