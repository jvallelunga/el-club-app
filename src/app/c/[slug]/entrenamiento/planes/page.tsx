import { PestanasDeSeccion } from "@/ui/compartidos/pestanas-de-seccion";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { planesDelClubParaUsuario } from "@/datos/consultas/plan-del-dia";
import { PERMISO_GESTIONAR_PLAN, PERMISO_VER_PLAN } from "@/dominio/plan-del-dia";
import { tienePermisoEnAlgunAlcance } from "@/dominio/permisos-efectivos";
import { pestanasDeEntrenamiento } from "@/dominio/secciones-del-club";
import { ListaPlanesDelDia } from "@/ui/features/planes/lista-planes-del-dia";

export const dynamic = "force-dynamic";

export default async function PaginaPlanes({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion, efectivos, subtitulo} = await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/entrenamiento/planes`,
      permiso: {
        codigo: PERMISO_VER_PLAN,
        seccion: "Planes",
        enAlgunAlcance: true,
      },
    });
  const resultado = await planesDelClubParaUsuario(club.id);

  return (
    <ShellAdmin
      titulo="Entrenamiento"
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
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
      <SeccionDePanel
        pestanas={
          <PestanasDeSeccion
            etiqueta="Entrenamiento"
            pestanas={pestanasDeEntrenamiento(club.slug, efectivos)}
            activa="planes"
          />
        }
        descripcion="El plan de cada fecha, con objetivos, bloques y actividades. Puede abarcar varias divisiones; cada una conserva su sesión."
      >
        {resultado.ok ? (
          <ListaPlanesDelDia
            slug={club.slug}
            planes={resultado.planes}
            puedeGestionar={tienePermisoEnAlgunAlcance(efectivos, PERMISO_GESTIONAR_PLAN)}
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
