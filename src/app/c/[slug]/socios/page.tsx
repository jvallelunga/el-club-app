import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { PlanillaSocios } from "@/ui/features/socios/planilla-socios";
import { borrarSocio, cargarSocio } from "@/datos/comandos/socios";
import { adminDelClubRequerido, sesionRequerida } from "@/datos/consultas/acceso";
import { clubPorSlug } from "@/datos/consultas/clubes";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { sociosDelClub } from "@/datos/consultas/socios";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { inicialesDesdeNombre } from "@/dominio/slug";

export const dynamic = "force-dynamic";

export default async function PaginaSocios({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ruta = `/c/${slug}/socios`;
  const sesion = await sesionRequerida(ruta);
  const club = await clubPorSlug(slug);
  if (!club) notFound();
  await adminDelClubRequerido(club.id, ruta);
  const [socios, paneles] = await Promise.all([
    sociosDelClub(club.id),
    panelesDeLaSesion(sesion),
  ]);

  const clubShell = {
    slug: club.slug,
    nombre: club.nombre,
    iniciales: inicialesDesdeNombre(club.nombre),
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
  };

  return (
    <ShellAdmin
      titulo="Socios"
      subtitulo={club.nombre}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      activo="socios"
      salirEnMobile={false}
    >
      <PlanillaSocios
        socios={socios}
        cargar={cargarSocio.bind(null, club.id)}
        borrar={borrarSocio.bind(null, club.id)}
      />
    </ShellAdmin>
  );
}
