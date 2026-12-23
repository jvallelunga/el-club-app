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
import { cargarContenido } from "@/datos/comandos/contenidos";
import { contenidosDelClubParaUsuario } from "@/datos/consultas/contenidos";
import { PERMISO_GESTIONAR_CONTENIDOS, PERMISO_VER_CONTENIDOS } from "@/dominio/contenidos";
import { tienePermisoEnAlgunAlcance } from "@/dominio/permisos-efectivos";
import { pestanasDeEntrenamiento } from "@/dominio/secciones-del-club";
import { BaseContenidos } from "@/ui/features/contenidos/base-contenidos";

export const dynamic = "force-dynamic";

export default async function PaginaContenidos({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion, efectivos, subtitulo} = await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/entrenamiento/contenidos`,
      permiso: {
        codigo: PERMISO_VER_CONTENIDOS,
        seccion: "Contenidos",
        enAlgunAlcance: true,
      },
    });
  const resultado = await contenidosDelClubParaUsuario(club.id);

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
            activa="contenidos"
          />
        }
        descripcion="Base del club: contenidos para entrenadores y preparadores físicos. Se muestran embebidos; no se descarga el video."
      >
        {resultado.ok ? (
          <BaseContenidos
            contenidos={resultado.contenidos}
            puedeGestionar={tienePermisoEnAlgunAlcance(
              efectivos,
              PERMISO_GESTIONAR_CONTENIDOS,
            )}
            cargar={cargarContenido.bind(null, club.id)}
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
