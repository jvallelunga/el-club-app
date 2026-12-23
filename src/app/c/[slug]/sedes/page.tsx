import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/ui/nativos/button";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { listarSedes } from "@/datos/consultas/sedes";
import { tienePermiso } from "@/dominio/permisos-efectivos";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { elementosPersonalizadosDelClub } from "@/datos/consultas/elementos-personalizados";
import { SeccionElementos } from "@/ui/features/predio/seccion-elementos";
import { ListaSedes } from "@/ui/features/sedes/lista-sedes";

export const dynamic = "force-dynamic";

export default async function PaginaSedes({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, sesion, efectivos, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/sedes`,
      permiso: { codigos: ["club.ver", "club.editar"], seccion: "Sedes e instalaciones" },
    });
  const sedes = await listarSedes(club.id);
  const elementos = sesion.esSuperAdmin ? await elementosPersonalizadosDelClub(club.id) : null;
  const puedeEditar = tienePermiso(efectivos, "club.editar");

  return (
    <ShellAdmin
      titulo="Sedes"
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="sedes"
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
      accion={
        puedeEditar ? (
          <Button asChild>
            <Link href={`/c/${club.slug}/sedes/nueva`}>
              <Plus className="size-4" />
              Nueva sede
            </Link>
          </Button>
        ) : undefined
      }
    >
      <div className="flex w-full flex-col gap-6">
        <div>
          <EncabezadoPanel>
            Un club puede tener varias sedes. En cada una se cargan la dirección,
            un link de Google Maps (con una vista previa del pin) y las
            instalaciones: canchas, house, pileta, vestuarios y lo que el club
            sume.
          </EncabezadoPanel>
        </div>

        <ListaSedes sedes={sedes} hrefSede={`/c/${club.slug}/sedes`} />
        {elementos ? (
          <SeccionElementos elementos={elementos} hrefElementos={`/c/${club.slug}/sedes/elementos`} />
        ) : null}
      </div>
    </ShellAdmin>
  );
}
