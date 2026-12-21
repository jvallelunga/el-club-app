import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { crearRivalExternoDelClub } from "@/datos/comandos/rivales-externos";
import { listarRivalesExternos } from "@/datos/consultas/rivales-externos";
import { PERMISO_GESTIONAR_TORNEOS, PERMISO_VER_TORNEOS } from "@/dominio/torneo";
import { permisoEsClubWide } from "@/dominio/permisos-efectivos";
import { PanelRivalesExternos } from "@/ui/features/torneos/panel-rivales-externos";

export const dynamic = "force-dynamic";

export default async function PaginaRivalesExternos({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion, efectivos } =
    await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/rivales-externos`,
      permiso: { codigo: PERMISO_VER_TORNEOS, seccion: "Rivales externos" },
    });
  const rivales = await listarRivalesExternos();
  const puedeEditar = permisoEsClubWide(efectivos, PERMISO_GESTIONAR_TORNEOS);
  const lista = `/c/${club.slug}/rivales-externos`;

  return (
    <ShellAdmin
      titulo="Rivales externos"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}/torneos`, etiqueta: "Volver a torneos" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="torneos"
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
        <EncabezadoPanel etiqueta="Torneos" titulo="Rivales externos" />
        <PanelRivalesExternos
          rivales={rivales}
          elegido={null}
          hrefLista={lista}
          hrefRival={(id) => `${lista}/${id}`}
          hrefNuevo={`${lista}/nuevo`}
          puedeEditar={puedeEditar}
          guardar={crearRivalExternoDelClub.bind(null, club.id)}
        />
      </div>
    </ShellAdmin>
  );
}
