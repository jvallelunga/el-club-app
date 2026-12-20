import { notFound } from "next/navigation";
import { EncabezadoPanel } from "@/ui/compartidos/estetica";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import {
  editarRivalExternoSuperAdmin,
  vincularRivalExterno,
} from "@/datos/comandos/rivales-externos";
import {
  clubesParaVincularRival,
  listarRivalesExternos,
  rivalExterno,
} from "@/datos/consultas/rivales-externos";
import { PanelRivalesExternos } from "@/ui/features/torneos/panel-rivales-externos";

export const dynamic = "force-dynamic";

export default async function PaginaRivalSuperAdmin({
  params,
}: {
  params: Promise<{ rivalId: string }>;
}) {
  const { rivalId } = await params;
  const sesion = await superAdminRequerido(`/super-admin/rivales-externos/${rivalId}`);
  const paneles = await panelesDeLaSesion(sesion);
  const [rivales, elegido, clubes] = await Promise.all([
    listarRivalesExternos(),
    rivalExterno(rivalId),
    clubesParaVincularRival(),
  ]);
  if (!elegido) notFound();
  const lista = "/super-admin/rivales-externos";

  return (
    <ShellAdmin
      titulo={elegido.nombre}
      subtitulo="Super Admin"
      tituloMobile={elegido.nombre}
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="torneos"
    >
      <div className="flex w-full flex-col gap-4">
        <EncabezadoPanel etiqueta="Super Admin" titulo={elegido.nombre} />
        <PanelRivalesExternos
          rivales={rivales}
          elegido={elegido}
          hrefLista={lista}
          hrefRival={(id) => `${lista}/${id}`}
          hrefNuevo={`${lista}/nuevo`}
          puedeEditar
          guardar={editarRivalExternoSuperAdmin.bind(null, elegido.id)}
          vinculo={{
            clubes,
            vincular: vincularRivalExterno.bind(null, elegido.id),
          }}
        />
      </div>
    </ShellAdmin>
  );
}
