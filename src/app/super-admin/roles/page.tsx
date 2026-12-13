import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { CatalogoRoles } from "@/ui/features/roles/catalogo-roles";
import { crearRol, editarRol, eliminarRol } from "@/datos/comandos/roles";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import {
  asignacionesActivasDelRol,
  listarRoles,
} from "@/datos/consultas/roles";
import type { AsignacionActivaResumen } from "@/dominio/roles";

export const dynamic = "force-dynamic";

export default async function PaginaRoles() {
  const sesion = await superAdminRequerido("/super-admin/roles");
  const paneles = await panelesDeLaSesion(sesion);
  const roles = await listarRoles();

  const asignacionesPorRol: Record<string, AsignacionActivaResumen[]> = {};
  await Promise.all(
    roles
      .filter((rol) => !rol.fijo)
      .map(async (rol) => {
        asignacionesPorRol[rol.id] = await asignacionesActivasDelRol(rol.id);
      }),
  );

  return (
    <ShellAdmin
      titulo="Roles y permisos"
      subtitulo="Super Admin · catálogo"
      tituloMobile="Roles y permisos"
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="roles"
    >
      <CatalogoRoles
        roles={roles}
        asignacionesPorRol={asignacionesPorRol}
        crear={crearRol}
        editar={editarRol}
        eliminar={eliminarRol}
      />
    </ShellAdmin>
  );
}
