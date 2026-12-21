import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { CatalogoRoles } from "@/ui/features/roles/catalogo-roles";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { listarRolSuperAdmin } from "@/datos/consultas/roles";

export const dynamic = "force-dynamic";

async function noOpCrear() {
  "use server";
  return { ok: false as const, error: "Los roles de cada club se arman en el club." };
}
async function noOpEditar() {
  "use server";
  return { ok: false as const, error: "Los roles de cada club se arman en el club." };
}
async function noOpEliminar() {
  "use server";
  return { ok: false as const, error: "Los roles de cada club se arman en el club." };
}

export default async function PaginaRoles() {
  const sesion = await superAdminRequerido("/super-admin/roles");
  const paneles = await panelesDeLaSesion(sesion);
  const roles = await listarRolSuperAdmin();

  return (
    <ShellAdmin
      titulo="Roles y permisos"
      subtitulo="Super Admin · sistema"
      tituloMobile="Roles y permisos"
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="roles"
    >
      <p className="mb-6 max-w-xl text-sm text-muted-foreground">
        El Super Admin es el único rol fijo. Los roles de cada club se arman
        adentro del club: entrá al club y abrí Roles.
      </p>
      <CatalogoRoles
        roles={roles}
        asignacionesPorRol={{}}
        crear={noOpCrear}
        editar={noOpEditar}
        eliminar={noOpEliminar}
        puedeEditar={false}
        ayuda="Este es el rol fijo del sistema. No se edita ni se elimina."
      />
    </ShellAdmin>
  );
}
