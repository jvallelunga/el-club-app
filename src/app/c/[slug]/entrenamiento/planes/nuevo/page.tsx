import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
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
  const { club, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/entrenamiento/planes/nuevo`,
    permiso: {
      codigo: PERMISO_GESTIONAR_PLAN,
      seccion: "Armar plan",
      enAlgunAlcance: true,
    },
  });
  const resultado = await datosParaArmarPlan(club.id);

  return (
    <ShellAdmin
      titulo="Armar plan del día"
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}/entrenamiento/planes`, etiqueta: "Volver a planes" }}
      camino={[{ etiqueta: "Planes", href: `/c/${club.slug}/entrenamiento/planes` }]}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="entrenamiento"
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
      <SeccionDePanel>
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
      </SeccionDePanel>
    </ShellAdmin>
  );
}
