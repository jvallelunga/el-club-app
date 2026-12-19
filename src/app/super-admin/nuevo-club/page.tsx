import {
  ShellAdmin,
} from "@/ui/compartidos/shell-admin";
import { FormularioNuevoClubReal } from "@/ui/features/admin/formulario-nuevo-club";
import { crearClub } from "@/datos/comandos/clubes";
import { superAdminRequerido } from "@/datos/consultas/acceso";
import { panelesDeLaSesion } from "@/datos/consultas/paneles";
import { Etiqueta } from "@/ui/compartidos/estetica";

export const dynamic = "force-dynamic";

export default async function PaginaNuevoClub() {
  const sesion = await superAdminRequerido("/super-admin/nuevo-club");
  const paneles = await panelesDeLaSesion(sesion);

  return (
    <ShellAdmin
      titulo="Crear club"
      subtitulo="Super Admin"
      atras={{ href: "/super-admin/clubes", etiqueta: "Volver a clubes" }}
      paneles={paneles}
      activo="clubes"
      salirEnMobile={false}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <Etiqueta>Alta</Etiqueta>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Nombre, identificador, escudo, color principal obligatorio, color
          secundario opcional y, si ya lo tiene, el dominio del sitio web. Si
          no cargás el secundario, los detalles usan un gris.
        </p>
        <FormularioNuevoClubReal crear={crearClub} />
      </div>
    </ShellAdmin>
  );
}
