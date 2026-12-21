import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { torneosExternos } from "@/datos/consultas/torneos";
import Link from "next/link";
import { ListaTorneos } from "@/ui/features/torneos/lista-torneos";

export const dynamic = "force-dynamic";

export default async function PaginaTorneosExternos() {
  const sesion = await superAdminRequerido("/super-admin/torneos");
  const paneles = await panelesDeLaSesion(sesion);
  const torneos = await torneosExternos();

  return (
    <ShellAdmin
      titulo="Torneos"
      subtitulo="Super Admin · entidad externa"
      tituloMobile="Torneos"
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="torneos"
    >
      <div className="flex w-full flex-col gap-4">
        <EncabezadoPanel etiqueta="Super Admin" titulo="Torneos de una entidad externa" />
        <Link
          href="/super-admin/rivales-externos"
          className="w-fit text-sm font-medium hover:underline"
        >
          Rivales externos
        </Link>
        <ListaTorneos
          torneos={torneos}
          hrefNuevo="/super-admin/torneos/nuevo"
          hrefTorneo={(id) => `/super-admin/torneos/${id}`}
          puedeGestionar
        />
      </div>
    </ShellAdmin>
  );
}
