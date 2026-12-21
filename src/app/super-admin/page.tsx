import Link from "next/link";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { DESCRIPCION_INICIO_SUPER_ADMIN } from "@/ui/compartidos/descripciones-panel";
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
      paneles={paneles}
      activo="inicio"
    >
      <div className="flex w-full flex-col gap-6">
        <EncabezadoPanel>{DESCRIPCION_INICIO_SUPER_ADMIN}</EncabezadoPanel>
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
