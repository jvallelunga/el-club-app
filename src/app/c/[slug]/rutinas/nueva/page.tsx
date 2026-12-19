import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { armarRutinaRatosLibres } from "@/datos/comandos/rutina-ratos-libres";
import { datosParaArmarRutina } from "@/datos/consultas/rutina-ratos-libres";
import { PERMISO_GESTIONAR_PLAN } from "@/dominio/plan-del-dia";
import { FormularioRutina } from "@/ui/features/rutinas/formulario-rutina";

export const dynamic = "force-dynamic";

export default async function PaginaNuevaRutina({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, paneles, secciones, clubShell, simulacion } = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/rutinas/nueva`,
    permiso: {
      codigo: PERMISO_GESTIONAR_PLAN,
      seccion: "Armar rutina",
      enAlgunAlcance: true,
    },
  });
  const resultado = await datosParaArmarRutina(club.id);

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
        <EncabezadoPanel etiqueta="Entrenamientos" titulo="Armar rutina" />
        {resultado.ok ? (
          <FormularioRutina
            slug={club.slug}
            jugadores={resultado.jugadores}
            contenidos={resultado.contenidos.map((c) => ({ id: c.id, titulo: c.titulo }))}
            guardar={armarRutinaRatosLibres.bind(null, club.id)}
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
