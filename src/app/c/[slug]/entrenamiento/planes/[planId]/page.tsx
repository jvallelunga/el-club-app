import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { contenidosDelClubParaUsuario } from "@/datos/consultas/contenidos";
import { planDelDiaParaUsuario } from "@/datos/consultas/plan-del-dia";
import { PERMISO_VER_CONTENIDOS } from "@/dominio/contenidos";
import { PERMISO_VER_PLAN } from "@/dominio/plan-del-dia";
import { tienePermisoEnAlgunAlcance } from "@/dominio/permisos-efectivos";
import { VistaPlanDelDia } from "@/ui/features/planes/vista-plan-del-dia";

export const dynamic = "force-dynamic";

export default async function PaginaPlanDelDia({
  params,
}: {
  params: Promise<{ slug: string; planId: string }>;
}) {
  const { slug, planId } = await params;
  const { club, paneles, secciones, clubShell, simulacion, efectivos, subtitulo} = await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/entrenamiento/planes/${planId}`,
      permiso: {
        codigo: PERMISO_VER_PLAN,
        seccion: "Planes",
        enAlgunAlcance: true,
      },
    });
  const resultado = await planDelDiaParaUsuario(club.id, planId);
  if (!resultado.ok && resultado.error === "Ese plan ya no está.") notFound();

  const contenidos = tienePermisoEnAlgunAlcance(efectivos, PERMISO_VER_CONTENIDOS)
    ? await contenidosDelClubParaUsuario(club.id)
    : null;
  const titulos: Record<string, string> = {};
  if (contenidos?.ok) {
    for (const item of contenidos.contenidos) titulos[item.id] = item.titulo;
  }

  return (
    <ShellAdmin
      titulo="Plan del día"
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
          <VistaPlanDelDia
            fecha={resultado.plan.fecha}
            divisiones={resultado.plan.vinculos.map(
              (v) => `${v.divisionNombre} ${v.horaInicio}–${v.horaFin}`,
            )}
            cuerpo={resultado.plan.cuerpo}
            contenidos={titulos}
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
