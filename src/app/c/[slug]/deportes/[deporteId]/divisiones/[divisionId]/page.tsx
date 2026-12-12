import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { DivisionAnio } from "@/ui/features/deportes/division-anio";
import {
  abrirDivisionAnioDelClub,
  agregarAlPlantelDeLaDivision,
  quitarDelPlantelDeLaDivision,
} from "@/datos/comandos/division-anio";
import { adminDelClubRequerido, sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { listarDeportes } from "@/datos/consultas/deportes";
import { deportesElegidosPorElClub } from "@/datos/consultas/deportes-del-club";
import { divisionesDelDeporte } from "@/datos/consultas/divisiones";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { anioPedido } from "@/dominio/division-anio";
import { deportesDelClub } from "@/dominio/deportes";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { inicialesDesdeNombre } from "@/dominio/slug";

export const dynamic = "force-dynamic";

const ERRORES_AUSENTE = new Set([
  "Esa división ya no está en el deporte.",
  "Ese deporte no está en el club.",
]);

export default async function PaginaDivisionAnio({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; deporteId: string; divisionId: string }>;
  searchParams: Promise<{ anio?: string }>;
}) {
  const { slug, deporteId, divisionId } = await params;
  const { anio: anioEnLaUrl } = await searchParams;
  const ruta = `/c/${slug}/deportes/${deporteId}/divisiones/${divisionId}`;
  const sesion = await sesionRequerida(ruta);
  const club = await clubPorSlug(slug);
  if (!club) notFound();
  await adminDelClubRequerido(club.id, ruta);

  const anioEnCurso = new Date().getFullYear();
  const anio = anioPedido(anioEnLaUrl, anioEnCurso);

  const [catalogo, elegidos, divisiones, paneles] = await Promise.all([
    listarDeportes(),
    deportesElegidosPorElClub(club.id),
    divisionesDelDeporte(club.id, deporteId),
    panelesDeLaSesion(sesion),
  ]);

  const deporte = deportesDelClub(catalogo, elegidos).find(
    (item) => item.id === deporteId && item.enClub,
  );
  const division = divisiones.find((item) => item.id === divisionId);
  if (!deporte || !division) notFound();

  const abierta = await abrirDivisionAnioDelClub(club.id, deporteId, divisionId, anio);
  if (!abierta.ok && ERRORES_AUSENTE.has(abierta.error)) notFound();

  const clubShell = {
    slug: club.slug,
    nombre: club.nombre,
    iniciales: inicialesDesdeNombre(club.nombre),
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
  };

  return (
    <ShellAdmin
      titulo={division.nombre}
      subtitulo={deporte.nombre}
      atras={{
        href: `/c/${club.slug}/deportes/${deporteId}/divisiones`,
        etiqueta: "Volver a divisiones",
      }}
      club={clubShell}
      paneles={paneles}
      activo="deportes-club"
      salirEnMobile={false}
    >
      {abierta.ok ? (
        <DivisionAnio
          anio={abierta.vista.anio}
          anios={abierta.vista.anios}
          soloLectura={abierta.vista.soloLectura}
          plantel={abierta.vista.plantel}
          candidatos={abierta.vista.candidatos}
          paraAgregar={abierta.vista.paraAgregar}
          rutaConAnio={(elegido) => `${ruta}?anio=${elegido}`}
          agregar={agregarAlPlantelDeLaDivision.bind(
            null,
            club.id,
            deporteId,
            divisionId,
            anio,
          )}
          quitar={quitarDelPlantelDeLaDivision.bind(
            null,
            club.id,
            deporteId,
            divisionId,
            anio,
          )}
        />
      ) : (
        <p className="text-sm text-destructive" role="alert">
          {abierta.error}
        </p>
      )}
    </ShellAdmin>
  );
}
