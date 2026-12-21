import { DESCRIPCION_ROLES_CLUB } from "@/ui/compartidos/descripciones-panel";
import { CatalogoRoles } from "@/ui/features/roles/catalogo-roles";
import { crearRol, editarRol, eliminarRol } from "@/datos/comandos/roles";
import {
  asignacionesActivasDelRol,
  listarRoles,
} from "@/datos/consultas/roles";
import { cargarPanelClub } from "@/datos/consultas/panel-club";
import { puedeAdministrarClub } from "@/dominio/permisos";
import type { AsignacionActivaResumen } from "@/dominio/roles";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { BarraSimulacion } from "@/ui/features/simulacion/barra-simulacion";
import {
  simularCombinacionDeRoles,
  simularPersonaDelClub,
  salirDeSimulacionDelClub,
} from "@/datos/comandos/simulacion";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function PaginaRolesDelClub({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { club, sesion, paneles, secciones, clubShell, simulacion, subtitulo} = await cargarPanelClub({
      slug,
      siguiente: `/c/${slug}/roles`,
    });

  if (!puedeAdministrarClub(sesion, club.id)) {
    redirect(`/c/${slug}/acceso-restringido`);
  }

  const clubId = club.id;
  const roles = await listarRoles(clubId);
  const asignacionesPorRol: Record<string, AsignacionActivaResumen[]> = {};
  await Promise.all(
    roles.map(async (rol) => {
      asignacionesPorRol[rol.id] = await asignacionesActivasDelRol(rol.id);
    }),
  );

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
      titulo="Roles"
      subtitulo={subtitulo}
      club={clubShell}
      paneles={paneles}
      secciones={secciones}
      activo="roles"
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
      <CatalogoRoles
        roles={roles}
        asignacionesPorRol={asignacionesPorRol}
        crear={crear}
        editar={editar}
        eliminar={eliminar}
        ayuda={DESCRIPCION_ROLES_CLUB}
      />
    </ShellAdmin>
  );
}
