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
import { contenidosDelClubParaUsuario } from "@/datos/consultas/contenidos";
import { rutinaParaUsuario } from "@/datos/consultas/rutina-ratos-libres";
import { rutinaPorPosicionParaUsuario } from "@/datos/consultas/rutina-por-posicion-de-juego";
import { PERMISO_VER_CONTENIDOS } from "@/dominio/contenidos";
import { PERMISO_VER_PLAN } from "@/dominio/plan-del-dia";
import { tienePermisoEnAlgunAlcance } from "@/dominio/permisos-efectivos";
import { VistaRutina } from "@/ui/features/rutinas/vista-rutina";
import { VistaRutinaPorPosicion } from "@/ui/features/rutinas/vista-rutina-por-posicion";

export const dynamic = "force-dynamic";

export default async function PaginaRutina({
  params,
}: {
  params: Promise<{ slug: string; rutinaId: string }>;
}) {
  const { slug, rutinaId } = await params;
  const { club, paneles, secciones, clubShell, simulacion, efectivos, subtitulo} = await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/entrenamiento/rutinas/${rutinaId}`,
      permiso: {
        codigo: PERMISO_VER_PLAN,
        seccion: "Rutinas",
        enAlgunAlcance: true,
      },
    });
  const resultado = await rutinaParaUsuario(club.id, rutinaId);
  const porPosicion =
    resultado.ok || resultado.error !== "Esa rutina ya no está."
      ? null
      : await rutinaPorPosicionParaUsuario(club.id, rutinaId);
  if (
    (!resultado.ok && resultado.error === "Esa rutina ya no está." && porPosicion && !porPosicion.ok && porPosicion.error === "Esa rutina ya no está.")
  ) {
    notFound();
  }

  const contenidos = tienePermisoEnAlgunAlcance(efectivos, PERMISO_VER_CONTENIDOS)
    ? await contenidosDelClubParaUsuario(club.id)
    : null;
  const titulos: Record<string, string> = {};
  if (contenidos?.ok) {
    for (const item of contenidos.contenidos) titulos[item.id] = item.titulo;
  }

  return (
    <ShellAdmin
      titulo="Rutina"
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}/entrenamiento/rutinas`, etiqueta: "Volver a rutinas" }}
      camino={[{ etiqueta: "Rutinas", href: `/c/${club.slug}/entrenamiento/rutinas` }]}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="entrenamiento"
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
        {resultado.ok ? (
          <VistaRutina
            jugadores={resultado.rutina.jugadores}
            cuerpo={resultado.rutina.cuerpo}
            contenidos={titulos}
          />
        ) : porPosicion?.ok ? (
          <VistaRutinaPorPosicion
            posiciones={porPosicion.rutina.posiciones}
            divisiones={porPosicion.rutina.divisiones}
            jugadores={porPosicion.rutina.jugadores}
            cuerpo={porPosicion.rutina.cuerpo}
            contenidos={titulos}
          />
        ) : (
          <p role="alert" className="text-sm text-destructive">
            {porPosicion && !porPosicion.ok ? porPosicion.error : resultado.error}
          </p>
        )}
      </SeccionDePanel>
    </ShellAdmin>
  );
}
