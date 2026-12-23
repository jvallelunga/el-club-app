import {
  cancelarInvitacionClub,
  invitarAdminClub,
  quitarAdminClub,
  reenviarLinkInvitacionClub,
} from "@/datos/comandos/clubes";
import { crearRol, editarRol, eliminarRol } from "@/datos/comandos/roles";
import {
  salirDeSimulacionDelClub,
  simularCombinacionDeRoles,
  simularPersonaDelClub,
} from "@/datos/comandos/simulacion";
import { irAAccesoRestringido } from "@/datos/consultas/acceso";
import { adminsYInvitaciones } from "@/datos/consultas/clubes";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { asignacionesActivasDelRol, listarRoles } from "@/datos/consultas/roles";
import { tienePermiso } from "@/dominio/permisos-efectivos";
import { pestanasDelClub } from "@/dominio/secciones-del-club";
import { PestanasDeSeccion } from "@/ui/compartidos/pestanas-de-seccion";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { AdminsDelClub } from "@/ui/features/admin/admins-del-club";
import { CatalogoRoles } from "@/ui/features/roles/catalogo-roles";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";

export const dynamic = "force-dynamic";

async function rolesConAsignaciones(clubId: string) {
  const roles = await listarRoles(clubId);
  const asignaciones = await Promise.all(
    roles.map(async (rol) => [rol.id, await asignacionesActivasDelRol(rol.id)] as const),
  );
  return { roles, asignacionesPorRol: Object.fromEntries(asignaciones) };
}

export default async function PaginaAccesosDelClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const {
    club,
    sesion,
    efectivos,
    administraRoles,
    paneles,
    secciones,
    clubShell,
    simulacion,
    subtitulo,
  } = await cargarPanelClub({ slug, siguiente: `/c/${slug}/club/accesos` });

  const veAdmins = tienePermiso(efectivos, "roles.ver");
  if (!veAdmins && !administraRoles) {
    irAAccesoRestringido(club.slug, "Accesos");
  }

  const clubId = club.id;
  const [accesos, catalogo] = await Promise.all([
    veAdmins ? adminsYInvitaciones(clubId) : null,
    administraRoles ? rolesConAsignaciones(clubId) : null,
  ]);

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

  async function crear(formData: FormData) {
    "use server";
    return crearRol(clubId, formData);
  }

  async function editar(rolId: string, formData: FormData) {
    "use server";
    return editarRol(clubId, rolId, formData);
  }

  async function eliminar(rolId: string) {
    "use server";
    return eliminarRol(clubId, rolId);
  }

  return (
    <ShellAdmin
      titulo="Club"
      subtitulo={subtitulo}
      atras={{ href: `/c/${club.slug}`, etiqueta: "Volver al inicio" }}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="club"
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
      <SeccionDePanel
        pestanas={
          <PestanasDeSeccion
            etiqueta="Club"
            pestanas={pestanasDelClub(club.slug, efectivos, administraRoles)}
            activa="accesos"
          />
        }
      >
        {accesos ? (
          <section aria-labelledby="titulo-admins" className="flex flex-col gap-4">
            <h2 id="titulo-admins" className="text-lg font-medium tracking-tight">
              Admins
            </h2>
            <AdminsDelClub
              nombreClub={club.nombre}
              admins={accesos.admins}
              invitaciones={accesos.invitaciones}
              usuarioId={sesion.usuarioId}
              esSuperAdmin={paneles.esSuperAdmin}
              invitar={invitar}
              quitar={quitar}
              cancelar={cancelar}
              reenviar={reenviar}
            />
          </section>
        ) : null}
        {catalogo ? (
          <section
            aria-labelledby="titulo-roles"
            className={
              accesos
                ? "flex flex-col gap-4 border-t border-border pt-6"
                : "flex flex-col gap-4"
            }
          >
            <h2 id="titulo-roles" className="text-lg font-medium tracking-tight">
              Roles
            </h2>
            <CatalogoRoles
              roles={catalogo.roles}
              asignacionesPorRol={catalogo.asignacionesPorRol}
              crear={crear}
              editar={editar}
              eliminar={eliminar}
            />
          </section>
        ) : null}
      </SeccionDePanel>
    </ShellAdmin>
  );
}
