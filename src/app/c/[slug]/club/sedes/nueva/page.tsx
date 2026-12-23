import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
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
  const { club, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/club/sedes/nueva`,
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
      subtitulo={subtitulo}
      atras={{
        href: `/c/${club.slug}/club/sedes`,
        etiqueta: "Volver a sedes",
      }}
      camino={[{ etiqueta: "Sedes", href: `/c/${club.slug}/club/sedes` }]}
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
        descripcion="El nombre identifica la sede. La dirección y el link de Google Maps son opcionales; si el link trae coordenadas, se muestra una vista previa con un pin (sin API)."
      >
        <FormularioSede
          destino={`/c/${slugClub}/club/sedes`}
          rutaSedes={`/c/${slugClub}/club/sedes`}
          cancelarHref={`/c/${slugClub}/club/sedes`}
          guardar={guardar}
        />
      </SeccionDePanel>
    </ShellAdmin>
  );
}
