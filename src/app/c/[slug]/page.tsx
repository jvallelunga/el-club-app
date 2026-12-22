import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { resumenInicioClub } from "@/datos/consultas/inicio-club";
import { predioDeLaUnicaSede } from "@/datos/consultas/predio";
import { BloquePredio } from "@/ui/features/predio/bloque-predio";
import { DESCRIPCION_INICIO_CLUB } from "@/ui/compartidos/descripciones-panel";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { InicioClub } from "@/ui/features/club/inicio-club";
import { tienePermiso } from "@/dominio/permisos-efectivos";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, efectivos, paneles, secciones, clubShell, simulacion, subtitulo } =
    await cargarPanelClub({ slug, siguiente: `/c/${slug}` });

  const [predioDeLaSede, resumen] = await Promise.all([
    tienePermiso(efectivos, "club.ver")
      ? predioDeLaUnicaSede(club.id)
      : Promise.resolve(null),
    resumenInicioClub({ clubId: club.id, efectivos }),
  ]);

  return (
    <ShellAdmin
      titulo="Inicio"
      subtitulo={subtitulo}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="inicio"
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
        <InicioClub
          slug={club.slug}
          descripcion={DESCRIPCION_INICIO_CLUB}
          resumen={resumen}
          accesos={[
            ...(tienePermiso(efectivos, "club.ver")
              ? [{ href: `/c/${club.slug}/club`, etiqueta: "Club y estética" }]
              : []),
            ...(tienePermiso(efectivos, "roles.ver")
              ? [{ href: `/c/${club.slug}/admins`, etiqueta: "Admins" }]
              : []),
          ]}
        />

        {predioDeLaSede ? (
          <BloquePredio
            predio={predioDeLaSede.predio}
            sedeNombre={predioDeLaSede.sede.nombre}
            hrefSede={`/c/${club.slug}/sedes/${predioDeLaSede.sede.id}`}
            className="border-t border-border pt-6"
          />
        ) : null}
      </SeccionDePanel>
    </ShellAdmin>
  );
}
