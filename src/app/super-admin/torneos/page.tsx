import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { DESCRIPCION_TORNEOS_SUPER_ADMIN } from "@/ui/compartidos/descripciones-panel";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { torneosExternos } from "@/datos/consultas/torneos";
import { ListaTorneos } from "@/ui/features/torneos/lista-torneos";

export const dynamic = "force-dynamic";

export default async function PaginaTorneosExternos() {
  const sesion = await superAdminRequerido("/super-admin/torneos");
  const paneles = await panelesDeLaSesion(sesion);
  const torneos = await torneosExternos();

  return (
    <ShellAdmin
      titulo="Torneos"
      subtitulo="Super Admin"
      paneles={paneles}
      activo="torneos"
    >
      <SeccionDePanel descripcion={DESCRIPCION_TORNEOS_SUPER_ADMIN}>
        <ListaTorneos
          torneos={torneos}
          hrefNuevo="/super-admin/torneos/nuevo"
          hrefTorneo="/super-admin/torneos"
          puedeGestionar
        />
      </SeccionDePanel>
    </ShellAdmin>
  );
}
