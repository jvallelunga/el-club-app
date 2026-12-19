import { EncabezadoPanel } from "@/ui/compartidos/estetica";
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
import { ListaPlanesDelDia } from "@/ui/features/planes/lista-planes-del-dia";

export const dynamic = "force-dynamic";

export default async function PaginaPlanes({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion, efectivos } =
    await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/planes`,
      permiso: {
        codigo: PERMISO_VER_PLAN,
        seccion: "Planes",
        enAlgunAlcance: true,
      },
    });
  const resultado = await planesDelClubParaUsuario(club.id);

  return (
    <ShellAdmin
      titulo="Planes"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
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
        <div>
          <EncabezadoPanel etiqueta="Entrenamientos" titulo="Planes del día" />
          <p className="mt-2 text-sm text-muted-foreground">
            El plan de cada fecha, con objetivos, bloques y actividades. Puede
            abarcar varias divisiones; cada una conserva su sesión.
          </p>
        </div>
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
      </div>
    </ShellAdmin>
  );
}
