import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { editarRivalExternoDelClub } from "@/datos/comandos/rivales-externos";
import { rivalExterno } from "@/datos/consultas/rivales-externos";
import { clubNoAfiliadoEditablePor } from "@/dominio/rival-externo";
import { PERMISO_VER_TORNEOS } from "@/dominio/torneo";
import { FormularioRivalExterno } from "@/ui/features/torneos/formulario-rival-externo";

export const dynamic = "force-dynamic";

export default async function PaginaClubNoAfiliadoDelClub({
  params,
}: {
  params: Promise<{ slug: string; rivalId: string }>;
}) {
  const { slug, rivalId } = await params;
  const { club, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/clubes-no-afiliados/${rivalId}`,
      permiso: { codigo: PERMISO_VER_TORNEOS, seccion: "Torneos" },
    });
  const elegido = await rivalExterno(rivalId);
  if (!elegido) notFound();
  const puedeEditar = clubNoAfiliadoEditablePor(elegido, {
    esSuperAdmin: false,
    clubId: club.id,
  });

  return (
    <ShellAdmin
      titulo={elegido.nombre}
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}/torneos`, etiqueta: "Volver a torneos" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="torneos"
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
        <FormularioRivalExterno
          inicial={elegido}
          puedeEditar={puedeEditar}
          volverHref={`/c/${club.slug}/torneos`}
          usarBarra
          guardar={editarRivalExternoDelClub.bind(null, club.id, elegido.id)}
        />
      </SeccionDePanel>
    </ShellAdmin>
  );
}
