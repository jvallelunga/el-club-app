import Link from "next/link";
import { ShellAdmin, NOMBRE_PANEL_SUPER_ADMIN } from "@/ui/compartidos/shell-admin";
import { Etiqueta, Titular } from "@/ui/compartidos/estetica";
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
      <div className="flex w-full flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Etiqueta>Super Admin</Etiqueta>
          <Titular className="text-4xl md:text-5xl">
            {NOMBRE_PANEL_SUPER_ADMIN}
          </Titular>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Este es el inicio del Panel del Super Admin. Desde acá se administran
            los clubes, el catálogo de deportes, los torneos de una entidad externa y los roles y permisos.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/super-admin/clubes"
            className="rounded-md border border-border bg-card px-4 py-4 text-sm font-medium tracking-wide uppercase hover:bg-muted"
          >
            Clubes
          </Link>
          <Link
            href="/super-admin/deportes"
            className="rounded-md border border-border bg-card px-4 py-4 text-sm font-medium tracking-wide uppercase hover:bg-muted"
          >
            Deportes
          </Link>
          <Link
            href="/super-admin/torneos"
            className="rounded-md border border-border bg-card px-4 py-4 text-sm font-medium tracking-wide uppercase hover:bg-muted"
          >
            Torneos
          </Link>
          <Link
            href="/super-admin/roles"
            className="rounded-md border border-border bg-card px-4 py-4 text-sm font-medium tracking-wide uppercase hover:bg-muted"
          >
            Roles y permisos
          </Link>
        </div>
      </div>
    </ShellAdmin>
  );
}
