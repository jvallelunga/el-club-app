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
import { PERMISO_GESTIONAR_TORNEOS } from "@/dominio/torneo";
import { PanelRivalesExternos } from "@/ui/features/torneos/panel-rivales-externos";

export const dynamic = "force-dynamic";

export default async function PaginaNuevoRivalExterno({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/rivales-externos/nuevo`,
    permiso: { codigo: PERMISO_GESTIONAR_TORNEOS, seccion: "Nuevo rival" },
  });
  const rivales = await listarRivalesExternos();
  const lista = `/c/${club.slug}/rivales-externos`;

  return (
    <ShellAdmin
      titulo="Nuevo rival"
      subtitulo={club.nombre}
      atras={{ href: lista, etiqueta: "Volver a rivales" }}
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
        <EncabezadoPanel etiqueta="Torneos" titulo="Nuevo rival externo" />
        <PanelRivalesExternos
          rivales={rivales}
          elegido={null}
          hrefLista={lista}
          hrefRival={(id) => `${lista}/${id}`}
          hrefNuevo={`${lista}/nuevo`}
          puedeEditar
          guardar={crearRivalExternoDelClub.bind(null, club.id)}
        />
      </div>
    </ShellAdmin>
  );
}
