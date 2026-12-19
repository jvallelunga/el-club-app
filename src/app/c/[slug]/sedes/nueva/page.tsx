import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { FormularioSede } from "@/ui/features/sedes/formulario-sede";
import { crearSede } from "@/datos/comandos/sedes";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaNuevaSede({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/sedes/nueva`,
    permiso: { codigo: "club.editar", seccion: "Sedes e instalaciones" },
  });

  const clubId = club.id;
  const slugClub = club.slug;

  async function guardar(formData: FormData) {
    "use server";
    return crearSede(clubId, formData);
  }

  return (
    <ShellAdmin
      titulo="Nueva sede"
      subtitulo={club.nombre}
      atras={{
        href: `/c/${club.slug}/sedes`,
        etiqueta: "Volver a sedes",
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
        <EncabezadoPanel etiqueta="Sedes" titulo="Nueva sede" />
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          El nombre identifica la sede. La dirección y el link de Google Maps
          son opcionales; si el link trae coordenadas, se muestra una vista
          previa con un pin (sin API).
        </p>
        <FormularioSede
          destino={`/c/${slugClub}/sedes`}
          rutaSedes={`/c/${slugClub}/sedes`}
          guardar={guardar}
        />
      </div>
    </ShellAdmin>
  );
}
