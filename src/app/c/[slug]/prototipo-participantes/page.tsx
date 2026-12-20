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
import { PrototipoParticipantes } from "@/ui/features/torneos/prototipo-participantes";
import { PERMISO_VER_TORNEOS } from "@/dominio/torneo";

export const dynamic = "force-dynamic";

function esProduccion(): boolean {
  if (process.env.VERCEL_ENV) return process.env.VERCEL_ENV === "production";
  return process.env.NODE_ENV === "production";
}

export default async function PaginaPrototipoParticipantes({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (esProduccion()) notFound();
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/prototipo-participantes`,
    permiso: { codigo: PERMISO_VER_TORNEOS, seccion: "Torneos" },
  });

  return (
    <ShellAdmin
      titulo="Participantes"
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
        <EncabezadoPanel etiqueta="Prototipo" titulo="Invitaciones y participantes" />
        <PrototipoParticipantes />
      </div>
    </ShellAdmin>
  );
}
