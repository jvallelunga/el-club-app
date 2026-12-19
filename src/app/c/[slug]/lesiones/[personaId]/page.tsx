import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";
import {
  agregarEvolucionALesion,
  cargarFichaDeLesiones,
  cargarLesion,
} from "@/datos/comandos/lesiones";
import { fichaDeLesiones } from "@/datos/consultas/lesiones";
import { supabaseServidor } from "@/datos/supabase-servidor";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { LesionesDeLaPersona } from "@/ui/features/lesiones/lesiones-de-la-persona";

export default async function PaginaLesionesDeLaPersona({
  params,
}: {
  params: Promise<{ slug: string; personaId: string }>;
}) {
  const { slug, personaId } = await params;
  const { club, paneles, secciones, clubShell, simulacion } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/lesiones/${personaId}`,
    permiso: { codigo: "lesiones.ver", seccion: "Lesiones", enAlgunAlcance: true },
  });
  const ficha = await fichaDeLesiones(club.id, personaId);
  const supabase = await supabaseServidor();
  const { data: persona } = await supabase
    .from("persona")
    .select("apellido, nombre")
    .eq("club_id", club.id)
    .eq("id", personaId)
    .maybeSingle();
  const nombre = persona ? `${persona.apellido}, ${persona.nombre}` : "Persona";

  return (
    <ShellAdmin
      titulo={`Lesiones · ${nombre}`}
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}/lesiones`, etiqueta: "Lesionados activos" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="lesiones"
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
        <EncabezadoPanel etiqueta="Lesiones" titulo={nombre} />
        <LesionesDeLaPersona
          personaId={personaId}
          nombrePersona={nombre}
          inicial={ficha}
          cargarFicha={cargarFichaDeLesiones.bind(null, club.id)}
          acciones={{
            cargar: cargarLesion.bind(null, club.id, personaId),
            evolucionar: agregarEvolucionALesion.bind(null, club.id, personaId),
          }}
        />
      </div>
    </ShellAdmin>
  );
}
