import { notFound } from "next/navigation";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { editarRivalExternoDelClub } from "@/datos/comandos/rivales-externos";
import {
  listarRivalesExternos,
  rivalExterno,
} from "@/datos/consultas/rivales-externos";
import { PERMISO_GESTIONAR_TORNEOS, PERMISO_VER_TORNEOS } from "@/dominio/torneo";
import { permisoEsClubWide } from "@/dominio/permisos-efectivos";
import { PanelRivalesExternos } from "@/ui/features/torneos/panel-rivales-externos";

export const dynamic = "force-dynamic";

export default async function PaginaRivalExterno({
  params,
}: {
  params: Promise<{ slug: string; rivalId: string }>;
}) {
  const { slug, rivalId } = await params;
  const { club, paneles, secciones, clubShell, simulacion, efectivos } =
    await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/rivales-externos/${rivalId}`,
      permiso: { codigo: PERMISO_VER_TORNEOS, seccion: "Rivales externos" },
    });
  const [rivales, elegido] = await Promise.all([
    listarRivalesExternos(),
    rivalExterno(rivalId),
  ]);
  if (!elegido) notFound();
  const puedeEditar =
    permisoEsClubWide(efectivos, PERMISO_GESTIONAR_TORNEOS) &&
    elegido.creadoPorClubId === club.id;
  const lista = `/c/${club.slug}/rivales-externos`;

  return (
    <ShellAdmin
      titulo={elegido.nombre}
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
        <EncabezadoPanel etiqueta="Torneos" titulo={elegido.nombre} />
        <PanelRivalesExternos
          rivales={rivales}
          elegido={elegido}
          hrefLista={lista}
          hrefRival={(id) => `${lista}/${id}`}
          hrefNuevo={`${lista}/nuevo`}
          puedeEditar={puedeEditar}
          guardar={editarRivalExternoDelClub.bind(null, club.id, elegido.id)}
        />
      </div>
    </ShellAdmin>
  );
}
