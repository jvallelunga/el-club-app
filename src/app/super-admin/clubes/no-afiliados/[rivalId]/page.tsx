import { notFound } from "next/navigation";
import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import {
  aprobarClubNoAfiliado,
  descartarClubNoAfiliado,
  editarRivalExternoSuperAdmin,
  fusionarClubNoAfiliadoSuperAdmin,
} from "@/datos/comandos/rivales-externos";
import {
  listarRivalesExternos,
  rivalExterno,
} from "@/datos/consultas/rivales-externos";
import { listarDeportes } from "@/datos/consultas/deportes";
import { separarBorrados } from "@/dominio/deportes";
import { AccionesClubPropuesto } from "@/ui/features/admin/acciones-club-propuesto";
import { FormularioRivalExterno } from "@/ui/features/torneos/formulario-rival-externo";

export const dynamic = "force-dynamic";

export default async function PaginaClubNoAfiliado({
  params,
}: {
  params: Promise<{ rivalId: string }>;
}) {
  const { rivalId } = await params;
  const sesion = await superAdminRequerido(
    `/super-admin/clubes/no-afiliados/${rivalId}`,
  );
  const paneles = await panelesDeLaSesion(sesion);
  const [elegido, lista, deportes] = await Promise.all([
    rivalExterno(rivalId),
    listarRivalesExternos(),
    listarDeportes(),
  ]);
  if (!elegido || elegido.estado === "descartado") notFound();
  const { activos } = separarBorrados(deportes);

  return (
    <ShellAdmin
      titulo={elegido.nombre}
      subtitulo="Super Admin"
      tituloMobile={elegido.nombre}
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="clubes"
      atras={{ href: "/super-admin/clubes", etiqueta: "Volver a clubes" }}
    >
      <SeccionDePanel>
        <AccionesClubPropuesto
          club={elegido}
          existentes={lista.filter((item) => item.estado === "aprobado")}
          aprobar={aprobarClubNoAfiliado.bind(null, elegido.id)}
          descartar={descartarClubNoAfiliado.bind(null, elegido.id)}
          fusionar={fusionarClubNoAfiliadoSuperAdmin.bind(null, elegido.id)}
        />
        <FormularioRivalExterno
          inicial={elegido}
          puedeEditar
          volverHref="/super-admin/clubes/no-afiliados"
          cancelarHref="/super-admin/clubes"
          usarBarra
          guardar={editarRivalExternoSuperAdmin.bind(null, elegido.id)}
          deportes={activos.map((deporte) => ({
            id: deporte.id,
            nombre: deporte.nombre,
            icono: deporte.icono,
            tipoCancha: deporte.tipoCancha,
          }))}
        />
      </SeccionDePanel>
    </ShellAdmin>
  );
}
