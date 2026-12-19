import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { armarRutinaPorPosicionDeJuego } from "@/datos/comandos/rutina-por-posicion-de-juego";
import { datosParaArmarRutinaPorPosicion } from "@/datos/consultas/rutina-por-posicion-de-juego";
import { PERMISO_GESTIONAR_PLAN } from "@/dominio/plan-del-dia";
import { FormularioRutinaPorPosicion } from "@/ui/features/rutinas/formulario-rutina-por-posicion";

export const dynamic = "force-dynamic";

export default async function PaginaNuevaRutinaPorPosicion({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/rutinas/nueva-por-posicion`,
    permiso: {
      codigo: PERMISO_GESTIONAR_PLAN,
      seccion: "Armar rutina",
      enAlgunAlcance: true,
    },
  });
  const resultado = await datosParaArmarRutinaPorPosicion(club.id);

  return (
    <ShellAdmin
      titulo="Armar rutina"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}/rutinas`, etiqueta: "Volver a rutinas" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="rutinas"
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
        <EncabezadoPanel etiqueta="Entrenamientos" titulo="Armar rutina por posición de juego" />
        {resultado.ok ? (
          <FormularioRutinaPorPosicion
            slug={club.slug}
            divisiones={resultado.divisiones}
            posiciones={resultado.posiciones}
            jugadores={resultado.jugadores}
            contenidos={resultado.contenidos.map((c) => ({ id: c.id, titulo: c.titulo }))}
            guardar={armarRutinaPorPosicionDeJuego.bind(null, club.id)}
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
