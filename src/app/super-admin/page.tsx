import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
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
      <SeccionDePanel descripcion={DESCRIPCION_INICIO_SUPER_ADMIN} />
    </ShellAdmin>
  );
}
