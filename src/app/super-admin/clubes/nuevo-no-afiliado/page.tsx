import { ShellAdmin } from "@/ui/compartidos/shell-admin";
import { SeccionDePanel } from "@/ui/compartidos/seccion-de-panel";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { crearRivalExternoSuperAdmin } from "@/datos/comandos/rivales-externos";
import { listarDeportes } from "@/datos/consultas/deportes";
import { separarBorrados } from "@/dominio/deportes";
import { FormularioRivalExterno } from "@/ui/features/torneos/formulario-rival-externo";

export const dynamic = "force-dynamic";

export default async function PaginaNuevoClubNoAfiliado() {
  const sesion = await superAdminRequerido("/super-admin/clubes/nuevo-no-afiliado");
  const paneles = await panelesDeLaSesion(sesion);
  const { activos } = separarBorrados(await listarDeportes());

  return (
    <ShellAdmin
      titulo="Nuevo club no afiliado"
      subtitulo="Super Admin"
      tituloMobile="Nuevo club no afiliado"
      subtituloMobile="Super Admin"
      paneles={paneles}
      activo="clubes"
      atras={{ href: "/super-admin/clubes", etiqueta: "Volver a clubes" }}
    >
      <SeccionDePanel>
        <FormularioRivalExterno
          puedeEditar
          volverHref="/super-admin/clubes/no-afiliados"
          cancelarHref="/super-admin/clubes"
          usarBarra
          guardar={crearRivalExternoSuperAdmin}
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
