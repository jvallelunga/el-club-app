import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { JugadoresDelDeporte } from "@/ui/features/deportes/jugadores-del-deporte";
import {
  anotarJugador,
  aplicarSalidaAutomatica,
  sacarJugador,
} from "@/datos/comandos/jugadores";
import { adminDelClubRequerido, sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import {
  jugadoresDelDeporte,
  sociosAnotadosEnDeporte,
  sociosParaJugar,
} from "@/datos/consultas/jugadores";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { condicionEfectiva } from "@/dominio/condicion";
import { deportesDelClub, textoCondicionEnElClub } from "@/dominio/deportes";
import { jugadoresEnLista, opcionesParaAnotar } from "@/dominio/jugadores";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { inicialesDesdeNombre } from "@/dominio/slug";

export const dynamic = "force-dynamic";

export default async function PaginaJugadoresDelDeporte({
  params,
}: {
  params: Promise<{ slug: string; deporteId: string }>;
}) {
  const { slug, deporteId } = await params;
  const ruta = `/c/${slug}/deportes/${deporteId}/jugadores`;
  const sesion = await sesionRequerida(ruta);
  const club = await clubPorSlug(slug);
  if (!club) notFound();
  await adminDelClubRequerido(club.id, ruta);

  // Quienes ya no cumplen la efectiva salen solos (#110).
  await aplicarSalidaAutomatica(club.id, deporteId);

  const anioActual = new Date().getFullYear();
  const [catalogo, elegidos, sociosJugadores, socios, anotados, paneles] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    jugadoresDelDeporte(club.id, deporteId),
    sociosParaJugar(club.id),
    sociosAnotadosEnDeporte(club.id, deporteId),
    panelesDeLaSesion(sesion),
  ]);

  const deporte = deportesDelClub(catalogo, elegidos).find(
    (item) => item.id === deporteId && item.enClub,
  );
  if (!deporte) notFound();

  const efectiva = condicionEfectiva(deporte.condicion, deporte.condicionClub);
  const jugadores = jugadoresEnLista(sociosJugadores, efectiva, anioActual);
  const opciones = opcionesParaAnotar(socios, new Set(anotados), efectiva, anioActual);

  const clubShell = {
    slug: club.slug,
    nombre: club.nombre,
    iniciales: inicialesDesdeNombre(club.nombre),
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
  };

  return (
    <ShellAdmin
      titulo={deporte.nombre}
      subtitulo="Jugadores del deporte"
      atras={{ href: `/c/${club.slug}/deportes`, etiqueta: "Volver a Deportes" }}
      club={clubShell}
      paneles={paneles}
      activo="deportes-club"
      salirEnMobile={false}
    >
      <JugadoresDelDeporte
        nombreDeporte={deporte.nombre}
        icono={deporte.icono}
        textoCondicion={textoCondicionEnElClub(deporte)}
        anioActual={anioActual}
        jugadores={jugadores}
        opcionesAnotar={opciones}
        borradoDelCatalogo={deporte.borradoEn !== null}
        anotar={anotarJugador.bind(null, club.id, deporteId)}
        sacar={sacarJugador.bind(null, club.id, deporteId)}
      />
    </ShellAdmin>
  );
}
