import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { crearRivalExternoSuperAdmin } from "@/datos/comandos/rivales-externos";
import { listarRivalesExternos } from "@/datos/consultas/rivales-externos";
import { PanelRivalesExternos } from "@/ui/features/torneos/panel-rivales-externos";

export const dynamic = "force-dynamic";

export default async function PaginaNuevoRivalSuperAdmin() {
  const sesion = await superAdminRequerido("/super-admin/rivales-externos/nuevo");
  const paneles = await panelesDeLaSesion(sesion);
  const rivales = await listarRivalesExternos();
  const lista = "/super-admin/rivales-externos";

  return (
    <ShellAdmin
      titulo="Nuevo rival"
      subtitulo="Super Admin"
      tituloMobile="Nuevo rival"
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="torneos"
    >
      <div className="flex w-full flex-col gap-4">
        <EncabezadoPanel etiqueta="Super Admin" titulo="Nuevo rival externo" />
        <PanelRivalesExternos
          rivales={rivales}
          elegido={null}
          hrefLista={lista}
          hrefRival={(id) => `${lista}/${id}`}
          hrefNuevo={`${lista}/nuevo`}
          puedeEditar
          guardar={crearRivalExternoSuperAdmin}
        />
      </div>
    </ShellAdmin>
  );
}
