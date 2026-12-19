import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { rutinasDelClubParaUsuario } from "@/datos/consultas/rutina-ratos-libres";
import { rutinasPorPosicionDelClubParaUsuario } from "@/datos/consultas/rutina-por-posicion-de-juego";
import { PERMISO_GESTIONAR_PLAN, PERMISO_VER_PLAN } from "@/dominio/plan-del-dia";
import { tienePermisoEnAlgunAlcance } from "@/dominio/permisos-efectivos";
import { ListaRutinas } from "@/ui/features/rutinas/lista-rutinas";

export const dynamic = "force-dynamic";

export default async function PaginaRutinas({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion, efectivos } =
    await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/rutinas`,
      permiso: {
        codigo: PERMISO_VER_PLAN,
        seccion: "Rutinas",
        enAlgunAlcance: true,
      },
    });
  const [resultado, porPosicion] = await Promise.all([
    rutinasDelClubParaUsuario(club.id),
    rutinasPorPosicionDelClubParaUsuario(club.id),
  ]);

  return (
    <ShellAdmin
      titulo="Rutinas"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="rutinas"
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
        <div>
          <EncabezadoPanel etiqueta="Entrenamientos" titulo="Rutinas para ratos libres" />
          <p className="mt-2 text-sm text-muted-foreground">
            Rutinas de un grupo de jugadores o por posición de juego, elegidos
            en el momento. No llevan fecha ni se vinculan a una sesión.
          </p>
        </div>
        {resultado.ok && porPosicion.ok ? (
          <ListaRutinas
            slug={club.slug}
            rutinasGrupo={resultado.rutinas}
            rutinasPosicion={porPosicion.rutinas}
            puedeGestionar={tienePermisoEnAlgunAlcance(efectivos, PERMISO_GESTIONAR_PLAN)}
          />
        ) : (
          <p role="alert" className="text-sm text-destructive">
            {!resultado.ok ? resultado.error : !porPosicion.ok ? porPosicion.error : null}
          </p>
        )}
      </div>
    </ShellAdmin>
  );
}
