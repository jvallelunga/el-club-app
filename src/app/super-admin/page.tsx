import Link from "next/link";
import { ShellAdmin, NOMBRE_PANEL_SUPER_ADMIN } from "@/ui/compartidos/shell-admin";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";

export const dynamic = "force-dynamic";

export default async function PaginaSuperAdmin() {
  const sesion = await superAdminRequerido("/super-admin");
  const paneles = await panelesDeLaSesion(sesion);

  return (
    <ShellAdmin
      titulo="Inicio"
      subtitulo="Super Admin"
      tituloMobile="Super Admin"
      subtituloMobile="Inicio"
      paneles={paneles}
      activo="inicio"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium tracking-tight">
            {NOMBRE_PANEL_SUPER_ADMIN}
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Este es el inicio del Panel del Super Admin. Desde acá se administran
            los clubes, el catálogo de deportes y los roles y permisos.
          </p>
        </div>
        <p className="flex flex-col gap-2 text-sm sm:flex-row sm:gap-4">
          <Link
            href="/super-admin/clubes"
            className="underline-offset-4 hover:underline"
          >
            Clubes
          </Link>
          <Link
            href="/super-admin/deportes"
            className="underline-offset-4 hover:underline"
          >
            Deportes
          </Link>
          <Link
            href="/super-admin/roles"
            className="underline-offset-4 hover:underline"
          >
            Roles y permisos
          </Link>
        </p>
      </div>
    </ShellAdmin>
  );
}
