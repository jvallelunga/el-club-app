import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";
import { agregarEvolucionALesion } from "@/datos/comandos/lesiones";
import { lesionadosActivosDelUsuario } from "@/datos/consultas/lesiones";
import { LesionadosActivos } from "@/ui/features/lesiones/lesionados-activos";

export default async function PaginaLesionadosActivos({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/lesiones`,
    permiso: { codigo: "lesiones.ver", seccion: "Lesionados activos", enAlgunAlcance: true },
  });
  const resultado = await lesionadosActivosDelUsuario(club.id);

  return (
    <ShellAdmin
      titulo="Lesionados activos"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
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
        <div>
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            Salud
          </p>
          <h2 className="mt-2 font-display text-4xl uppercase tracking-tight">
            Lesionados
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Jugadores con al menos una lesión activa hoy. Se muestra el estado más restrictivo.
          </p>
        </div>
        {resultado.ok ? (
          <LesionadosActivos
            lesionados={resultado.lesionados}
            clubSlug={club.slug}
            evolucionar={agregarEvolucionALesion.bind(null, club.id)}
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
