import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { armarRutinaRatosLibres } from "@/datos/comandos/rutina-ratos-libres";
import { datosParaArmarRutina } from "@/datos/consultas/rutina-ratos-libres";
import { PERMISO_GESTIONAR_PLAN } from "@/dominio/plan-del-dia";
import { FormularioRutina } from "@/ui/features/rutinas/formulario-rutina";

export const dynamic = "force-dynamic";

export default async function PaginaNuevaRutina({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/entrenamiento/rutinas/nueva`,
    permiso: {
      codigo: PERMISO_GESTIONAR_PLAN,
      seccion: "Armar rutina",
      enAlgunAlcance: true,
    },
  });
  const resultado = await datosParaArmarRutina(club.id);

  return (
    <ShellAdmin
      titulo="Armar rutina"
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}/entrenamiento/rutinas`, etiqueta: "Volver a rutinas" }}
      camino={[{ etiqueta: "Rutinas", href: `/c/${club.slug}/entrenamiento/rutinas` }]}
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
          <FormularioRutina
            slug={club.slug}
            jugadores={resultado.jugadores}
            contenidos={resultado.contenidos.map((c) => ({ id: c.id, titulo: c.titulo }))}
            guardar={armarRutinaRatosLibres.bind(null, club.id)}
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
