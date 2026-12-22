import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { FormularioNuevoClubReal } from "@/ui/features/admin/formulario-nuevo-club";
import { crearClub } from "@/datos/comandos/clubes";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { listarDeportes } from "@/datos/consultas/deportes";
import { separarBorrados } from "@/dominio/deportes";

export const dynamic = "force-dynamic";

export default async function PaginaNuevoClub() {
  const sesion = await superAdminRequerido("/super-admin/clubes/nuevo");
  const paneles = await panelesDeLaSesion(sesion);
  const { activos } = separarBorrados(await listarDeportes());

  return (
    <ShellAdmin
      titulo="Crear club"
      subtitulo="Super Admin"
      atras={{ href: "/super-admin/clubes", etiqueta: "Volver a clubes" }}
      paneles={paneles}
      activo="clubes"
    >
      <div className="flex w-full flex-col gap-6">
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Nombre, identificador, escudo, modo de color, paleta por modo y, si
          ya lo tiene, el dominio del sitio web. Si no cargás el secundario,
          los detalles usan un gris.
        </p>
        <FormularioNuevoClubReal
          crear={crearClub}
          cancelarHref="/super-admin/clubes"
          deportesCatalogo={activos.map((deporte) => ({
            id: deporte.id,
            nombre: deporte.nombre,
            icono: deporte.icono,
            tipoCancha: deporte.tipoCancha,
          }))}
        />
      </div>
    </ShellAdmin>
  );
}
