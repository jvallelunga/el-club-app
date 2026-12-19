import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { armarPlanDelDia } from "@/datos/comandos/plan-del-dia";
import { datosParaArmarPlan } from "@/datos/consultas/plan-del-dia";
import { PERMISO_GESTIONAR_PLAN } from "@/dominio/plan-del-dia";
import { FormularioPlanDelDia } from "@/ui/features/planes/formulario-plan-del-dia";

export const dynamic = "force-dynamic";

export default async function PaginaNuevoPlan({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/planes/nuevo`,
    permiso: {
      codigo: PERMISO_GESTIONAR_PLAN,
      seccion: "Armar plan",
      enAlgunAlcance: true,
    },
  });
  const resultado = await datosParaArmarPlan(club.id);

  return (
    <ShellAdmin
      titulo="Armar plan"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}/planes`, etiqueta: "Volver a planes" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="planes"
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
        <EncabezadoPanel etiqueta="Entrenamientos" titulo="Armar plan del día" />
        {resultado.ok ? (
          <FormularioPlanDelDia
            slug={club.slug}
            divisiones={resultado.divisiones}
            sesiones={resultado.sesiones}
            contenidos={resultado.contenidos.map((c) => ({ id: c.id, titulo: c.titulo }))}
            guardar={armarPlanDelDia.bind(null, club.id)}
          />
        ) : (
          <p role="alert" className="text-sm text-destructive">
            {resultado.error}
          </p>
        )}
      </div>
    </ShellAdmin>
  );
}
