import { PantallaAdminsReal } from "@/ui/features/admin/pantalla-admins";
import {
  cancelarInvitacionClub,
  invitarAdminClub,
  quitarAdminClub,
  reenviarLinkInvitacionClub,
} from "@/datos/comandos/clubes";
import { adminsYInvitaciones } from "@/datos/consultas/clubes";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { urlYClaveAnon } from "@/datos/env-supabase";
import { urlEscudoPublico } from "@/dominio/nuevo-club";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";

export const dynamic = "force-dynamic";

export default async function PaginaAdminsDelClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, sesion, paneles, secciones, simulacion, subtitulo} = await cargarPanelClub({
    slug,
    siguiente: `/c/${slug}/admins`,
    permiso: { codigo: "roles.ver", seccion: "Roles y accesos" },
  });

  const clubId = club.id;
  const clubVisible = {
    id: club.id,
    slug: club.slug,
    nombre: club.nombre,
    escudo: urlEscudoPublico(urlYClaveAnon().url, club.escudo_ruta),
    colorPrincipal: club.color_principal,
    color2: club.color_2,
  };

  const { admins, invitaciones } = await adminsYInvitaciones(clubId);

  async function invitar(email: string) {
    "use server";
    return invitarAdminClub(clubId, email);
  }

  async function quitar(usuarioId: string) {
    "use server";
    return quitarAdminClub(clubId, usuarioId);
  }

  async function cancelar(id: string) {
    "use server";
    return cancelarInvitacionClub(clubId, id);
  }

  async function reenviar(id: string) {
    "use server";
    return reenviarLinkInvitacionClub(clubId, id);
  }

  return (
    <PantallaAdminsReal
      club={clubVisible}
      admins={admins}
      invitaciones={invitaciones}
      usuarioId={sesion.usuarioId}
      paneles={paneles}
      secciones={secciones}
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
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      subtitulo={subtitulo}
      invitar={invitar}
      quitar={quitar}
      cancelar={cancelar}
      reenviar={reenviar}
    />
  );
}
