import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { torneosDelClub } from "@/datos/consultas/torneos";
import { PERMISO_GESTIONAR_TORNEOS, PERMISO_VER_TORNEOS } from "@/dominio/torneo";
import { permisoEsClubWide } from "@/dominio/permisos-efectivos";
import Link from "next/link";
import { ListaTorneos } from "@/ui/features/torneos/lista-torneos";

export const dynamic = "force-dynamic";

export default async function PaginaTorneos({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion, efectivos } =
    await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/torneos`,
      permiso: {
        codigos: [PERMISO_VER_TORNEOS, "torneos.elegir_jugadores"],
        enAlgunAlcance: true,
        seccion: "Torneos",
      },
    });
  const torneos = await torneosDelClub(club.id);

  return (
    <ShellAdmin
      titulo="Torneos"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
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
        <EncabezadoPanel etiqueta="Torneos" titulo="Torneos del club" />
        <Link
          href={`/c/${club.slug}/rivales-externos`}
          className="w-fit text-sm font-medium hover:underline"
        >
          Rivales externos
        </Link>
        <ListaTorneos
          torneos={torneos}
          hrefNuevo={`/c/${club.slug}/torneos/nuevo`}
          hrefTorneo={(id) => `/c/${club.slug}/torneos/${id}`}
          puedeGestionar={permisoEsClubWide(efectivos, PERMISO_GESTIONAR_TORNEOS)}
        />
      </div>
    </ShellAdmin>
  );
}
